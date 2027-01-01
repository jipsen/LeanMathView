# LeanMathView

Read Lean 4 proofs as mathematics in a printable, offline HTML page. This v0.1.0 development version runs locally with Node 22 and KaTeX. Lean and Mathlib are optional.

## Try it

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

- `mixed math` is the default. For example, `a ≤ b ⊓ c ↔ a ≤ b ∧ a ≤ c` displays as **a ≤ b ∧ c iff a ≤ b and a ≤ c**.
- `symbolic lean` keeps the logical symbols and Lean keywords.
- `english math` also spells out quantifiers. Arrows remain arrows.
- Append `--prose` to display simple assumptions such as [L is a lattice].
- Append `--qed` for optional squares at inferred proof boundaries. These are typographic marks and do not indicate successful verification.

The renderer maps lines to UTF-16 source offsets. It recognizes simple declaration conclusions, isolated formulas, typed quantifiers, single-letter applications, roots, fractions, powers, indexed sums and products. Edit src/notation.ts to extend the dictionaries and rebuild with npm run build.

## Scope and testing

This is a syntax-based reading aid. Check the Lean source for scope, custom operators and overloaded notation. Multiline terms, comments, quoted syntax, complex binders and unsupported applications can prevent typesetting. Keyword replacements and block boundaries are heuristic. No proof checking or VS Code extension is included.

Run `node tests/benchmark.mjs path/to/file.lean ...` after building. It checks KaTeX rendering, contiguous line text and exact UTF-8 recovery. Counts are lines with a typeset expression, not a semantic accuracy score.

CI uses Lean 4.37.1 and Mathlib v4.37.1 as the reference pair. It checks Mathlib's toolchain against `tests/lean-toolchain` and renders the four source files below without invoking Lean. The test pin does not change your project toolchain.

| Mathlib v4.37.1 module | Initial renderer | Current renderer |
|---|---:|---:|
| Algebra.Group.Basic | 0 | 108 |
| Analysis.Calculus.Deriv.Basic | 0 | 4 |
| Data.Set.Basic | 0 | 95 |
| Order.Lattice | 2 | 33 |

Apache-2.0. Generated pages embed KaTeX fonts and CSS.
