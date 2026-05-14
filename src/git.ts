import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { promisify } from "node:util";

export type DiffMode = "combined" | "staged" | "unstaged";

export type RepoStatus = {
  repoRoot: string;
  branch: string | null;
  mode: DiffMode;
};

export type DiffResponse = RepoStatus & {
  stagedPatch: string;
  unstagedPatch: string;
};

const execFileAsync = promisify(execFile);

async function runGit(cwd: string, args: string[]) {
  try {
    const { stdout } = await execFileAsync("git", args, { cwd, maxBuffer: 1024 * 1024 * 50 });
    return stdout;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Git command failed: git ${args.join(" ")}\n${message}`);
  }
}

async function runGitAllowingExitCode(cwd: string, args: string[], allowedExitCode: number) {
  try {
    const { stdout } = await execFileAsync("git", args, { cwd, maxBuffer: 1024 * 1024 * 50 });
    return stdout;
  } catch (error) {
    const childError = error as NodeJS.ErrnoException & { stdout?: string; code?: number };
    if (childError.code === allowedExitCode && typeof childError.stdout === "string") {
      return childError.stdout;
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Git command failed: git ${args.join(" ")}\n${message}`);
  }
}

async function listUntrackedFiles(repoRoot: string) {
  const output = await runGit(repoRoot, ["ls-files", "--others", "--exclude-standard", "-z"]);
  return output.split("\0").filter(Boolean);
}

async function collectUntrackedDiff(repoRoot: string) {
  const files = await listUntrackedFiles(repoRoot);
  const patches = await Promise.all(
    files.map((file) =>
      runGitAllowingExitCode(repoRoot, ["diff", "--no-index", "--binary", "--src-prefix=a/", "--dst-prefix=b/", "--", "/dev/null", file], 1)
    )
  );
  return patches.join("\n");
}

export async function getRepoStatus(path: string, mode: DiffMode): Promise<RepoStatus> {
  const targetPath = resolve(path);
  if (!existsSync(targetPath)) {
    throw new Error(`Target path does not exist: ${targetPath}`);
  }

  let repoRoot: string;
  try {
    repoRoot = (await runGit(targetPath, ["rev-parse", "--show-toplevel"])).trim();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Target path is not inside a Git worktree: ${targetPath}\n${message}`);
  }

  const branchOutput = (await runGit(repoRoot, ["branch", "--show-current"])).trim();
  return {
    repoRoot,
    branch: branchOutput || null,
    mode
  };
}

export async function collectDiff(status: RepoStatus, mode: DiffMode = status.mode): Promise<DiffResponse> {
  const [stagedPatch, trackedUnstagedPatch, untrackedPatch] = await Promise.all([
    mode === "combined" || mode === "staged" ? runGit(status.repoRoot, ["diff", "--cached", "--binary", "--src-prefix=a/", "--dst-prefix=b/"]) : "",
    mode === "combined" || mode === "unstaged" ? runGit(status.repoRoot, ["diff", "--binary", "--src-prefix=a/", "--dst-prefix=b/"]) : "",
    mode === "combined" || mode === "unstaged" ? collectUntrackedDiff(status.repoRoot) : ""
  ]);
  const unstagedPatch = [trackedUnstagedPatch, untrackedPatch].filter((patch) => patch.length > 0).join("\n");

  return {
    ...status,
    mode,
    stagedPatch,
    unstagedPatch
  };
}
