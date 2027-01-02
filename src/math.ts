import { resolveUA, semantic, type Context } from "./context.js";
import {
  substitute,
  catalogue,
  format,
  variant,
  type Style,
} from "./catalogue.js";
export type { Style };
const { atoms, operators, calls } = catalogue;
const own = (o: object, k: string) => Object.hasOwn(o, k);
const subs = "₀₁₂₃₄₅₆₇₈₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ";
const plain = "0123456789aehijklmnoprstuvx";
function symbol(t: string): string | undefined {
  if (own(atoms, t)) return atoms[t];
  const match =
    /^([A-Za-z\p{Script=Greek}ℵ])(?:_([A-Za-z0-9]+)|([₀-₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+))?('*)$/u.exec(
      t,
    );
  if (!match) return;
  const [, letter, ascii, unicode, primes] = match;
  const base = atoms[letter] ?? letter;
  const sub =
    ascii ??
    unicode
      ?.split("")
      .map((c) => plain[subs.indexOf(c)])
      .join("");
  return base + (sub ? "_{" + sub + "}" : "") + primes;
}
export function simpleName(t: string) {
  return symbol(t) !== undefined;
}
// Reduce fractions inside other fractions and in superscripts.
const smaller = (x: string) => x.replaceAll("\\frac{", "\\tfrac{");
export function math(
  s: string,
  style: Style = "mixed",
  allowNames = false,
  context?: Context,
): string | undefined {
  const ts: string[] =
    s.match(
      /=>|::|\+\+|\/\/|⁻¹'|''|⁻¹|[\p{L}\p{Nd}₀-₉_]+(?:\.[\p{L}_][\p{L}\p{Nd}_]*)*'*|[^\s]/gu,
    ) ?? [];
  // Suppress scope hints under binders until we can prove shadowing safe.
  if (
    ts.some((t) =>
      ["∀", "∃", "fun", "λ", "∑", "∏", "⨆", "⨅", "⨁", "⨂", "{"].includes(t),
    )
  )
    context = undefined;
  let i = 0;
  function eat(t: string) {
    if (ts[i] !== t) return false;
    i++;
    return true;
  }
  function need(t: string) {
    if (!eat(t)) throw Error();
  }
  function argument() {
    return expr(100);
  }

  const use = (id: string, ...args: string[]) => format(id, args, style);
  // Bare multi-letter names are safe only inside known formula contexts.
  function generic(t: string) {
    return (
      !!t &&
      !/^(then|else|by|with|where|let|in|match|if|fun|do|have|show|ld|rd)$/.test(
        t,
      ) &&
      (allowNames ||
        (i === 1 && operators.has(ts[1])) ||
        /^[A-Z]\w*\./.test(t) ||
        i > 1 ||
        (i === 1 && simpleName(ts[0]))) &&
      /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)*'*$/.test(t)
    );
  }
  function startsArg(t: string) {
    return (
      !!t &&
      (simpleName(t) || generic(t) || /^\d+$/.test(t) || t === "(" || t === "{")
    );
  }
  function apply(name: string, min: number, raw?: string) {
    if (min >= 100) return name;
    const args: string[] = [];
    while (startsArg(ts[i])) args.push(argument());
    const kind = raw && context?.variables.get(raw);
    if (kind === "family" && args.length === 1)
      return semantic("indexed", name, ...args);
    if (kind === "family2" && args.length === 2)
      return semantic("indexed2", name, ...args);
    if (args.length === 1 && args[0] === "()")
      return use("basic.unitApp", name);
    if (
      args.length === 1 &&
      args[0].startsWith("\\left(") &&
      !args[0].includes(",")
    )
      return name + args[0];
    return args.length ? use("node.application", name, args.join(", ")) : name;
  }
  function expr(min = 0): string {
    const startToken = i;
    const t = ts[i++];
    if (!t) throw Error();
    let a: string;
    const call = calls.get(t);
    const ua = resolveUA(t, context);
    if (ua && min < 100) {
      const args = Array.from({ length: ua.arity }, () => argument());
      a = substitute(ua.tex, args);
      if ((ua.precedence ?? 100) < 100) a = "(" + a + ")";
    } else if (t === "ULift" && eat(".") && eat("{")) {
      const level = argument();
      need("}");
      a = use("basic.lift", level, argument());
    } else if (t === "Sigma" && eat("fun")) {
      const x = argument();
      need(":");
      const type = expr();
      if (!eat("=>")) need("↦");
      a = use("basic.sigma", x, type, expr());
    } else if (t === "(" && eat(")")) a = "()";
    else if (t === "(") {
      const parts = [expr()];
      while (eat(",")) parts.push(expr());
      need(")");
      a = apply("\\left(" + parts.join(", ") + "\\right)", min);
    } else if (t === "fun" || (t === "λ" && ts.includes("↦", i))) {
      const groups: string[] = [];
      do {
        const vars: string[] = [];
        const wrapped = eat("(");
        while (ts[i] && simpleName(ts[i])) vars.push(argument());
        if (!vars.length) throw Error();
        const type = eat(":") ? " : " + expr() : "";
        if (wrapped) need(")");
        groups.push(vars.join(", ") + type);
      } while (ts[i] === "(");
      if (!eat("=>")) need("↦");
      a = variant("node.lambda", "grouped", groups.join(", "), expr());
    } else if (t === "-") a = "-" + expr(75);
    else if (t === "⟨") {
      const parts = [expr()];
      while (eat(",")) parts.push(expr());
      need("⟩");
      a =
        parts.length === 2
          ? use("basic.angles", ...parts)
          : "\\langle " + parts.join(", ") + "\\rangle";
    } else if (t === "if") {
      const p = expr();
      need("then");
      const x = expr();
      need("else");
      a = use("basic.ite", p, x, expr());
    } else if (t === "{") {
      if (eat("}")) a = atoms["∅"];
      else {
        const x = expr();
        if (eat(":")) {
          const type = expr(),
            subtype = eat("//");
          if (!subtype) need("|");
          a = use(
            subtype ? "node.subtype" : "node.setBuilder",
            x,
            type,
            expr(),
          );
        } else if (eat("|")) a = "\\{" + x + "\\mid " + expr() + "\\}";
        else a = use("basic.singleton", x);
        need("}");
      }
    } else if (t === "⌊" || t === "⌈") {
      const x = expr();
      need(t === "⌊" ? "⌋" : "⌉");
      eat("₊");
      a = use(t === "⌊" ? "basic.floor" : "basic.ceil", x);
    } else if (
      t === "⨆" ||
      t === "⨅" ||
      ((t === "iSup" || t === "iInf") && ts[i] === "fun")
    ) {
      const lambda = eat("fun");
      const v = argument();
      if (lambda) {
        if (!eat("=>")) need("↦");
      } else need(",");
      a = use(
        t === "⨆" || t === "iSup" ? "node.iSup" : "node.iInf",
        v,
        expr(lambda ? 0 : 66),
      );
    } else if (t === "Finset.sum" || t === "Finset.prod") {
      const set = argument(),
        f = argument();
      let v = "i";
      while (ts.includes(v)) v += "'";
      a = use(
        t === "Finset.sum" ? "node.sum" : "node.product",
        v,
        set,
        f + "(" + v + ")",
      );
    } else if (t === "⨁" || t === "⨂") {
      const ring = t === "⨂" && eat("[") ? expr() : "";
      if (ring) need("]");
      const grouped = eat("(");
      const v = argument(),
        ty = eat(":") ? expr() : "";
      if (grouped) need(")");
      need(",");
      a = variant(
        t === "⨁" ? "node.directSum" : "node.tensorProduct",
        "binder",
        (ring ? ring + ", " : "") + v + (ty ? "\\in " + ty : ""),
        expr(66),
      );
    } else if (t === "¬" || t === "Not") {
      // Collapse only a complete parenthesized comparison.
      // Inspect operator depth before parsing, so a failed match never
      // recursively reparses both sides of a nested negation.
      let depth = 0,
        relation = "";
      if (ts[i] === "(")
        for (let k = i; k < ts.length; k++) {
          const token = ts[k];
          if (token === "(") depth++;
          if (token === ")" && --depth === 0) break;
          if (depth !== 1) continue;
          if (["⟨", "{", "fun", "∀", "∃", "if", "¬", "Not"].includes(token)) {
            relation = "";
            break;
          }
          const prec = operators.get(token)?.precedence;
          if (prec !== undefined && prec <= 50) {
            if (relation || !catalogue.rules.has("neg." + token)) {
              relation = "";
              break;
            }
            relation = token;
          }
        }
      if (relation) {
        need("(");
        const lhs = expr(51);
        need(relation);
        const rhs = expr(51);
        need(")");
        a = use("neg." + relation, lhs, rhs);
      } else a = use("basic.not", expr(t === "Not" ? 100 : 40));
    } else if (t === "∀" || t === "∃" || t === "∑" || t === "∏") {
      const big = t === "∑" || t === "∏";
      const vars: string[] = [];
      while (ts[i] && simpleName(ts[i])) vars.push(expr(100));
      if (!vars.length || (big && vars.length !== 1)) throw Error();
      let binder = vars.join(", ");
      if (ts[i] === ":" || ts[i] === "∈") {
        binder += ts[i++] === ":" ? " : " : " \\in ";
        binder += expr(51);
      }
      if (ts[i++] !== ",") throw Error();
      const node =
        t === "∑"
          ? "sum"
          : t === "∏"
            ? "product"
            : t === "∀"
              ? "forall"
              : "exists";
      a = variant(
        "node." + node,
        !big && style === "english" ? "english" : "binder",
        binder,
        expr(big ? 66 : 0),
      );
    } else if (t === "deriv" && ts[i] && !startsArg(ts[i + 1])) {
      a = "\\operatorname{deriv}(" + argument() + ")";
    } else if (t === "Sigma" || t === "ULift") throw Error();
    else if (call && !(own(atoms, t) && !startsArg(ts[i]))) {
      const args: string[] = [];
      for (const slot of call.order) {
        if (t === "derivWithin" && slot === 3 && !startsArg(ts[i])) break;
        args[slot - 1] = argument();
      }
      a =
        t === "derivWithin" && args.length === 2
          ? "\\operatorname{derivWithin}(" + args.join(",") + ")"
          : use(call.rule.id, ...args);
      if (t === "Fin" && min <= 25 && eat("→")) {
        const start = i,
          body = expr(25);
        a = use(
          "basic.powerType",
          args[0],
          i === start + 1 ? body : "(" + body + ")",
        );
      } else if (call.rule.id.startsWith("op.") || t === "TensorProduct")
        a = "(" + a + ")";
    } else if (/^\d+$/.test(t)) a = t;
    else {
      const name =
        symbol(t) ??
        (generic(t)
          ? use("node.constant", t.replaceAll("_", "\\_"))
          : undefined);
      if (!name) throw Error();
      a = apply(name, min, t);
    }
    while (i < ts.length) {
      if (min <= 95 && eat("⁻¹")) {
        a = use("basic.inverse", a);
        continue;
      }
      if (min <= 90 && (ts[i] === "''" || ts[i] === "⁻¹'")) {
        const pre = ts[i++] === "⁻¹'";
        a = use(pre ? "basic.preimage" : "basic.image", a, expr(91));
        continue;
      }
      const op = ts[i];
      if (op === "." && ["1", "2"].includes(ts[i + 1])) {
        i += 2;
        a = use(ts[i - 1] === "1" ? "basic.fst" : "basic.snd", a);
        continue;
      }
      const rule = operators.get(op);
      if (!rule || rule.precedence! < min) break;
      i++;
      const ring = op === "⊗" && eat("[") ? expr() : "";
      if (ring) need("]");
      const rhsStart = i;
      const b = expr(rule.precedence! + (rule.assoc === "right" ? 0 : 1));
      if (
        (op === "→" || op === "=") &&
        rhsStart === startToken + 2 &&
        i === rhsStart + 1 &&
        context?.variables.get(t) === "prop" &&
        context.variables.get(ts[rhsStart]) === "prop"
      ) {
        a = semantic(op === "→" ? "implies" : "propEq", a, b);
        if (
          op === "=" &&
          (min > 20 || ts[i] === "∧" || ts[i] === "∨" || ts[i] === "→")
        )
          a = "(" + a + ")";
      } else if (ring) a = use("basic.tensor", ring, a, b);
      else
        a = use(
          rule.id,
          op === "/" ? smaller(a) : a,
          op === "/" || op === "^" ? smaller(b) : b,
        );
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
