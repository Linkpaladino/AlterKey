import { validateJson, validateRecord } from "./library.backup.validation.js";

const FORMAT = "alterkey-token-library";
export const MAX_BACKUP_BYTES = 16 * 1024 * 1024;
const MAX_RECORDS = 5000;
const POLICIES = ["skip", "replace", "keep"];

function portable(record) {
  const { id, createdAt, updatedAt, name, category, snapshot } = record;
  return JSON.parse(JSON.stringify({ id, createdAt, updatedAt, name, category, snapshot }));
}

export function encodeBackup(records) {
  const backup = { format: FORMAT, version: 1, favorites: records.map(portable) };
  const json = JSON.stringify(backup, null, 2);
  // Ensure exported files can be restored by this version.
  decodeBackup(json);
  return json;
}

export function decodeBackup(json) {
  if (typeof json !== "string" || new TextEncoder().encode(json).length > MAX_BACKUP_BYTES) throw new Error("Backup too large");
  const value = JSON.parse(json);
  validateJson(value);
  if (value?.format !== FORMAT || value.version !== 1 || !Array.isArray(value.favorites) || value.favorites.length > MAX_RECORDS) {
    throw new Error("Unsupported backup format");
  }
  const ids = new Set();
  return value.favorites.map(record => {
    validateRecord(record);
    if (ids.has(record.id)) throw new Error("Duplicate ID in backup");
    ids.add(record.id);
    return portable(record);
  });
}

export function planImport(existing, incoming, ownerId, policy, makeId = () => crypto.randomUUID()) {
  if (!POLICIES.includes(policy)) throw new Error("Invalid duplicate policy");
  const known = new Set(existing.map(record => record.id));
  const reserved = new Set([...known, ...incoming.map(record => record.id)]);
  const writes = [], counts = { added: 0, replaced: 0, skipped: 0 };
  for (const record of incoming) {
    const collision = known.has(record.id);
    if (collision && policy === "skip") { counts.skipped++; continue; }
    let id = record.id;
    if (collision && policy === "keep") {
      do { id = makeId(); } while (reserved.has(id));
      reserved.add(id);
    }
    const replace = collision && policy === "replace";
    writes.push({ record: { ...structuredClone(record), ownerId, id }, replace });
    counts[replace ? "replaced" : "added"]++;
  }
  return { writes, counts };
}

export function createBackupService({ repository, access, revision }) {
  async function exportBackup(id) {
    const current = revision(), owner = await access(current);
    const records = id ? [await repository.get(owner, id)] : await repository.list(owner);
    if (records.some(record => !record)) throw new Error("Favorite not found");
    await access(current, owner);
    return encodeBackup(records);
  }
  async function importBackup(json, policy) {
    const current = revision(), owner = await access(current);
    const records = decodeBackup(json);
    await access(current, owner);
    return repository.importBatch(owner, existing => planImport(existing, records, owner, policy));
  }
  return { exportBackup, importBackup };
}
