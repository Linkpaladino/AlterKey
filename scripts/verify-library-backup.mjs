import assert from "node:assert/strict";
import { encodeBackup, decodeBackup, planImport, createBackupService } from "../src/features/library/library.backup.js";
import { captureToken, rebuildToken } from "../src/features/library/library.serializer.js";
import { EXTENSION_ID, VARIANTS_METADATA_KEY, ACTIVE_VARIANT_METADATA_KEY } from "../src/config/constants.js";

const image = { url: "https://example.com/token.png", width: 512, height: 512, mime: "image/png" };
const grid = { dpi: 150, offset: { x: 256, y: 256 } };
const snapshot = captureToken({ type: "IMAGE", layer: "CHARACTER", image, grid,
  name: "Érico", rotation: 90, scale: { x: -1, y: 2 }, visible: true, locked: false,
  text: { plainText: "Érico", richText: [{ type: "paragraph", children: [{ text: "Érico", bold: true }] }], type: "RICH", style: { fontSize: 18 }, width: "AUTO", height: "AUTO" }, textItemType: "LABEL",
  metadata: { [VARIANTS_METADATA_KEY]: [{ name: "Base", image, grid, scale: { x: 1, y: 2 } }, { name: "Battle", image: { ...image, url: "https://example.com/battle.png" }, grid }],
    [ACTIVE_VARIANT_METADATA_KEY]: 0, [`${EXTENSION_ID}/shadow`]: { enabled: true, mode: "individual", individual: { direction: 42, opacity: 66, contact: false } } } });
const first = { id: "same", ownerId: "original-gm", createdAt: 10, name: "Érico", category: "Aliados", snapshot };
const second = { ...first, id: "new", name: "Érico" };
const json = encodeBackup([first, second]);
assert(!json.includes("original-gm"));
const records = decodeBackup(json);
assert.deepEqual(records[0].snapshot, snapshot);
assert.equal(records[1].name, "Érico");
assert.equal(decodeBackup(encodeBackup([])).length, 0);
assert.equal(decodeBackup(encodeBackup([first])).length, 1);
const original = { ...first, ownerId: "new-gm", name: "Existing" };
const plan = mode => planImport([original], records, "new-gm", mode, () => "fresh");
assert.deepEqual(plan("skip").counts, { added: 1, replaced: 0, skipped: 1 });
assert.deepEqual(plan("replace").counts, { added: 1, replaced: 1, skipped: 0 });
assert.deepEqual(plan("keep").writes.map(w => w.record.id), ["fresh", "new"]);
assert.equal(plan("replace").writes[0].record.ownerId, "new-gm");
assert.equal(original.name, "Existing");
assert.throws(() => plan("wrong"));
for (const mutate of [
  data => { data.version = 2; },
  data => { data.favorites.push(data.favorites[0]); },
  data => { data.favorites[1].snapshot.image.url = "javascript:alert(1)"; },
  data => { data.favorites[1].snapshot.grid.dpi = 0; },
  data => { data.favorites[1].snapshot.scale.x = "bad"; },
  data => { data.favorites[1].snapshot.metadata[ACTIVE_VARIANT_METADATA_KEY] = 40; },
  data => { data.favorites[1].snapshot.metadata[`${EXTENSION_ID}/shadow`].individual.opacity = 200; },
  data => { data.favorites[1].snapshot.metadata["foreign"] = {}; },
  data => { data.favorites[1].snapshot.text.richText = [null]; },
  data => { data.favorites[1].snapshot.version = 2; },
]) { const data = JSON.parse(json); mutate(data); assert.throws(() => decodeBackup(JSON.stringify(data))); }
assert.throws(() => decodeBackup('{"__proto__": {"polluted":true}}'));
assert.throws(() => decodeBackup("not json"));
assert.throws(() => decodeBackup(" ".repeat(16 * 1024 * 1024 + 1)));
let calls = 0, role = "GM", revision = 0, owner = "new-gm";
const repo = { list: async () => [original], get: async (_, id) => id === original.id ? original : undefined,
  importBatch: async (id, prepare) => { calls++; return prepare([original]).counts; } };
const service = createBackupService({ repository: repo, revision: () => revision, access: async (r, o) => {
  if (role !== "GM" || r !== revision || (o && o !== owner)) throw new Error("Denied"); return owner;
} });
assert.equal(decodeBackup(await service.exportBackup("same"))[0].id, "same");
await assert.rejects(service.exportBackup("missing"));
await assert.rejects(service.importBackup("bad", "skip")); assert.equal(calls, 0);
assert.deepEqual(await service.importBackup(json, "skip"), { added: 1, replaced: 0, skipped: 1 });
role = "PLAYER"; await assert.rejects(service.exportBackup()); await assert.rejects(service.importBackup(json, "replace"));
assert.equal(calls, 1);
const build = (image, grid) => {
  const item = { image, grid }; const builder = { build: () => item };
  for (const key of ["layer", "name", "position", "rotation", "scale", "visible", "locked", "text", "textItemType", "metadata"]) builder[key] = value => { item[key] = value; return builder; };
  return builder;
};
const rebuilt = rebuildToken(records[0].snapshot, { x: 0, y: 0 }, build);
assert.deepEqual(rebuilt.metadata, snapshot.metadata); assert.deepEqual(rebuilt.scale, snapshot.scale);
console.log("Library backup: round-trip, validation, duplicate policies, owner/GM isolation and reconstruction passed.");

// Exercise transaction callbacks using a mock database; real browser remains an integration test.
const { importTransaction } = await import("../src/features/library/library.backup.transaction.js");
const database = { transaction() {
  const pending = [], tx = { error: null, aborted: false, abort() { this.aborted = true; queueMicrotask(() => this.onabort()); } };
  const store = { index: () => ({ getAll: () => { const request = { result: [original] }; queueMicrotask(() => { request.onsuccess(); if (!tx.aborted) { committed.push(...pending); tx.oncomplete(); } }); return request; } }),
    add: record => pending.push(["add", record]), put: record => pending.push(["put", record]) };
  tx.objectStore = () => store; return tx;
} };
const committed = [];
assert.deepEqual(await importTransaction(database, "favorites", "new-gm", existing => planImport(existing, records, "new-gm", "replace")), { added: 1, replaced: 1, skipped: 0 });
assert.deepEqual(committed.map(x => x[0]), ["put", "add"]);
await assert.rejects(importTransaction(database, "favorites", "new-gm", () => ({ writes: [{ record: original, replace: true }, { record: first, replace: false }], counts: {} })));
assert.equal(committed.length, 2);
console.log("Import transaction callback checks passed (mock database).");

// Hostile or corrupted numbers may be finite but still unsafe for rendering.
for (const mutate of [
  s => { s.image.width = 1e200; },
  s => { s.grid.dpi = 1e-300; },
  s => { s.grid.offset.x = 1e200; },
  s => { s.scale.x = 1e200; },
  s => { s.scale.x = 10000; }, // Combined span exceeds the grid limit.
  s => { s.rotation = 1e200; },
  s => { s.text.width = 1e200; },
  s => { s.text.style.fontSize = 1e200; },
  s => { s.metadata[VARIANTS_METADATA_KEY][1].scale = { x: 1e200, y: 1 }; },
]) {
  const data = JSON.parse(json);
  mutate(data.favorites[0].snapshot);
  assert.throws(() => decodeBackup(JSON.stringify(data)));
}
assert.throws(() => rebuildToken({ ...snapshot, scale: { x: 1e200, y: 1 } }, { x: 0, y: 0 }, build));
assert.deepEqual(decodeBackup(json)[0].snapshot.scale, { x: -1, y: 2 });
console.log("Backup geometry: extreme dimensions, offsets, DPI, text and variant scales rejected; mirrored tokens preserved.");
