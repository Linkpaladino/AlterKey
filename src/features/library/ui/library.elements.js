export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function button(text, action, id = "", className = "") {
  const node = element("button", text, className);
  node.type = "button";
  node.dataset.action = action;
  if (id) node.dataset.id = id;
  return node;
}

export function field(label, input) {
  const node = element("label", "", "field");
  node.append(element("span", label), input);
  return node;
}

export function option(text, value) {
  const node = element("option", text);
  node.value = value;
  return node;
}
