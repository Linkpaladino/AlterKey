import { favoriteName, favoriteCategory, MAX_NAME, MAX_CATEGORY } from "../library.catalog.js";
import { element, button, field, option } from "./library.elements.js";

export function renderEditor(container, record, categories, t) {
  container.replaceChildren();
  if (!record) { container.hidden = true; return; }
  container.hidden = false;
  const name = element("input");
  name.id = "favorite-name";
  name.value = favoriteName(record);
  name.maxLength = MAX_NAME;
  name.placeholder = t("library.unnamed");
  const category = element("input");
  category.id = "favorite-category";
  category.value = favoriteCategory(record);
  category.maxLength = MAX_CATEGORY;
  category.setAttribute("list", "library-category-options");
  const suggestions = element("datalist");
  suggestions.id = "library-category-options";
  for (const value of categories) suggestions.append(option(value, value));
  const replace = element("input");
  replace.type = "checkbox";
  replace.id = "replace-snapshot";
  const label = element("label", "", "replace-label");
  label.append(replace, element("span", t("library.replaceSnapshot")));
  const actions = element("div", "", "toolbar");
  actions.append(button(t("library.save"), "save-edit", record.id, "primary"), button(t("library.cancel"), "cancel-edit"));
  container.append(element("h2", t("library.edit")), field(t("library.favoriteName"), name), field(t("library.category"), category), suggestions, label, actions);
  name.focus();
}
