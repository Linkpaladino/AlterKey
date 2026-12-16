import assert from "node:assert/strict";
import { register } from "node:module";
const sdk = "export default globalThis.mockOwlbear; export const isImage = item => item.type === 'IMAGE';";
register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    if (specifier === "@owlbear-rodeo/sdk") return { url: ${JSON.stringify("data:text/javascript," + encodeURIComponent(sdk))}, shortCircuit: true };
    try { return await next(specifier, context); }
    catch (error) { if (specifier.startsWith(".") && !specifier.endsWith(".js")) return next(specifier + ".js", context); throw error; }
  }
`), import.meta.url);
const { VARIANTS_METADATA_KEY: key, ACTIVE_VARIANT_METADATA_KEY: active } = await import("../src/config/constants.js");
const { createVariant } = await import("../src/features/variants/variants.mapper.js");
let change, sceneChange, calls = [], current = new Map();
const token = { id: "token", type: "IMAGE", lastModifiedUserId: "me", image: { url: "a", width: 100, height: 100, mime: "image/png" }, grid: { dpi: 100, offset: { x: 50, y: 50 } }, scale: { x: 1, y: 1 }, metadata: {} };
token.metadata[key] = [createVariant(token.image, token.grid)]; token.metadata[active] = 0;
current.set(token.id, token);
globalThis.mockOwlbear = { player: { getId: async () => "me" }, scene: { onReadyChange: fn => { sceneChange = fn; }, items: {
  onChange: fn => { change = fn; }, updateItems: (ids, mutate) => new Promise((resolve, reject) => calls.push({ ids, finish() { mutate(ids.map(id => current.get(id)).filter(Boolean)); resolve(); }, reject }))
} } };
const { registerVariantSync } = await import("../src/features/variants/variants.sync.js");
await registerVariantSync();
const tick = () => new Promise(resolve => setImmediate(resolve));
for (let i = 2; i <= 101; i++) { token.scale = { x: i, y: i }; change([token]); }
await tick(); assert.equal(calls.length, 1);
calls[0].finish(); await tick();
assert.equal(calls.length, 2);
assert.deepEqual(token.metadata[key][0].scale, { x: 101, y: 101 });
calls[1].finish(); await tick();
assert.equal(calls.length, 2);
change([token]); assert.equal(calls.length, 2);
// Discard pending IDs and prevent an old callback from modifying the new scene.
token.scale = { x: 102, y: 102 }; change([token]);
token.scale = { x: 103, y: 103 }; change([token]);
await tick();
sceneChange(false); sceneChange(true);
const replacement = structuredClone(token); replacement.scale = { x: 5, y: 5 }; current.set(token.id, replacement);
calls[2].finish(); await tick();
assert.equal(calls.length, 3); assert.equal(replacement.metadata[key][0].scale.x, 101);
change([replacement]); await tick(); assert.equal(calls.length, 4);
// A rejected SDK operation is handled and later events can retry.
const warn = console.warn; let warnings = 0; console.warn = () => warnings++;
calls[3].reject(new Error("simulated failure")); await tick(); console.warn = warn;
assert.equal(warnings, 1);
change([replacement]); await tick(); assert.equal(calls.length, 5);
replacement.lastModifiedUserId = "other"; calls[4].finish(); await tick();
assert.equal(replacement.metadata[key][0].scale.x, 101);
replacement.lastModifiedUserId = "me"; change([replacement]); await tick(); calls[5].finish(); await tick();
assert.equal(replacement.metadata[key][0].scale.x, 5);
console.log("Variant sync: 100 scale events -> 2 serialized calls, stale scene callbacks ignored, SDK failure recovery and other-user protection passed (mock SDK).");
