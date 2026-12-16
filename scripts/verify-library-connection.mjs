import assert from "node:assert/strict";
import { createLibraryRepository } from "../src/features/library/library.repository.js";

// Native open events are asynchronous. Simulate a blocked request that succeeds
// after a retry, and a late close event from an old connection.
const requests = [];
const repository = createLibraryRepository({
  open() { const request = {}; requests.push(request); return request; },
});
function database() {
  return {
    closes: 0,
    close() { this.closes++; },
    transaction() {
      const tx = { objectStore: () => ({ index: () => ({ getAll: () => request }) }) };
      const request = { result: [] };
      queueMicrotask(() => { request.onsuccess(); tx.oncomplete(); });
      return tx;
    },
  };
}
function succeed(request, db) { request.result = db; request.onsuccess(); }
const first = repository.list("owner");
const shared = repository.list("owner");
assert.equal(requests.length, 1, "Concurrent calls share an opening request");
const failure = Promise.all([assert.rejects(first, /blocked/), assert.rejects(shared, /blocked/)]);
requests[0].onblocked();
await failure;
const retry = repository.list("owner");
assert.equal(requests.length, 2);
const current = database();
succeed(requests[1], current);
await retry;
const orphan = database();
succeed(requests[0], orphan);
assert.equal(orphan.closes, 1, "A late success must close its orphaned connection");
await repository.list("owner");
assert.equal(requests.length, 2, "The orphan must not clear the healthy connection");
current.onversionchange();
assert.equal(current.closes, 1);
const reopened = repository.list("owner");
assert.equal(requests.length, 3);
const latest = database();
succeed(requests[2], latest);
await reopened;
current.onclose();
await repository.list("owner");
assert.equal(requests.length, 3, "A stale close event must not clear a newer connection");
latest.onclose();
const final = repository.list("owner");
assert.equal(requests.length, 4, "A current close event permits reopening");
succeed(requests[3], database());
await final;
console.log("Library connection: shared open, blocked retry, orphan closure and stale events passed.");
