import { test } from "node:test";
import assert from "node:assert/strict";
import katex from "katex";
import { math, fragments, html, recover } from "../dist/core.js";

const cases = [
  ["Γ₁₂", "\\Gamma_{12}"],
  ["xᵢ", "x_{i}"],
  ["xₘ", "x_{m}"],
  ["A_max", "A_{max}"],
  ["ϖ", "\\varpi"],
  ["-x^2", "-{x}^{2}"],
  ["x⁻¹", "{x}^{-1}"],
  ["Inv.inv x", "{x}^{-1}"],
  ["Nat.floor x", "\\lfloor"],
  ["Nat.ceil x", "\\lceil"],
  ["⌊x⌋₊", "\\lfloor"],
  ["⌈x⌉", "\\lceil"],
  ["min a b", "\\min(a, b)"],
  ["Max.max a b", "\\max(a, b)"],
  ["Nat.succ n", "(n + 1)"],
  ["Fin n", "\\mathbb{N}_{< n}"],
  ["Finset.range n", "[0, n)"],
  ["∅", "\\varnothing"],
  ["{}", "\\varnothing"],
  ["{a}", "\\left\\{a\\right\\}"],
  ["f ∘ g", "\\circ"],
  ["Function.comp f g", "\\circ"],
  ["f x y z", "f(x, y, z)"],
  ["f '' s", "f\\left[s\\right]"],
  ["f ⁻¹' s", "f^{-1}\\left[s\\right]"],
  ["Set.image f s", "f\\left[s\\right]"],
  ["Set.preimage f s", "f^{-1}\\left[s\\right]"],
  ["(a,b,c)", "\\left(a, b, c\\right)"],
  ["A × B", "A \\times B"],
  ["Prod.mk a b", "(a, b)"],
  ["fun (x : ℝ) => x^2", "\\mapsto"],
  ["fun x y ↦ x + y", "(x, y) \\mapsto"],
  ["x/(a/b)", "\\tfrac"],
  ["x^(a/b)", "\\tfrac"],
  ["⨁ i : ι, M i", "\\bigoplus_{i\\in \\iota} M(i)"],
  ["DirectSum ι M", "\\bigoplus"],
  ["M ⊗[R] N", "M \\otimes_{R} N"],
  ["TensorProduct R M N", "\\otimes_{R}"],
  ["⨂[R] i, M i", "\\bigotimes_{R, i} M(i)"],
  ["PiTensorProduct R M", "\\bigotimes_{R}"],
];
for (const name of ["sin", "cos", "tan", "arcsin", "arccos", "arctan"])
  cases.push(["Real." + name + " x", "\\" + name]);
for (const ns of ["Set", "Finset"])
  for (const [kind, expected] of Object.entries({
    cc: "[a, b]",
    co: "[a, b)",
    oc: "(a, b]",
    oo: "(a, b)",
    ic: "(-\\infty, a]",
    io: "(-\\infty, a)",
    ci: "[a, \\infty)",
    oi: "(a, \\infty)",
  }))
    cases.push([
      ns + ".I" + kind + (kind.includes("i") ? " a" : " a b"),
      expected,
    ]);

for (const [input, expected] of cases)
  test(input, () => {
    const tex = math(input);
    assert.ok(tex?.includes(expected), tex ?? "no translation");
    assert.equal(fragments(input)[0].latex, tex);
    katex.renderToString(tex, { throwOnError: true, trust: false });
  });
test("incomplete and unsupported forms stay literal", () => {
  for (const s of [
    "Set.Icc a",
    "fun x =>",
    "(x,",
    "{x,y}",
    "M ⊗[R",
    "Nat.succ",
    "f ∘",
  ])
    assert.equal(math(s), undefined, s);
});
test("mixed document round trip", () => {
  const s = cases.map(([input]) => input).join("\r\n");
  assert.equal(recover(html(s, (x) => katex.renderToString(x))), s);
});
test("separate typed binders and nested grouping", () => {
  assert.equal(
    math("fun (x : α) (y : β) => f x y"),
    "(x : \\alpha, y : \\beta) \\mapsto f(x, y)",
  );
  assert.notEqual(math("f (x, y)"), math("f x y"));
  assert.notEqual(math("(-x)^2"), math("-x^2"));
  assert.notEqual(math("f (x / y)"), math("f x / y"));
});
