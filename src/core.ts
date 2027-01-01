import { operators, atoms, keywords, classes, functions } from "./notation.js";
export type Style = "mixed" | "symbolic" | "english";
export interface Options {
  logic?: Style;
  prose?: boolean;
  qed?: boolean;
  keywords?: "lean" | "math";
}
export interface Fragment {
  start: number;
  end: number;
  source: string;
  latex?: string;
  label?: string;
  names?: Set<string>;
  before?: string;
  after?: string;
  qed?: boolean;
}
const own = (o: object, k: string) => Object.hasOwn(o, k);
export function math(s: string, style: Style = "mixed"): string | undefined {
  const ts = s.match(/[\p{L}\p{N}_]+(?:\.[\p{L}_]+)*|[^\s]/gu) ?? [];
  let i = 0;
  function expr(min = 0): string {
    const t = ts[i++];
    if (!t) throw Error();
    let a: string;
    if (t === "(") {
      a = "\\left(" + expr() + "\\right)";
      if (ts[i++] !== ")") throw Error();
    } else if (t === "¬")
      a = (style === "symbolic" ? "\\neg " : "\\text{not }") + expr(40);
    else if (t === "∀" || t === "∃" || t === "∑" || t === "∏") {
      const big = t === "∑" || t === "∏";
      const vars: string[] = [];
      while (/^[A-Za-zα-ω]$/.test(ts[i] ?? "")) vars.push(expr(100));
      if (!vars.length || (big && vars.length !== 1)) throw Error();
      let binder = vars.join(", ");
      if (ts[i] === ":" || ts[i] === "∈") {
        binder += ts[i++] === ":" ? " : " : " \\in ";
        binder += expr(51);
      }
      if (ts[i++] !== ",") throw Error();
      if (big)
        a = (t === "∑" ? "\\sum" : "\\prod") + "_{" + binder + "} " + expr(66);
      else {
        const english = style === "english";
        a =
          (english
            ? t === "∀"
              ? "\\text{for all }"
              : "\\text{there exists }"
            : t === "∀"
              ? "\\forall "
              : "\\exists ") +
          binder +
          (english && t === "∃" ? "\\text{ such that }" : ",\\;") +
          expr();
      }
    } else if (t === "deriv" && /^[a-zA-Z]$/.test(ts[i] ?? "")) {
      a = "\\operatorname{deriv}(" + expr(100) + ")";
      if (/^[a-zA-Z]$/.test(ts[i] ?? "")) a += "(" + expr(100) + ")";
    } else if (own(functions, t)) {
      const arg = expr(100);
      a =
        functions[t] +
        (t === "Real.sqrt" ? "{" + arg + "}" : "\\left(" + arg + "\\right)");
    } else if (t === "Nat.choose")
      a = "\\binom{" + expr(100) + "}{" + expr(100) + "}";
    else if (t === "Nat.factorial") a = "{" + expr(100) + "}!";
    else if (t === "Finset.range")
      a = "\\operatorname{range}(" + expr(100) + ")";
    else if (/^[a-zA-Z][₀-₉]+$/.test(t))
      a =
        t[0] +
        "_{" +
        t.slice(1).replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 8320)) +
        "}";
    else if (own(atoms, t)) a = atoms[t];
    else if (/^[A-Za-z]$|^\d+$/.test(t)) a = t;
    else throw Error();
    if (ts[i] === "'" && /^[a-zA-Z]$/.test(t)) {
      i++;
      a += "'";
    }
    if (
      min < 100 &&
      /^[A-Za-z]$/.test(t) &&
      (/^[a-zA-Z0-9α-ω]$/.test(ts[i] ?? "") || ts[i] === "(")
    ) {
      const paren = ts[i] === "(";
      const arg = expr(100);
      a += paren ? arg : "(" + arg + ")";
    }
    while (i < ts.length) {
      const op = ts[i];
      if (!own(operators, op)) break;
      const [p, tex] = operators[op];
      if (p < min) break;
      i++;
      const b = expr(p + (["^", "→", "∧", "∨"].includes(op) ? 0 : 1));
      if (op === "/") a = "\\frac{" + a + "}{" + b + "}";
      else if (op === "^") a = "{" + a + "}^{" + b + "}";
      else {
        const w: Record<string, string> = { "∧": "and", "∨": "or", "↔": "iff" };
        a +=
          " " +
          (style !== "symbolic" && (op !== "↔" || style === "english") && own(w, op)
            ? "\\mathbin{\\text{" + w[op] + "}}"
            : tex) +
          " " +
          b;
      }
    }
    return a;
  }
  try {
    const r = expr();
    return i === ts.length ? r : undefined;
  } catch {
    return undefined;
  }
}
export function fragments(source: string, options: Options = {}): Fragment[] {
  let names: Set<string> | undefined;
  let proofIndent = "";
  let declaration = false,
    proof = false;
  let last: Fragment | undefined;
  const out: Fragment[] = [];
  let offset = 0,
    depth = 0,
    inString = false;
  for (const line of source.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    const f: Fragment = {
      start: offset,
      end: offset + line.length,
      source: line,
    };
    offset = f.end;
    const safe = depth === 0 && !inString && !/--|\/-|"|`|«/.test(line);
    for (let j = 0; j < line.length; j++) {
      const pair = line.slice(j, j + 2);
      if (depth) {
        if (pair === "/-") {
          depth++;
          j++;
        } else if (pair === "-/") {
          depth--;
          j++;
        }
      } else if (inString) {
        if (line[j] === "\\") j++;
        else if (line[j] === '"') inString = false;
      } else if (pair === "--") break;
      else if (pair === "/-") {
        depth++;
        j++;
      } else if (line[j] === '"') inString = true;
    }
    if (safe) {
      const body = line.trim(),
        indent = line.match(/^[ \t]*/)![0];
      const named =
        /^(?:(?:private|protected|noncomputable)\s+)?(?:theorem|lemma|example|corollary)\b/.test(
          body,
        );
      if (body && !indent && !(declaration && /^:=/.test(body))) {
        if (proof && last && options.qed) last.qed = true;
        proof = false;
        declaration = false;
      }
      // Share the set with earlier header lines until the next declaration.
      if (named) {
        declaration = true;
        names = new Set();
        proofIndent = indent;
      } else if (body && !indent && !declaration) names = undefined;
      f.names = names;
      const mathMode = options.keywords !== "lean";
      const keyword = (x: string) =>
        mathMode
          ? x.replace(
              /^((?:·\s+)?(?:(?:private|protected|noncomputable)\s+)?)([a-z_]+)(?=\s|$)/,
              (_, pre, k) => pre + (own(keywords, k) ? keywords[k] : k),
            )
          : x;
      const prose = (x: string) =>
        options.prose
          ? x.replace(/\[(\w+) ([A-Za-zα-ω])\]/g, (raw, k, v) =>
              own(classes, k) ? "[" + v + " is " + classes[k] + "]" : raw,
            )
          : x;
      // Avoid treating a named argument inside a binder as the proof boundary.
      let assignment = -1,
        nesting = 0;
      for (let j = 0; j < body.length; j++) {
        if ("([{".includes(body[j])) nesting++;
        if (")]}".includes(body[j])) nesting--;
        if (!nesting && body.startsWith(":=", j)) {
          assignment = j;
          break;
        }
      }
      const left = assignment < 0 ? body : body.slice(0, assignment).trimEnd();
      const suffix = assignment < 0 ? "" : body.slice(assignment);
      const isProof = declaration && /^:=\s*by\b/.test(suffix);
      if (isProof) proof = true;
      const tail =
        isProof && mathMode ? suffix.replace(/^:=\s*by\b/, "Proof.") : suffix;
      let split = 0,
        level = 0;
      if (declaration || /^(have|show|suffices|def)\b/.test(body)) {
        for (let k = 0; k < left.length; k++) {
          if ("([{".includes(left[k])) level++;
          if (")]}".includes(left[k])) level--;
          if (
            level === 0 &&
            left[k] === ":" &&
            left[k + 1] !== ":" &&
            left[k - 1] !== ":"
          ) {
            split = k + 1;
            break;
          }
        }
      }
      const candidate = left.slice(split).trim();
      // A visual line break inside the same source row preserves editor offsets.
      const gap = isProof && mathMode
        ? (left ? "\n" : "") + proofIndent
        : undefined;
      const prefix = prose(keyword(left.slice(0, split)));
      if (split || /[=≤≥∧∨↔⊓⊔^/∀∃∈∪∩∑∏<>≠→]/.test(candidate)) {
        const latex = math(candidate, options.logic);
        if (latex) {
          f.before = indent + prefix + (prefix ? " " : "");
          f.latex = latex;
          f.after = tail ? (gap ?? " ") + tail : "";
          for (const token of candidate.match(identifiers) ?? []) {
            if (simpleName(token)) names?.add(token);
          }
        }
      }
      if (!f.latex) {
        const label =
          (!left && gap !== undefined ? "" : indent) +
          (declaration || /^variable\b/.test(body)
            ? prose(keyword(left))
            : keyword(left)) +
          (gap ?? (assignment >= 0 ? body.slice(left.length, assignment) : "")) +
          tail;
        if (label !== indent + body)
          f.label = label + line.slice(line.trimEnd().length);
      }
      if (assignment >= 0) declaration = false;
      if (body) last = f;
    }
    out.push(f);
  }
  if (proof && last && options.qed) last.qed = true;
  return out;
}
export const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function html(
  source: string,
  render: (latex: string) => string,
  options: Options = {},
  css = "",
): string {
  const rows = renderRows(source, render, options);
  const encoded = Array.from(new TextEncoder().encode(source), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><title>LeanMathView</title><style>' +
    css +
    "\nbody{max-width:68rem;margin:3rem auto;padding:1rem;color:#20283b;font:18px Georgia,serif}.line{white-space:pre-wrap;min-height:1.25em;line-height:1.8;tab-size:4;break-inside:avoid}.line:hover{background:#edf6f5}.qed{float:right}.katex{font-size:1.06em}</style><main>" +
    rows +
    '</main><script type="application/octet-stream" id="lean-source">' +
    encoded +
    "</script></html>"
  );
}
export function recover(doc: string): string {
  const m = doc.match(
    /<script type="application\/octet-stream" id="lean-source">([0-9a-f]*)<\/script>/,
  );
  if (!m || m[1].length % 2) throw Error("Invalid source payload");
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
    Uint8Array.from(m[1].match(/../g) ?? [], (x) => parseInt(x, 16)),
  );
}

// Consume entire identifiers, including qualified names, before matching atoms.
const identifiers = /[\p{L}\p{M}\p{N}_'.!?]+|∞/gu;
function simpleName(token: string) {
  return own(atoms, token) || /^[A-Za-z](?:[₀-₉]+|')?$/.test(token);
}

export function renderRows(source: string, render: (latex:string)=>string, options:Options={}):string {
  const cache = new Map<string,string>();
  function typeset(tex:string) {
    if (!cache.has(tex)) cache.set(tex, render(tex));
    return cache.get(tex)!;
  }
  return fragments(source, options)
    .map((f) => {
      function inline(value:string) {
        if (!f.names?.size) return escapeHtml(value);
        let result = "", start = 0;
        for (const match of value.matchAll(identifiers)) {
          const token = match[0];
          if (!f.names.has(token)) continue;
          // The article in e.g. "[L is a lattice]" is prose, not variable a.
          if (options.prose && token === "a" && value.slice(0,match.index).endsWith(" is ")) continue;
          const tex = math(token, options.logic);
          if (!tex) continue;
          result += escapeHtml(value.slice(start,match.index)) + typeset(tex);
          start = match.index + token.length;
        }
        return result + escapeHtml(value.slice(start));
      }
      let content: string;
      try {
        content = f.latex
          ? inline(f.before ?? "") + typeset(f.latex) + inline(f.after ?? "")
          : inline(f.label ?? f.source);
      } catch {
        content = escapeHtml(f.source);
      }
      content = content.replace(/\r?\n$/, "");
      if (f.qed) content += ' <span class="qed">□</span>';
      return (
        '<div class="line" data-start="' +
        f.start +
        '" data-end="' +
        f.end +
        '">' +
        content +
        "</div>"
      );
    })
    .join("\n");
}
