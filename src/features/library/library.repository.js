import { importTransaction } from "./library.backup.transaction.js";

const DATABASE = "com.dandan.alterkey.library";
const STORE = "favorites";

export function createLibraryRepository(indexedDB = globalThis.indexedDB) {
  let connection;
  function open() {
    if (!indexedDB) return Promise.reject(new Error("IndexedDB unavailable"));
    if (!connection) {
      let abandoned = false;
      const attempt = new Promise((resolve, reject) => {
        const request = indexedDB.open(DATABASE, 1);
        function fail(error) {
          abandoned = true;
          reject(error);
        }
        request.onupgradeneeded = () => {
          const store = request.result.createObjectStore(STORE, { keyPath: ["ownerId", "id"] });
          store.createIndex("ownerId", "ownerId");
        };
        request.onerror = () => fail(request.error);
        request.onblocked = () => fail(new Error("Library database blocked"));
        request.onsuccess = () => {
          const db = request.result;
          // A blocked request can still succeed later, after a retry has begun.
          if (abandoned || connection !== attempt) {
            db.close();
            return;
          }
          const forget = () => { if (connection === attempt) connection = undefined; };
          db.onversionchange = () => { db.close(); forget(); };
          db.onclose = forget;
          resolve(db);
        };
      });
      connection = attempt;
      void attempt.catch(() => { if (connection === attempt) connection = undefined; });
    }
    return connection;
  }

  async function execute(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      let result;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error ?? new Error("Library transaction aborted"));
      try {
        const request = action(transaction.objectStore(STORE));
        request.onsuccess = () => { result = request.result; };
      } catch (error) {
        transaction.abort();
        reject(error);
      }
    });
  }

  function key(ownerId, id) {
    if (typeof ownerId !== "string" || !ownerId || typeof id !== "string" || !id) {
      throw new Error("Invalid library key");
    }
    return [ownerId, id];
  }

  async function update(ownerId, id, changes) {
    const db = await open();
    const recordKey = key(ownerId, id);
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      const store = transaction.objectStore(STORE);
      let result, failure;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error("Library update aborted"));
      const request = store.get(recordKey);
      request.onsuccess = () => {
        try {
          if (!request.result) throw new Error("Favorite not found");
          result = { ...request.result, ...changes, ownerId, id };
          store.put(result);
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
    });
  }

  return {
    update,
    async importBatch(ownerId, plan) {
      key(ownerId, "import");
      return importTransaction(await open(), STORE, ownerId, plan);
    },
    add(record) {
      key(record.ownerId, record.id);
      return execute("readwrite", store => store.add(record));
    },
    get(ownerId, id) {
      return execute("readonly", store => store.get(key(ownerId, id)));
    },
    list(ownerId) {
      key(ownerId, "list");
      return execute("readonly", store => store.index("ownerId").getAll(ownerId));
    },
    remove(ownerId, id) {
      return execute("readwrite", store => store.delete(key(ownerId, id)));
    },
  };
}
