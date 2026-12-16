// Run at most one task at a time, retaining only the newest waiting value.
// A final value supersedes all waiting work and prevents further submissions.
export function createLatestTask(run, onError = () => {}) {
  let pending, running = false, closed = false, idle = Promise.resolve();
  function submit(value) {
    if (closed) return idle;
    pending = { value };
    if (!running) {
      running = true;
      idle = Promise.resolve().then(async () => {
        try {
          while (pending) {
            const { value } = pending;
            pending = undefined;
            try { await run(value); } catch (error) { onError(error); }
          }
        } finally { running = false; }
      });
    }
    return idle;
  }
  function close(value) {
    if (!closed) {
      submit(value);
      closed = true;
    }
    return idle;
  }
  return { submit, close };
}
