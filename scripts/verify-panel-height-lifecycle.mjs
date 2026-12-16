import assert from "node:assert/strict";
import { observeContentHeight } from "../src/shared/content-height.js";

const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture() {
  globalThis.window = new EventTarget();
  const observers = [], calls = [], errors = [];
  let height = 100;
  globalThis.ResizeObserver = class {
    constructor(callback) { this.callback = callback; this.disconnected = 0; observers.push(this); }
    observe() {}
    disconnect() { this.disconnected++; }
  };
  const content = { getBoundingClientRect: () => ({ height }) };
  return { observers, calls, errors, content, height(value) { height = value; observers[0].callback(); },
    options: { setHeight: async value => { calls.push(value); }, onError: error => errors.push(error) } };
}
// A pending viewport query cannot create an observer or resize after closure.
{
  const f = fixture();
  let resolve, prepared = false;
  observeContentHeight(f.content, { ...f.options, prepare: () => new Promise(r => { resolve = r; }), onPrepared: () => { prepared = true; } });
  window.dispatchEvent(new Event("pagehide"));
  resolve(720); await tick();
  assert.equal(f.observers.length, 0);
  assert.equal(prepared, false);
  assert.deepEqual(f.calls, []);
}
// Only the current pending height is applied, with the original rounding and cap.
{
  const f = fixture();
  let release, limit;
  const stop = observeContentHeight(f.content, { ...f.options, prepare: async () => 720, onPrepared: value => { limit = value; },
    setHeight: value => { f.calls.push(value); return f.calls.length === 1 ? new Promise(r => { release = r; }) : Promise.resolve(); } });
  await tick();
  f.height(150); f.height(200); f.height(1000);
  assert.deepEqual(f.calls, [102]);
  release(); await tick();
  assert.deepEqual(f.calls, [102, 720]);
  assert.equal(limit, 720);
  stop(); stop(); f.height(300);
  assert.equal(f.observers[0].disconnected, 1);
  assert.deepEqual(f.calls, [102, 720]);
}
// Closing during an in-flight SDK write stops the next pending write.
{
  const f = fixture();
  let release;
  observeContentHeight(f.content, { ...f.options, setHeight: value => { f.calls.push(value); return new Promise(r => { release = r; }); } });
  f.height(200);
  window.dispatchEvent(new Event("pagehide"));
  release(); await tick(); f.height(300);
  assert.deepEqual(f.calls, [102]);
  assert.equal(f.observers[0].disconnected, 1);
}
// Closing during a rejected SDK write does not log an obsolete error.
{
  const f = fixture();
  let reject;
  const stop = observeContentHeight(f.content, { ...f.options, setHeight: () => new Promise((_, r) => { reject = r; }) });
  stop(); reject(new Error("closed")); await tick();
  assert.deepEqual(f.errors, []);
}
console.log("Panel height lifecycle: late initialization, coalescing, cap, closure and stale errors passed.");
