import assert from "node:assert/strict";
import {
  DEFAULT_SHADOW, normalizeShadow, normalizeTokenShadow, shadowMode, setShadowMode, effectiveShadow,
} from "../src/features/shadows/shadows.config.js";
import { getShadowGeometry } from "../src/features/shadows/shadows.geometry.js";
import { createShadowReconciler } from "../src/features/shadows/shadows.reconcile.js";
import { renderEditor } from "../src/features/shadows/ui/shadows.renderer.js";

const global = normalizeShadow({ direction: 180, opacity: 25, length: 90 });
const legacy = normalizeTokenShadow({ enabled: true });
assert.equal(shadowMode(legacy), "global");
assert.deepEqual(effectiveShadow(legacy, DEFAULT_SHADOW), DEFAULT_SHADOW);
assert.deepEqual(effectiveShadow(legacy, global), global);
let state = setShadowMode(legacy, "individual", global);
state.individual.opacity = 77;
assert.equal(effectiveShadow(state, global).opacity, 77);
state = setShadowMode(state, "global", global);
assert.equal(effectiveShadow(state, global).opacity, 25);
state = setShadowMode(state, "disabled", global);
assert.equal(shadowMode(state), "disabled");
state = setShadowMode(state, "individual", global);
assert.equal(state.individual.opacity, 77);
assert.equal(effectiveShadow(state, DEFAULT_SHADOW).opacity, 77);
assert.equal(normalizeShadow({ length: 0, opacity: 120, softness: NaN }).length, 5);
assert.equal(normalizeShadow({ opacity: 120 }).opacity, 100);
assert.equal(normalizeShadow({ softness: NaN }).softness, 30);
const token = { id: "a", image: { width: 100, height: 200 }, grid: { dpi: 100, offset: { x: 50, y: 100 } },
  position: { x: 200, y: 300 }, scale: { x: 1, y: 1 }, rotation: 0 };
const bounds = { left: 0.2, top: 0.1, right: 0.8, bottom: 0.9 };
const normal = getShadowGeometry(token, bounds, 100);
const offset = getShadowGeometry(token, bounds, 100, { ...DEFAULT_SHADOW, offset: 10 });
assert.equal(offset.anchor.y, normal.anchor.y + 16);
for (let direction = 0; direction <= 360; direction += 15) {
  for (const length of [5, 65, 100]) {
    const g = getShadowGeometry(token, bounds, 100, { direction, length });
    const rad = (direction - DEFAULT_SHADOW.direction) * Math.PI / 180;
    for (const depth of [-.15, 0, 1, 1.15]) for (const across of [-.55,.55]) {
      const x = depth * g.bodySize.y * .52 * length / 65 + across * g.bodySize.x;
      const y = depth * g.bodySize.y * .31 * length / 65;
      const px = g.localAnchor.x + x * Math.cos(rad) - y * Math.sin(rad);
      const py = g.localAnchor.y + x * Math.sin(rad) + y * Math.cos(rad);
      assert.ok(px >= 0 && px <= g.width && py >= 0 && py <= g.height);
    }
  }
}
let config = DEFAULT_SHADOW, updates = 0;
const effects = [];
const reconcile = createShadowReconciler({
  local: { async addItems(items) { effects.push(...items); }, async deleteItems() {},
    async updateItems(ids, callback) { updates++; callback(effects); } },
  createEffect: async (item, dpi, settings) => ({ id: "fx", attachedTo: item.id,
    position: item.position, uniforms: [settings.opacity], width: 100, height: 100 }),
  getToken: async () => token, isEnabled: () => true, getConfig: () => config,
  onError: (_, error) => { throw error; },
});
await reconcile.reconcile([token], effects, 100, () => true);
assert.deepEqual(effects[0].uniforms, [55]);
config = global;
await reconcile.reconcile([token], effects, 100, () => true);
assert.equal(updates, 1);
assert.deepEqual(effects[0].uniforms, [25]);
await reconcile.reconcile([token], effects, 100, () => true);
assert.equal(updates, 1);
const app = { innerHTML: "" };
renderEditor(app, { tokenId: "a", state: legacy, config: global, t: key => key });
assert.match(app.innerHTML, /<fieldset disabled>/);
renderEditor(app, { tokenId: "a", state, config: state.individual, t: key => key });
assert.match(app.innerHTML, /<fieldset >/);
assert.match(app.innerHTML, /data-control="opacity"[^>]*value="77"/);
console.log("AlterKey shadow settings checks passed (legacy state, modes, geometry, config reconciliation, editor markup).");
