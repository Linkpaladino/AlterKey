import OBR from "@owlbear-rodeo/sdk";
import { observeContentHeight } from "../../../shared/content-height.js";

export function observeShadowHeight(content, popoverId) {
  return observeContentHeight(content, {
    setHeight: height => OBR.popover.setHeight(popoverId, height),
    onError: error => console.warn("[AlterKey Shadows] Resize editor", error),
  });
}
