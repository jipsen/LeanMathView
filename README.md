# LeanMathView

Deterministic mathematical typesetting for Lean 4. Development preview of v0.1.0.

```sh
npm install
npm test
node dist/cli.js render Example.lean example.html
node dist/cli.js recover example.html recovered.lean
```

Optional render arguments: `mixed|symbolic|english` and `math|lean`. Defaults: mixed and math. English adds untyped quantifier words. Source ranges are UTF-16 offsets; HTML embeds the original UTF-8 source. No Lean runtime is needed.

The restricted parser handles isolated formula lines only; unknown syntax is preserved literally. It does not resolve custom notation or verify Lean semantics. Typeclass prose, full declaration parsing, Mathlib benchmarks, proof block formatting and VS Code integration are pending. Do not treat the preview as a proof checker.
