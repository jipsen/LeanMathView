import { catalogue, substitute, type Rule } from "./catalogue.js";

type Kind = "prop" | "family" | "family2" | "ordinary";
export interface Context {
  variables: Map<string, Kind>;
  namespaces: Set<string>;
}
const empty = (): Context => ({ variables: new Map(), namespaces: new Set() });
function copy(c: Context): Context {
  return { variables: new Map(c.variables), namespaces: new Set(c.namespaces) };
}

// A lexical hint, never a Lean type inference result. Record other binders
// too, so that a local ordinary variable shadows a name in an outer scope.
function bind(c: Context, s: string) {
  for (const m of s.matchAll(
    /[({]\s*([\p{L}\p{N}_' ]+)\s*:\s*([^(){}]+)[)}]/gu,
  )) {
    const type = m[2].trim();
    const parts = type.split("→").map((t) => t.trim());
    const indexed =
      /^(Type(?:\s+\w+)?|Set\s+[\p{L}_]+|Finset\s+[\p{L}_]+)$/u.test(
        parts.at(-1)!,
      );
    const kind =
      type === "Prop"
        ? "prop"
        : indexed && parts.length === 2
          ? "family"
          : indexed && parts.length === 3
            ? "family2"
            : "ordinary";
    for (const name of m[1].trim().split(/\s+/)) c.variables.set(name, kind);
  }
}
export class Scopes {
  private scope = empty();
  private stack: Context[] = [];
  private local = empty();
  visit(body: string, named: boolean, header: boolean, split: number) {
    if (/^(?:section|namespace)\b/.test(body)) {
      this.stack.push(this.scope);
      this.scope = copy(this.scope);
    } else if (/^end\b/.test(body)) this.scope = this.stack.pop() ?? empty();
    else if (/^open\s+[\w. ]+$/.test(body) && !/\b(in|scoped)\b/.test(body)) {
      for (const ns of body.split(/\s+/).slice(1))
        if (/^UniversalAlgebra(?:\.|$)/.test(ns)) this.scope.namespaces.add(ns);
    } else if (/^variable\s/.test(body)) bind(this.scope, body);
    if (named) this.local = copy(this.scope);
    if (header) bind(this.local, split ? body.slice(0, split) : body);
    // A tactic can introduce a new local with the same spelling.
    return header ? this.local : undefined;
  }
}

// Activate only full, explicit patterns. Reject overloads and patterns that
// need hidden carriers, projections, structure indices or erased arguments.
const entries = new Map<string, Rule | null>();
for (const r of catalogue.rules.values()) {
  if (
    r.pack !== "universalAlgebra" ||
    r.requires !== "adapter" ||
    !r.pattern ||
    r.extra ||
    r.on ||
    r.variants?.indexed ||
    !r.arity
  )
    continue;
  const [head, ...slots] = r.pattern.split(/\s+/);
  if (
    !head.startsWith("UniversalAlgebra.") ||
    slots.length !== r.arity ||
    !slots.every(
      (v, i) =>
        /^[\p{L}][\p{L}\p{N}_']*$/u.test(v) && r.tex.includes("#" + (i + 1)),
    )
  )
    continue;
  entries.set(head, entries.has(head) ? null : r);
}
export const uaRules = new Map(
  [...entries].filter((pair): pair is [string, Rule] => !!pair[1]),
);
export function resolveUA(name: string, ctx?: Context) {
  if (ctx?.variables.has(name)) return;
  if (name.startsWith("UniversalAlgebra.")) return uaRules.get(name);
  let match: Rule | undefined;
  for (const ns of ctx?.namespaces ?? []) {
    const row = uaRules.get(ns + "." + name);
    if (row) {
      if (match) return;
      match = row;
    }
  }
  return match;
}
export function semantic(key: string, ...args: string[]) {
  const rule = catalogue.rules.get("semantic." + key);
  if (!rule || rule.requires !== "types" || rule.arity !== args.length)
    throw Error("Bad semantic layout");
  return substitute(rule.tex, args);
}
