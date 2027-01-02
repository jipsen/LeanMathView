import { readFileSync } from "node:fs";
export type Style = "mixed" | "symbolic" | "english";
export interface Rule {
  pattern?: string;
  extra?: string;
  on?: string;
  id: string;
  pack: string;
  requires: "syntax" | "types" | "adapter";
  forms: string[];
  arity: number;
  tex: string;
  styles?: Partial<Record<Style, string>>;
  variants?: Record<string, string>;
  precedence?: number;
  assoc?: "left" | "right" | "none";
}
type Call = { rule: Rule; order: number[] };
export function substitute(template: string, args: string[]): string {
  return template.replace(/#(\d+)/g, (_, n) => {
    const value = args[Number(n) - 1];
    if (value === undefined) throw Error("Missing template argument " + n);
    return value;
  });
}
export function compileCatalogue(input: unknown) {
  const data = input as { version: string; rules: Rule[] };
  if (data?.version !== "0.2.0" || !Array.isArray(data.rules))
    throw Error("Unsupported LeanNotation catalogue");
  const rules = new Map<string, Rule>(),
    operators = new Map<string, Rule>(),
    calls = new Map<string, Call>();
  const atoms: Record<string, string> = Object.create(null);
  function put<T>(map: Map<string, T>, name: string, value: T) {
    if (map.has(name)) throw Error("Duplicate notation: " + name);
    map.set(name, value);
  }
  for (const r of data.rules) {
    const fail = () => {
      throw Error("Invalid notation: " + r?.id);
    };
    if (
      !r ||
      typeof r.id !== "string" ||
      !r.id ||
      !Array.isArray(r.forms) ||
      !r.forms.length ||
      !Number.isInteger(r.arity) ||
      r.arity < 0 ||
      !["syntax", "adapter", "types"].includes(r.requires) ||
      !["core", "mathlib", "universalAlgebra"].includes(r.pack)
    )
      fail();
    put(rules, r.id, r);
    for (const template of [
      r.tex,
      ...Object.values(r.styles ?? {}),
      ...Object.values(r.variants ?? {}),
    ]) {
      if (typeof template !== "string" || !template) fail();
      for (const [, slot] of template.matchAll(/#(\d+)/g))
        if (+slot > r.arity || (+slot === 0 && r.requires === "syntax")) fail();
    }
    for (const form of r.forms) {
      if (typeof form !== "string" || !form) fail();
      if (r.requires !== "syntax" || r.pack === "universalAlgebra") continue;
      const slots = Array.from(form.matchAll(/#(\d+)/g), (m) => Number(m[1]));
      if (
        slots.length !== r.arity ||
        new Set(slots).size !== r.arity ||
        slots.some((i) => i < 1 || i > r.arity)
      )
        fail();
      if (!r.arity) {
        if (Object.hasOwn(atoms, form)) fail();
        atoms[form] = r.tex;
      } else if (r.id.startsWith("op.") && form.startsWith("#1 ")) {
        if (!Number.isInteger(r.precedence) || !r.assoc) fail();
        put(operators, form.split(" ")[1], r);
      } else if (/^[\p{L}_][\p{L}._0-9]*(?: #\d+)+$/u.test(form)) {
        put(calls, form.split(" ")[0], { rule: r, order: slots });
      }
    }
  }
  return { rules, atoms, operators, calls };
}
export const catalogue = compileCatalogue(
  JSON.parse(
    readFileSync(
      new URL("../notation/LeanNotation.json", import.meta.url),
      "utf8",
    ),
  ),
);
export function format(id: string, args: string[], style: Style = "mixed") {
  const r = catalogue.rules.get(id);
  if (
    !r ||
    r.requires === "types" ||
    r.pack === "universalAlgebra" ||
    args.length !== r.arity
  )
    throw Error("Unsupported rule " + id);
  return substitute(r.styles?.[style] ?? r.tex, args);
}

// Structural matchers in math.ts own the binding and repetition logic.
export function variant(id: string, name: string, ...args: string[]) {
  const r = catalogue.rules.get(id),
    template = r?.variants?.[name];
  if (!template || r?.requires !== "adapter" || r.pack === "universalAlgebra")
    throw Error("Unsupported layout: " + id);
  return substitute(template, args);
}
