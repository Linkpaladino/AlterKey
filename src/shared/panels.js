import { EXTENSION_ID } from "../config/constants.js";

export const SHADOW_POPOVER_ID = `${EXTENSION_ID}/shadow-editor`;
export const LIBRARY_POPOVER_ID = `${EXTENSION_ID}/library-panel`;

const stateKey = `${EXTENSION_ID}/active-panel`;
const instanceKey = "alterkeyPanel";
const pendingByApi = new WeakMap();
const openingGrace = 2000;
const probeLimit = 120;
let fallback = null;

function readPanel() {
  try { return JSON.parse(sessionStorage.getItem(stateKey)); }
  catch { return fallback; }
}

function writePanel(record) {
  fallback = record;
  try {
    if (record) sessionStorage.setItem(stateKey, JSON.stringify(record));
    else sessionStorage.removeItem(stateKey);
  } catch { /* Keep working in the current iframe if storage is unavailable. */ }
}

function forget(record) {
  if (record && readPanel()?.instance === record.instance) writePanel(null);
}

function channelFor(instance) {
  return new BroadcastChannel(`${stateKey}/${instance}`);
}

function isAlive(record) {
  if (record.pendingUntil > Date.now()) return Promise.resolve(true);
  let channel;
  try { channel = channelFor(record.instance); }
  catch { return Promise.resolve(true); }
  return new Promise(resolve => {
    const nonce = crypto.randomUUID();
    const finish = alive => { clearTimeout(timer); channel.close(); resolve(alive); };
    const timer = setTimeout(() => finish(false), probeLimit);
    channel.onmessage = ({ data }) => {
      if (data?.reply === nonce) finish(true);
    };
    channel.postMessage({ probe: nonce });
  });
}

// Register the actual iframe, not its dimensions. Each opening has its own ID.
export function observePanel(id) {
  const instance = new URLSearchParams(location.search).get(instanceKey);
  if (!instance) return () => {};
  const record = readPanel();
  if (record?.id !== id || record.instance !== instance) return () => {};
  let channel;
  try {
    channel = channelFor(instance);
    channel.onmessage = ({ data }) => {
      if (typeof data?.probe === "string") channel.postMessage({ reply: data.probe });
    };
    writePanel({ ...record, pendingUntil: 0 });
  } catch { /* Explicit close and pagehide still clear the marker. */ }
  let active = true;
  const release = () => {
    if (!active) return;
    active = false;
    channel?.close();
    forget(record);
  };
  window.addEventListener("pagehide", release, { once: true });
  return release;
}

export function showExclusivePanel(popover, options, otherId, toggle = true) {
  const previous = pendingByApi.get(popover) ?? Promise.resolve();
  const task = previous.catch(() => {}).then(async () => {
    const current = readPanel();
    if (current && [options.id, otherId].includes(current.id)) {
      if (await isAlive(current)) {
        await popover.close(current.id);
        forget(current);
        if (current.id === options.id && toggle) return;
      } else forget(current);
    }
    const record = { id: options.id, instance: crypto.randomUUID(), pendingUntil: Date.now() + openingGrace };
    const url = new URL(options.url, location.origin);
    url.searchParams.set(instanceKey, record.instance);
    writePanel(record);
    try { await popover.open({ ...options, url: url.pathname + url.search + url.hash }); }
    catch (error) { forget(record); throw error; }
  });
  pendingByApi.set(popover, task);
  return task;
}

// Only the panels launched from the main action follow its lifetime.
export function observeParentAction(action, close) {
  let active = true;
  let receivedEvent = false;
  let unsubscribe;
  function stop() {
    if (!active) return;
    active = false;
    window.removeEventListener("pagehide", stop);
    unsubscribe?.();
  }
  function dismiss() {
    if (!active) return;
    stop();
    close();
  }
  window.addEventListener("pagehide", stop, { once: true });
  unsubscribe = action.onOpenChange(isOpen => {
    receivedEvent = true;
    if (!isOpen) dismiss();
  });
  if (!active) unsubscribe();
  // Catch a close during iframe startup, without blocking the panel render.
  Promise.resolve().then(() => active && action.isOpen()).then(isOpen => {
    if (active && !receivedEvent && isOpen === false) dismiss();
  }).catch(error => console.warn("[AlterKey] Read main panel state", error));
  return stop;
}
