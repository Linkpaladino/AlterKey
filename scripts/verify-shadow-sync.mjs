import assert from "node:assert/strict";
import { createShadowReconciler } from "../src/features/shadows/shadows.reconcile.js";

const KEY = "com.dandan.alterkey/shadow";
const enabled = (item) => item?.visible && item.metadata[KEY]?.enabled === true;
function token(id, url = "good.png") {
  return {
    id, image: { url }, grid: { dpi: 100 }, scale: { x: 1, y: 1 },
    position: { x: 10, y: 20 }, rotation: 0, visible: true,
    metadata: { [KEY]: { enabled: true }, other: "unchanged" },
  };
}

const tokens = new Map([["a", token("a")], ["b", token("b")]]);
const effects = new Map();
let created = 0, updates = 0, errors = 0;
let current = true;
let beforeCreate = null;
const local = {
  async addItems(items) { for (const item of items) effects.set(item.id, item); },
  async deleteItems(ids) { for (const id of ids) effects.delete(id); },
  async updateItems(ids, update) {
    updates++;
    update(ids.map((id) => effects.get(id)).filter(Boolean));
  },
};
const reconciler = createShadowReconciler({
  local,
  async createEffect(item, dpi) {
    created++;
    if (beforeCreate) await beforeCreate(item);
    if (item.image.url === "bad.png") throw new Error("CORS");
    return { id: `fx-${created}`, attachedTo: item.id, position: { ...item.position },
      width: dpi, height: dpi, sksl: item.image.url, uniforms: [item.scale.x] };
  },
  getToken: async (id) => tokens.get(id),
  isEnabled: enabled,
  onError: () => { errors++; },
});
const run = (dpi = 100) => reconciler.reconcile(
  [...tokens.values()].filter(enabled).map((item) => structuredClone(item)),
  [...effects.values()], dpi, () => current,
);
const effectFor = (id) => [...effects.values()].find((item) => item.attachedTo === id);

await run();
assert.equal(effects.size, 2);
assert.equal(created, 2);
const initialId = effectFor("a").id;
// The engine moves the attached effect; reconciliation should not interfere.
tokens.get("a").position.x += 100;
effectFor("a").position.x += 100;
await run();
assert.equal(created, 2);
assert.equal(updates, 0);
assert.equal(effectFor("a").position.x, 110);
// Scale and image changes update the original local effect.
tokens.get("a").scale.x = -1;
await run();
assert.equal(updates, 1);
assert.equal(effectFor("a").id, initialId);
assert.equal(effectFor("a").uniforms[0], -1);
tokens.get("a").image.url = "variant.png";
await run();
assert.equal(effectFor("a").sksl, "variant.png");
// A duplicate shares configuration but obtains a distinct local effect.
tokens.set("c", { ...structuredClone(tokens.get("a")), id: "c" });
await run();
assert.equal(effects.size, 3);
assert.notEqual(effectFor("c").id, initialId);
// Disable, hide, delete, reveal.
tokens.get("a").metadata[KEY].enabled = false;
tokens.get("b").visible = false;
tokens.delete("c");
await run();
assert.equal(effects.size, 0);
tokens.get("b").visible = true;
await run();
assert.equal(effects.size, 1);
assert.equal(tokens.get("b").metadata.other, "unchanged");
// Reload / scene transition recreates the effect from persisted state.
effects.clear();
reconciler.reset();
await run();
assert.equal(effects.size, 1);
// Duplicate and orphan effects (including old previews) are removed.
effects.set("duplicate", { ...effectFor("b"), id: "duplicate" });
effects.set("orphan", { id: "orphan", attachedTo: "missing" });
await run();
assert.equal(effects.size, 1);
// An inaccessible image does not block other tokens or retry every move.
tokens.set("bad", token("bad", "bad.png"));
tokens.set("d", token("d"));
await run();
assert.equal(effects.size, 2);
assert.equal(errors, 1);
await run();
assert.equal(errors, 1);
tokens.get("bad").image.url = "recovered.png";
await run();
assert.equal(effects.size, 3);
// A movement during image loading uses the latest position.
tokens.set("moving", token("moving"));
beforeCreate = async (item) => { if (item.id === "moving") tokens.get("moving").position.x += 50; };
await run();
assert.equal(effectFor("moving").position.x, 60);
// A scene switch during decoding must not create a stale effect.
tokens.set("stale", token("stale"));
beforeCreate = async (item) => { if (item.id === "stale") current = false; };
await run();
assert.equal(effectFor("stale"), undefined);
console.log("AlterKey persistent shadow sync checks passed.");
