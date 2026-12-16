import { boundedNumber, boundedVector, validGridDpi } from "../../shared/geometry-limits.js";

export const RING_KEY = "rodeo.owlbear.colored-rings/metadata";
export const MAX_ATTACHMENTS = 32;
const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
const number = v => Number.isFinite(v);
const positive = v => number(v) && v > 0 && v <= 1000000;
const nonnegative = v => number(v) && v >= 0 && v <= 1000000;
const unit = v => number(v) && v >= 0 && v <= 1;
const color = v => typeof v === "string" && v.length <= 128;
const vector = boundedVector;
const optional = (v, check) => v === undefined || check(v);
const bool = v => typeof v === "boolean";
const behaviors = ["VISIBLE", "SCALE", "ROTATION", "POSITION", "DELETE", "LOCKED"];

export function validAttachmentMetadata(value, type, shapeType) {
  if (!object(value)) return false;
  const keys = Object.keys(value);
  if (!keys.length) return true;
  const ring = value[RING_KEY];
  return type === "SHAPE" && shapeType === "CIRCLE" && keys.length === 1 && keys[0] === RING_KEY &&
    object(ring) && Object.keys(ring).length === 1 && ring.enabled === true;
}

function shapeStyle(s) {
  return object(s) && color(s.fillColor) && unit(s.fillOpacity) && color(s.strokeColor) &&
    unit(s.strokeOpacity) && nonnegative(s.strokeWidth) && Array.isArray(s.strokeDash) &&
    s.strokeDash.length <= 32 && s.strokeDash.every(nonnegative);
}

function labelStyle(s) {
  return object(s) && color(s.backgroundColor) && unit(s.backgroundOpacity) && nonnegative(s.cornerRadius) &&
    optional(s.pointerWidth, nonnegative) && optional(s.pointerHeight, nonnegative) &&
    optional(s.pointerDirection, v => ["UP", "DOWN", "LEFT", "RIGHT"].includes(v)) &&
    optional(s.minViewScale, nonnegative) && optional(s.maxViewScale, nonnegative);
}

export function validAttachment(a, { image, grid, text, string, validImageSpan }) {
  if (!object(a)) return false;
  const layers = ["ATTACHMENT", "MOUNT", "PROP", "TEXT", "DRAWING"];
  if (a.type === "IMAGE") layers.push("CHARACTER", "NOTE");
  if (!layers.includes(a.layer) ||
      !string(a.name) || !vector(a.offset) || !vector(a.scale) || !boundedNumber(a.rotation) ||
      !bool(a.visible) || !bool(a.locked) || !validAttachmentMetadata(a.metadata, a.type, a.shapeType) ||
      !optional(a.description, string) || !optional(a.disableHit, bool) || !optional(a.disableAutoZIndex, bool) ||
      !optional(a.disableAttachmentBehavior, v => Array.isArray(v) && v.every(x => behaviors.includes(x)))) return false;
  if (a.type === "IMAGE") return image(a.image) && grid(a.grid) && validImageSpan(a.image, a.grid, a.scale) && text(a.text) && ["LABEL", "TEXT"].includes(a.textItemType);
  if (a.type === "SHAPE") return positive(a.width) && positive(a.height) &&
    ["RECTANGLE", "CIRCLE", "TRIANGLE", "HEXAGON"].includes(a.shapeType) && shapeStyle(a.style);
  if (a.type === "LABEL") return text(a.text) && labelStyle(a.style);
  return false;
}

export function validAttachmentList(snapshot, checks) {
  if (snapshot.attachments === undefined) return snapshot.attachmentDpi === undefined;
  return validGridDpi(snapshot.attachmentDpi) && Array.isArray(snapshot.attachments) &&
    snapshot.attachments.length <= MAX_ATTACHMENTS && snapshot.attachments.every(a => validAttachment(a, checks));
}
