import assert from "node:assert/strict";
import { register } from "node:module";
const sdk = "export default globalThis.mockOwlbear; export const isImage = item => item.type === 'IMAGE';";
register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    if (specifier === "@owlbear-rodeo/sdk") return { url: ${JSON.stringify("data:text/javascript," + encodeURIComponent(sdk))}, shortCircuit: true };
    try { return await next(specifier, context); }
    catch (error) { if (specifier.startsWith(".") && !specifier.endsWith(".js")) return next(specifier + ".js", context); throw error; }
  }
`), import.meta.url);
const { VARIANTS_METADATA_KEY: key, ACTIVE_VARIANT_METADATA_KEY: active } = await import("../src/config/constants.js");
const { createVariant } = await import("../src/features/variants/variants.mapper.js");
const { isDeepStrictEqual } = await import("node:util");
const makeImage = i => ({ url: `https://example.com/${i}.png`, width: 100+i, height: 100, mime: "image/png" });
const grid = { dpi: 100, offset: { x: 50, y: 50 } };
const token = { id: "eight", type: "IMAGE", lastModifiedUserId: "me", image: makeImage(0), grid, scale: { x: 1, y: 1 }, metadata: {} };
token.metadata[key] = Array.from({length:8}, (_,i) => createVariant(makeImage(i), grid, `variant ${i}`, {x: 1+i/10,y: 1+i/10}));
token.metadata[active] = 0;
const original = structuredClone(token.metadata[key]);
const current = new Map([[token.id,token]]);
const listeners = [], sceneListeners = [], pending = [];
let selection = [token.id], writes = 0, maxInFlight = 0;
const emit = () => listeners.forEach(fn => fn([...current.values()].map(item => structuredClone(item))));
const tick = () => new Promise(resolve => setImmediate(resolve));
globalThis.mockOwlbear = {
  player: { getId: async () => "me", getSelection: async () => [...selection] },
  scene: { onReadyChange: fn => sceneListeners.push(fn), items: {
    onChange: fn => listeners.push(fn),
    getItems: async ids => ids.map(id => structuredClone(current.get(id))).filter(Boolean),
    // Model SDK's read -> draft -> top-level partial update. A fresh assigned
    // image/grid object emits a patch, while unchanged active index does not.
    updateItems: async (ids, mutate) => {
      const before = ids.map(id => current.get(id)).filter(Boolean).map(item => structuredClone(item));
      const draft = structuredClone(before);
      const refs = draft.map(item => ({image:item.image, grid:item.grid, scale:item.scale}));
      mutate(draft);
      const changes = draft.map((item,i) => Object.fromEntries(Object.entries(item).filter(([k,v]) =>
        !isDeepStrictEqual(v,before[i][k]) || (k in refs[i] && refs[i][k] !== v))));
      if (!changes.some(patch => Object.keys(patch).length)) return;
      writes++;
      await new Promise((resolve,reject) => {
        pending.push({finish() {
          changes.forEach((patch,i) => Object.assign(current.get(before[i].id),structuredClone(patch)));
          emit(); resolve();
        }, reject});
        maxInFlight = Math.max(maxInFlight,pending.length);
      });
    }
  }}
};
const { registerVariantSync } = await import("../src/features/variants/variants.sync.js");
const { applyVariantToToken, applyVariantToSelection } = await import("../src/features/variants/variants.service.js");
await registerVariantSync();
async function drain() {
  for (let i=0;i<300;i++) {
    await tick();
    if (!pending.length) { await tick(); if (!pending.length) return; }
    pending.shift().finish();
  }
  throw new Error("write queue did not drain");
}
// Returning to the original slot while the first switch is pending: old code
// sends image 0 without active-index metadata, then sync overwrites slot 1.
const first = applyVariantToToken(token.id,1);
await tick();
const back = applyVariantToSelection(0);
await tick(); await drain(); await Promise.all([first,back]);
assert.deepEqual(token.metadata[key],original,"rapid switch corrupted the stored variants");
assert.equal(token.metadata[active],0);
assert.equal(token.image.url,original[0].image.url);
assert.equal(maxInFlight,1,"variant writes overlapped");
// Force mismatched index/image even if the host sends a transient snapshot.
token.metadata[active]=2; token.image=makeImage(5); emit(); await drain();
assert.deepEqual(token.metadata[key],original,"sync copied another slot over the active slot");
// 101 rapid requests, same token, held first request, then last requested slot.
let start = writes;
const requests = [applyVariantToToken(token.id,1)]; await tick();
for (let i=0;i<100;i++) requests.push(applyVariantToSelection(i%8));
await tick(); await drain(); const outcomes = await Promise.all(requests);
assert.equal(writes-start,2); assert.equal(token.metadata[active],3);
assert.equal(token.image.url,original[3].image.url);
assert.deepEqual(token.metadata[key],original);
assert.equal(outcomes.filter(r=>r.status==="superseded").length,99);
// Native Replace Image with a genuinely new image still updates the active slot.
token.image=makeImage(99); token.scale={x:-2,y:2}; emit(); await drain();
assert.equal(token.metadata[key][3].image.url,makeImage(99).url);
assert.deepEqual(token.metadata[key][3].scale,{x:2,y:2});
for(let i=0;i<8;i++) if(i!==3) assert.deepEqual(token.metadata[key][i],original[i]);
// Error recovery and stale queued scene operations.
const rejected=applyVariantToToken(token.id,4); const rejection=assert.rejects(rejected,/failure/); await tick(); pending.shift().reject(new Error("failure")); await rejection;
const recovered=applyVariantToToken(token.id,6); await drain(); await recovered;
assert.equal(token.metadata[active],6);
const inFlight=applyVariantToToken(token.id,0); await tick();
const stale=applyVariantToToken(token.id,7);
sceneListeners.forEach(fn=>fn(false)); sceneListeners.forEach(fn=>fn(true));
await drain(); await inFlight; assert.equal((await stale).status,"superseded");
assert.notEqual(token.metadata[active],7);
console.log("Variant switch race: 8 slots preserved, mismatched snapshots ignored, 101 requests -> 2 writes, native replacement, error recovery and stale queued scene requests passed (mock SDK).");

const frameA = await import("../src/features/variants/variants.writes.js?frame=a");
const frameB = await import("../src/features/variants/variants.writes.js?frame=b");
let lockTail = Promise.resolve(), lockName;
const oldNavigator = Object.getOwnPropertyDescriptor(globalThis,"navigator");
if (!globalThis.navigator) Object.defineProperty(globalThis,"navigator",{configurable:true,value:{}});
const oldLocks = Object.getOwnPropertyDescriptor(globalThis.navigator,"locks");
Object.defineProperty(globalThis.navigator,"locks",{ configurable:true, value:{ request(name,run) {
  lockName = name;
  const result = lockTail.then(run); lockTail = result.catch(()=>{}); return result;
}}});
const order = []; let release;
const a = frameA.withVariantWrite(async()=>{order.push("a-start"); await new Promise(r=>{release=r;}); order.push("a-end");});
const b = frameB.withVariantWrite(async()=>{order.push("b");});
await tick(); assert.deepEqual(order,["a-start"]); release(); await Promise.all([a,b]);
assert.deepEqual(order,["a-start","a-end","b"]);
assert.equal(lockName,"com.dandan.alterkey/variant-writes");
let attempts=0;
await assert.rejects(frameA.withVariantWrite(()=>{attempts++;throw new Error("task failed");}),/task failed/);
assert.equal(attempts,1);
Object.defineProperty(globalThis.navigator,"locks",{configurable:true,value:{request(){return Promise.reject(new Error("lock denied"));}}});
await frameA.withVariantWrite(()=>{attempts++;}); assert.equal(attempts,2);
if(oldLocks) Object.defineProperty(globalThis.navigator,"locks",oldLocks); else delete globalThis.navigator.locks;
if (!oldNavigator) delete globalThis.navigator;
console.log("Cross-frame write lock coordination and denied-lock fallback passed (mock Web Locks).");
