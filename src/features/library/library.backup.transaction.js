export function importTransaction(db, storeName, ownerId, plan) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, "readwrite");
    const store = transaction.objectStore(storeName);
    let result, failure;
    transaction.oncomplete = () => resolve(result);
    transaction.onabort = () => reject(failure ?? transaction.error ?? new Error("Library import aborted"));
    const request = store.index("ownerId").getAll(ownerId);
    request.onsuccess = () => {
      try {
        const { writes, counts } = plan(request.result);
        result = counts;
        for (const { record, replace } of writes) {
          if (record.ownerId !== ownerId) throw new Error("Invalid import owner");
          if (replace) store.put(record); else store.add(record);
        }
      } catch (error) { failure = error; transaction.abort(); }
    };
  });
}
