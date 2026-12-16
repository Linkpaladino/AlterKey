import assert from "node:assert/strict";
import { verifyLibraryStorage } from "./verify-library-storage.mjs";
import { createLibraryRepository } from "../src/features/library/library.repository.js";

// In-memory repository for service regression tests; not an IndexedDB implementation.
const records = new Map();
const key = (owner, id) => JSON.stringify([owner, id]);
function makeRepository() {
  return {
    async add(record) { records.set(key(record.ownerId, record.id), structuredClone(record)); },
    async get(owner, id) { return structuredClone(records.get(key(owner, id))); },
    async list(owner) { return structuredClone([...records.values()].filter(r => r.ownerId === owner)); },
    async remove(owner, id) { records.delete(key(owner, id)); },
  };
}
console.log((await verifyLibraryStorage(makeRepository)).replace("IndexedDB favorites", "Mock repository favorites"));
assert.equal(records.size, 0);
await assert.rejects(createLibraryRepository(null).list("test"), /IndexedDB unavailable/);
console.log("Unavailable IndexedDB handled without silent fallback.");
