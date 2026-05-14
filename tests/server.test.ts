import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import type { RepoStatus } from "../src/git.js";
import { startServer } from "../src/server.js";

const status: RepoStatus = {
  repoRoot: "/tmp/repo",
  branch: "main",
  mode: "combined"
};

const patch = `diff --git a/example.ts b/example.ts
index 7898192..6178079 100644
--- a/example.ts
+++ b/example.ts
@@ -1 +1 @@
-const value = 1;
+const value = 2;
`;

test("server exposes html, status, and diff routes", async () => {
  const server = await startServer({
    host: "127.0.0.1",
    port: 0,
    status,
    collectDiff: async () => ({
      mode: "combined",
      repoRoot: "/tmp/repo",
      branch: "main",
      stagedPatch: patch,
      unstagedPatch: ""
    })
  });

  try {
    const html = await fetch(`${server.url}/`);
    const stylesheet = await fetch(`${server.url}/styles.css`);
    const font = await fetch(`${server.url}/Inter.woff2`);
    const apiStatus = await fetch(`${server.url}/api/status`).then((response) => response.json());
    const diff = await fetch(`${server.url}/api/diff`).then((response) => response.json());
    const splitDiff = await fetch(`${server.url}/api/diff?view=split`).then((response) => response.json());

    assert.equal(html.status, 200);
    const htmlText = await html.text();
    assert.match(htmlText, /data-diffsee-preload="staged-0"/);
    assert.match(htmlText, /<template shadowrootmode="open">/);
    assert.match(htmlText, /<link rel="stylesheet" href="\/styles\.css" \/>/);
    assert.equal(stylesheet.status, 200);
    assert.match(stylesheet.headers.get("content-type") ?? "", /text\/css/);
    assert.match(await stylesheet.text(), /--diffs-font-size:\s*14px/);
    assert.equal(font.status, 200);
    assert.match(font.headers.get("content-type") ?? "", /font\/woff2/);
    assert.ok((await font.arrayBuffer()).byteLength > 0);
    assert.deepEqual(apiStatus, status);
    assert.equal(diff.diff.stagedPatch, patch);
    assert.equal(diff.diff.unstagedPatch, "");
    assert.equal(diff.viewMode, "stacked");
    assert.equal(splitDiff.viewMode, "split");
    assert.equal(diff.sections[0].blocks.length, 1);
  } finally {
    await server.close();
  }
});

test("server auto port tries 42069 before a random port", async () => {
  const server = await startServer({
    host: "127.0.0.1",
    port: 0,
    status,
    collectDiff: async () => ({
      mode: "combined",
      repoRoot: "/tmp/repo",
      branch: "main",
      stagedPatch: "",
      unstagedPatch: ""
    })
  });

  try {
    assert.equal(server.url, "http://127.0.0.1:42069");
  } finally {
    await server.close();
  }
});

test("server auto port falls back when 42069 is unavailable", async () => {
  const blocker = createServer();
  await new Promise<void>((resolve, reject) => {
    blocker.once("error", reject);
    blocker.listen(42069, "127.0.0.1", () => {
      blocker.off("error", reject);
      resolve();
    });
  });

  const server = await startServer({
    host: "127.0.0.1",
    port: 0,
    status,
    collectDiff: async () => ({
      mode: "combined",
      repoRoot: "/tmp/repo",
      branch: "main",
      stagedPatch: "",
      unstagedPatch: ""
    })
  });

  try {
    assert.notEqual(server.url, "http://127.0.0.1:42069");
  } finally {
    await server.close();
    await new Promise<void>((resolve, reject) => blocker.close((error) => (error ? reject(error) : resolve())));
  }
});
