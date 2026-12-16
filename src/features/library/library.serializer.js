import {
  ACTIVE_VARIANT_METADATA_KEY,
  EXTENSION_ID,
  VARIANTS_METADATA_KEY,
} from "../../config/constants.js";

import { boundedNumber, validImageSpan } from "../../shared/geometry-limits.js";

const VERSION = 1;
const METADATA_KEYS = [VARIANTS_METADATA_KEY, ACTIVE_VARIANT_METADATA_KEY, `${EXTENSION_ID}/shadow`];
const OPTIONAL_FIELDS = ["description", "disableHit", "disableAutoZIndex", "disableAttachmentBehavior"];

export function isLibraryToken(item) {
  return item?.type === "IMAGE" && item.layer === "CHARACTER" && !item.attachedTo;
}

export function captureToken(item) {
  if (!isLibraryToken(item)) throw new Error("Expected a standalone character token");
  const metadata = Object.fromEntries(METADATA_KEYS
    .filter(key => Object.hasOwn(item.metadata ?? {}, key))
    .map(key => [key, item.metadata[key]]));
  const optional = Object.fromEntries(OPTIONAL_FIELDS
    .filter(key => item[key] !== undefined)
    .map(key => [key, item[key]]));
  return structuredClone({
    version: VERSION,
    image: item.image,
    grid: item.grid,
    name: item.name,
    text: item.text,
    textItemType: item.textItemType,
    scale: item.scale,
    rotation: item.rotation,
    visible: item.visible,
    locked: item.locked,
    metadata,
    ...optional,
  });
}

export function rebuildToken(snapshot, position, buildImage) {
  if (snapshot?.version !== VERSION) throw new Error("Unsupported token snapshot version");
  if (!Number.isFinite(position?.x) || !Number.isFinite(position?.y)) {
    throw new Error("Invalid token position");
  }
  if (!validImageSpan(snapshot.image, snapshot.grid, snapshot.scale) || !boundedNumber(snapshot.rotation)) {
    throw new Error("Token exceeds safe geometry limits");
  }
  const token = structuredClone(snapshot);
  const builder = buildImage(token.image, token.grid)
    .layer("CHARACTER")
    .name(token.name)
    .position({ ...position })
    .rotation(token.rotation)
    .scale(token.scale)
    .visible(token.visible)
    .locked(token.locked)
    .text(token.text)
    .textItemType(token.textItemType)
    .metadata(token.metadata);
  for (const key of OPTIONAL_FIELDS) {
    if (token[key] !== undefined) builder[key](token[key]);
  }
  return builder.build();
}
