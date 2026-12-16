import { boundedPositive, boundedVector, validGridDpi } from "../../shared/geometry-limits.js";
import { captureToken } from "./library.serializer.js";
import { validateLibraryAttachment, validateLibraryAttachments } from "./library.backup.validation.js";
import { MAX_ATTACHMENTS, validAttachmentMetadata } from "./library.attachments.validation.js";

const OPTIONAL = ["description", "disableHit", "disableAutoZIndex", "disableAttachmentBehavior"];
const TYPE_FIELDS = {
  IMAGE: ["image", "grid", "text", "textItemType"],
  SHAPE: ["width", "height", "shapeType", "style"],
  LABEL: ["text", "style"],
};

function skipped(item, reason) {
  console.info("[AlterKey] Attachment skipped", {
    reason, type: item.type, layer: item.layer, mime: item.image?.mime,
    metadataKeys: Object.keys(item.metadata ?? {}),
  });
  return undefined;
}

function captureAttachment(item, root) {
  if (item.attachedTo !== root.id) return undefined;
  if (!Object.hasOwn(TYPE_FIELDS, item.type)) return skipped(item, "unsupported type");
  if (item.disableAttachmentBehavior?.includes("COPY")) return skipped(item, "COPY disabled");
  const originalMetadata = item.metadata ?? {};
  const metadataAllowed = validAttachmentMetadata(originalMetadata, item.type, item.shapeType);
  if (!metadataAllowed && item.type !== "IMAGE") return skipped(item, "external metadata");
  // Preserve the visual image, but never clone unknown extension IDs or state.
  const metadata = metadataAllowed ? originalMetadata : {};
  const fields = [...TYPE_FIELDS[item.type], ...OPTIONAL];
  const snapshot = structuredClone({
    type: item.type, layer: item.layer, name: item.name, rotation: item.rotation, scale: item.scale,
    visible: item.visible, locked: item.locked, metadata,
    offset: { x: item.position.x - root.position.x, y: item.position.y - root.position.y },
    ...Object.fromEntries(fields.filter(key => item[key] !== undefined).map(key => [key, item[key]])),
  });
  return validateLibraryAttachment(snapshot) ? snapshot : skipped(item, "invalid snapshot or layer");
}

export async function captureWithAttachments(scene, item) {
  const snapshot = captureToken(item);
  let attached = (await scene.items.getItemAttachments([item.id])).filter(a => a.attachedTo === item.id);
  // Some attachment queries may omit a direct child; inspect shared scene items
  // once if none were returned. No subscriptions or polling are added.
  if (!attached.length) {
    attached = (await scene.items.getItems(a => a.attachedTo === item.id)).filter(a => a.attachedTo === item.id);
  }
  if (!attached.length) console.info("[AlterKey] No direct shared attachments found");
  const attachments = attached.filter(a => a.id !== item.id)
    .sort((a, b) => a.zIndex - b.zIndex)
    .map(a => captureAttachment(a, item)).filter(Boolean);
  if (!attachments.length) return snapshot;
  if (attachments.length > MAX_ATTACHMENTS) throw new Error("Too many supported attachments");
  const result = { ...snapshot, attachments, attachmentDpi: await scene.grid.getDpi() };
  if (!validateLibraryAttachments(result)) throw new Error("Invalid attachment geometry");
  return result;
}

export function rebuildAttachments(snapshot, root, dpi, builders) {
  if (!snapshot.attachments?.length) return [];
  if (!validateLibraryAttachments(snapshot) || !validGridDpi(dpi)) {
    throw new Error("Invalid attachments or scene grid");
  }
  const ratio = dpi / snapshot.attachmentDpi;
  return structuredClone(snapshot.attachments).map(a => {
    const offset = { x: a.offset.x * ratio, y: a.offset.y * ratio };
    const position = { x: root.position.x + offset.x, y: root.position.y + offset.y };
    if (!boundedVector(offset) || !Number.isFinite(position.x) || !Number.isFinite(position.y) ||
        (a.type === "SHAPE" && (!boundedPositive(a.width * ratio) || !boundedPositive(a.height * ratio)))) {
      throw new Error("Attachment exceeds safe geometry limits");
    }
    let builder;
    if (a.type === "IMAGE") builder = builders.buildImage(a.image, a.grid).text(a.text).textItemType(a.textItemType);
    if (a.type === "LABEL") builder = builders.buildLabel().text(a.text).style(a.style);
    if (a.type === "SHAPE") builder = builders.buildShape().shapeType(a.shapeType)
      .width(a.width * ratio).height(a.height * ratio).style(a.style);
    builder.layer(a.layer).name(a.name).attachedTo(root.id)
      .position(position)
      .rotation(a.rotation).scale(a.scale).visible(a.visible).locked(a.locked).metadata(a.metadata);
    for (const key of OPTIONAL) if (a[key] !== undefined) builder[key](a[key]);
    return builder.build();
  });
}
