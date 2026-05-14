import assert from "node:assert/strict";
import { test } from "node:test";

import { renderApp, styles, type RenderedDiffPage } from "../src/view.js";

test("diff renderer uses a 14px code font", () => {
  assert.match(styles(), /--diffs-font-size:\s*14px/);
});

test("app shell allows document scrolling", () => {
  const page: RenderedDiffPage = {
    diff: {
      mode: "combined",
      repoRoot: "/tmp/repo",
      branch: "main",
      stagedPatch: "",
      unstagedPatch: ""
    },
    theme: "pierre-dark",
    viewMode: "stacked",
    sections: []
  };

  const html = renderApp(page);
  const shellClass = html.match(/<main class="([^"]*)"/)?.[1] ?? "";

  assert.match(shellClass, /(?:^|\s)min-h-screen(?:\s|$)/);
  assert.doesNotMatch(shellClass, /(?:^|\s)h-screen(?:\s|$)/);
  assert.doesNotMatch(shellClass, /(?:^|\s)overflow-hidden(?:\s|$)/);
  assert.doesNotMatch(styles(), /\.shell\s*\{/);
});

test("app shell renders a header toggle for stacked and split views", () => {
  const page: RenderedDiffPage = {
    diff: {
      mode: "combined",
      repoRoot: "/tmp/repo",
      branch: "main",
      stagedPatch: "",
      unstagedPatch: ""
    },
    theme: "pierre-dark",
    viewMode: "split",
    sections: []
  };

  const html = renderApp(page);

  assert.match(html, /aria-label="Diff view"/);
  assert.match(html, /data-action="view" data-view-mode="stacked"/);
  assert.match(html, /data-action="view" data-view-mode="split"[^>]*aria-pressed="true"/);
});
