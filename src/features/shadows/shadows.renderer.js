import { buildEffect } from "@owlbear-rodeo/sdk";

import { EXTENSION_ID } from "../../config/constants";
import { getShadowGeometry } from "./shadows.geometry";
import { getShadowMask } from "./shadows.mask";
import { createMaskUniforms, createShadowShader } from "./shadows.shader";

import { DEFAULT_SHADOW, normalizeShadow } from "./shadows.config.js";

const shader = createShadowShader();
const maskUniforms = new WeakMap();
const PREVIEW_KEY = `${EXTENSION_ID}/shadow-preview`;

export function isShadowPreview(item) {
  return item.type === "EFFECT" && item.metadata?.[PREVIEW_KEY] === true;
}

export async function createPreview(token, sceneDpi, settings = DEFAULT_SHADOW) {
  const config = normalizeShadow(settings);
  const delta = (config.direction - DEFAULT_SHADOW.direction) * Math.PI / 180;
  const mask = await getShadowMask(token.image.url);
  if (!maskUniforms.has(mask)) maskUniforms.set(mask, createMaskUniforms(mask.alpha));
  const geometry = getShadowGeometry(token, mask.bounds, sceneDpi, config);
  const attachmentBehavior = ["SCALE", "ROTATION", "LOCKED", "COPY"];
  // Only the GM reconciler can create effects for hidden tokens.
  // Keep native visibility inheritance on all ordinary (visible) tokens.
  if (token.visible === false) attachmentBehavior.push("VISIBLE");
  const effect = buildEffect()
    .name("AlterKey — Shadow preview")
    .metadata({ [PREVIEW_KEY]: true })
    .effectType("STANDALONE")
    .width(geometry.width)
    .height(geometry.height)
    .position(geometry.position)
    // Let the scene engine follow the token during native dragging.
    .attachedTo(token.id)
    .visible(true)
    .disableAttachmentBehavior(attachmentBehavior)
    .layer("MOUNT")
    .locked(true)
    .disableHit(true)
    .disableAutoZIndex(true)
    .sksl(shader)
    .uniforms([
      ...maskUniforms.get(mask),
      { name: "groundAnchor", value: geometry.localAnchor },
      { name: "bodySize", value: geometry.bodySize },
      { name: "orientation", value: geometry.orientation },
      { name: "lightRotation", value: { x: Math.cos(delta), y: Math.sin(delta) } },
      { name: "shadowLength", value: config.length / DEFAULT_SHADOW.length },
      { name: "shadowOpacity", value: config.opacity / DEFAULT_SHADOW.opacity },
      { name: "softness", value: config.softness / 100 },
      { name: "contactEnabled", value: config.contact ? 1 : 0 },
    ])
    .build();
  return effect;
}
