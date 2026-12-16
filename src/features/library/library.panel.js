import OBR from "@owlbear-rodeo/sdk";

import { getSettings } from "../settings/settings.repository";
import {
  LIBRARY_POPOVER_ID,
  SHADOW_POPOVER_ID,
  showExclusivePanel
} from "../../shared/panels.js";

export { LIBRARY_POPOVER_ID };

export function libraryHeightLimit(viewportHeight) {
  return Math.min(720, Math.max(120, Math.floor(viewportHeight) - 90));
}

export async function openLibraryPanel() {
  if (!(await getSettings()).libraryEnabled || await OBR.player.getRole() !== "GM" || !await OBR.scene.isReady()) {
    throw new Error("Only the GM can open the library in a ready scene");
  }
  const [width, height] = await Promise.all([OBR.viewport.getWidth(), OBR.viewport.getHeight()]);
  await showExclusivePanel(OBR.popover, {
    id: LIBRARY_POPOVER_ID, url: "/library.html", width: Math.min(420, Math.max(240, width - 20)),
    height: Math.min(520, libraryHeightLimit(height)), disableClickAway: true,
    anchorReference: "POSITION", anchorPosition: { left: Math.max(8, Math.min(365, width - 428)), top: 72 },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
  }, SHADOW_POPOVER_ID);
}
