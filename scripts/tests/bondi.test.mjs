import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const source = readFileSync(
  new URL("../../lib/bond-to-bondi/models.ts", import.meta.url),
  "utf8",
);
const js = ts.transpile(source, {
  target: ts.ScriptTarget.ES2020,
  module: ts.ModuleKind.ESNext,
});
const { predictRent, predictSwimRisk, swimmersAtThreshold } = await import(
  "data:text/javascript;base64," + Buffer.from(js).toString("base64")
);
const read = (name) =>
  JSON.parse(
    readFileSync(
      new URL(
        "../../public/models/bond-to-bondi/" + name + ".json",
        import.meta.url,
      ),
    ),
  );
const f = read("fairrent"),
  s = read("swimcast");
test("Receipt totals and fallback postcode match the exported log model", () => {
  for (const postcode of [9999, ...f.postcodes.map((p) => p.postcode)]) {
    const pred = predictRent(
      { postcode, bedrooms: 2, dwelling: "H", weekly: 850 },
      f,
    );
    assert.equal(
      pred.rent,
      pred.contributions.reduce((n, c) => n + c.amount, 0),
    );
    assert.ok(pred.low < pred.rent && pred.high > pred.rent);
    if (postcode === 9999)
      assert.equal(pred.contributions[3].label, f.labels.pc_other);
  }
});
test("All beach scores are bounded and the mean matches the exported scenario curves", () => {
  for (const type of ["ocean", "harbour"])
    for (const { rain, p } of s.curve[type]) {
      const probs = s.beaches
        .filter((b) => b.type === type)
        .map((beach) => predictSwimRisk({ beach, rain }, s).p);
      assert.ok(probs.every((v) => v >= 0 && v <= 1));
      assert.ok(
        Math.abs(probs.reduce((a, b) => a + b) / probs.length - p) < 1e-10,
      );
    }
});
test("Each cutoff has 100 icons, even for an off-grid validation threshold", () => {
  assert.ok(s.threshold_grid.some((row) => row.t === s.threshold));
  for (const row of s.threshold_grid) {
    const counts = swimmersAtThreshold(s.threshold_grid, row.t);
    assert.equal(
      Object.values(counts).reduce((a, b) => a + b),
      100,
    );
  }
});
