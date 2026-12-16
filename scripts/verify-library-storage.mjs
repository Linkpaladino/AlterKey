import { createLibraryRepository } from "../src/features/library/library.repository.js";
import { createFavoritesService } from "../src/features/library/library.favorites.js";
import { captureToken } from "../src/features/library/library.serializer.js";

// Browser-only test. Uses isolated owner IDs, never modifies real favorites.
export async function verifyLibraryStorage(makeRepository = createLibraryRepository) {
  const assert = (condition, label) => { if (!condition) throw new Error(label); };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const ownerA = `test-${crypto.randomUUID()}`, ownerB = `test-${crypto.randomUUID()}`;
  let owner = ownerA, role = "GM", ready = true, onReady, switchScene = false;
  const token = {
    id: "source", type: "IMAGE", layer: "CHARACTER", name: "<test>",
    image: { url: "https://example.com/token.png", width: 200, height: 300, mime: "image/png" },
    grid: { dpi: 100, offset: { x: 100, y: 150 } }, text: {}, textItemType: "LABEL",
    scale: { x: -1, y: 2 }, rotation: 25, visible: true, locked: false,
    metadata: { "com.dandan.alterkey/shadow": { enabled: true, mode: "individual", individual: { opacity: 42 } } },
  };
  const created = [];
  const buildImage = (image, grid) => {
    const item = { id: crypto.randomUUID(), image, grid };
    const builder = { build: () => item };
    for (const key of ["layer", "name", "position", "rotation", "scale", "visible", "locked", "text", "textItemType", "metadata"]) {
      builder[key] = value => { item[key] = value; return builder; };
    }
    return builder;
  };
  const repository = makeRepository();
  const create = repo => createFavoritesService({ repository: repo, buildImage,
    player: { getId: async () => owner, getRole: async () => role },
    scene: { isReady: async () => ready, onReadyChange: fn => { onReady = fn; }, items: {
      getItemAttachments: async () => [], getItems: async () => [token], addItems: async items => { created.push(...items); },
    } },
    viewport: { getWidth: async () => 800, getHeight: async () => 600,
      inverseTransformPoint: async p => { if (switchScene) onReady(false); return { x: p.x + 100, y: p.y - 100 }; } },
  });
  const rejects = async fn => { let failed = false; try { await fn(); } catch { failed = true; } assert(failed, "Expected rejection"); };
  let first, second;
  try {
    let service = create(repository);
    first = await service.save(token.id);
    second = await service.save(token.id);
    assert(first.id !== second.id, "Unique favorite IDs");
    service = create(makeRepository());
    const saved = await service.list();
    assert(saved.length === 2, "Records available from independent connection");
    assert(same(saved.find(r => r.id === first.id).snapshot, captureToken(token)), "Snapshot preserved");
    const a = await service.insert(first.id), b = await service.insert(first.id);
    assert(a.id !== b.id && same(a.position, { x: 500, y: 200 }), "New IDs and scene coordinates");
    assert(same(a.metadata, token.metadata), "Shadow preserved");
    a.metadata["com.dandan.alterkey/shadow"].individual.opacity = 0;
    assert(same(b.metadata, token.metadata), "Copies independent");
    owner = ownerB;
    assert((await service.list()).length === 0, "Owner isolation");
    await rejects(() => service.insert(first.id));
    await service.remove(first.id);
    owner = ownerA; role = "PLAYER";
    await rejects(() => service.list()); await rejects(() => service.save(token.id));
    await rejects(() => service.insert(first.id)); await rejects(() => service.remove(first.id));
    role = "GM"; ready = false;
    await rejects(() => service.insert(first.id)); ready = true; switchScene = true;
    await rejects(() => service.insert(first.id)); switchScene = false;
    assert(created.length === 2, "No insertion after scene switch");
    await service.remove(first.id);
    assert((await service.list()).length === 1, "Deletion persisted");
    assert(!(await repository.get(ownerA, first.id)), "Deleted record absent");
    return "IndexedDB favorites: save, reopen, owner isolation, insertion, deletion and access checks passed.";
  } finally {
    for (const record of [first, second]) if (record) await repository.remove(ownerA, record.id);
  }
}
