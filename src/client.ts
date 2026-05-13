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

let presentation: "stacked" | "tabbed" = "stacked";
let activeTab: "staged" | "unstaged" = "staged";

function styles() {
  return `<style>
    .shell { padding: 24px; }
    .header { display: flex; justify-content: space-between; gap: 16px; align-items: center; margin-bottom: 20px; }
    .title { margin: 0; font-size: 20px; }
    .meta { color: #9aa4b2; font-size: 13px; margin-top: 4px; }
    .actions { display: flex; gap: 8px; }
    .button { border: 1px solid #303744; background: #171b22; color: #eef2f7; border-radius: 8px; padding: 8px 12px; cursor: pointer; }
    .button[aria-pressed="true"] { background: #3156d4; border-color: #3156d4; }
    .section { background: #151922; border: 1px solid #29303b; border-radius: 12px; margin-bottom: 16px; overflow: hidden; }
    .section h2 { margin: 0; padding: 12px 16px; font-size: 15px; border-bottom: 1px solid #29303b; }
    .diff { overflow: auto; background: #0b0e13; }
    .empty, .error { border: 1px solid #29303b; border-radius: 12px; padding: 24px; background: #151922; color: #cbd5e1; }
    .error { border-color: #7f1d1d; color: #fecaca; white-space: pre-wrap; }
    .tabs { display: flex; gap: 8px; margin-bottom: 16px; }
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
  root.innerHTML = `${styles()}
    <main class="shell">
      <header class="header">
        <div>
          <h1 class="title">${escapeHtml(repoName)}</h1>
          <div class="meta">${escapeHtml(diff.branch ?? "detached HEAD")} · ${escapeHtml(diff.mode)}</div>
        </div>
        <div class="actions">
          <button class="button" data-action="stacked" aria-pressed="${presentation === "stacked"}">Stacked</button>
          <button class="button" data-action="tabbed" aria-pressed="${presentation === "tabbed"}">Tabbed</button>
          <button class="button" data-action="refresh">Refresh</button>
        </div>
      </header>
      <div id="content"></div>
    </main>`;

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
  const patches = parsePatchFiles(patch, prefix, true);
  for (const fileDiff of patches.flatMap((parsedPatch) => parsedPatch.files)) {
    const mount = document.createElement("div");
    mount.className = "diff";
    container.append(mount);
    new FileDiff({ diffStyle: "unified" }).render({ fileDiff, fileContainer: mount });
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
