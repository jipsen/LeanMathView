import { test } from "node:test";
import assert from "node:assert/strict";
import { math, fragments, html, recover } from "../dist/core.js";
import katex from "katex";
test("fraction and power", () =>
  assert.equal(math("x^2 / y"), "\\frac{{x}^{2}}{y}"));
test("mixed vs lattice", () => {
  assert.match(math("a ≤ b ⊓ c ↔ a ≤ b ∧ a ≤ c"), /text\{and\}/);
  assert.match(math("a ⊓ b"), /wedge/);
});
test("symbolic", () => assert.match(math("a ∧ b", "symbolic"), /\\land/));
test("English quantifier", () =>
  assert.match(math("∀ x, x = x", "english"), /for all/));
test("fallback", () => assert.equal(math("mystery x"), undefined));
test("comments", () =>
  assert.equal(fragments("/-\n theorem x\n-/\n")[1].label, undefined));
test("keywords", () => {
  assert.equal(fragments("  intro h\n")[0].label, "  Introduce h\n");
  assert.equal(
    fragments("  intro h\n", { keywords: "lean" })[0].label,
    undefined,
  );
});
test("round trip", () => {
  for (const s of [
    "",
    "\uFEFFα\r\n-- </script>\n",
    "theorem x : True := by\n  trivial",
  ])
    assert.equal(recover(html(s, (x) => x)), s);
});
test("source ranges", () => {
  const s = "α\n  x^2 = y\n";
  assert.equal(
    fragments(s)
      .map((f) => s.slice(f.start, f.end))
      .join(""),
    s,
  );
});
test("KaTeX integration", () =>
  assert.match(
    html("x^2 / y = z\n", (x) =>
      katex.renderToString(x, { throwOnError: true }),
    ),
    /class="katex"/,
  ));
test("HTML escaping", () =>
  assert.match(
    html("-- <script>alert(1)</script>", (x) => x),
    /&lt;script&gt;/,
  ));
test("inline declaration", () => {
  const [f] = fragments("lemma ok [Group G] (x : G) : x = x := by rfl", {
    prose: true,
    qed: true,
  });
  assert.equal(f.before, "Lemma ok [G is a group] (x : G) : ");
  assert.equal(f.after, "\nProof. rfl");
  assert.equal(f.latex, "x = x");
  assert.ok(f.qed);
});
test("definition is not a proof", () =>
  assert.doesNotMatch(
    html("def x : ℕ := by exact 1", (x) => x),
    /Proof/,
  ));
test("multiline proof", () => {
  const rows = fragments("theorem t :\n  P ∧ Q := by\n  · intro h\n\nend X", {
    qed: true,
  });
  assert.equal(rows[1].after, "\nProof.");
  assert.equal(rows[2].label, "  · Introduce h\n");
  assert.ok(rows[2].qed);
  assert.ok(!rows[4].qed);
});
test("unsupported syntax and nested comments", () => {
  for (const f of fragments(
    "/- /- x -/\nlemma a : x = y := by\n-/\ncustom   x:=42",
  )) {
    assert.equal(f.label, undefined);
    assert.equal(f.latex, undefined);
  }
});
test("renderer error restores whole line", () =>
  assert.match(
    html("lemma a : x = y := by", () => {
      throw Error();
    }),
    /lemma a : x = y := by/,
  ));
test("suffix escaped", () =>
  assert.match(
    html("lemma a : x = y := <img>", (x) => x),
    /&lt;img&gt;/,
  ));
for (const [s, pattern] of [
  ["∀ x y : α, x ≤ y ∨ y ≤ x", /forall x, y/],
  ["P x ∧ Q x", /P\(x\)/],
  ["∑ i ∈ Finset.range n, i^2", /\\sum/],
  ["∏ i ∈ s, f i", /\\prod/],
  ["deriv f x = f'", /operatorname/],
  ["Nat.choose n k", /binom/],
  ["Real.sqrt (x^2 + y^2)", /sqrt/],
  ["h₁ = h₂", /_\{1\}/],
])
  test(s, () => {
    const tex = math(s);
    assert.match(tex, pattern);
    katex.renderToString(tex, { throwOnError: true });
  });

test("preview keeps one row per line and escapes source", async () => {
  const {renderRows} = await import("../dist/core.js");
  const rows = renderRows("theorem t : x^2 = y := by\n\n  -- <script>\n", x=>katex.renderToString(x));
  assert.equal(rows.match(/class="line"/g).length,3);
  assert.match(rows,/class="katex"/);
  assert.match(rows,/&lt;script&gt;/);
  assert.doesNotMatch(rows,/<script/);
});

test("mixed equivalence and English iff",()=>{
  assert.match(math("P ↔ Q"),/\\iff/);
  assert.match(math("P ↔ Q","english"),/text\{iff\}/);
});
test("unnamed lemma and visual proof break retain source row",async()=>{
  const {renderRows}=await import("../dist/core.js");
  const s="example (x : ℝ) : x = x := by rfl";
  const rows=renderRows(s,x=>"["+x+"]");
  assert.match(rows,/Lemma \(\[x\] : ℝ\) : \[x = x\]\nProof\. rfl/);
  assert.equal(rows.match(/class="line"/g).length,1);
  assert.match(renderRows(s,x=>x,{keywords:"lean"}),/example .*:= by rfl/);
});
test("consistent atoms without replacing parts of names or comments",async()=>{
  const {renderRows}=await import("../dist/core.js");
  const s="lemma test (x h₁ : ℝ) :\n    h₁ = x := by\n  exact foo_x x h₁ A.x\n  -- x\nlemma next : True := by\n  exact x";
  const rows=renderRows(s,x=>"["+x+"]");
  assert.match(rows,/test \(\[x\] \[h_\{1\}\]/);
  assert.match(rows,/By foo_x \[x\] \[h_\{1\}\] A.x/);
  assert.match(rows,/-- x/);
  assert.match(rows,/By x</);
  assert.equal(recover(html(s,x=>x)),s);
});
test("proof line on unparsed conclusions and separate by lines",()=>{
  assert.equal(fragments("example : Unknown % x := by simp")[0].label,"Lemma : Unknown % x\nProof. simp");
  assert.equal(fragments("lemma t : P\n    := by")[1].label,"Proof.");
});
