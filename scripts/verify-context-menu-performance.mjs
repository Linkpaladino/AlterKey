import assert from "node:assert/strict";
import { register } from "node:module";

const sdk = `export default globalThis.mockOwlbear; export const isImage = item => item.type === "IMAGE";`;
register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    if (specifier === "@owlbear-rodeo/sdk") return { url: ${JSON.stringify("data:text/javascript," + encodeURIComponent(sdk))}, shortCircuit: true };
    if (specifier.endsWith(".css")) return { url: "data:text/javascript,export default {}", shortCircuit: true };
    try { return await next(specifier, context); }
    catch (error) { if (specifier.startsWith(".") && !specifier.endsWith(".js")) return next(specifier + ".js", context); throw error; }
  }
`), import.meta.url);

const { VARIANTS_METADATA_KEY: variantsKey, ACTIVE_VARIANT_METADATA_KEY: activeKey, SETTINGS_METADATA_KEY: settingsKey } = await import("../src/config/constants.js");
const { createVariant } = await import("../src/features/variants/variants.mapper.js");
const token = { id: "eight", type: "IMAGE", name: "Token", scale: { x: 1, y: 1 },
  image: { url: "image-0.png", width: 256, height: 256, mime: "image/png" },
  grid: { dpi: 100, offset: { x: 128, y: 128 } }, metadata: {} };
token.metadata[variantsKey] = Array.from({ length: 8 }, (_, i) => createVariant({ ...token.image, url: `image-${i}.png` }, token.grid));
token.metadata[activeKey] = 0;
delete token.metadata[variantsKey][7].scale; // Legacy item; do not migrate merely by viewing.
const plain = { ...token, id: "plain", metadata: {} };
let selection = [token.id], role = "GM", metadata = {}, onPlayer, onRoom, ready;
let reads = 0, writes = 0, draws = 0, markup = "";
const calls = [];
const app = { set innerHTML(value) { draws++; markup = value; }, get innerHTML() { return markup; } };
globalThis.document = {
  querySelector: selector => selector === "#app" ? app : null,
  querySelectorAll: () => [],
  documentElement: { dataset: {}, style: { setProperty() {} } },
};
const theme = { mode: "DARK", primary: {}, background: {}, text: {} };
globalThis.mockOwlbear = {
  onReady: fn => { ready = fn; },
  theme: { getTheme: async () => { calls.push("theme"); return theme; }, onChange() {} },
  player: { getSelection: async () => { calls.push("selection"); return selection; }, getRole: async () => { calls.push("role"); return role; }, onChange: fn => { onPlayer = fn; } },
  room: { getMetadata: async () => { calls.push("settings"); return metadata; }, onMetadataChange: fn => { onRoom = fn; } },
  scene: { items: { getItems: async ids => { calls.push("items"); reads++; return [token, plain].filter(item => ids.includes(item.id)); },
    updateItems: async (ids, mutate) => { writes++; mutate([token, plain].filter(item => ids.includes(item.id))); } } },
};
const tick = () => new Promise(resolve => setImmediate(resolve));
await import("../src/features/variants/ui/variants.js");
await ready();
assert.equal(writes, 0);
assert.equal(reads, 1);
assert.equal(draws, 2); // Loading and the initial grid.
assert.equal((markup.match(/decoding="async"/g) ?? []).length, 8);
assert.ok(calls.indexOf("items") > calls.indexOf("theme"));
assert.equal(token.metadata[variantsKey][7].scale, undefined);
for (let i = 0; i < 100; i++) {
  onPlayer({ selection: [...selection], role, name: `name-${i}` });
  onRoom({ unrelated: i });
}
await tick();
assert.equal(reads, 1); assert.equal(draws, 2); assert.equal(writes, 0);
selection = [plain.id]; onPlayer({ selection, role }); await tick();
assert.equal(reads, 2); assert.equal(writes, 0);
assert.ok(markup.includes('id="addVariant"')); assert.deepEqual(plain.metadata, {});
role = "PLAYER"; onPlayer({ selection, role }); await tick();
assert.ok(!markup.includes('id="addVariant"'));
role = "GM"; onPlayer({ selection, role }); await tick();
metadata = { [settingsKey]: { language: "pt-BR" } }; onRoom(metadata); await tick();
assert.equal(document.documentElement.lang, "pt-BR");
assert.equal(writes, 0);
const { ensureBaseVariant } = await import("../src/features/variants/variants.service.js");
await ensureBaseVariant(plain);
assert.equal(writes, 1); assert.equal(plain.metadata[variantsKey].length, 1);
await ensureBaseVariant(token);
assert.equal(writes, 2); assert.deepEqual(token.metadata[variantsKey][7].scale, { x: 1, y: 1 });
console.log("Context menu: eight async-decoding thumbnails, read-only opening, 100 irrelevant player and room events skipped, selection/role/language updates and deferred persistence passed (mock SDK/DOM).");

const { renderVariantsGrid } = await import("../src/features/variants/ui/variants.renderer.js");
const unsafeUrl = 'https://example.com/a.png?x=" onerror="alert(1)&y=<tag>\'';
renderVariantsGrid(app, [{ image: { url: unsafeUrl } }], 0, 8, false, false, key => key);
assert.ok(markup.includes('src="https://example.com/a.png?x=&quot; onerror=&quot;alert(1)&amp;y=&lt;tag&gt;&#39;"'));
assert.ok(!markup.includes('src="https://example.com/a.png?x=" onerror="'));
console.log("Context menu image attribute escaping passed.");

// A rejected SDK request should not leave the menu in an endless loading state.
const getSelection = mockOwlbear.player.getSelection;
mockOwlbear.player.getSelection = async () => { throw new Error("SDK unavailable"); };
selection = [token.id]; onPlayer({ selection, role }); await tick();
assert.ok(markup.includes("Não foi possível carregar as variações"));
mockOwlbear.player.getSelection = getSelection;
let click;
const slot = { dataset: { index: "1" }, addEventListener: (event, callback, capture) => {
  if (event === "click" && !capture) click = callback;
} };
document.querySelectorAll = selector => selector === ".variant-slot" ? [slot] : [];
onPlayer({ selection, role }); await tick();
assert.ok(markup.includes("variant-slot"));
assert.equal(typeof click, "function");
const notices = [];
mockOwlbear.notification = { show: async text => notices.push(text) };
const updateItems = mockOwlbear.scene.items.updateItems;
mockOwlbear.scene.items.updateItems = async () => { throw new Error("SDK write failed"); };
await click();
assert.ok(notices.includes("Não foi possível concluir a ação da variação."));
mockOwlbear.notification.show = async () => { throw new Error("SDK notification failed"); };
await click(); // Even notification failure is handled.
mockOwlbear.scene.items.updateItems = updateItems;
console.log("Context menu: failed SDK reads/writes and notification failures handled; retry recovers.");
