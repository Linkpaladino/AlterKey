import OBR from "@owlbear-rodeo/sdk";
import { getSettings } from "../settings/settings.repository";
import { EXTENSION_ID } from "../../config/constants";
import { normalizeShadow, normalizeTokenShadow } from "./shadows.config.js";
import {
  SHADOW_POPOVER_ID,
  LIBRARY_POPOVER_ID,
  showExclusivePanel
} from "../../shared/panels.js";

export const SHADOW_METADATA_KEY = `${EXTENSION_ID}/shadow`;
export const SCENE_SHADOW_KEY = `${EXTENSION_ID}/shadow-settings`;
export { SHADOW_POPOVER_ID };
export const SHADOW_DRAFT_CHANNEL = `${EXTENSION_ID}/shadow-draft`;

export function readSceneShadow(metadata) {
  return normalizeShadow(metadata?.[SCENE_SHADOW_KEY]);
}

export function readTokenShadow(token) {
  return normalizeTokenShadow(token?.metadata?.[SHADOW_METADATA_KEY]);
}

export async function requireShadowEditor() {
  if (!(await getSettings()).shadowsEnabled || await OBR.player.getRole() !== "GM" || !(await OBR.scene.isReady())) {
    throw new Error("Only the GM can edit shadows in a ready scene");
  }
}

export async function saveSceneShadow(config, isCurrent = () => true) {
  await requireShadowEditor();
  if (!isCurrent()) throw new Error("Scene changed");
  await OBR.scene.setMetadata({ [SCENE_SHADOW_KEY]: normalizeShadow(config) });
}

export async function saveTokenShadow(id, state, isCurrent = () => true) {
  await requireShadowEditor();
  if (!isCurrent()) throw new Error("Scene changed");
  let saved = false;
  await OBR.scene.items.updateItems([id], (items) => {
    if (!isCurrent()) return;
    for (const item of items) {
      if (item.type !== "IMAGE" || item.layer !== "CHARACTER") continue;
      item.metadata[SHADOW_METADATA_KEY] = {
        ...item.metadata[SHADOW_METADATA_KEY], ...normalizeTokenShadow(state),
      };
      saved = true;
    }
  });
  if (!saved) throw new Error("Token no longer available");
}

export async function openShadowEditor(tokenId, elementId) {
  await requireShadowEditor();
  const url = tokenId ? `/shadows.html?token=${encodeURIComponent(tokenId)}` : "/shadows.html";
  await showExclusivePanel(OBR.popover, {
    id: SHADOW_POPOVER_ID, url, width: 330, height: 510, disableClickAway: true,
    ...(elementId ? { anchorElementId: elementId, anchorOrigin: { horizontal: "RIGHT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" } }
      : { anchorReference: "POSITION", anchorPosition: { left: 365, top: 72 },
        transformOrigin: { horizontal: "LEFT", vertical: "TOP" } }),
  }, LIBRARY_POPOVER_ID, !tokenId);
}
