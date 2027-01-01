import test from "node:test";
import assert from "node:assert/strict";
import {
  catalogue,
  compileCatalogue,
  format,
  substitute,
} from "../dist/catalogue.js";
import { math, fragments, html, recover } from "../dist/core.js";
import katex from "katex";

test("Catalogue and all template variants parse as KaTeX", () => {
  const all = [...catalogue.rules.values()];
  assert.equal(all.filter((r) => r.macro).length, 667);
  assert.deepEqual(
    new Set(all.map((r) => r.pack)),
    new Set(["core", "mathlib", "universalAlgebra"]),
  );
  for (const r of all) {
    for (const t of [
      r.tex,
      ...Object.values(r.variants ?? {}),
      ...Object.values(r.styles ?? {}),
    ]) {
      const sample = t.replace(/#(\d+)/g, "{x_{$1}}");
      assert.doesNotThrow(
        () =>
          katex.renderToString(sample, { trust: false, throwOnError: true }),
        r.id,
      );
    }
  }
});
test("No accidental semantic or vocabulary fallbacks", () => {
  for (const id of ["lattice.ld", "lattice.rd"]) {
    assert.equal(catalogue.rules.get(id).pack, "core");
    assert.throws(() => format(id, ["a", "b"]));
  }
  assert.equal(math("ld a b"), undefined);
  assert.equal(math("rd a b"), undefined);
  assert.throws(() => format("voc.clH", ["K"]));
  assert.equal(math("P → Q"), "P \\to Q");
  assert.equal(math("P = Q"), "P = Q");
});
test("Stable IDs and explicit slots", () => {
  const sample = { ...catalogue.rules.get("op.∈") };
  const load = (...rules) => compileCatalogue({ version: "0.2.0", rules });
  assert.throws(() => load(sample, sample));
  for (const patch of [
    { tex: "#0" },
    { tex: "#3" },
    { forms: ["a #1 #1"] },
    { pack: "lattice" },
    { requires: "eval" },
  ])
    assert.throws(() => load({ ...sample, ...patch }));
  assert.equal(substitute("#2 #1", ["x", "#1"]), "#1 x");
  assert.equal(math("Membership.mem S x"), "(x \\in S)");
});
const samples = [
  ["List.length xs", "|"],
  ["Setoid A", "\\mathrm{Eq}"],
  ["Prod.fst x", "\\pi"],
  ["x.2", "\\pi"],
  ["Fin n → A", "{A}^{n}"],
  ["f ()", "f()"],
  ["Fin.succ i", "i + 1"],
  ["Nat", "\\mathbb{N}"],
  ["Nonempty X", "\\ne"],
  ["x :: xs", "::"],
  ["xs ++ ys", "\\Vert"],
  ["n ∣ m", "\\mid"],
  ["Matrix.transpose M", "\\mathsf{T}"],
  ["LinearMap.range f", "im"],
  ["Nat.lcm m n", "lcm"],
  ["Subgroup.closure (Set.image f S) ≤ H", "\\langle"],
  ["if p then a else b", "\\text{if }"],
  ["⟨x,y⟩", "\\langle"],
  ["{x : A // P x}", "\\mid"],
  ["{x : A | P x}", "\\mid"],
  ["⨅ i, L i", "\\bigwedge"],
  ["iSup fun i => L i", "\\bigvee"],
  ["Finset.sum s f", "\\sum"],
  ["ULift.{u} L", "ULift"],
  ["(f ∘ g) x", "\\circ"],
  ["¬ (a ≤ b) ∧ Q", "\\nleq"],
  ["¬ (x ∈ S)", "\\notin"],
  ["¬ (P ∧ Q)", "\\text{not }"],
  ["Sigma fun i : α => B i", "\\times"],
  ["OrderDual L", "\\partial"],
];
for (const [input, expected] of samples)
  test(input, () => {
    const tex = math(input);
    assert.ok(tex?.includes(expected), tex ?? "unrecognized");
    katex.renderToString(tex, { throwOnError: true });
  });
test("Named functions only in supported contexts", () => {
  const src =
    "theorem t (xs : List Nat) : length xs = List.length xs := by\n  intro xs\n";
  assert.match(fragments(src)[0].latex, /operatorname\{length\}/);
  assert.equal(fragments(src)[1].latex, undefined);
  assert.equal(recover(html(src, (t) => katex.renderToString(t))), src);
});
