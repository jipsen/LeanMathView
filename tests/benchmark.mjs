import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import katex from "katex";
import { fragments, html, recover } from "../dist/core.js";
for (const path of process.argv.slice(2)) {
  const source = readFileSync(path, "utf8");
  const lines = fragments(source);
  assert.equal(lines.map((f) => f.source).join(""), source);
  const formulas = lines.filter((f) => f.latex);
  for (const f of formulas)
    katex.renderToString(f.latex, { throwOnError: true, trust: false });
  assert.equal(recover(html(source, (x) => katex.renderToString(x))), source);
  console.log(
    path,
    source.split("\n").length - Number(source.endsWith("\n")),
    "lines,",
    formulas.length,
    "formula rows",
  );
}
