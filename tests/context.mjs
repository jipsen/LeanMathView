import test from "node:test";
import assert from "node:assert/strict";
import katex from "katex";
import { fragments, renderRows, html, recover } from "../dist/core.js";
import { math } from "../dist/math.js";
import { uaRules } from "../dist/context.js";
const formulas = (s) =>
  fragments(s)
    .map((f) => f.latex)
    .filter(Boolean);
const render = (tex) =>
  katex.renderToString(tex, { throwOnError: true, trust: false });
test("section variables, shadowing and end", () => {
  const rows = formulas(
    "section\nvariable (P Q : Prop)\nexample : P → Q := by\nexample (P Q : Type) : P → Q := by\nexample : P = Q := by\nend\nexample : P → Q := by",
  );
  assert.deepEqual(rows, [
    "P\\Rightarrow Q",
    math("P → Q"),
    "P\\Leftrightarrow Q",
    math("P → Q"),
  ]);
});
test("families need explicit binders and exact arity", () => {
  assert.deepEqual(
    formulas(
      "example (A : I → Type) : A i := by\nexample (A : I → J → Set X) : A i j := by\nexample : A i := by",
    ),
    ["{A}_{i}", "{A}_{i,j}", math("A i")],
  );
});
test("joined formula tracks all source lines and recovers CRLF", () => {
  const s = "example (P Q : Prop) : P →\r\n    Q := by\r\n  sorry\r\n";
  const fs = fragments(s);
  assert.equal(fs[0].latex, "P\\Rightarrow Q");
  assert.equal(fs[0].after, "\nProof.");
  assert.equal(fs[1].line, 2);
  for (const f of fs) assert.equal(f.source, s.slice(f.start, f.end));
  assert.match(renderRows(s, render), /data-count="2" data-line="0"/);
  assert.equal(recover(html(s, render)), s);
});
test("comments and blank lines break joining", () => {
  for (const sep of ["-- keep", "\n", "/- keep -/"])
    assert.ok(
      fragments("example : P →\n" + sep + "\n    Q := by").every(
        (f) => !f.source.trim().includes("\n"),
      ),
    );
});
test("open is local and a binder hides a vocabulary name", () => {
  const t = math("UniversalAlgebra.Term S X", "mixed", true);
  assert.equal(t, "\\mathrm{Tm}_{S}(X)");
  const rows = formulas(
    "section\nopen UniversalAlgebra\nexample : Term S X := by\nexample (Term : I → J → K) : Term S X := by\nend\nexample : Term S X := by",
  );
  assert.equal(rows[0], t);
  assert.notEqual(rows[1], t);
  assert.equal(rows[1], rows[2]);
});
test("every selected vocabulary application uses its layout and renders", () => {
  assert.ok(uaRules.size >= 465);
  for (const [name, r] of uaRules) {
    const args = Array.from({ length: r.arity }, (_, i) => String(i + 1));
    const tex = math([name, ...args].join(" "), "mixed", true);
    assert.equal(
      tex,
      (r.precedence < 100 ? "(" + r.tex + ")" : r.tex).replace(
        /#(\d+)/g,
        (_, i) => args[i - 1],
      ),
      name,
    );
    render(tex);
  }
});
test("Mathlib layouts preserve arguments", () => {
  for (const [s, tex] of [
    ["derivWithin f s x", "\\mathrm{D}_{s}f(x)"],
    ["ContinuousOn f s", "\\operatorname{ContinuousOn}(f,s)"],
    ["Set.sUnion S", "\\bigcup S"],
    ["Subgroup.center G", "Z(G)"],
  ])
    assert.equal(math(s), tex);
});
test("derivWithin as a function", () =>
  assert.equal(
    math("derivWithin f univ = deriv f", "mixed", true)?.startsWith(
      "\\operatorname{derivWithin}(",
    ),
    true,
  ));
