import assert from "node:assert/strict";
import { register } from "node:module";

// Resolve Vite-style extensionless imports and substitute only the SDK.
const sdkSource = `export default globalThis.mockOwlbear;
export const buildEffect = (...args) => globalThis.mockEffect(...args);`;
const loader = `export async function resolve(specifier, context, next) {
  if (specifier === "@owlbear-rodeo/sdk") return { url: ${JSON.stringify('data:text/javascript,'+encodeURIComponent(sdkSource))}, shortCircuit: true };
  try { return await next(specifier, context); }
  catch (error) {
    if (specifier.startsWith(".") && !specifier.endsWith(".js")) return next(specifier + ".js", context);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(loader), import.meta.url);

const key = "com.dandan.alterkey/shadow";
const token = { id: "token", type: "IMAGE", layer: "CHARACTER", visible: false,
  image: { url: "test.png", width: 100, height: 100 }, grid: { dpi: 100, offset: { x: 50, y: 50 } },
  position: { x: 0, y: 0 }, scale: { x: 1, y: 1 }, rotation: 0, metadata: {} };
let role = "GM", itemChange, playerChange;
let sequence = 0;
const effects = new Map();
const noop = () => () => {};
const select = (items, filter) => typeof filter === "function" ? items.filter(filter)
  : Array.isArray(filter) ? items.filter(item => filter.includes(item.id)) : items;
const local = {
  getItems: async filter => select([...effects.values()], filter),
  addItems: async items => { for (const item of items) effects.set(item.id, structuredClone(item)); },
  deleteItems: async ids => { for (const id of ids) effects.delete(id); },
  updateItems: async (ids, mutate) => mutate(select([...effects.values()], ids)),
};
globalThis.mockOwlbear = {
  room: { getMetadata: async () => ({}), onMetadataChange: noop },
  player: { getRole: async () => role, onChange: fn => { playerChange = fn; } },
  broadcast: { onMessage: noop },
  scene: {
    isReady: async () => true, onReadyChange: noop, getMetadata: async () => ({}), onMetadataChange: noop,
    grid: { getDpi: async () => 100, onChange: noop }, local,
    items: { getItems: async filter => select([token], filter),
      onChange: fn => { itemChange = fn; },
      updateItems: async (ids, mutate) => { mutate(select([token], ids)); itemChange([token]); } },
  },
};
globalThis.mockEffect = () => {
  const item = { id: `fx-${++sequence}`, type: "EFFECT" }, builder = { build: () => item };
  for (const field of ["name", "metadata", "effectType", "width", "height", "position", "attachedTo", "visible", "disableAttachmentBehavior", "layer", "locked", "disableHit", "disableAutoZIndex", "sksl", "uniforms"]) {
    builder[field] = value => { item[field] = value; return builder; };
  }
  return builder;
};
globalThis.Image = class {
  naturalWidth = 2; naturalHeight = 2;
  set src(value) { queueMicrotask(() => this.onload()); }
};
globalThis.document = { createElement: () => ({ getContext: () => ({ drawImage() {},
  getImageData(x,y,w,h) { const data = new Uint8ClampedArray(w*h*4); data[3] = 255; return { data }; },
}) }) };
const { registerShadowSync } = await import('../src/features/shadows/shadows.preview.js');
const { toggleShadow } = await import('../src/features/shadows/shadows.repository.js');
const tick = () => new Promise(resolve => setImmediate(resolve));
async function settle() { for (let i=0; i<10; i++) await tick(); }
const effect = () => [...effects.values()][0];
function setVisible(visible) { token.visible = visible; itemChange([token]); }
function setRole(next) { role = next; playerChange({ role }); }
await registerShadowSync(); await settle();
assert.equal(effects.size, 0);
await toggleShadow(token.id); await settle();
assert.equal(token.metadata[key].enabled, true);
assert.equal(token.visible, false);
assert.equal(effects.size, 1);
assert.equal(effect().visible, true);
assert.ok(effect().disableAttachmentBehavior.includes('VISIBLE'));
const initialId = effect().id, shader = effect().sksl;
setVisible(true); await settle();
assert.equal(effect().id, initialId);
assert.ok(!effect().disableAttachmentBehavior.includes('VISIBLE'));
assert.equal(effect().sksl, shader);
setVisible(false); await settle();
assert.ok(effect().disableAttachmentBehavior.includes('VISIBLE'));
setRole('PLAYER'); await settle();
assert.equal(effects.size, 0);
assert.equal(token.metadata[key].enabled, true);
setVisible(true); await settle();
assert.equal(effects.size, 1);
assert.ok(!effect().disableAttachmentBehavior.includes('VISIBLE'));
setVisible(false); await settle();
assert.equal(effects.size, 0);
await toggleShadow(token.id); await settle();
assert.equal(token.metadata[key].enabled, true, 'Player cannot change the shadow');
setRole('GM'); await settle();
assert.equal(effects.size, 1);
await toggleShadow(token.id); await settle();
assert.equal(effects.size, 0);
assert.equal(token.metadata[key].enabled, false);
console.log('Hidden shadow: GM toggle, hide/reveal, role change, player isolation and unchanged shader passed (mock SDK).');
