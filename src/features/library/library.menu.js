import OBR from "@owlbear-rodeo/sdk";

import { EXTENSION_ID } from "../../config/constants";
import { translate } from "../../i18n/i18n";
import { getSettings } from "../settings/settings.repository";
import { createFavoritesRuntime } from "./library.runtime.js";

const MENU_ID = `${EXTENSION_ID}/library-test-copy`;

export async function registerLibraryMenu() {
  const service = createFavoritesRuntime();
  let saving = false;
  let previous;
  let pending = Promise.resolve();

  async function refresh() {
    const { language, libraryEnabled } = await getSettings();
    const key = JSON.stringify([language, libraryEnabled]);
    if (key === previous) return;
    try { await OBR.contextMenu.remove(MENU_ID); } catch {}
    if (!libraryEnabled) { previous = key; return; }
    await OBR.contextMenu.create({
      id: MENU_ID,
      icons: [{
        icon: "/icons/library.svg",
        label: translate(language, "library.saveFavorite"),
        filter: { min: 1, max: 1, roles: ["GM"], every: [
          { key: "type", value: "IMAGE" }, { key: "layer", value: "CHARACTER" },
        ] },
      }],
      async onClick(context) {
        if (saving) return;
        saving = true;
        try {
          await service.save(context.items[0]?.id);
          await OBR.notification.show(translate(language, "library.saved"));
        } catch (error) {
          console.warn("[AlterKey Library] Save failed", error);
          await OBR.notification.show(translate(language, "library.storageError"), "ERROR");
        } finally { saving = false; }
      },
    });
    previous = key;
  }

  await refresh();
  OBR.room.onMetadataChange(() => {
    pending = pending.then(refresh).catch(error => console.warn("[AlterKey Library] Menu refresh", error));
  });
}
