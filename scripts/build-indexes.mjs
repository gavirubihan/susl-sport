import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const dir = "firestore/indexes";
const files = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .sort();

const indexes = files.flatMap((f) => {
  const parsed = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
  if (!Array.isArray(parsed)) {
    throw new Error(`Index partial ${dir}/${f} must export a JSON array.`);
  }
  return parsed;
});

writeFileSync("firestore.indexes.json", `${JSON.stringify({ indexes, fieldOverrides: [] }, null, 2)}\n`);
console.log(
  `[rules:build] Wrote firestore.indexes.json (${indexes.length} index(es) from ${files.length} file(s)).`
);
