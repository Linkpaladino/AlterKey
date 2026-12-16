import OBR from "@owlbear-rodeo/sdk";
import { normalizeShadow, normalizeTokenShadow } from "./shadows.config.js";
import { SHADOW_DRAFT_CHANNEL } from "./shadows.settings.js";

// A local, expiring draft never writes scene or token metadata.
export function registerShadowDraft(onChange) {
  let draft = null;
  let timeout;
  let watermark = 0;
  let session = null;
  let sceneCutoff = 0;
  let closed = false;
  let sequence = -1;
  function clear() {
    clearTimeout(timeout);
    if (draft) { draft = null; onChange(); }
  }
  OBR.broadcast.onMessage(SHADOW_DRAFT_CHANNEL, async ({ data, connectionId }) => {
    if (!data || typeof data.session !== "string" || !Number.isFinite(data.started)) return;
    if (data.started < sceneCutoff || data.started < watermark) return;
    const [role, ownConnection] = await Promise.all([OBR.player.getRole(), OBR.player.getConnectionId()]);
    if (connectionId !== ownConnection) return;
    if (role !== "GM") { clear(); return; }
    if (data.started < sceneCutoff || data.started < watermark) return;
    if (data.session !== session) {
      watermark = data.started;
      session = data.session;
      closed = false;
      sequence = -1;
    }
    // Asynchronous permission checks may complete out of message order.
    if (Number.isSafeInteger(data.sequence)) {
      if (data.sequence <= sequence) return;
      sequence = data.sequence;
    }
    if (data.close) { closed = true; clear(); return; }
    if (closed) return;
    const next = typeof data.tokenId === "string"
      ? { tokenId: data.tokenId, state: normalizeTokenShadow(data.state) }
      : { global: normalizeShadow(data.global) };
    const changed = JSON.stringify(draft) !== JSON.stringify(next);
    draft = next;
    clearTimeout(timeout);
    timeout = setTimeout(clear, 2200);
    if (changed) onChange();
  });
  return {
    get: () => draft,
    reset() { sceneCutoff = Date.now(); clear(); },
  };
}
