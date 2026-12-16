import assert from "node:assert/strict";
import { findAlphaBounds, MASK_SIZE } from "../src/features/shadows/shadows.mask.js";
import { getShadowGeometry } from "../src/features/shadows/shadows.geometry.js";
import { createShadowShader, packMaskRow } from "../src/features/shadows/shadows.shader.js";

const pixels = new Uint8ClampedArray(8 * 8 * 4);
for (let y = 2; y < 7; y++) {
  for (let x = 1; x < 6; x++) pixels[(y * 8 + x) * 4 + 3] = 255;
}
assert.deepEqual(findAlphaBounds(pixels, 8, 8), { left: 1, top: 2, right: 6, bottom: 7 });
assert.throws(() => findAlphaBounds(new Uint8ClampedArray(16), 2, 2));
assert.throws(() => findAlphaBounds(new Uint8ClampedArray(16).fill(255), 2, 2));

const token = {
  image: { width: 100, height: 200 },
  grid: { dpi: 100, offset: { x: 50, y: 100 } },
  position: { x: 200, y: 300 }, scale: { x: 1, y: 1 }, rotation: 0,
};
const bounds = { left: 0.2, top: 0.1, right: 0.8, bottom: 0.9 };
const geometry = getShadowGeometry(token, bounds, 100);
assert.ok(Math.abs(geometry.bodySize.x - 60) < 1e-8);
assert.equal(geometry.bodySize.y, 160);
assert.deepEqual(geometry.anchor, { x: 200, y: 380 });
assert.ok(geometry.localAnchor.x > 0 && geometry.localAnchor.x < geometry.width);
assert.ok(geometry.localAnchor.y > 0 && geometry.localAnchor.y < geometry.height);
assert.equal(geometry.position.x + geometry.localAnchor.x, geometry.anchor.x);
assert.equal(geometry.position.y + geometry.localAnchor.y, geometry.anchor.y);
assert.ok(geometry.width > geometry.localAnchor.x + geometry.bodySize.y * 0.52 + geometry.bodySize.x * 0.5);
assert.ok(geometry.height > geometry.localAnchor.y + geometry.bodySize.y * 0.31);
const flipped = getShadowGeometry({ ...token, scale: { x: -1, y: 1 } }, bounds, 100);
assert.deepEqual(flipped.anchor, geometry.anchor);
assert.equal(flipped.orientation.x, -1);
const rotated = getShadowGeometry({ ...token, rotation: 90 }, bounds, 100);
assert.ok(Math.abs(rotated.anchor.x - 120) < 1e-8);
assert.ok(Math.abs(rotated.anchor.y - 300) < 1e-8);
const scaled = getShadowGeometry({ ...token, scale: { x: 2, y: 2 } }, bounds, 100);
assert.ok(Math.abs(scaled.bodySize.x - geometry.bodySize.x * 2) < 1e-8);
assert.equal(scaled.anchor.y, 460);
assert.throws(() => getShadowGeometry({ ...token, scale: { x: 0, y: 1 } }, bounds, 100));

const mask = Uint8Array.from({ length: MASK_SIZE ** 2 }, (_, i) => i % 16);
for (let row = 0; row < MASK_SIZE; row++) {
  const packed = packMaskRow(mask, row);
  assert.equal(packed.length, 6);
  for (let x = 0; x < MASK_SIZE; x++) {
    const group = Math.floor(x / 5);
    const recovered = Math.floor(packed[group] / 16 ** (x % 5)) % 16;
    assert.equal(recovered, mask[row * MASK_SIZE + x]);
  }
}
const shader = createShadowShader(mask);
assert.ok(!shader.includes("uniform mat3 model;"));
assert.ok(shader.includes("float2 d = coord - groundAnchor;"));
// The generated shader must not use identifiers reserved by SkSL.
const shaderCode = shader.replace(/\/\/[^\n]*/g, "");
assert.doesNotMatch(shaderCode, /\b(cast|packed|input|output|precision|sample|namespace)\b/);
assert.ok(shader.includes("half4 main(float2 coord)"));
assert.equal((shader.match(/if \(row </g) || []).length, MASK_SIZE);
console.log("AlterKey shadow checks passed (alpha bounds, geometry, packed mask, shader structure).");

assert.throws(() => getShadowGeometry({ ...token, scale: { x: 1e200, y: 1 } }, bounds, 100));
assert.throws(() => getShadowGeometry({ ...token, grid: { ...token.grid, dpi: 1e-300 } }, bounds, 100));
assert.throws(() => getShadowGeometry({ ...token, position: { x: Infinity, y: 0 } }, bounds, 100));
assert.throws(() => getShadowGeometry({ ...token, scale: { x: 10000, y: 1000 } }, bounds, 100));
console.log("Shadow geometry: invalid and extreme effect bounds rejected.");
