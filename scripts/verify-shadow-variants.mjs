import assert from "node:assert/strict";
import { createMaskUniforms, createShadowShader } from "../src/features/shadows/shadows.shader.js";
import { MASK_SIZE } from "../src/features/shadows/shadows.mask.js";
import { createShadowReconciler } from "../src/features/shadows/shadows.reconcile.js";

const masks = Array.from({ length: 8 }, (_, i) =>
  Uint8Array.from({ length: MASK_SIZE ** 2 }, (_, n) => (n * (i + 1) + i) % 16));
const source = createShadowShader();
const names = [...source.matchAll(/uniform vec3 (maskRow\w+);/g)].map(match => match[1]);
assert.equal(names.length, 60);
for (const mask of masks) {
  const uniforms = createMaskUniforms(mask);
  assert.deepEqual(uniforms.map(u => u.name), names);
  for (let y = 0; y < MASK_SIZE; y++) {
    const groups = [uniforms[y * 2], uniforms[y * 2 + 1]].flatMap(u => [u.value.x, u.value.y, u.value.z]);
    for (let x = 0; x < MASK_SIZE; x++) {
      const digit = Math.floor(groups[Math.floor(x / 5)] / 16 ** (x % 5)) % 16;
      assert.equal(digit, mask[y * MASK_SIZE + x]);
    }
  }
}
assert.equal(new Set(masks.map(createShadowShader)).size, 1);
assert.equal(new Set(masks.map(mask => JSON.stringify(createMaskUniforms(mask)))).size, 8);

const token = { id: "token", image: { url: "0" }, position: { x: 0, y: 0 } };
let effect = { id: "effect", attachedTo: token.id, sksl: "legacy source" };
let sourceWrites = 0;
let updates = 0;
const local = {
  async addItems() { assert.fail("Effect should be reused"); },
  async deleteItems() { assert.fail("Effect should not be deleted"); },
  async updateItems(ids, mutate) {
    assert.deepEqual(ids, [effect.id]);
    mutate([new Proxy(effect, { set(target, key, value) {
      if (key === "sksl") sourceWrites++;
      return Reflect.set(target, key, value);
    } })]);
    updates++;
  },
};
const reconciler = createShadowReconciler({
  local,
  async createEffect(item) {
    return { position: item.position, sksl: source, uniforms: createMaskUniforms(masks[Number(item.image.url)]) };
  },
  getToken: async () => token, isEnabled: () => true,
  onError: (_, error) => { throw error; },
});
for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 0, 7, 2, 5]) {
  token.image.url = String(i);
  await reconciler.reconcile([structuredClone(token)], [effect], 100, () => true);
  assert.deepEqual(effect.uniforms, createMaskUniforms(masks[i]));
  assert.equal(effect.sksl, source);
}
assert.equal(updates, 12);
assert.equal(sourceWrites, 1, "Only migration from a legacy effect changes source");
console.log("Eight variant masks, exact alpha recovery and twelve swaps with one legacy source migration passed.");
