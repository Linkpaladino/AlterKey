import { decodeBackup, MAX_BACKUP_BYTES } from "../library.backup.js";
import { element, button, option, field } from "./library.elements.js";

export function syncBackupConfirm(root) {
  const file = root.querySelector("#library-backup-file");
  const confirm = root.querySelector("#library-backup-confirm");
  const submit = root.querySelector("[data-action=import-backup]");
  if (file && confirm && submit) {
    submit.disabled = file.disabled || confirm.disabled || file.dataset.valid !== "true" || !confirm.checked;
  }
}

export function backupMenu(t) {
  const menu = element("details", "", "backup-menu");
  menu.append(element("summary", t("library.backupMenu")));
  const controls = element("div", "", "backup-controls");
  const file = element("input");
  file.type = "file";
  file.accept = ".json,application/json";
  file.id = "library-backup-file";
  const policy = element("select");
  policy.id = "library-backup-policy";
  for (const mode of ["skip", "replace", "keep"]) policy.append(option(t(`library.backup_${mode}`), mode));
  const preview = element("p", "", "hint");
  preview.id = "library-backup-preview";
  const confirm = element("input");
  confirm.type = "checkbox";
  confirm.id = "library-backup-confirm";
  const label = element("label", "", "replace-label");
  label.append(confirm, element("span", t("library.backupConfirm")));
  const actions = element("div", "", "toolbar");
  actions.append(button(t("library.exportAll"), "export-all"));
  const submit = button(t("library.importBackup"), "import-backup", "", "primary backup-confirm-button");
  submit.disabled = true;
  const update = () => syncBackupConfirm(menu);
  file.addEventListener("change", async () => {
    confirm.checked = false;
    file.dataset.valid = "false";
    update();
    const selected = file.files[0];
    preview.textContent = "";
    if (!selected) return;
    try {
      const records = decodeBackup(await readFile(selected));
      if (file.files[0] === selected) {
        file.dataset.valid = "true";
        preview.textContent = t("library.backupPreview", { count: records.length });
        update();
      }
    } catch { if (file.files[0] === selected) preview.textContent = t("library.backupInvalid"); }
  });
  policy.addEventListener("change", () => { confirm.checked = false; update(); });
  confirm.addEventListener("change", update);
  controls.append(actions, element("p", t("library.backupHint"), "hint"), field(t("library.backupFile"), file), field(t("library.backupPolicy"), policy), preview, label, submit);
  menu.append(controls);
  return menu;
}

async function readFile(file) {
  if (!file || file.size > MAX_BACKUP_BYTES) throw new Error("Invalid backup file");
  return file.text();
}

function download(json, id) {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `alterkey-${id ? "token" : "library"}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function handleBackupAction({ action, id, app, service, refresh, status, valid }) {
  if (action === "export-all" || action === "export-one") {
    const json = await service.exportBackup(action === "export-one" ? id : undefined);
    if (valid()) { download(json, action === "export-one" ? id : undefined); status("library.backupExported"); }
    return;
  }
  if (action !== "import-backup") return;
  const file = app.querySelector("#library-backup-file");
  const confirm = app.querySelector("#library-backup-confirm");
  if (!file.files[0] || file.dataset.valid !== "true" || !confirm.checked) { status("library.backupNeedsConfirm"); return; }
  const policy = app.querySelector("#library-backup-policy").value;
  let json;
  try { json = await readFile(file.files[0]); decodeBackup(json); }
  catch { status("library.backupInvalid"); return; }
  if (!valid()) return;
  const counts = await service.importBackup(json, policy);
  if (!valid()) return;
  file.value = "";
  file.dataset.valid = "false";
  confirm.checked = false;
  syncBackupConfirm(app);
  app.querySelector("#library-backup-preview").textContent = "";
  await refresh();
  if (valid()) status("library.backupImported", counts);
}
