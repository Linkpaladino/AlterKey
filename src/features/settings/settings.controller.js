import OBR from "@owlbear-rodeo/sdk";

import {
  COPY_VARIANTS_MENU_ID,
  MIRROR_MENU_ID,
  PASTE_VARIANTS_MENU_ID,
  VARIANTS_MENU_ID,
} from "../../config/constants";
import { registerMirrorMenu } from "../mirror/mirror.menu";
import { registerVariantsClipboardMenus } from "../variants/variants.clipboard.menu";
import { registerVariantsMenu } from "../variants/variants.menu";
import { getSettings, readSettings } from "./settings.repository";
import { createLatestTask } from "../../shared/latest-task.js";

async function removeContextMenu(menuId) {
  try {
    await OBR.contextMenu.remove(menuId);
  } catch {}
}

async function syncMirrorMenu(settings) {
  if (settings.mirrorEnabled) {
    await registerMirrorMenu();
  } else {
    await removeContextMenu(MIRROR_MENU_ID);
  }
}

async function syncVariantsMenu(settings) {
  if (settings.variantsEnabled) {
    await registerVariantsMenu();
  } else {
    await removeContextMenu(VARIANTS_MENU_ID);
  }
}

async function syncClipboardMenus(settings, role) {
  const enabled = settings.variantsEnabled && settings.clipboardEnabled && role === "GM";

  if (enabled) {
    await registerVariantsClipboardMenus();
    return;
  }

  await removeContextMenu(COPY_VARIANTS_MENU_ID);
  await removeContextMenu(PASTE_VARIANTS_MENU_ID);
}

export async function registerSettingsController() {
  let currentRole = await OBR.player.getRole();
  let settings = await getSettings();
  const applied = new Map();
  async function syncOne(name, key, action) {
    if (applied.get(name) === key) return;
    await action();
    applied.set(name, key);
  }
  const queue = createLatestTask(async ({ settings, role }) => {
    const language = settings.language;
    await syncOne("mirror", JSON.stringify([settings.mirrorEnabled, settings.mirrorEnabled && language]), () => syncMirrorMenu(settings));
    await syncOne("variants", JSON.stringify([settings.variantsEnabled, settings.variantsEnabled && language]), () => syncVariantsMenu(settings));
    const clipboard = settings.variantsEnabled && settings.clipboardEnabled && role === "GM";
    await syncOne("clipboard", JSON.stringify([clipboard, clipboard && language]), () => syncClipboardMenus(settings, role));
  }, error => console.warn("[AlterKey] Menu refresh", error));
  const refresh = () => queue.submit({ settings, role: currentRole });
  OBR.room.onMetadataChange(metadata => {
    settings = readSettings(metadata);
    void refresh();
  });
  OBR.player.onChange(player => {
    if (player.role === currentRole) return;
    currentRole = player.role;
    void refresh();
  });
  await refresh();
}
