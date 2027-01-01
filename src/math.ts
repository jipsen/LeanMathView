import { operators, atoms, functions } from "./notation.js";
export type Style = "mixed" | "symbolic" | "english";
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
export function math(s: string, style: Style = "mixed"): string | undefined {
  const ts: string[] =
    s.match(/=>|⁻¹'|''|⁻¹|[\p{L}\p{Nd}₀-₉_]+(?:\.[\p{L}_]+)*'*|[^\s]/gu) ?? [];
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
  function startsArg(t: string) {
    return !!t && (simpleName(t) || /^\d+$/.test(t) || t === "(" || t === "{");
  }
  function expr(min = 0): string {
    const t = ts[i++];
    if (!t) throw Error();
    let a: string;
    const interval = /^(?:Set|Finset)\.I(cc|co|oc|oo|ic|io|ci|oi)$/.exec(t);
    if (t === "(" && eat(")")) a = "()";
    else if (t === "(") {
      const parts = [expr()];
      while (eat(",")) parts.push(expr());
      need(")");
      a = "\\left(" + parts.join(", ") + "\\right)";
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
      a = "(" + groups.join(", ") + ") \\mapsto " + expr();
    } else if (t === "-") a = "-" + expr(75);
    else if (t === "{") {
      if (eat("}")) a = "\\varnothing";
      else {
        a = "\\left\\{" + expr() + "\\right\\}";
        need("}");
      }
    } else if (interval) {
      const [l, r] = interval[1];
      const lo = l === "i" ? "-\\infty" : argument();
      const hi = r === "i" ? "\\infty" : argument();
      a = (l === "c" ? "[" : "(") + lo + ", " + hi + (r === "c" ? "]" : ")");
    } else if (["Nat.floor", "Nat.ceil", "⌊", "⌈"].includes(t)) {
      const floor = t === "Nat.floor" || t === "⌊";
      const x = t.length === 1 ? expr() : argument();
      if (t.length === 1) {
        need(floor ? "⌋" : "⌉");
        eat("₊");
      }
      a = floor
        ? "\\left\\lfloor " + x + "\\right\\rfloor"
        : "\\left\\lceil " + x + "\\right\\rceil";
    } else if (["min", "max", "Min.min", "Max.max"].includes(t)) {
      a = "\\" + t.slice(-3) + "(" + argument() + ", " + argument() + ")";
    } else if (t === "Nat.succ") a = "(" + argument() + " + 1)";
    else if (t === "Inv.inv") a = "{" + argument() + "}^{-1}";
    else if (t === "Singleton.singleton")
      a = "\\left\\{" + argument() + "\\right\\}";
    else if (t === "Prod" || t === "Prod.mk") {
      const x = argument(),
        y = argument();
      a =
        t === "Prod"
          ? "(" + x + " \\times " + y + ")"
          : "(" + x + ", " + y + ")";
    } else if (t === "Fin") a = "\\mathbb{N}_{< " + argument() + "}";
    else if (t === "Set.image" || t === "Set.preimage") {
      a =
        argument() +
        (t === "Set.preimage" ? "^{-1}" : "") +
        "\\left[" +
        argument() +
        "\\right]";
    } else if (t === "Function.comp")
      a = "(" + argument() + " \\circ " + argument() + ")";
    else if (t === "TensorProduct") {
      const ring = argument();
      a = "(" + argument() + " \\otimes_{" + ring + "} " + argument() + ")";
    } else if (t === "DirectSum" || t === "PiTensorProduct") {
      const index = argument(),
        family = argument();
      a =
        (t === "DirectSum" ? "\\bigoplus" : "\\bigotimes") +
        "_{" +
        index +
        "} " +
        family;
    } else if (t === "⨁" || t === "⨂") {
      const ring = t === "⨂" && eat("[") ? expr() : "";
      if (ring) need("]");
      const grouped = eat("(");
      const v = argument(),
        ty = eat(":") ? expr() : "";
      if (grouped) need(")");
      need(",");
      a =
        (t === "⨁" ? "\\bigoplus" : "\\bigotimes") +
        "_{" +
        (ring ? ring + ", " : "") +
        v +
        (ty ? "\\in " + ty : "") +
        "} " +
        expr(66);
    } else if (t === "¬")
      a = (style === "symbolic" ? "\\neg " : "\\text{not }") + expr(40);
    else if (t === "∀" || t === "∃" || t === "∑" || t === "∏") {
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
    else if (t === "Finset.range") a = "[0, " + argument() + ")";
    else if (/^\d+$/.test(t)) a = t;
    else {
      const name = symbol(t);
      if (!name) throw Error();
      a = name;
      if (min < 100) {
        const args: string[] = [];
        while (startsArg(ts[i])) args.push(argument());
        if (
          args.length === 1 &&
          args[0].startsWith("\\left(") &&
          !args[0].includes(",")
        )
          a += args[0];
        else if (args.length) a += "(" + args.join(", ") + ")";
      }
    }
    while (i < ts.length) {
      if (min <= 95 && eat("⁻¹")) {
        a = "{" + a + "}^{-1}";
        continue;
      }
      if (min <= 90 && (ts[i] === "''" || ts[i] === "⁻¹'")) {
        const pre = ts[i++] === "⁻¹'";
        a += (pre ? "^{-1}" : "") + "\\left[" + expr(91) + "\\right]";
        continue;
      }
      const op = ts[i];
      if (!own(operators, op)) break;
      const [p, tex] = operators[op];
      if (p < min) break;
      i++;
      const ring = op === "⊗" && eat("[") ? expr() : "";
      if (ring) need("]");
      const b = expr(p + (["∘", "×", "^", "→", "∧", "∨"].includes(op) ? 0 : 1));
      if (ring) a += " \\otimes_{" + ring + "} " + b;
      else if (op === "/") a = "\\frac{" + smaller(a) + "}{" + smaller(b) + "}";
      else if (op === "^") a = "{" + a + "}^{" + smaller(b) + "}";
      else {
        const w: Record<string, string> = { "∧": "and", "∨": "or", "↔": "iff" };
        a +=
          " " +
          (style !== "symbolic" &&
          (op !== "↔" || style === "english") &&
          own(w, op)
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
