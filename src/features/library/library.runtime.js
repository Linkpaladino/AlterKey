import OBR, { buildImage, buildShape, buildLabel } from "@owlbear-rodeo/sdk";

import { getSettings } from "../settings/settings.repository";
import { createFavoritesService } from "./library.favorites.js";
import { createLibraryRepository } from "./library.repository.js";

export function createFavoritesRuntime() {
  return createFavoritesService({
    scene: OBR.scene,
    player: OBR.player,
    viewport: OBR.viewport,
    buildImage,
    buildShape,
    buildLabel,
    repository: createLibraryRepository(),
    isEnabled: async () => (await getSettings()).libraryEnabled,
  });
}
