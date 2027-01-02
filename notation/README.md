# LeanNotation in LeanMathView

[LeanNotation.json](LeanNotation.json) is the checked-in source of formula notation. Keep one array so a later LeanLaTeXPdf reader can consume the same data. The version of the format is independent of the CLI and extension version. The CLI and VS Code read the bundled copy once per process. Reload the extension host after changing the file.

| Pack | Entries | Purpose |
|---|---:|---|
| core | 173 | Basic vocabulary, logic and structures. Includes the two guarded residuals. |
| mathlib | 107 | Mathlib names and symbolic layouts. Use group for subjects like analysis, sets and linear algebra. |
| universalAlgebra | 635 | Equational vocabulary with 465 eligible named patterns. |

The 915 entries are catalogue records. They include 667 macro identities imported from [Voc.lean](https://github.com/jipsen/Lean-LaTeX-translator/blob/main/equational/tool/Voc.lean) via the initial LeanNotation proposal. Some of those are general enough to live in core or mathlib. Keep the original macro, pattern and source fields even when moving a rule. Preserve the two stable IDs lattice.ld and lattice.rd in core. The type guard prevents treating an arbitrary function named ld or rd as a residual.

## Adding a named function

Choose a stable ID, add a single object to rules and add an input test in tests/catalogue.mjs. For example, the existing Matrix.transpose entry has this shape.

```json
{
  "id": "mathlib.Matrix.transpose",
  "pack": "mathlib",
  "group": "Linear algebra",
  "requires": "syntax",
  "forms": ["Matrix.transpose #1"],
  "arity": 1,
  "tex": "{#1}^{\\mathsf{T}}"
}
```

Use the actual JSON file for exact forms. Argument slots refer to parsed terms. For membership the forms are "#1 ∈ #2" and "Membership.mem #2 #1". Slot numbers encode the permutation. The renderer substitutes once and preserves explicit grouping. #0 is reserved for inferred information. Avoid using an argument as an unescaped TeX command. Never run code from a catalogue. Only bundled notation is loaded.

## Dispatch and limits

- syntax (225 entries) supplies atoms, fixed arity prefix calls and operators. Operator IDs begin with op. Their precedence and associativity govern grouping. Prefix forms have a name and space-separated slots. The parser handles delimiters and special syntax separately. Extra spellings requiring new tokenization need a parser change.
- adapter (671 entries) requires an explicit parser layout or the vocabulary matcher. Supported layouts include binders, sets, tuples, higher-order applications, negated relations and finite powers. An @node entry describes slots supplied by a structural matcher. An @voc entry retains the original Equational pattern. The matcher in src/context.ts accepts unique qualified UniversalAlgebra heads with simple explicit slots, each present in the output. It skips patterns requiring extra context. Simple open statements enable short names inside declaration headers. Check for local overloads when reading these previews.
- types (19 entries) uses lexical hints for semantic.implies, semantic.propEq, semantic.indexed and semantic.indexed2. The other guards remain inactive. See tests/context.mjs for examples and fallback behavior.
- styles selects a display convention. variants describes compact, indexed or partially applied forms. Not every variant is active. The parser still owns variable-length grouping and some typography. Multi-letter names are recognized inside formula contexts. Unsupported expressions can remain Lean text.
- The original numeric precedence, tight, on, extra, pattern, words and macro metadata may help a later reader. Visible formulas are not uniquely invertible. HTML recovery uses the embedded Lean source. A future PDF round trip should retain rule IDs, original input forms and omitted information.

## Validation

Use [the schema](LeanNotation.schema.json) for editor validation. The runtime loader checks version, IDs, slot bounds and ambiguous index keys. Run npm test for regression tests including KaTeX validation with sample slots. These tests do not establish semantic equivalence. Check actual mathematical examples before adding any rule that suppresses an argument.
