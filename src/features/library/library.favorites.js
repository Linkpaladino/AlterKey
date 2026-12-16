import { isLibraryToken, rebuildToken } from "./library.serializer.js";
import { captureWithAttachments, rebuildAttachments } from "./library.attachments.js";

import { createBackupService } from "./library.backup.js";
import { createFavoriteManagement } from "./library.management.js";
import { favoriteName } from "./library.catalog.js";

const nameCollator = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

function compareFavorites(a, b) {
  const first = favoriteName(a).trim();
  const second = favoriteName(b).trim();
  if (Boolean(first) !== Boolean(second)) return first ? -1 : 1;
  return nameCollator.compare(first, second) || a.id.localeCompare(b.id);
}

export function createFavoritesService({ scene, player, viewport, buildImage, buildShape, buildLabel, repository, isEnabled = async () => true }) {
  let revision = 0;
  scene.onReadyChange(() => { revision++; });

  async function access(current, expectedOwner) {
    const [role, ready, owner, enabled] = await Promise.all([
      player.getRole(), scene.isReady(), player.getId(), isEnabled(),
    ]);
    if (!enabled || role !== "GM" || !ready || current !== revision || !owner ||
        (expectedOwner !== undefined && expectedOwner !== owner)) {
      throw new Error("The GM must be in a ready, unchanged scene");
    }
    return owner;
  }

  async function save(tokenId, current = revision, expectedOwner) {
    const ownerId = await access(current, expectedOwner);
    const [item] = await scene.items.getItems([tokenId]);
    if (!isLibraryToken(item)) throw new Error("Invalid library token");
    const record = { ownerId, id: crypto.randomUUID(), createdAt: Date.now(), snapshot: await captureWithAttachments(scene, item) };
    await access(current, ownerId);
    await repository.add(record);
    return record;
  }

  async function list() {
    const current = revision;
    const owner = await access(current);
    const records = await repository.list(owner);
    await access(current, owner);
    return records.sort(compareFavorites);
  }

  async function insert(id) {
    const current = revision;
    const owner = await access(current);
    const record = await repository.get(owner, id);
    if (!record) throw new Error("Favorite not found");
    const [width, height] = await Promise.all([viewport.getWidth(), viewport.getHeight()]);
    const position = await viewport.inverseTransformPoint({ x: width / 2, y: height / 2 });
    const dpi = record.snapshot.attachments?.length ? await scene.grid.getDpi() : 1;
    const item = rebuildToken(record.snapshot, position, buildImage);
    const attachments = rebuildAttachments(record.snapshot, item, dpi, { buildImage, buildShape, buildLabel });
    await access(current, owner);
    await scene.items.addItems([item, ...attachments]);
    return item;
  }

  async function remove(id) {
    const current = revision;
    const owner = await access(current);
    await repository.remove(owner, id);
  }

  const management = createFavoriteManagement({ player, scene, repository, access, revision: () => revision, save });
  const backup = createBackupService({ repository, access, revision: () => revision });
  return { save, list, insert, remove, ...management, ...backup };
}
