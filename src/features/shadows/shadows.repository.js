import OBR from "@owlbear-rodeo/sdk";

import { SHADOW_METADATA_KEY } from "./shadows.settings.js";
import { getSettings } from "../settings/settings.repository";
import { getShadowMask } from "./shadows.mask";

export { SHADOW_METADATA_KEY };

export function isShadowEnabled(item) {
  return item?.metadata?.[SHADOW_METADATA_KEY]?.enabled === true;
}

function canConfigureShadow(item) {
  return item?.type === "IMAGE" && item.layer === "CHARACTER";
}

// Hidden characters are eligible only on the GM’s local client.
export function isShadowToken(item, role = "PLAYER") {
  return canConfigureShadow(item) && (item.visible === true || role === "GM");
}

export async function toggleShadow(tokenId) {
  if (!(await getSettings()).shadowsEnabled || await OBR.player.getRole() !== "GM" || !(await OBR.scene.isReady())) return;
  const [token] = await OBR.scene.items.getItems([tokenId]);
  if (!canConfigureShadow(token)) return;
  const enabled = !isShadowEnabled(token);
  // Validate the image before saving an enabled shadow.
  if (enabled) await getShadowMask(token.image.url);
  if (!(await getSettings()).shadowsEnabled || !(await OBR.scene.isReady()) || await OBR.player.getRole() !== "GM") return;
  await OBR.scene.items.updateItems([tokenId], (items) => {
    for (const item of items) {
      if (!canConfigureShadow(item) || item.image.url !== token.image.url) continue;
      item.metadata[SHADOW_METADATA_KEY] = {
        ...item.metadata[SHADOW_METADATA_KEY],
        enabled,
      };
    }
  });
}
