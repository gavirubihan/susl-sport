import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const dir = "firestore/rules";
const helpers = readFileSync(`${dir}/_helpers.rules`, "utf8").trimEnd();

const parts = readdirSync(dir)
  .filter((f) => f.endsWith(".rules") && !f.startsWith("_"))
  .sort()
  .map((f) => {
    const body = readFileSync(`${dir}/${f}`, "utf8")
      .trim()
      .split(/\r?\n/)
      .map((line) => (line.length > 0 ? `    ${line}` : ""))
      .join("\n");
    return `    // ===== ${f} =====\n${body}`;
  });

const output = [
  "rules_version = '2';",
  "service cloud.firestore {",
  "  match /databases/{database}/documents {",
  helpers,
  "",
  ...parts.flatMap((p) => [p, ""]),
  "  }",
  "}",
  "",
].join("\n");

writeFileSync("firestore.rules", output);
console.log(`[rules:build] Wrote firestore.rules (${parts.length} partial file(s)).`);
