import OBR from "@owlbear-rodeo/sdk";
import { observeContentHeight } from "../../../shared/content-height.js";

export function observeSettingsHeight(content) {
  return observeContentHeight(content, {
    setHeight: height => OBR.action.setHeight(height),
    onError: error => console.warn("[AlterKey] Resize settings height", error),
  });
}
