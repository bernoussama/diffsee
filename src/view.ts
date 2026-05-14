import { preloadPatchFile } from "@pierre/diffs/ssr";

import type { DiffResponse } from "./git.js";
import { css } from "./generated/styles.js";

export const themes = [
  { id: "pierre-dark", label: "Pierre Dark", type: "dark" },
  { id: "pierre-light", label: "Pierre Light", type: "light" }
] as const;

export type Theme = (typeof themes)[number]["id"];
export type ViewMode = "stacked" | "split";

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
  viewMode: ViewMode;
  sections: RenderedDiffSection[];
};

export function isTheme(value: string | null): value is Theme {
  return themes.some((theme) => theme.id === value);
}

export function defaultTheme(): Theme {
  return "pierre-dark";
}

export function isViewMode(value: string | null): value is ViewMode {
  return value === "stacked" || value === "split";
}

export function defaultViewMode(): ViewMode {
  return "stacked";
}

export function styles() {
  return `<style>${css}</style>`;
}

const shellClass = "relative bg-background-stronger w-full min-h-screen flex flex-col";
const messageClass = "rounded-b-[7px] border border-[var(--border)] bg-[var(--panel-strong)] p-6 font-sans text-[17px] leading-6 text-[var(--muted)]";
const errorClass = `${messageClass} whitespace-pre-wrap border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger-text)]`;

function themeOptionClass(active: boolean) {
  return [
    "min-w-20 cursor-pointer border-0 px-[13px] py-2 font-sans text-sm font-semibold leading-none text-inherit focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--active)]",
    active ? "rounded-lg bg-[var(--button)] text-[var(--text)]" : "bg-transparent"
  ].join(" ");
}

function viewModeOptionClass(active: boolean) {
  return [
    "min-w-20 cursor-pointer border-0 px-[13px] py-2 font-sans text-sm font-semibold leading-none text-inherit focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--active)]",
    active ? "rounded-lg bg-[var(--button)] text-[var(--text)]" : "bg-transparent"
  ].join(" ");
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

function diffStyleForViewMode(viewMode: ViewMode) {
  return viewMode === "split" ? "split" : "unified";
}

export async function renderDiffPage(diff: DiffResponse, theme: Theme, viewMode: ViewMode = defaultViewMode()): Promise<RenderedDiffPage> {
  const themeConfig = themes.find((candidate) => candidate.id === theme) ?? themes[0];
  const sections = (
    await Promise.all(
      patchSections(diff).map(async (section) => {
        const preloads = await preloadPatchFile({
          patch: section.patch,
          options: { diffStyle: diffStyleForViewMode(viewMode), theme: themeConfig.id, themeType: themeConfig.type }
        });

        return {
          id: section.id,
          label: section.label,
          blocks: preloads.map((preload, index) => ({ id: `${section.id}-${index}`, preload }))
        };
      })
    )
  ).filter((section) => section.blocks.length > 0);

  return { diff, theme, viewMode, sections };
}

export function renderApp(page: RenderedDiffPage) {
  const themeOptions = themes.map((theme) => `<option value="${theme.id}"${theme.id === page.theme ? " selected" : ""}>${theme.label}</option>`).join("");
  const themeToggle = themes
    .map((theme) => `<button class="${themeOptionClass(theme.id === page.theme)}" data-action="theme" data-theme="${theme.id}" type="button" aria-pressed="${theme.id === page.theme}">${theme.type === "light" ? "Light" : "Dark"}</button>`)
    .join("");
  const viewModeToggle = (["stacked", "split"] as const)
    .map((viewMode) => `<button class="${viewModeOptionClass(viewMode === page.viewMode)}" data-action="view" data-view-mode="${viewMode}" type="button" aria-pressed="${viewMode === page.viewMode}">${viewMode === "split" ? "Split" : "Stacked"}</button>`)
    .join("");

  return `${styles()}
    <main class="${shellClass}" data-view-mode="${page.viewMode}">
      <div class="h-12 px-6 py-2 flex items-center justify-between self-stretch bg-background-base border-b border-(--border-soft)">
        <h1 class="text-2xl">Diffsee</h1>
<div>
        <select class="absolute h-px w-px overflow-hidden [clip:rect(0_0_0_0)]" data-action="theme-select" aria-label="Theme">${themeOptions}</select>
        <div class=" inline-grid grid-cols-2 overflow-hidden rounded-[10px] border border-(--border) bg-(--panel-soft) text-(--muted)" aria-label="Theme">${themeToggle}</div>
</div>
      </div>
      <div class="pb-6 px-6 max-w-full border-t border-(--border-soft) pt-12.5 max-[760px]:pt-7">
        <section class="overflow-hidden rounded-[7px] border border-(--border) bg-(--panel)" aria-label="Diff workspace">
          <header class="min-h-20 px-6 flex items-center justify-between gap-4 max-[760px]:items-start max-[760px]:flex-col max-[760px]:py-4">
            <h1 class="m-0 inline-block min-w-[min(470px,100%)] font-mono text-[19px] leading-[1.2] font-medium text-(--text)">${escapeHtml(page.diff.repoRoot)}</h1>
            <div class="flex items-center gap-4 max-[760px]:w-full max-[760px]:justify-between">
              <div class="text-sm font-semibold text-(--muted)">${changeSummary(page.diff)}</div>
              <div class="inline-grid grid-cols-2 overflow-hidden rounded-[10px] border border-(--border) bg-(--panel-soft) text-(--muted)" aria-label="Diff view">${viewModeToggle}</div>
            </div>
          </header>
          <div class="overflow-hidden bg-(--panel-strong)" aria-label="Diff editor">
            <div id="content">${renderContent(page.sections)}</div>
          </div>
        </section>
      </div>
    </main>`;
}

export function renderError(message: string) {
  return `${styles()}<main class="${shellClass}"><div class="${errorClass}">${escapeHtml(message)}</div></main>`;
}

function renderContent(sections: RenderedDiffSection[]) {
  if (sections.length === 0) {
    return `<div class="${messageClass}">No staged or unstaged changes.</div>`;
  }

  return sections
    .map(
      (section) => `<section class="overflow-hidden bg-[var(--panel-strong)] not-first:border-t not-first:border-[var(--border)]">
        <h2 class="m-0 border-b border-[var(--border-soft)] bg-[var(--panel-strong)] px-[17px] py-[13px] font-sans text-[13px] leading-4 font-semibold text-[var(--muted-strong)]">${section.label}</h2>
        ${section.blocks
          .map(
            (block) => `<div class="diff m-0 overflow-auto border-t border-[var(--border-soft)] bg-[var(--panel-strong)]" data-diffsee-preload="${block.id}"><template shadowrootmode="open">${block.preload.prerenderedHTML}</template></div>
              <script type="application/json" id="diffsee-preload-${block.id}">${escapeJsonForHtml(block.preload)}</script>`
          )
          .join("")}
      </section>`
    )
    .join("");
}
