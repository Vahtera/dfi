import { execFileSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import { tmpdir } from "os";

const DOTFILES_REPO = "https://github.com/Vahtera/dotfiles";

export interface CloneResult {
  dir: string;
  tmpDir: string;
}

/**
 * Clone the dotfiles repository into a fresh temporary directory.
 *
 * Always performs a fresh clone. Never reuses an existing clone.
 */
export function cloneDotfiles(): CloneResult {
  const rootTmp = fs.mkdtempSync(path.join(tmpdir(), "dfi-"));
  const cloneDir = path.join(rootTmp, "dotfiles");

  execFileSync("git", ["clone", "--depth", "1", "--", DOTFILES_REPO, cloneDir], {
    stdio: "pipe",
  });

  return { dir: cloneDir, tmpDir: rootTmp };
}

/** Remove a directory tree created by DFI, safely ignoring missing paths. */
export function removeDir(dir: string): void {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    // best effort
  }
}

/** Read a file from the cloned repository. */
export function readFile(filePath: string): string {
  return fs.readFileSync(filePath, "utf8");
}

/** Write a file atomically via a temp file in the same directory. */
export function writeFileAtomic(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  const tmp = path.join(dir, `.dfi-tmp-${process.pid}-${Math.random().toString(36).slice(2)}`);
  fs.writeFileSync(tmp, content, "utf8");
  fs.renameSync(tmp, filePath);
}
