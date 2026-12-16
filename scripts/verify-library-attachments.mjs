import assert from "node:assert/strict";
import { captureWithAttachments, rebuildAttachments } from "../src/features/library/library.attachments.js";
import { RING_KEY } from "../src/features/library/library.attachments.validation.js";
import { encodeBackup, decodeBackup } from "../src/features/library/library.backup.js";
import { createFavoritesService } from "../src/features/library/library.favorites.js";

const image = { url: "https://example.com/token.png", width: 100, height: 100, mime: "image/png" };
const grid = { dpi: 100, offset: { x: 50, y: 50 } };
const text = { plainText: "Test", richText: [], type: "PLAIN", style: {}, width: "AUTO", height: "AUTO" };
const root = { id: "root", type: "IMAGE", layer: "CHARACTER", name: "Test", position: { x: 20, y: 40 },
  rotation: 25, scale: { x: -1, y: 1 }, visible: true, locked: false, metadata: {}, image, grid, text, textItemType: "LABEL" };
const common = { attachedTo: root.id, layer: "ATTACHMENT", name: "Attachment", position: { x: 30, y: 60 },
  rotation: 25, scale: { x: 1, y: 1 }, visible: true, locked: true, metadata: {}, disableHit: true };
const ring = { ...common, id: "ring", zIndex: 1, type: "SHAPE", shapeType: "CIRCLE", width: 100, height: 100,
  style: { fillColor: "black", fillOpacity: 0, strokeColor: "red", strokeOpacity: 1, strokeWidth: 5, strokeDash: [] },
  metadata: { [RING_KEY]: { enabled: true } } };
const label = { ...common, id: "label", zIndex: 2, type: "LABEL", text,
  style: { backgroundColor: "black", backgroundOpacity: 0.9, cornerRadius: 8 }, visible: false };
const picture = { ...common, id: "picture", zIndex: 3, type: "IMAGE", image, grid, text, textItemType: "LABEL" };
let children = [root, picture, label, ring, { ...ring, id: "foreign", metadata: { "other/id": "root" } },
  { ...ring, id: "nested", attachedTo: "ring" }, { ...ring, id: "no-copy", disableAttachmentBehavior: ["COPY"] },
  { ...common, id: "effect", type: "EFFECT" }, { ...ring, id: "bad", width: -1 }];
let fallbackChildren = [];
let dpi = 100, changes, queryCount = 0, dpiCount = 0, role = "GM", sceneSwitch = false;
const added = [];
const scene = { isReady: async () => true, onReadyChange: fn => { changes = fn; }, grid: { getDpi: async () => { dpiCount++; return dpi; } },
  items: { getItems: async filter => typeof filter === "function" ? [root, ...fallbackChildren].filter(filter) : [root], getItemAttachments: async ids => { assert.deepEqual(ids, [root.id]); queryCount++; if (sceneSwitch) changes(false); return children; }, addItems: async items => added.push(items) } };
const snapshot = await captureWithAttachments(scene, root);
assert.equal(snapshot.attachmentDpi, 100);
assert.deepEqual(snapshot.attachments.map(a => a.type), ["SHAPE", "LABEL", "IMAGE"]);
assert.deepEqual(snapshot.attachments[0].offset, { x: 10, y: 20 });
for (const a of snapshot.attachments) for (const k of ["id", "attachedTo", "createdUserId", "zIndex"]) assert(!Object.hasOwn(a, k));
assert.equal(queryCount, 1); assert.equal(dpiCount, 1);
let sequence = 0;
const factory = (type, data = {}) => {
  const item = { type, id: `new-${++sequence}`, ...data }, builder = { build: () => item };
  for (const k of ["layer", "name", "position", "rotation", "scale", "visible", "locked", "metadata", "text", "textItemType", "style", "width", "height", "shapeType", "attachedTo", "disableHit", "disableAutoZIndex", "disableAttachmentBehavior", "description"]) builder[k] = v => { item[k] = v; return builder; };
  return builder;
};
const builders = { buildShape: () => factory("SHAPE"), buildLabel: () => factory("LABEL"), buildImage: (image, grid) => factory("IMAGE", { image, grid }) };
const record = { id: "favorite", ownerId: "gm", createdAt: 1, snapshot };
const restored = decodeBackup(encodeBackup([record]))[0];
assert.deepEqual(restored.snapshot, snapshot);
const a = rebuildAttachments(restored.snapshot, { id: "new-parent", position: { x: 100, y: 200 } }, 200, builders);
assert(a.every(x => x.attachedTo === "new-parent"));
assert.deepEqual(a[0].position, { x: 120, y: 240 }); assert.equal(a[0].width, 200);
assert.equal(a[1].visible, false); assert.deepEqual(a[0].metadata, ring.metadata);
assert.deepEqual(a[2].grid, grid); assert(a.every(x => !children.some(y => y.id === x.id)));
a[0].metadata[RING_KEY].enabled = false; assert.equal(snapshot.attachments[0].metadata[RING_KEY].enabled, true);
for (const mutate of [s => s.attachmentDpi = 0, s => s.attachments[0].metadata = { "foreign": true },
  s => s.attachments[0].type = "EFFECT", s => s.attachments[0].offset.x = "bad", s => s.attachments[0].disableAttachmentBehavior = ["COPY"],
  s => s.attachments = Array(33).fill(s.attachments[0]), s => s.attachments[2].image.url = "javascript:alert(1)"]) {
  const altered = JSON.parse(encodeBackup([record])); mutate(altered.favorites[0].snapshot);
  assert.throws(() => decodeBackup(JSON.stringify(altered)));
}
const db = new Map();
const repository = { add: async r => db.set(r.id, structuredClone(r)), get: async (_, id) => structuredClone(db.get(id)),
  update: async (_, id, patch) => { const r = { ...db.get(id), ...structuredClone(patch) }; db.set(id, r); return r; } };
const service = createFavoritesService({ scene, repository, ...builders,
  player: { getId: async () => "gm", getRole: async () => role, getSelection: async () => [root.id] },
  viewport: { getWidth: async () => 800, getHeight: async () => 600, inverseTransformPoint: async p => p } });
const saved = await service.save(root.id); dpi = 200;
const first = await service.insert(saved.id), second = await service.insert(saved.id);
assert.equal(added.length, 2); assert.equal(added[0].length, 4); assert.equal(added[1].length, 4);
assert(added[0].slice(1).every(x => x.attachedTo === first.id)); assert(added[1].slice(1).every(x => x.attachedTo === second.id));
assert.equal(new Set(added.flat().map(x => x.id)).size, 8);
children = []; const updated = await service.edit(saved.id, "Test", "", true);
assert.equal(updated.snapshot.attachments, undefined);
const before = dpiCount; await service.insert(saved.id); assert.equal(dpiCount, before); assert.equal(added[2].length, 1);
children = [ring]; sceneSwitch = true; await assert.rejects(service.save(root.id)); sceneSwitch = false;
role = "PLAYER"; await assert.rejects(service.save(root.id)); await assert.rejects(service.insert(saved.id));
// A native animated image may be on the character layer and carry metadata.
const lightning = { ...picture, id: "lightning", layer: "CHARACTER",
  image: { ...image, url: "https://example.com/lightning.gif", mime: "image/gif" },
  metadata: { "external/state": { targetId: root.id } } };
role = "GM";
children = [lightning];
const animated = await captureWithAttachments(scene, root);
assert.equal(animated.attachments.length, 1);
assert.deepEqual(animated.attachments[0].metadata, {});
assert.equal(animated.attachments[0].image.mime, "image/gif");
assert.equal(animated.attachments[0].layer, "CHARACTER");
const animatedRoundtrip = decodeBackup(encodeBackup([{ ...record, snapshot: animated }]))[0].snapshot;
const [animatedCopy] = rebuildAttachments(animatedRoundtrip, { id: "new-root", position: root.position }, dpi, builders);
assert.equal(animatedCopy.image.url, lightning.image.url);
assert.equal(animatedCopy.attachedTo, "new-root");
children = []; fallbackChildren = [{ ...lightning, layer: "ATTACHMENT", image: { ...lightning.image, mime: "video/webm" } }];
const fallback = await captureWithAttachments(scene, root);
assert.equal(fallback.attachments.length, 1);
assert.equal(fallback.attachments[0].image.mime, "video/webm");
fallbackChildren = [{ ...lightning, disableAttachmentBehavior: ["COPY"] }];
assert.equal((await captureWithAttachments(scene, root)).attachments, undefined);
console.log("Library attachments: capture, supported types, ID remap, grid ratio, backup validation, replacement, no-copy and permission checks passed (mock SDK). ");

for (const mutate of [s => { s.attachmentDpi = 1e-300; },
  s => { s.attachments[0].offset.x = 1e200; },
  s => { s.attachments[2].scale.x = 1e200; }]) {
  const altered = JSON.parse(encodeBackup([record]));
  mutate(altered.favorites[0].snapshot);
  assert.throws(() => decodeBackup(JSON.stringify(altered)));
}
// The saved geometry can be valid but overflow after a grid conversion.
const oversized = structuredClone(snapshot);
oversized.attachmentDpi = 0.001;
assert.throws(() => rebuildAttachments(oversized, { id: "new", position: root.position }, 1000, builders));
console.log("Attachment geometry: malformed input and excessive grid conversion rejected.");
