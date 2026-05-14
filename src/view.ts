import { preloadPatchFile } from "@pierre/diffs/ssr";

import type { DiffResponse } from "./git.js";

export const themes = [
  { id: "pierre-dark", label: "Pierre Dark", type: "dark" },
  { id: "pierre-light", label: "Pierre Light", type: "light" }
] as const;

export type Theme = (typeof themes)[number]["id"];

type RenderedDiff = Awaited<ReturnType<typeof preloadPatchFile<undefined>>>[number];

export type SsrDiffBlock = {
  id: string;
  preload: RenderedDiff;
};

export type RenderedDiffSection = {
  id: "staged" | "unstaged";
  label: string;
  blocks: SsrDiffBlock[];
};

export type RenderedDiffPage = {
  diff: DiffResponse;
  theme: Theme;
  sections: RenderedDiffSection[];
};

export function isTheme(value: string | null): value is Theme {
  return themes.some((theme) => theme.id === value);
}

export function defaultTheme(): Theme {
  return "pierre-dark";
}

export function styles() {
  return `<style>
    :root { color-scheme: dark; --page: #050505; --text: #eeeeee; --muted: #a5a5a5; --muted-strong: #cfcfcf; --panel: #181818; --panel-strong: #020202; --panel-soft: #242424; --border: #2a2a2a; --border-soft: #1f1f1f; --active: #2698ff; --button: #101010; --danger: #ff4d5a; --danger-soft: rgba(255, 77, 90, 0.24); --danger-text: #ffd0d0; }
    :root[data-theme="pierre-light"] { color-scheme: light; --page: #f8f8f6; --text: #161616; --muted: #656565; --muted-strong: #343434; --panel: #ffffff; --panel-strong: #fbfaf8; --panel-soft: #eeeeeb; --border: #d8d8d2; --border-soft: #e9e7e1; --active: #0969da; --button: #f2f2ee; --danger: #c01c28; --danger-soft: rgba(192, 28, 40, 0.12); --danger-text: #8a121b; }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--page); color: var(--text); font-family: Geist, ui-sans-serif, system-ui, sans-serif; }
    button { font: inherit; }
    #app { min-height: 100vh; }
    .shell { min-height: 100vh; padding: 0 24px 22px 24px; }
    .container { height: 48px; width: 100%; max-width: 100%; min-width: 0; margin: 0 auto; margin-bottom:8px; overflow: hidden; overflow-wrap: anywhere; }
    .shell-grid { max-width: 100%; margin: 0 auto; border-top: 1px solid var(--border-soft); padding-top: 50px; }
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
    .diff { overflow: auto; margin: 0; background: var(--panel-strong); border-top: 1px solid var(--border-soft); --diffs-font-size: 14px; }
    .empty, .error { border: 1px solid var(--border); border-radius: 0 0 7px 7px; padding: 24px; background: var(--panel-strong); color: var(--muted); font: 400 17px/24px Geist, ui-sans-serif, system-ui, sans-serif; }
    .error { border-color: var(--danger); background: var(--danger-soft); color: var(--danger-text); white-space: pre-wrap; }
    @media (max-width: 760px) { .shell { padding: 14px 10px 0; } .shell-grid { padding-top: 28px; } .workspace-header { grid-template-columns: 1fr; align-items: start; } .workspace-actions { padding-bottom: 0; } .editor-toolbar { margin-left: 38%; } }
  </style>`;
}

export function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function escapeJsonForHtml(value: unknown) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

export function changeSummary(diff: DiffResponse) {
  const patches = [diff.stagedPatch, diff.unstagedPatch].filter((patch) => patch.trim().length > 0);
  const changes = patches.reduce((total, patch) => total + (patch.match(/^@@ /gm)?.length ?? 0), 0);
  const files = patches.reduce((total, patch) => total + (patch.match(/^diff --git /gm)?.length ?? 0), 0);
  return `${changes} ${changes === 1 ? "change" : "changes"} in ${files} ${files === 1 ? "file" : "files"}`;
}

function patchSections(diff: DiffResponse) {
  return [
    { id: "staged" as const, label: "Staged", patch: diff.stagedPatch },
    { id: "unstaged" as const, label: "Unstaged", patch: diff.unstagedPatch }
  ].filter((section) => section.patch.trim().length > 0);
}

export async function renderDiffPage(diff: DiffResponse, theme: Theme): Promise<RenderedDiffPage> {
  const themeConfig = themes.find((candidate) => candidate.id === theme) ?? themes[0];
  const sections = (
    await Promise.all(
      patchSections(diff).map(async (section) => {
        const preloads = await preloadPatchFile({
          patch: section.patch,
          options: { diffStyle: "unified", theme: themeConfig.id, themeType: themeConfig.type }
        });

        return {
          id: section.id,
          label: section.label,
          blocks: preloads.map((preload, index) => ({ id: `${section.id}-${index}`, preload }))
        };
      })
    )
  ).filter((section) => section.blocks.length > 0);

  return { diff, theme, sections };
}

export function renderApp(page: RenderedDiffPage) {
  const themeOptions = themes.map((theme) => `<option value="${theme.id}"${theme.id === page.theme ? " selected" : ""}>${theme.label}</option>`).join("");
  const themeToggle = themes
    .map((theme) => `<button class="theme-option${theme.id === page.theme ? " theme-option-active" : ""}" data-action="theme" data-theme="${theme.id}" type="button" aria-pressed="${theme.id === page.theme}">${theme.type === "light" ? "Light" : "Dark"}</button>`)
    .join("");

  return `${styles()}
    <main class="shell">
      <div class="container">
        <h1 style="font-size:24px">Diffsee</h1>
      </div>
      <div class="shell-grid">
        <select class="theme-select" data-action="theme" aria-label="Theme">${themeOptions}</select>
        <div class="theme-toggle" aria-label="Theme">${themeToggle}</div>
        <section class="workspace-card" aria-label="Diff workspace">
          <header class="workspace-header">
            <h1 class="workspace-title">${escapeHtml(page.diff.repoRoot)}</h1>
            <div class="workspace-summary">${changeSummary(page.diff)}</div>
          </header>
          <div class="editor" aria-label="Diff editor">
            <div id="content">${renderContent(page.sections)}</div>
          </div>
        </section>
      </div>
    </main>`;
}

function renderContent(sections: RenderedDiffSection[]) {
  if (sections.length === 0) {
    return `<div class="empty">No staged or unstaged changes.</div>`;
  }

  return sections
    .map(
      (section) => `<section class="section">
        <h2>${section.label}</h2>
        ${section.blocks
          .map(
            (block) => `<div class="diff" data-diffsee-preload="${block.id}"><template shadowrootmode="open">${block.preload.prerenderedHTML}</template></div>
              <script type="application/json" id="diffsee-preload-${block.id}">${escapeJsonForHtml(block.preload)}</script>`
          )
          .join("")}
      </section>`
    )
    .join("");
}
