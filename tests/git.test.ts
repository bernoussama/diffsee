import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

import { collectDiff, getRepoStatus } from "../src/git.js";

const execFileAsync = promisify(execFile);

async function git(cwd: string, args: string[]) {
  await execFileAsync("git", args, { cwd });
}

async function withRepo(run: (repo: string) => Promise<void>) {
  const repo = await mkdtemp(join(tmpdir(), "diffsee-"));
  try {
    await git(repo, ["init"]);
    await git(repo, ["config", "user.email", "diffsee@example.com"]);
    await git(repo, ["config", "user.name", "Diffsee"]);
    await writeFile(join(repo, "file.txt"), "one\n");
    await git(repo, ["add", "file.txt"]);
    await git(repo, ["commit", "-m", "baseline"]);
    await writeFile(join(repo, "file.txt"), "one\nstaged\n");
    await git(repo, ["add", "file.txt"]);
    await writeFile(join(repo, "file.txt"), "one\nstaged\nunstaged\n");
    await run(repo);
  } finally {
    await rm(repo, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
}

test("collectDiff returns staged and unstaged patches in combined mode", async () => {
  await withRepo(async (repo) => {
    const status = await getRepoStatus(repo, "combined");
    const diff = await collectDiff(status, "combined");

    assert.equal(diff.mode, "combined");
    assert.equal(diff.repoRoot, repo);
    assert.match(diff.stagedPatch, /\+staged/);
    assert.match(diff.unstagedPatch, /\+unstaged/);
  });
});

test("collectDiff omits unselected patch sections", async () => {
  await withRepo(async (repo) => {
    const status = await getRepoStatus(repo, "staged");
    const diff = await collectDiff(status, "staged");

    assert.match(diff.stagedPatch, /\+staged/);
    assert.equal(diff.unstagedPatch, "");
  });
});

test("collectDiff includes untracked files in unstaged patches", async () => {
  await withRepo(async (repo) => {
    await writeFile(join(repo, "new-file.txt"), "untracked\n");

    const status = await getRepoStatus(repo, "unstaged");
    const diff = await collectDiff(status, "unstaged");

    assert.match(diff.unstagedPatch, /new file mode/);
    assert.match(diff.unstagedPatch, /\+untracked/);
    assert.match(diff.unstagedPatch, /new-file\.txt/);
  });
});

test("collectDiff normalizes tracked patch prefixes for Pierre diff parsing", async () => {
  await withRepo(async (repo) => {
    await git(repo, ["config", "diff.mnemonicPrefix", "true"]);

    const status = await getRepoStatus(repo, "combined");
    const diff = await collectDiff(status, "combined");

    assert.match(diff.stagedPatch, /^diff --git a\/file\.txt b\/file\.txt/m);
    assert.match(diff.unstagedPatch, /^diff --git a\/file\.txt b\/file\.txt/m);
  });
});
