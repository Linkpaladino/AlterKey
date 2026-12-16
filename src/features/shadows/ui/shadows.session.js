import OBR from "@owlbear-rodeo/sdk";
import { createLatestTask } from "../../../shared/latest-task.js";
import { SHADOW_DRAFT_CHANNEL } from "../shadows.settings.js";

export function createDraftSession(getPayload) {
  const started = Date.now();
  const session = crypto.randomUUID();
  let active = true;
  let timer;
  let debounce;
  let sequence = 0;
  const queue = createLatestTask(data => OBR.broadcast.sendMessage(
    SHADOW_DRAFT_CHANNEL, { started, session, sequence: ++sequence, ...data }, { destination: "LOCAL" },
  ), console.warn);
  function publish() {
    if (active) void queue.submit(getPayload());
  }
  function start() {
    publish();
    timer = setInterval(publish, 700);
  }
  function change() {
    clearTimeout(debounce);
    debounce = setTimeout(publish, 70);
  }
  function close() {
    if (!active) return queue.close({ close: true });
    active = false;
    clearTimeout(debounce);
    clearInterval(timer);
    return queue.close({ close: true });
  }
  window.addEventListener("pagehide", () => { void close().catch(() => {}); }, { once: true });
  return { start, change, close };
}
