import assert from "node:assert/strict";
import { captureToken, rebuildToken } from "../src/features/library/library.serializer.js";
import { EXTENSION_ID, VARIANTS_METADATA_KEY, ACTIVE_VARIANT_METADATA_KEY } from "../src/config/constants.js";

const shadowKey = `${EXTENSION_ID}/shadow`;
const image = { url: "https://example.com/active.png", width: 500, height: 700, mime: "image/png" };
const grid = { dpi: 150, offset: { x: 250, y: 350 } };
const token = {
  id: "original", type: "IMAGE", layer: "CHARACTER", name: "Character", description: "Notes",
  image, grid, position: { x: 100, y: 200 }, rotation: 30, scale: { x: -2, y: 1.5 },
  text: { plainText: "Name", richText: [], style: { fontSize: 20 }, type: "PLAIN", width: "AUTO", height: "AUTO" },
  textItemType: "LABEL", visible: false, locked: true, disableHit: false,
  disableAutoZIndex: false, disableAttachmentBehavior: ["COPY"],
  createdUserId: "old-user", lastModifiedUserId: "old-user", lastModified: "old", zIndex: 1,
  metadata: {
    [VARIANTS_METADATA_KEY]: [
      { name: "Base", image: { ...image, url: "https://example.com/base.png" }, grid, scale: { x: 1, y: 1 } },
      { name: "Active", image, grid, scale: { x: 2, y: 1.5 } },
    ],
    [ACTIVE_VARIANT_METADATA_KEY]: 1,
    [shadowKey]: { enabled: true, mode: "individual", individual: { direction: 180, opacity: 60 } },
    "other-extension/reference": { id: "old-reference" },
  },
};
let seq = 0;
function buildImage(image, grid) {
  const item = { id: `new-${++seq}`, type: "IMAGE", image, grid, createdUserId: "current-user" };
  const builder = { build: () => item };
  for (const key of ["layer", "name", "position", "rotation", "scale", "visible", "locked", "text", "textItemType", "metadata", "description", "disableHit", "disableAutoZIndex", "disableAttachmentBehavior"]) {
    builder[key] = value => { item[key] = value; return builder; };
  }
  return builder;
}
const original = structuredClone(token);
const snapshot = captureToken(token);
assert.equal(snapshot.version, 1);
for (const field of ["id", "position", "zIndex", "createdUserId", "lastModified", "lastModifiedUserId", "attachedTo"]) {
  assert.equal(Object.hasOwn(snapshot, field), false);
}
assert.equal(Object.hasOwn(snapshot.metadata, "other-extension/reference"), false);
const first = rebuildToken(snapshot, { x: 900, y: 300 }, buildImage);
const second = rebuildToken(snapshot, { x: 1100, y: 300 }, buildImage);
assert.notEqual(first.id, second.id);
assert.notEqual(first.id, token.id);
assert.equal(first.createdUserId, "current-user");
for (const field of ["image", "grid", "name", "description", "text", "textItemType", "rotation", "scale", "visible", "locked", "disableHit", "disableAutoZIndex", "disableAttachmentBehavior"]) assert.deepEqual(first[field], token[field]);
assert.deepEqual(first.position, { x: 900, y: 300 });
for (const key of [VARIANTS_METADATA_KEY, ACTIVE_VARIANT_METADATA_KEY, shadowKey]) assert.deepEqual(first.metadata[key], token.metadata[key]);
first.metadata[VARIANTS_METADATA_KEY][0].image.url = "changed";
first.metadata[shadowKey].individual.opacity = 5;
assert.deepEqual(second.metadata, snapshot.metadata);
assert.deepEqual(token, original);
assert.throws(() => captureToken({ ...token, attachedTo: "parent" }));
assert.throws(() => captureToken({ ...token, layer: "MAP" }));
assert.throws(() => rebuildToken({ ...snapshot, version: 2 }, token.position, buildImage));
assert.throws(() => rebuildToken(snapshot, { x: NaN, y: 0 }, buildImage));
const plain = captureToken({ ...token, metadata: {} });
assert.deepEqual(plain.metadata, {});
const global = captureToken({ ...token, metadata: { [shadowKey]: { enabled: true, mode: "global" } } });
assert.deepEqual(rebuildToken(global, token.position, buildImage).metadata[shadowKey], global.metadata[shadowKey]);

console.log("Library snapshot, metadata isolation and independent reconstruction checks passed (mock SDK builder).");
