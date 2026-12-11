import { spawn } from "child_process";
import type { ChildProcess } from "child_process";

export interface InstallResult {
  code: number | null;
  signal: string | null;
  output: string;
}

export type OutputLineHandler = (line: string) => void;

/**
 * Execute `./setup.sh --auto-yes` in the cloned repository working directory.
 *
 * Streams each line of stdout/stderr to the provided handler as it is produced,
 * so the TUI can display real installation output without inventing progress.
 */
export function runInstaller(
  cwd: string,
  onLine: OutputLineHandler,
  onDone?: (result: InstallResult) => void,
): ChildProcess {
  const child = spawn("bash", ["./setup.sh", "--auto-yes"], {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let output = "";

  const handleData = (data: Buffer) => {
    const text = data.toString("utf8");
    output += text;
    // Split into lines, preserving partial lines across chunks.
    const parts = text.split("\n");
    for (let i = 0; i < parts.length - 1; i++) {
      onLine(parts[i]);
    }
    // Keep the trailing partial for the next chunk.
  };

  child.stdout.on("data", handleData);
  child.stderr.on("data", handleData);

  child.on("close", (code, signal) => {
    // Flush any remaining partial line.
    const last = output.split("\n").pop();
    if (last && last.length > 0) {
      // Avoid double-flushing a trailing newline-produced empty.
      onLine(last);
    }
    onDone?.({ code, signal, output });
  });

  return child;
}

export function terminateInstaller(child: ChildProcess): void {
  if (!child.killed) {
    child.kill("SIGTERM");
  }
}
