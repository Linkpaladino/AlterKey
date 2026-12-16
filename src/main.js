import OBR from "@owlbear-rodeo/sdk";

import { registerLibraryMenu } from "./features/library/library.menu";
import { registerSettingsController } from "./features/settings/settings.controller";
import { registerShadowsMenu } from "./features/shadows/shadows.menu";
import { registerShadowSync } from "./features/shadows/shadows.preview";
import { registerVariantSync } from "./features/variants/variants.sync";
import { registerShortcutsTool } from "./tools/shortcuts.tool";

OBR.onReady(async () => {
  await registerShortcutsTool();
  await registerSettingsController();
  await registerVariantSync();
  // Persistent shadows. Keep existing features independent.
  try {
    await registerShadowSync();
    await registerShadowsMenu();
  } catch (error) {
    console.warn("[AlterKey Shadows] Initialization failed", error);
  }
  try {
    await registerLibraryMenu();
  } catch (error) {
    console.warn("[AlterKey Library] Initialization failed", error);
  }
});
