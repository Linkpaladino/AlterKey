import { readFile, access } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

import english from "../src/i18n/en.js";
import portugueseBrazil from "../src/i18n/pt-BR.js";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));

function flattenKeys(value, prefix = "") {
  return Object.entries(value).flatMap(([key, nestedValue]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return nestedValue && typeof nestedValue === "object" && !Array.isArray(nestedValue)
      ? flattenKeys(nestedValue, path)
      : [path];
  });
}

function compareKeys(left, right, leftName, rightName) {
  const leftKeys = new Set(flattenKeys(left));
  const rightKeys = new Set(flattenKeys(right));
  const missingFromRight = [...leftKeys].filter((key) => !rightKeys.has(key));
  const missingFromLeft = [...rightKeys].filter((key) => !leftKeys.has(key));

  if (missingFromRight.length || missingFromLeft.length) {
    const details = [
      missingFromRight.length
        ? `${rightName} is missing: ${missingFromRight.join(", ")}`
        : null,
      missingFromLeft.length
        ? `${leftName} is missing: ${missingFromLeft.join(", ")}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");

    throw new Error(`Translation dictionaries are inconsistent.\n${details}`);
  }
}

async function readJson(path) {
  return JSON.parse(await readFile(resolve(root, path), "utf8"));
}

async function ensureFiles(paths) {
  await Promise.all(paths.map((path) => access(resolve(root, path))));
}

async function main() {
  const packageJson = await readJson("package.json");
  const manifest = await readJson("public/manifest.json");

  if (packageJson.name !== "alterkey") {
    throw new Error(`Expected package name "alterkey", found "${packageJson.name}".`);
  }

  if (packageJson.version !== manifest.version) {
    throw new Error(
      `Version mismatch: package.json is ${packageJson.version}, manifest.json is ${manifest.version}.`,
    );
  }

  compareKeys(english, portugueseBrazil, "en", "pt-BR");

  const lock = await readJson("package-lock.json");
  assert.equal(lock.version, packageJson.version, "Lockfile version mismatch");
  assert.equal(lock.packages[""].version, packageJson.version, "Lockfile root version mismatch");
  for (const key of ["dependencies", "devDependencies", "engines"]) {
    assert.deepEqual(lock.packages[""][key], packageJson[key], `Lockfile ${key} mismatch`);
  }

  const pages = ["index.html", "settings.html", "variants.html", "shadows.html", "library.html"];
  const icons = ["alterkey.svg", "alterkey-icon.png", "library.svg", "shadow-preview.svg", "shadow-settings.svg"];
  const assets = ["manifest.json", ...icons.map(icon => `icons/${icon}`)];
  await ensureFiles([...pages, ...assets.map(path => `public/${path}`)]);
  for (const page of pages) {
    const html = await readFile(resolve(root, page), "utf8");
    const entry = html.match(/<script\b[^>]*\bsrc="(\/src\/[^"\n]+)"/);
    assert.ok(entry, `Missing source entry: ${page}`);
    await ensureFiles([entry[1].slice(1)]);
  }
  if (process.argv.includes("--dist")) {
    await ensureFiles([...pages, ...assets].map(path => `dist/${path}`));
    assert.deepEqual(await readJson("dist/manifest.json"), manifest, "Built manifest mismatch");
    for (const page of pages) {
      const html = await readFile(resolve(root, "dist", page), "utf8");
      const links = [...html.matchAll(/(?:src|href)="(\/assets\/[^"\n]+)"/g)];
      assert.ok(links.some(match => match[1].endsWith(".js")), `Missing bundled JS: ${page}`);
      assert.ok(!html.includes('/src/'), `Unbundled source in ${page}`);
      await ensureFiles(links.map(match => `dist${match[1]}`));
    }
  }

  console.log("AlterKey project checks passed.");
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
