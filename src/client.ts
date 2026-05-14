import { FileDiff, parsePatchFiles, wrapCoreCSS } from "@pierre/diffs";

type DiffResponse = {
  mode: "combined" | "staged" | "unstaged";
  repoRoot: string;
  branch: string | null;
  stagedPatch: string;
  unstagedPatch: string;
};

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("Missing #app container");
}
const root = app;

const themes = [
  { id: "pierre-dark", label: "Pierre Dark", type: "dark" },
  { id: "pierre-light", label: "Pierre Light", type: "light" }
] as const;
type Theme = (typeof themes)[number]["id"];

let activeTheme: Theme = readTheme();

function isTheme(value: string | null): value is Theme {
  return themes.some((theme) => theme.id === value);
}

function readTheme(): Theme {
  const storedTheme = localStorage.getItem("diffsee-theme");
  return isTheme(storedTheme) ? storedTheme : "pierre-dark";
}

function setTheme(theme: Theme) {
  activeTheme = theme;
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("diffsee-theme", theme);
}

setTheme(activeTheme);

function styles() {
  return `<style>
    :root { color-scheme: dark; --page: #050505; --text: #eeeeee; --muted: #a5a5a5; --muted-strong: #cfcfcf; --panel: #181818; --panel-strong: #020202; --panel-soft: #242424; --border: #2a2a2a; --border-soft: #1f1f1f; --active: #2698ff; --button: #101010; --danger: #ff4d5a; --danger-soft: rgba(255, 77, 90, 0.24); --danger-text: #ffd0d0; }
    :root[data-theme="pierre-light"] { color-scheme: light; --page: #f8f8f6; --text: #161616; --muted: #656565; --muted-strong: #343434; --panel: #ffffff; --panel-strong: #fbfaf8; --panel-soft: #eeeeeb; --border: #d8d8d2; --border-soft: #e9e7e1; --active: #0969da; --button: #f2f2ee; --danger: #c01c28; --danger-soft: rgba(192, 28, 40, 0.12); --danger-text: #8a121b; }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--page); color: var(--text); font-family: Geist, ui-sans-serif, system-ui, sans-serif; }
    .shell { min-height: 100vh; padding: 22px 24px 0; }
    .container { width: 100%; max-width: 1200px; min-width: 0; margin: 0 auto; overflow: hidden; overflow-wrap: anywhere; }
    .shell-grid { max-width: 1200px; margin: 0 auto; border-top: 1px solid var(--border-soft); padding-top: 50px; }
    .app-divider { height: 1px; background: var(--border-soft); }
    .theme-select { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .theme-toggle { display: inline-grid; grid-template-columns: 1fr 1fr; overflow: hidden; margin-bottom: 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-soft); color: var(--muted); }
    .theme-option { min-width: 80px; border: 0; padding: 8px 13px; background: transparent; color: inherit; font: 600 14px/1 Geist, ui-sans-serif, system-ui, sans-serif; cursor: pointer; }
    .theme-option-active { background: var(--button); color: var(--text); border-radius: 8px; }
    .workspace-card { overflow: hidden; border: 1px solid var(--border); border-radius: 7px 7px; background: var(--panel); }
    .workspace-header { display: grid; grid-template-columns: minmax(1fr, 0) auto; align-items: end; gap: 16px; min-height: 80px; padding: 10px; border-bottom: 1px solid var(--border-soft); }
    .workspace-title { display: inline-block; min-width: min(470px, 100%); margin: 0;  color: var(--text); font: 500 19px/1.2 "JetBrains Mono", ui-monospace, monospace; }
    .workspace-summary { color: var(--muted); font-size: 14px; font-weight: 600; }
    .workspace-actions { display: flex; align-items: center; gap: 12px; padding-bottom: 4px; }
    .button { min-height: 39px; min-width: 132px; border: 1px solid transparent; border-radius: 9px; background: var(--button); color: var(--text); font: 700 14px/1 Geist, ui-sans-serif, system-ui, sans-serif; cursor: pointer; }
    .button:focus-visible, .theme-option:focus-visible { outline: 2px solid var(--active); outline-offset: 2px; }
    .editor { overflow: hidden; background: var(--panel-strong); }
    .editor-toolbar { height: 0; width: 130px; margin-left: 345px; border-top: 2px solid var(--active); }
    .section { overflow: hidden; background: var(--panel-strong); }
    .section + .section { border-top: 1px solid var(--border); }
    .section h2 { margin: 0; padding: 13px 17px; border-bottom: 1px solid var(--border-soft); color: var(--muted-strong); background: var(--panel-strong); font: 600 13px/16px Geist, ui-sans-serif, system-ui, sans-serif; }
    .diff { overflow: auto; margin: 0; background: var(--panel-strong); border-top: 1px solid var(--border-soft); }
    .empty, .error { border: 1px solid var(--border); border-radius: 0 0 7px 7px; padding: 24px; background: var(--panel-strong); color: var(--muted); font: 400 17px/24px Geist, ui-sans-serif, system-ui, sans-serif; }
    .error { border-color: var(--danger); background: var(--danger-soft); color: var(--danger-text); white-space: pre-wrap; }
    @media (max-width: 760px) { .shell { padding: 14px 10px 0; } .shell-grid { padding-top: 28px; } .workspace-header { grid-template-columns: 1fr; align-items: start; } .workspace-actions { padding-bottom: 0; } .editor-toolbar { margin-left: 38%; } }
  </style>`;
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

async function fetchDiff() {
  const response = await fetch("/api/diff");
  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Request failed with ${response.status}`);
  }
  return response.json() as Promise<DiffResponse>;
}

function changeSummary(diff: DiffResponse) {
  const patches = [diff.stagedPatch, diff.unstagedPatch].filter((patch) => patch.trim().length > 0);
  const changes = patches.reduce((total, patch) => total + (patch.match(/^@@ /gm)?.length ?? 0), 0);
  const files = patches.reduce((total, patch) => total + (patch.match(/^diff --git /gm)?.length ?? 0), 0);
  return `${changes} ${changes === 1 ? "change" : "changes"} in ${files} ${files === 1 ? "file" : "files"}`;
}

function renderChrome(diff: DiffResponse) {
  const themeOptions = themes.map((theme) => `<option value="${theme.id}"${theme.id === activeTheme ? " selected" : ""}>${theme.label}</option>`).join("");
  const themeToggle = themes
    .map((theme) => `<button class="theme-option${theme.id === activeTheme ? " theme-option-active" : ""}" data-action="theme" data-theme="${theme.id}" type="button" aria-pressed="${theme.id === activeTheme}">${theme.type === "light" ? "Light" : "Dark"}</button>`)
    .join("");
  root.innerHTML = `${styles()}
    <main class="shell">
    <div class="container">
    <h1>Diffsee</h1>
    </div>
      <div class="shell-grid">
        <select class="theme-select" data-action="theme" aria-label="Theme">${themeOptions}</select>
        <div class="theme-toggle" aria-label="Theme">${themeToggle}</div>
        <section class="workspace-card" aria-label="Diff workspace">
          <header class="workspace-header">
              <h1 class="workspace-title">${escapeHtml(diff.repoRoot)}</h1>
              <div class="workspace-summary">${changeSummary(diff)}</div>
          </header>
          <div class="editor" aria-label="Diff editor">
            <div id="content"></div>
          </div>
        </section>
      </div>
    </main>`;

  root.querySelector<HTMLSelectElement>(".theme-select")?.addEventListener("change", (event) => {
    const value = (event.currentTarget as HTMLSelectElement | null)?.value;
    if (value && isTheme(value)) {
      setTheme(value);
      void render();
    }
  });
  root.querySelectorAll<HTMLButtonElement>('[data-action="theme"]').forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset.theme;
      if (value && isTheme(value)) {
        setTheme(value);
        void render();
      }
    });
  });
  root.querySelector('[data-action="refresh"]')?.addEventListener("click", () => void render());
}

function patchSections(diff: DiffResponse) {
  return [
    { id: "staged" as const, label: "Staged", patch: diff.stagedPatch },
    { id: "unstaged" as const, label: "Unstaged", patch: diff.unstagedPatch }
  ].filter((section) => section.patch.trim().length > 0);
}

function renderPatch(container: HTMLElement, patch: string, prefix: string) {
  const theme = themes.find((candidate) => candidate.id === activeTheme) ?? themes[0];
  const patches = parsePatchFiles(patch, prefix, true);
  for (const fileDiff of patches.flatMap((parsedPatch) => parsedPatch.files)) {
    const mount = document.createElement("div");
    mount.className = "diff";
    container.append(mount);
    new FileDiff({ diffStyle: "unified", theme: theme.id, themeType: theme.type }).render({ fileDiff, fileContainer: mount });
    const shadowRoot = mount.shadowRoot;
    if (shadowRoot) {
      const style = document.createElement("style");
      style.dataset.diffseeCoreStyle = "";
      style.textContent = wrapCoreCSS("");
      shadowRoot.prepend(style);
    }
  }
}

async function render() {
  try {
    const diff = await fetchDiff();
    renderChrome(diff);
    const content = root.querySelector<HTMLDivElement>("#content");
    if (!content) return;

    const sections = patchSections(diff);
    if (sections.length === 0) {
      content.innerHTML = `<div class="empty">No staged or unstaged changes.</div>`;
      return;
    }

    for (const section of sections) {
      const wrapper = document.createElement("section");
      wrapper.className = "section";
      wrapper.innerHTML = `<h2>${section.label}</h2>`;
      content.append(wrapper);
      renderPatch(wrapper, section.patch, section.id);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    root.innerHTML = `${styles()}<main class="shell"><div class="error">${escapeHtml(message)}</div></main>`;
  }
}

void render();
