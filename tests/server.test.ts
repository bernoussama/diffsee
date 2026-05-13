import assert from "node:assert/strict";
import { test } from "node:test";

import type { RepoStatus } from "../src/git.js";
import { startServer } from "../src/server.js";

const status: RepoStatus = {
  repoRoot: "/tmp/repo",
  branch: "main",
  mode: "combined"
};

test("server exposes html, status, and diff routes", async () => {
  const server = await startServer({
    host: "127.0.0.1",
    port: 0,
    status,
    collectDiff: async () => ({
      mode: "combined",
      repoRoot: "/tmp/repo",
      branch: "main",
      stagedPatch: "staged patch",
      unstagedPatch: "unstaged patch"
    })
  });

  try {
    const html = await fetch(`${server.url}/`);
    const apiStatus = await fetch(`${server.url}/api/status`).then((response) => response.json());
    const diff = await fetch(`${server.url}/api/diff`).then((response) => response.json());

    assert.equal(html.status, 200);
    assert.match(await html.text(), /<div id="app"><\/div>/);
    assert.deepEqual(apiStatus, status);
    assert.equal(diff.stagedPatch, "staged patch");
    assert.equal(diff.unstagedPatch, "unstaged patch");
  } finally {
    await server.close();
  }
});
