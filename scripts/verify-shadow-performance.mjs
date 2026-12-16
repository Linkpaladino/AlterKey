import assert from "node:assert/strict";
import { createShadowChangeFilter } from "../src/features/shadows/shadows.changes.js";
import { DEFAULT_SHADOW } from "../src/features/shadows/shadows.config.js";
import { createShadowShader } from "../src/features/shadows/shadows.shader.js";
import { getShadowMask, MASK_SIZE, CACHE_LIMIT } from "../src/features/shadows/shadows.mask.js";

const items = Array.from({ length: 50 }, (_, i) => ({
  id: `token-${i}`, enabled: true, visible: true, image: { url: `image-${i}` },
  grid: { dpi: 100, offset: { x: 0, y: 0 } }, scale: { x: 1, y: 1 },
  rotation: 0, position: { x: 0, y: 0 },
}));
let config = DEFAULT_SHADOW;
const filter = createShadowChangeFilter(t => t.enabled && t.visible, () => config);
assert.equal(filter.changed(items), true);
let syncs = 0;
for (let i = 0; i < 100; i++) {
  items[0].position.x++;
  if (filter.changed(items)) syncs++;
}
assert.equal(syncs, 0);
assert.equal(filter.changed([...items].reverse()), false);
for (const change of [
  () => { items[0].scale.x = -1; },
  () => { items[0].rotation = 90; },
  () => { items[0].image.url = "variant"; },
  () => { items[0].visible = false; },
  () => { items[0].visible = true; },
  () => { items[0].enabled = false; },
  () => { items[0].enabled = true; },
  () => { items.pop(); },
  () => { items.push({ ...items[0], id: "duplicate" }); },
  () => { config = { ...config, opacity: 25 }; },
]) {
  change(); assert.equal(filter.changed(items), true);
  assert.equal(filter.changed(items), false);
}
filter.reset(); assert.equal(filter.changed(items), true);

// Confirm that the early-out region cannot contain a valid bilinear sample.
for (let i = -3000; i <= 3000; i++) {
  const uv = i / 1000;
  if (uv >= -0.15 && uv <= 1.15) continue;
  const base = Math.floor(uv * 24 + 2.5);
  assert.ok([base, base + 1].every(p => p < 0 || p >= MASK_SIZE));
}
assert.match(createShadowShader(new Uint8Array(MASK_SIZE ** 2)), /uv\.x < -0\.15/);

// Simulated Canvas/Image APIs: verify cache retention and shared pending loads.
let loads = 0;
globalThis.Image = class {
  naturalWidth = 2; naturalHeight = 2;
  set src(url) { loads++; queueMicrotask(() => this.onload()); }
};
globalThis.document = { createElement: () => ({ getContext: () => ({
  drawImage() {}, getImageData(x, y, w, h) {
    const data = new Uint8ClampedArray(w * h * 4);
    data[3] = 255;
    return { data };
  },
}) }) };
const hot = getShadowMask("hot");
assert.equal(getShadowMask("hot"), hot);
await hot;
for (let i = 0; i < CACHE_LIMIT - 1; i++) await getShadowMask(`cold-${i}`);
assert.equal(getShadowMask("hot"), hot);
await getShadowMask("new");
assert.equal(getShadowMask("hot"), hot);
assert.equal(loads, CACHE_LIMIT + 1);
await getShadowMask("cold-0");
assert.equal(loads, CACHE_LIMIT + 2);
console.log("Shadow performance checks passed: 50 tokens, 100 position events, zero additional sync requests; LRU and mask guard validated.");
