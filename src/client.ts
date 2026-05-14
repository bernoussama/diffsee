import { FileDiff } from "@pierre/diffs";

import { defaultTheme, defaultViewMode, isTheme, isViewMode, renderApp, renderError, type RenderedDiffPage, type Theme, type ViewMode } from "./view.js";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("Missing #app container");
}
const root = app;

let activeTheme: Theme = readTheme();
let activeViewMode: ViewMode = readViewMode();

function readTheme(): Theme {
  const storedTheme = localStorage.getItem("diffsee-theme");
  return isTheme(storedTheme) ? storedTheme : defaultTheme();
}

function setTheme(theme: Theme) {
  activeTheme = theme;
  document.documentElement.dataset.theme = theme;
  document.cookie = `diffsee-theme=${theme}; Path=/; SameSite=Lax; Max-Age=31536000`;
  localStorage.setItem("diffsee-theme", theme);
}

function readViewMode(): ViewMode {
  const storedViewMode = localStorage.getItem("diffsee-view-mode");
  return isViewMode(storedViewMode) ? storedViewMode : defaultViewMode();
}

function setViewMode(viewMode: ViewMode) {
  activeViewMode = viewMode;
  localStorage.setItem("diffsee-view-mode", viewMode);
  document.cookie = `diffsee-view-mode=${viewMode}; Path=/; SameSite=Lax; Max-Age=31536000`;
}

async function fetchRenderedDiff() {
  const response = await fetch(`/api/diff?theme=${encodeURIComponent(activeTheme)}&view=${encodeURIComponent(activeViewMode)}`);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Request failed with ${response.status}`);
  }
  return response.json() as Promise<RenderedDiffPage>;
}

function readPreload(id: string) {
  const script = document.getElementById(`diffsee-preload-${id}`);
  if (!script?.textContent) {
    throw new Error(`Missing SSR preload data for ${id}`);
  }
  return JSON.parse(script.textContent) as Parameters<FileDiff["hydrate"]>[0];
}

function hydrateDiffs() {
  root.querySelectorAll<HTMLElement>("[data-diffsee-preload]").forEach((mount) => {
    const id = mount.dataset.diffseePreload;
    if (!id) return;
    new FileDiff().hydrate({ ...readPreload(id), fileContainer: mount });
  });
}

function bindChrome() {
  root.querySelector<HTMLSelectElement>('[data-action="theme-select"]')?.addEventListener("change", (event) => {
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

  root.querySelectorAll<HTMLButtonElement>('[data-action="view"]').forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset.viewMode;
      if (value && isViewMode(value)) {
        setViewMode(value);
        void render();
      }
    });
  });
}

async function render() {
  try {
    const page = await fetchRenderedDiff();
    root.innerHTML = renderApp(page);
    bindChrome();
    hydrateDiffs();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    root.innerHTML = renderError(message);
  }
}

setTheme(activeTheme);
setViewMode(activeViewMode);
bindChrome();
hydrateDiffs();

if (document.documentElement.dataset.theme !== activeTheme || root.querySelector<HTMLElement>("[data-view-mode]")?.dataset.viewMode !== activeViewMode) {
  void render();
}
