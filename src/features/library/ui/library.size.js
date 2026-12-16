import OBR from "@owlbear-rodeo/sdk";
import { observeContentHeight } from "../../../shared/content-height.js";
import { libraryHeightLimit } from "../library.panel.js";

export function observeLibraryHeight(content, popoverId) {
  return observeContentHeight(content, {
    prepare: async () => libraryHeightLimit(await OBR.viewport.getHeight()),
    onPrepared: limit => content.style.setProperty("--library-height-limit", `${limit - 2}px`),
    setHeight: height => OBR.popover.setHeight(popoverId, height),
    onError: error => console.warn("[AlterKey Library] Resize panel", error),
  });
}
