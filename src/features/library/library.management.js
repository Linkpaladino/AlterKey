import { isLibraryToken } from "./library.serializer.js";
import { captureWithAttachments } from "./library.attachments.js";
import { normalizeDetails } from "./library.catalog.js";

export function createFavoriteManagement({ player, scene, repository, access, revision, save }) {
  async function selectedToken() {
    const selection = await player.getSelection();
    if (selection?.length !== 1) throw new Error("Select exactly one character token");
    const [item] = await scene.items.getItems(selection);
    if (!isLibraryToken(item)) throw new Error("Select exactly one standalone character token");
    return item;
  }

  async function saveSelected() {
    const current = revision();
    const owner = await access(current);
    const item = await selectedToken();
    await access(current, owner);
    return save(item.id, current, owner);
  }

  async function edit(id, name, category, replaceSnapshot = false) {
    const current = revision();
    const owner = await access(current);
    const changes = { ...normalizeDetails(name, category), updatedAt: Date.now() };
    if (replaceSnapshot) changes.snapshot = await captureWithAttachments(scene, await selectedToken());
    await access(current, owner);
    return repository.update(owner, id, changes);
  }

  async function duplicate(id) {
    const current = revision();
    const owner = await access(current);
    const record = await repository.get(owner, id);
    if (!record) throw new Error("Favorite not found");
    const copy = { ...structuredClone(record), id: crypto.randomUUID(), createdAt: Date.now() };
    await access(current, owner);
    await repository.add(copy);
    return copy;
  }

  return { saveSelected, edit, duplicate };
}
