import { readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const directory = fileURLToPath(new URL(".", import.meta.url));
const browserOnly = "verify-library-storage.mjs";
const tests = (await readdir(directory))
  .filter(name => /^verify-.*\.mjs$/.test(name) && name !== browserOnly)
  .sort();
let failures = 0;
for (const name of tests) {
  console.log(`\n--- ${name} ---`);
  const result = spawnSync(process.execPath, [join(directory, name)], { stdio: "inherit" });
  if (result.error) console.error(result.error);
  if (result.status !== 0) failures++;
}
console.log(`\n${tests.length - failures}/${tests.length} Node checks passed.`);
console.log("Native IndexedDB is covered separately by the browser-only storage test.");
if (failures || !tests.length) process.exitCode = 1;
