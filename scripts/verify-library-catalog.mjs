import assert from "node:assert/strict";
import { createFavoritesService } from "../src/features/library/library.favorites.js";
import { favoriteName, favoriteCategory, filterFavorites, listCategories, variantCount } from "../src/features/library/library.catalog.js";
import { VARIANTS_METADATA_KEY } from "../src/config/constants.js";

const db = new Map();
const key = (owner, id) => JSON.stringify([owner, id]);
const repository = {
  async add(r) { db.set(key(r.ownerId, r.id), structuredClone(r)); },
  async get(o, id) { return structuredClone(db.get(key(o, id))); },
  async list(o) { return structuredClone([...db.values()].filter(r => r.ownerId === o)); },
  async update(o, id, changes) {
    const r = await this.get(o, id);
    if (!r) throw new Error("Favorite not found");
    const next = { ...r, ...changes, ownerId: o, id };
    await this.add(next); return next;
  },
  async remove(o, id) { db.delete(key(o, id)); },
};
let owner = "gm", role = "GM", selected = ["token"], changeScene, switchDuringSelection = false;
const token = { id: "token", type: "IMAGE", layer: "CHARACTER", name: "Criatura de Sangue", text: {}, textItemType: "LABEL", rotation: 30, scale: { x: -1, y: 1 }, visible: true, locked: false,
  image: { url: "https://example.com/a.png", width: 200, height: 300 }, grid: { dpi: 100, offset: { x: 100, y: 150 } },
  metadata: { [VARIANTS_METADATA_KEY]: [{ name: "Base" }, { name: "Other" }] },
};
const created = [];
function buildImage(image, grid) {
  const item = { image, grid, id: crypto.randomUUID() }, builder = { build: () => item };
  for (const prop of ["layer", "name", "position", "rotation", "scale", "visible", "locked", "text", "textItemType", "metadata"]) builder[prop] = value => { item[prop] = value; return builder; };
  return builder;
}
const service = createFavoritesService({ repository, buildImage,
  player: { getId: async () => owner, getRole: async () => role, getSelection: async () => { if (switchDuringSelection) changeScene(false); return selected; } },
  scene: { isReady: async () => true, onReadyChange: fn => { changeScene = fn; }, grid: { getDpi: async () => 150 }, items: {
    getItemAttachments: async () => [], getItems: async filter => typeof filter === "function" ? [token].filter(filter) : filter.includes(token.id) ? [token] : [], addItems: async items => created.push(...items),
  } },
  viewport: { getWidth: async () => 800, getHeight: async () => 600, inverseTransformPoint: async p => p },
});
const first = await service.saveSelected();
assert.equal(favoriteName(first), token.name); assert.equal(favoriteCategory(first), "");
assert.equal(variantCount(first), 2);
const edited = await service.edit(first.id, "  Érico  ", "  Criaturas  ");
assert.equal(favoriteName(edited), "Érico"); assert.equal(favoriteCategory(edited), "Criaturas");
assert.deepEqual(edited.snapshot, first.snapshot);
assert.equal(filterFavorites([edited], "erico", "Criaturas").length, 1);
assert.equal(filterFavorites([edited], "sangue", null).length, 1);
assert.equal(filterFavorites([edited], "erico", "").length, 0);
assert.deepEqual(listCategories([first, edited]), ["Criaturas"]);
const copy = await service.duplicate(first.id);
assert.notEqual(copy.id, first.id); assert.deepEqual(copy.snapshot, first.snapshot);
token.image.url = "https://example.com/b.png";
const replaced = await service.edit(first.id, "Érico", "Criaturas", true);
assert.equal(replaced.snapshot.image.url, token.image.url);
assert.equal((await repository.get(owner, copy.id)).snapshot.image.url, first.snapshot.image.url);
const inserted = [];
for (let i = 0; i < 5; i++) {
  inserted.push(await service.insert(first.id));
  assert.equal(created.length, i + 1, "One token inserted per call");
}
assert.equal(inserted.length, 5); assert.equal(new Set(inserted.map(i => i.id)).size, 5);
assert.ok(inserted.every(i => i.position.x === 400 && i.position.y === 300));
assert.ok(inserted.every(i => i.name === token.name));
inserted[0].metadata[VARIANTS_METADATA_KEY][0].name = "Changed";
assert.equal(inserted[1].metadata[VARIANTS_METADATA_KEY][0].name, "Base");
await assert.rejects(service.insert("missing"));
await assert.rejects(service.save("missing"));
assert.equal(created.length, 5);
await assert.rejects(service.edit(first.id, "a".repeat(101), ""));
selected = []; await assert.rejects(service.saveSelected()); await assert.rejects(service.edit(first.id, "name", "", true));
selected = ["token"]; switchDuringSelection = true; await assert.rejects(service.saveSelected()); switchDuringSelection = false;
owner = "other"; await assert.rejects(service.edit(first.id, "", "")); await assert.rejects(service.duplicate(first.id));
owner = "gm"; role = "PLAYER"; await assert.rejects(service.saveSelected()); await assert.rejects(service.edit(first.id, "", "")); await assert.rejects(service.duplicate(first.id));
role = "GM"; await service.remove(first.id); await assert.rejects(service.edit(first.id, "", ""));
assert.equal((await service.list()).length, 1); assert.equal(created.length, 5);
console.log("Library catalog checks passed: legacy records, filtering, categories, editing, snapshot replacement, duplicate, one-at-a-time insertion, owner isolation and permissions (mock repository/SDK).");

// Default order follows the displayed name, not the time of saving.
for (const [id, name, category, createdAt] of [
  ["z", "Zumbi", "Criaturas", 100],
  ["a", "árvore", "Criaturas", 1],
  ["g10", "Goblin 10", "Criaturas", 80],
  ["g2", "goblin 2", "Criaturas", 90],
  ["u", "", "", 200],
]) {
  await repository.add({ ownerId: owner, id, name, category, createdAt,
    snapshot: { ...first.snapshot, name: "" } });
}
const ordered = await service.list();
assert.deepEqual(ordered.map(favoriteName), ["árvore", "Érico", "goblin 2", "Goblin 10", "Zumbi", ""]);
assert.deepEqual(filterFavorites(ordered, "goblin", "Criaturas").map(favoriteName), ["goblin 2", "Goblin 10"]);
await service.edit("z", "Abel", "Criaturas");
assert.equal((await service.list())[0].id, "z");
// Updating a favorite preserves its identity and category while adding variants.
token.metadata[VARIANTS_METADATA_KEY].push({ name: "New variant" });
const updated = await service.edit(copy.id, "Personagem", "Aliados", true);
assert.equal(updated.id, copy.id);
assert.equal(updated.createdAt, copy.createdAt);
assert.equal(variantCount(updated), 3);
assert.equal(favoriteCategory(updated), "Aliados");
assert.equal((await service.list()).length, 6);
console.log("Alphabetical ordering, filtering, renaming and variant replacement checks passed.");
