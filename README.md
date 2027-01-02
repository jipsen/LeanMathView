# LeanMathView

Read Lean 4 proofs as mathematics in a printable, offline HTML page. This v0.5.0 development version runs locally with Node 22 and KaTeX. Lean and Mathlib are optional.

## VS Code live preview

Download the LeanMathView-VSIX artifact from a successful GitHub Actions run and unzip it. In VS Code 1.96 or later, run **Extensions: Install from VSIX…** and select LeanMathView.vsix. No terminal or separate Node installation is needed for the installed extension.

Open a .lean file and run **LeanMathView: Open Mathematical Preview** from the Command Palette. The preview follows the active Lean editor and updates after 150 ms of idle time, including unsaved edits. Scroll in the source to move the preview. Click a preview line to jump back to that source line. The mapping is line-level. Select text in the preview to copy it without navigating.

Search Settings for LeanMathView to change logic, proof keywords, typeclass prose or proof-ending squares. Defaults are mixed logic, mathematical keywords and both optional features off. The extension runs locally and uses the same renderer as the CLI. It redraws the entire document on edits, so large files may update more slowly.

To build the installer from a clean checkout, run `npm ci`, `npm test` and `npx --yes @vscode/vsce@3.6.0 package -o LeanMathView.vsix`.

## Try the command line

```sh
npm ci
npm test
node dist/cli.js render Example.lean example.html mixed math --prose --qed
node dist/cli.js recover example.html recovered.lean
cmp Example.lean recovered.lean
```

Open example.html in a browser. Use Print to save a PDF. Choose a fresh output path since the CLI replaces existing output. HTML includes the full original source, even comments. Recovery extracts that source and ignores presentation edits.

## Reading styles

After the output filename, choose the logical style and then the proof keyword style.

- `mixed math` is the default. For example, `a ≤ b ⊓ c ↔ a ≤ b ∧ a ≤ c` displays as **a ≤ b ∧ c ⇔ a ≤ b and a ≤ c**.
In mathematical keyword mode, Lean’s `example` appears as **Lemma** without a name. **Proof.** begins a new visual line. Simple symbols from recognized formulas are typeset in the same declaration’s binders and proof steps. Matching is lexical and skips qualified identifiers and lines with comments or strings.
- `symbolic lean` keeps the logical symbols and Lean keywords.
- `english math` also spells out quantifiers.
- Append `--prose` to display simple assumptions such as [L is a lattice].
- Append `--qed` for optional squares at inferred proof boundaries. These are typographic marks and do not indicate successful verification.

## Mathematical notation in v0.5.0

The CLI and extension share [LeanNotation.json](notation/LeanNotation.json). The [catalogue guide](notation/README.md) explains how to add a translation. The Mathlib pack adds 18 applications including `derivWithin f s x`, `ContinuousOn f s`, `Function.Injective f` and `Subgroup.center G`.

- In theorem, lemma and example statements, explicit `(P Q : Prop)` binders let the preview show `P → Q` as P ⇒ Q and `P = Q` as P ⇔ Q. This displays logical equivalence for proposition equality. Ordinary arrows and equalities keep their meaning.
- With `(A : I → Type)`, `A i` appears as Aᵢ. Two indices and families of sets or finsets also work. Simple section variables are inherited until `end`. Local binders take priority. Tactics and expressions containing nested binders skip these hints.
- `UniversalAlgebra.Term S X` displays as $\mathrm{Tm}_S(X)$. In statements after `open UniversalAlgebra`, the shorter `Term S X` works too. Matching uses names and argument counts only.
- Consecutive lines of a declaration conclusion can form one formula if they parse together through `:=` within 16 nonempty formula lines. Comments and blank lines interrupt joining. Selecting any of those lines in VS Code highlights the combined row. Clicking it returns to the first line of the formula.

New examples include `Membership.mem S x`, `List.length xs`, `Fin n → A`, `Nat.gcd m n`, `Matrix.transpose M`, `Subgroup.closure S`, `⨆ i, A i`, and `{x : A | P x}`. For direct checks see [tests/catalogue.mjs](tests/catalogue.mjs). Keywords and typeclass descriptions remain separate from formula notation.

| Group | Example inputs |
|---|---|
| Greek and subscripted names | Γ₁₂, αᵢ, A_max, xₙ |
| Negation and inverse | -x^2, x⁻¹, Inv.inv x |
| Intervals | Set.Icc a b, Finset.Ioi a and all other open/closed endpoint combinations |
| Rounding | Nat.floor x, Nat.ceil x, ⌊x⌋, ⌈x⌉ |
| Extrema | min a b, Max.max a b |
| Successor | Nat.succ n |
| Finite types and ranges | Fin n, Finset.range n |
| Trigonometry | Real.sin, cos, tan and the corresponding arc functions in Real |
| Empty sets and singletons | ∅, {}, {x} |
| Composition | f ∘ g, Function.comp f g |
| Applications | f x y z, f (x + y) |
| Images and preimages | f '' s, f ⁻¹' s, Set.image f s, Set.preimage f s |
| Tuples and Cartesian products | (x, y, z), A × B |
| Lambda expressions | fun (x : α) (y : β) => f x y |
| Adaptive fractions | x / (y / z), x ^ (a / b) use compact inner fractions |
| Direct sums and tensor products | ⨁ i : ι, M i, M ⊗[R] N, ⨂[R] i, M i |

Applications support named and qualified functions in formula contexts, as well as letters with subscripts or primes. Tuple arguments keep their own parentheses. Interval notation does not show whether a set is finite. Natural floors and ceilings use standard brackets. The renderer does not infer types, insert implicit index sets or resolve overloaded operators. Unknown expressions fall back to Lean text.

## Scope and testing

This is a syntax-based reading aid. Check the Lean source for scope, custom operators and overloaded notation. Multiline terms, comments, quoted syntax, complex binders and unsupported applications can prevent typesetting. Keyword replacements and block boundaries are heuristic. The preview does not check proofs.

Run `node tests/benchmark.mjs path/to/file.lean ...` after building. It checks KaTeX rendering, contiguous line text and exact UTF-8 recovery. Counts measure preview rows containing a formula. They do not measure semantic accuracy.

CI uses Lean 4.37.1 and Mathlib v4.37.1 as the reference pair. It checks Mathlib's toolchain against `tests/lean-toolchain` and renders the four source files below without invoking Lean. The test pin does not change your project toolchain.

| Mathlib v4.37.1 module | v0.4.0 | v0.5.0 |
|---|---:|---:|
| Algebra.Group.Basic | 178 | 181 |
| Analysis.Calculus.Deriv.Basic | 98 | 98 |
| Data.Set.Basic | 212 | 212 |
| Order.Lattice | 56 | 58 |

Apache-2.0. Generated pages embed KaTeX fonts and CSS.
