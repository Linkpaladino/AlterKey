import assert from "node:assert/strict";
import { observeParentAction } from "../src/shared/panels.js";

const tick = () => new Promise(resolve => setImmediate(resolve));
function mockAction(initial = true) {
  let callback;
  const action = {
    reads: 0, unsubscribed: 0,
    onOpenChange(fn) {
      callback = fn;
      return () => { action.unsubscribed++; callback = undefined; };
    },
    isOpen() { action.reads++; return Promise.resolve(initial); },
    emit(value) { callback?.(value); },
  };
  return action;
}
function setup(action) {
  globalThis.window = new EventTarget();
  let closed = 0;
  const stop = observeParentAction(action, () => { closed++; });
  return { count: () => closed, stop };
}
// Open does not block on an SDK call. Closing is event-driven and happens once.
{
  const action = mockAction();
  const panel = setup(action);
  assert.equal(action.reads, 0);
  await tick();
  action.emit(true);
  assert.equal(panel.count(), 0);
  action.emit(false);
  action.emit(false);
  assert.equal(panel.count(), 1);
  assert.equal(action.unsubscribed, 1);
}
// Action closes before the iframe has finished initializing.
{
  const action = mockAction(false);
  const panel = setup(action);
  await tick();
  assert.equal(panel.count(), 1);
  assert.equal(action.unsubscribed, 1);
}
// An old snapshot cannot close a panel after a newer open event.
{
  let resolve;
  const action = mockAction();
  action.isOpen = () => new Promise(r => { resolve = r; });
  const panel = setup(action);
  await tick();
  action.emit(true);
  resolve(false);
  await tick();
  assert.equal(panel.count(), 0);
  action.emit(false);
  assert.equal(panel.count(), 1);
}
// The SDK query may never return, but the close event still works.
{
  const action = mockAction();
  action.isOpen = () => new Promise(() => {});
  const panel = setup(action);
  await tick();
  action.emit(false);
  assert.equal(panel.count(), 1);
}
// Manual closing/unmounting removes the listener and ignores a late snapshot.
{
  let resolve;
  const action = mockAction();
  action.isOpen = () => new Promise(r => { resolve = r; });
  const panel = setup(action);
  await tick();
  window.dispatchEvent(new Event("pagehide"));
  resolve(false);
  await tick();
  assert.equal(panel.count(), 0);
  assert.equal(action.unsubscribed, 1);
}
console.log("Parent panel lifecycle checks passed.");
