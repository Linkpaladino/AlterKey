import { favoriteName, favoriteCategory, variantCount } from "../library.catalog.js";
import { element, button } from "./library.elements.js";
import { iconButton } from "./library.icons.js";

function thumbnail(record, name) {
  const frame = element("div", "", "thumbnail");
  const image = element("img");
  image.alt = name;
  image.loading = "lazy";
  image.decoding = "async";
  image.draggable = false;
  const placeholder = element("span", "—", "image-placeholder");
  placeholder.hidden = true;
  image.addEventListener("error", () => { image.hidden = true; placeholder.hidden = false; }, { once: true });
  if (record.snapshot.image?.url) image.src = record.snapshot.image.url;
  else { image.hidden = true; placeholder.hidden = false; }
  frame.append(image, placeholder);
  return frame;
}

export function renderCard(record, t, confirmId) {
  const name = favoriteName(record) || t("library.unnamed");
  const card = element("article", "", "favorite");
  card.dataset.id = record.id;
  const heading = element("strong", name, "favorite-name");
  heading.title = name;
  const count = variantCount(record);
  const subtitle = element("span", t(count === 1 ? "library.oneVariant" : "library.variantCount", { count }), "details");
  const category = element("span", favoriteCategory(record) || t("library.uncategorized"), "category");
  card.append(thumbnail(record, name), heading, subtitle, category);
  const actions = element("div", "", "card-actions");
  if (confirmId === record.id) {
    actions.append(button(t("library.confirmDelete"), "delete", record.id, "danger"), button(t("library.cancel"), "cancel"));
  } else {
    const insert = button(t("library.insert"), "insert", record.id, "primary insert-button");
    const more = element("div", "", "secondary-actions");
    more.append(
      iconButton(t("library.edit"), "edit", record.id, "pencil"),
      iconButton(t("library.duplicate"), "duplicate", record.id, "copy"),
      iconButton(t("library.remove"), "confirm", record.id, "trash"),
      iconButton(t("library.exportOne"), "export-one", record.id, "download")
    );
    actions.append(insert, more);
  }
  card.append(actions);
  return card;
}
