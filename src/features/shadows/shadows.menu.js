import OBR from "@owlbear-rodeo/sdk";

import { EXTENSION_ID } from "../../config/constants";
import { translate } from "../../i18n/i18n";
import { getSettings } from "../settings/settings.repository";
import { openShadowEditor } from "./shadows.settings.js";
import { toggleShadow } from "./shadows.repository";

const MENU_ID = `${EXTENSION_ID}/shadow-preview`;
const EDITOR_MENU_ID = `${EXTENSION_ID}/shadow-editor-menu`;

async function refreshMenu({ language, shadowsEnabled }) {
  for (const id of [MENU_ID, EDITOR_MENU_ID]) {
    try { await OBR.contextMenu.remove(id); } catch {}
  }
  if (!shadowsEnabled) return;
  await OBR.contextMenu.create({
    id: MENU_ID,
    icons: [{
      icon: "/icons/shadow-preview.svg",
      label: translate(language, "shadows.preview"),
      filter: {
        min: 1,
        max: 1,
        roles: ["GM"],
        every: [
          { key: "type", value: "IMAGE" },
          { key: "layer", value: "CHARACTER" },
        ],
      },
    }],
    async onClick(context) {
      try {
        await toggleShadow(context.items[0].id);
      } catch (error) {
        console.error("[AlterKey Shadows] Toggle failed", error);
        await OBR.notification.show(translate(language, "shadows.previewError"), "ERROR");
      }
    },
  });
  await OBR.contextMenu.create({
    id: EDITOR_MENU_ID,
    icons: [{
      icon: "/icons/shadow-settings.svg", label: translate(language, "shadows.edit"),
      filter: { min: 1, max: 1, roles: ["GM"], every: [
        { key: "type", value: "IMAGE" }, { key: "layer", value: "CHARACTER" },
      ] },
    }],
    async onClick(context, elementId) {
      try { await openShadowEditor(context.items[0].id, elementId); }
      catch (error) {
        console.warn("[AlterKey Shadows] Open editor", error);
        await OBR.notification.show(translate(language, "shadows.openError"), "ERROR");
      }
    },
  });
}

export async function registerShadowsMenu() {
  let previous;
  let pending = Promise.resolve();
  async function refresh() {
    const settings = await getSettings();
    const key = JSON.stringify([settings.language, settings.shadowsEnabled]);
    if (key === previous) return;
    await refreshMenu(settings);
    previous = key;
  }
  OBR.room.onMetadataChange(() => {
    pending = pending.then(refresh).catch(console.warn);
  });
  pending = pending.then(refresh);
  await pending;
}
