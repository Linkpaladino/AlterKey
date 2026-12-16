import { EXTENSION_ID } from "../../config/constants";

// The shortcut handler and synchronizer share a page. The contextual menu
// runs in another iframe, so use an origin-wide lock when available.
let tail = Promise.resolve();
async function withBrowserLock(task) {
  let entered = false;
  try {
    const locks = globalThis.navigator?.locks;
    if (!locks?.request) {
      entered = true;
      return await task();
    }
    return await locks.request(`${EXTENSION_ID}/variant-writes`, () => {
      entered = true;
      return task();
    });
  } catch (error) {
    // Some embedded/browser configurations deny Web Locks. Never retry a
    // write that actually started; the local queue still protects this page.
    if (entered) throw error;
    return task();
  }
}

export function withVariantWrite(task) {
  const result = tail.then(() => withBrowserLock(task));
  tail = result.catch(() => {});
  return result;
}

const switches = [];
let switching = false;

async function drainSwitches() {
  if (switching) return;
  switching = true;
  try {
    while (switches.length) {
      // Wait for the write lock before choosing the pending request. Rapid
      // presses for the same selection can replace it while we wait.
      await withVariantWrite(async () => {
        const request = switches.shift();
        try { request.resolve(await request.task()); }
        catch (error) { request.reject(error); }
      });
    }
  } finally {
    switching = false;
  }
}

export function enqueueVariantSwitch(key, task) {
  return new Promise((resolve, reject) => {
    const previous = switches.at(-1);
    if (previous?.key === key) {
      switches.pop();
      previous.resolve({ status: "superseded" });
    }
    switches.push({ key, task, resolve, reject });
    void drainSwitches();
  });
}
