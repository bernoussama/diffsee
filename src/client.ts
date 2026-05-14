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

let presentation: "stacked" | "tabbed" = "stacked";
let activeTab: "staged" | "unstaged" = "staged";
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
    :root, :root[data-theme="pierre-dark"] { color-scheme: dark; --page: #0f1115; --text: #eef2f7; --muted: #9aa4b2; --panel: #151922; --panel-strong: #0b0e13; --border: #29303b; --button: #171b22; --button-border: #303744; --accent: #3156d4; --accent-text: #ffffff; --danger: #7f1d1d; --danger-text: #fecaca; }
    :root[data-theme="pierre-light"] { color-scheme: light; --page: #f5f1ea; --text: #201a14; --muted: #776c60; --panel: #fffaf0; --panel-strong: #eee6d5; --border: #d8cab5; --button: #fbf3e6; --button-border: #c9b79d; --accent: #3156d4; --accent-text: #ffffff; --danger: #b91c1c; --danger-text: #7f1d1d; }
    body { background: var(--page); color: var(--text); }
    .shell { padding: 24px; }
    .header { display: flex; justify-content: space-between; gap: 16px; align-items: center; margin-bottom: 20px; }
    .title { margin: 0; font-size: 20px; }
    .meta { color: var(--muted); font-size: 13px; margin-top: 4px; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
    .button, .theme-select { border: 1px solid var(--button-border); background: var(--button); color: var(--text); border-radius: 8px; padding: 8px 12px; }
    .button { cursor: pointer; }
    .button[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--accent-text); }
    .theme-select { cursor: pointer; }
    .section { background: var(--panel); border: 1px solid var(--border); border-radius: 12px; margin-bottom: 16px; overflow: hidden; }
    .section h2 { margin: 0; padding: 12px 16px; font-size: 15px; border-bottom: 1px solid var(--border); }
    .diff { overflow: auto; background: var(--panel-strong); }
    .empty, .error { border: 1px solid var(--border); border-radius: 12px; padding: 24px; background: var(--panel); color: var(--text); }
    .error { border-color: var(--danger); color: var(--danger-text); white-space: pre-wrap; }
    .tabs { display: flex; gap: 8px; margin-bottom: 16px; }
    @media (max-width: 640px) { .header { align-items: flex-start; flex-direction: column; } .actions { justify-content: flex-start; } }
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

function renderChrome(diff: DiffResponse) {
  const repoName = diff.repoRoot.split(/[\\/]/).filter(Boolean).at(-1) ?? diff.repoRoot;
  const themeOptions = themes.map((theme) => `<option value="${theme.id}"${theme.id === activeTheme ? " selected" : ""}>${theme.label}</option>`).join("");
  root.innerHTML = `${styles()}
    <main class="shell">
      <header class="header">
        <div>
          <h1 class="title">${escapeHtml(repoName)}</h1>
          <div class="meta">${escapeHtml(diff.branch ?? "detached HEAD")} · ${escapeHtml(diff.mode)}</div>
        </div>
        <div class="actions">
          <select class="theme-select" data-action="theme" aria-label="Theme">${themeOptions}</select>
          <button class="button" data-action="stacked" aria-pressed="${presentation === "stacked"}">Stacked</button>
          <button class="button" data-action="tabbed" aria-pressed="${presentation === "tabbed"}">Tabbed</button>
          <button class="button" data-action="refresh">Refresh</button>
        </div>
      </header>
      <div id="content"></div>
    </main>`;

  root.querySelector<HTMLSelectElement>('[data-action="theme"]')?.addEventListener("change", (event) => {
    const value = (event.currentTarget as HTMLSelectElement | null)?.value;
    if (value && isTheme(value)) {
      setTheme(value);
      void render();
    }
  });
  root.querySelector('[data-action="refresh"]')?.addEventListener("click", () => void render());
  root.querySelector('[data-action="stacked"]')?.addEventListener("click", () => {
    presentation = "stacked";
    void render();
  });
  root.querySelector('[data-action="tabbed"]')?.addEventListener("click", () => {
    presentation = "tabbed";
    void render();
  });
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

    const visibleSections = presentation === "stacked" ? sections : sections.filter((section) => section.id === activeTab || !sections.some((candidate) => candidate.id === activeTab));
    if (presentation === "tabbed") {
      const tabs = document.createElement("div");
      tabs.className = "tabs";
      for (const section of sections) {
        const button = document.createElement("button");
        button.className = "button";
        button.textContent = section.label;
        button.setAttribute("aria-pressed", String(section.id === activeTab));
        button.addEventListener("click", () => {
          activeTab = section.id;
          void render();
        });
        tabs.append(button);
      }
      content.append(tabs);
    }

    for (const section of visibleSections) {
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
