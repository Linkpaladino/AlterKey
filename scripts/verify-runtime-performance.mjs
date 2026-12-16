import assert from "node:assert/strict";
import { createLatestTask } from "../src/shared/latest-task.js";
import { createShadowReconciler } from "../src/features/shadows/shadows.reconcile.js";
import { getShadowMask, CACHE_LIMIT } from "../src/features/shadows/shadows.mask.js";

import { normalizeVariantScales } from "../src/features/variants/variants.mapper.js";
const stable = [{ scale: { x: 1, y: 2 } }, { scale: { x: 3, y: 4 } }];
assert.equal(normalizeVariantScales(stable, { x: -1, y: 1 }).variants, stable);
const legacy = [stable[0], { name: "old" }, { scale: { x: -3, y: 4 } }];
const normalized = normalizeVariantScales(legacy, { x: -2, y: 3 });
assert.equal(normalized.changed, true);
assert.deepEqual(normalized.variants.map(v => v.scale), [{ x: 1, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 4 }]);
assert.equal(legacy[1].scale, undefined);
assert.equal(legacy[2].scale.x, -3);

const tick = () => new Promise(resolve => setImmediate(resolve));
let release;
const gate = new Promise(resolve => { release = resolve; });
const sent = [];
const queue = createLatestTask(async value => { sent.push(value); if (value === 0) await gate; });
queue.submit(0);
await tick();
for (let i = 1; i <= 100; i++) queue.submit(i);
const finished = queue.close("close");
queue.submit("ignored");
release();
await finished;
assert.deepEqual(sent, [0, "close"]);
const sentLatest = [];
let unblock;
const slow = new Promise(resolve => { unblock = resolve; });
const latest = createLatestTask(async v => { sentLatest.push(v); if (v === 0) await slow; });
latest.submit(0); await tick();
for (let i = 1; i <= 100; i++) latest.submit(i);
const drained = latest.submit(101); unblock(); await drained;
assert.deepEqual(sentLatest, [0, 101]);

const tokens = Array.from({ length: 50 }, (_, i) => ({ id: String(i), image: { url: String(i) }, position: { x: 0, y: 0 } }));
let unblockImage, active = 0, maxActive = 0;
const blocked = new Promise(resolve => { unblockImage = resolve; });
const created = [];
const reconciler = createShadowReconciler({
  local: { async addItems(items) { created.push(...items); }, async deleteItems() {}, async updateItems() {} },
  async createEffect(token) {
    maxActive = Math.max(maxActive, ++active);
    if (token.id === "0") await blocked;
    else await tick();
    active--;
    return { id: `effect-${token.id}`, position: token.position };
  },
  getToken: async id => tokens[Number(id)], isEnabled: () => true, onError: (_, error) => { throw error; },
});
const rendering = reconciler.reconcile(tokens, [], 100, () => true);
for (let i = 0; i < 100 && created.length < 49; i++) await tick();
assert.equal(created.length, 49, "Unrelated shadows must not wait for one slow image");
assert.equal(maxActive, 4);
unblockImage(); await rendering;
assert.equal(created.length, 50);

let loads = 0;
const delayed = [];
globalThis.Image = class {
  naturalWidth = 2; naturalHeight = 2;
  set src(url) { loads++; delayed.push(() => this.onload()); }
};
globalThis.document = { createElement: () => ({ getContext: () => ({
  drawImage() {}, getImageData(x, y, w, h) {
    const data = new Uint8ClampedArray(w * h * 4); data[3] = 255; return { data };
  },
}) }) };
const first = getShadowMask("first");
const other = Array.from({ length: CACHE_LIMIT + 1 }, (_, i) => getShadowMask(`image-${i}`));
assert.equal(getShadowMask("first"), first, "A pending image cannot be evicted by the LRU");
assert.equal(loads, CACHE_LIMIT + 2);
for (const finish of delayed) finish();
await Promise.all([first, ...other]);
const before = loads;
for (let i = 10; i < 60; i++) await getShadowMask(`image-${i}`);
assert.equal(loads, before, "50 recently used silhouettes stay cached");
console.log("Runtime performance: latest-only preview, bounded concurrency, slow-image isolation, pending deduplication and 50-mask reuse passed.");
