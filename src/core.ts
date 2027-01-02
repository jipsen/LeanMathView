import { Scopes } from "./context.js";
import { keywords, classes } from "./notation.js";

export interface Options {
  logic?: Style;
  prose?: boolean;
  qed?: boolean;
  keywords?: "lean" | "math";
}
export interface Fragment {
  line: number;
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
import { math, simpleName, type Style } from "./math.js";
export { math, type Style };
export function fragments(source: string, options: Options = {}): Fragment[] {
  const scopes = new Scopes();
  let lineNumber = 0;
  // Only join declaration conclusions ending at a visible assignment.
  let pending: { first: number; prefix: string; parts: string[] } | undefined;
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
      line: lineNumber++,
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
    if (!safe) pending = undefined;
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
      const ctx = scopes.visit(body, named, declaration, split);
      let candidate = left.slice(split).trim();
      // A visual line break inside the same source row preserves editor offsets.
      const gap =
        isProof && mathMode ? (left ? "\n" : "") + proofIndent : undefined;
      const prefix = prose(keyword(left.slice(0, split)));
      // Let the expression parser decide. A second token allowlist here
      // would silently exclude new notations from standalone lines.
      let latex = math(
        candidate,
        options.logic,
        split > 0 || (declaration && !named),
        ctx,
      );
      let before = indent + prefix + (prefix ? " " : "");
      if (!declaration || named || split || !body) pending = undefined;
      if (
        declaration &&
        candidate &&
        (split || !named) &&
        !pending &&
        assignment < 0 &&
        !/^[({\[].*:.+[)}\]]$/.test(candidate)
      ) {
        pending = { first: out.length, prefix: before, parts: [] };
      }
      if (pending) {
        if (candidate) pending.parts.push(candidate);
        if (pending.parts.length > 16) pending = undefined;
        else if (assignment >= 0) {
          if (pending.parts.length > 1) {
            const combined = pending.parts.join(" ");
            const joined = math(combined, options.logic, true, ctx);
            if (joined) {
              const first = out[pending.first];
              f.start = first.start;
              f.line = first.line;
              f.source = source.slice(f.start, f.end);
              out.length = pending.first;
              before = pending.prefix;
              candidate = combined;
              latex = joined;
            }
          }
          pending = undefined;
        }
      }
      if (latex) {
        f.before = before;
        f.latex = latex;
        f.after = tail
          ? (gap !== undefined && !left ? "\n" + gap : (gap ?? " ")) + tail
          : "";
        for (const token of candidate.match(identifiers) ?? []) {
          if (simpleName(token)) names?.add(token);
        }
      }
      if (!f.latex) {
        const label =
          (!left && gap !== undefined ? "" : indent) +
          (declaration || /^variable\b/.test(body)
            ? prose(keyword(left))
            : keyword(left)) +
          (gap ??
            (assignment >= 0 ? body.slice(left.length, assignment) : "")) +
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
export function renderRows(
  source: string,
  render: (latex: string) => string,
  options: Options = {},
): string {
  const cache = new Map<string, string>();
  function typeset(tex: string) {
    if (!cache.has(tex)) cache.set(tex, render(tex));
    return cache.get(tex)!;
  }
  return fragments(source, options)
    .map((f) => {
      function inline(value: string) {
        if (!f.names?.size) return escapeHtml(value);
        let result = "",
          start = 0;
        for (const match of value.matchAll(identifiers)) {
          const token = match[0];
          if (!f.names.has(token)) continue;
          // The article in e.g. "[L is a lattice]" is prose, not variable a.
          if (
            options.prose &&
            token === "a" &&
            value.slice(0, match.index).endsWith(" is ")
          )
            continue;
          const tex = math(token, options.logic);
          if (!tex) continue;
          result += escapeHtml(value.slice(start, match.index)) + typeset(tex);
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
        '<div class="line" data-count="' +
        f.source.trimEnd().split("\n").length +
        '" data-line="' +
        f.line +
        '" data-start="' +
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
