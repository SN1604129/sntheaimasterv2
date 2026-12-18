// Opt-in local integration check. Run after training the Python models.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const source = readFileSync("lib/bond-to-bondi/models.ts", "utf-8");
const js = ts.transpile(source, {
  target: ts.ScriptTarget.ES2020,
  module: ts.ModuleKind.ESNext,
});
const { predictRent, predictSwimRisk } = await import(
  "data:text/javascript;base64," + Buffer.from(js).toString("base64")
);
const json = (name) => JSON.parse(readFileSync(name, "utf8"));
const dir =
  (process.argv[2] || "../ai-interview-prep/week-01-bond-to-bondi") + "/";
for (const filename of ["fairrent", "swimcast", "bias_variance", "story"]) {
  assert.deepEqual(
    json("public/models/bond-to-bondi/" + filename + ".json"),
    json(dir + "web/models/" + filename + ".json"),
    filename + " diverged from Python",
  );
}

const checks = json(dir + "data/processed/checks.json");
const f = json("public/models/bond-to-bondi/fairrent.json");
const s = json("public/models/bond-to-bondi/swimcast.json");
assert.equal(checks.rent.length, 20);
assert.equal(checks.swim.length, 20);
for (const r of checks.rent) {
  const months =
    (+r.month.slice(0, 4) - 2024) * 12 + Number(r.month.slice(5)) - 12;
  const got = predictRent({ ...r, months, weekly: 700 }, f).exact;
  assert(Math.abs(got - r.predicted) < 0.0001);
}
for (const row of checks.swim) {
  const b = s.beaches.find((b) => b.name === row.beach);
  const got = predictSwimRisk(
    {
      beach: b,
      rain: row.rain_48h,
      rain24: row.rain_24h,
      rain72: row.rain_72h,
      summer: row.summer,
    },
    s,
  );
  assert(Math.abs(got.p - row.p) < 1e-10);
}
console.log("40 / 40 real Python predictions verified in TypeScript");
