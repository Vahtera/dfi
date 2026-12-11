#!/usr/bin/env bash
# start.sh — DFI bootstrap launcher
#
# One-command entry point for DFI (Dotfiles Installer).
#
# What it does:
#   1. Checks for Bun (installs it without root if missing).
#   2. Checks for git.
#   3. Installs Node/Bun dependencies.
#   4. Type-checks the project (`bun run build`).
#   5. Launches the TUI (`bun run start`).
#   6. Cleans up the cloned dotfiles temp directory on exit / Ctrl+C.
#
# Usage: ./start.sh   or   curl -fsSL ... | bash
#
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUN_BIN="${BUN:-${HOME}/.bun/bin/bun}"
DOTFILES_REPO="https://github.com/Vahtera/dotfiles"

log() { printf '[dfi] %s\n' "$*"; }
err() { printf '[dfi] error: %s\n' "$*" >&2; }

have() { command -v "$1" >/dev/null 2>&1; }

# ---------------------------------------------------------------------------
# Cleanup: remove the dotfiles clone temp dir on exit / Ctrl+C.
# ---------------------------------------------------------------------------
CLEANUP_DIRS=()
cleanup() {
  for d in "${CLEANUP_DIRS[@]:-}"; do
    if [[ -n "$d" && -d "$d" ]]; then
      log "cleaning up $d"
      rm -rf "$d" 2>/dev/null || true
    fi
  done
}
trap cleanup EXIT INT TERM

# ---------------------------------------------------------------------------
# 1. Bun
# ---------------------------------------------------------------------------
if ! have bun && [[ -x "$BUN_BIN" ]]; then
  export PATH="$HOME/.bun/bin:$PATH"
fi

if ! have bun; then
  log "Bun not found. Installing Bun without root..."
  curl -fsSL https://bun.sh/install | bash -s "bun-v1.4.5"
  export PATH="$HOME/.bun/bin:$PATH"
  if ! have bun; then
    err "Bun installation failed. Install Bun manually (https://bun.sh) and re-run."
    exit 1
  fi
fi

log "Using Bun: $(bun --version)"

# ---------------------------------------------------------------------------
# 2. git
# ---------------------------------------------------------------------------
if ! have git; then
  err "git is required but not installed. Please install git and re-run."
  exit 1
fi

# ---------------------------------------------------------------------------
# 3. Install dependencies
# ---------------------------------------------------------------------------
cd "$PROJECT_DIR"
log "Installing dependencies..."
bun install --frozen-lockfile 2>/dev/null || bun install

# ---------------------------------------------------------------------------
# 4. Type-check
# ---------------------------------------------------------------------------
log "Type-checking..."
bun run build

# ---------------------------------------------------------------------------
# 5. Launch
# ---------------------------------------------------------------------------
log "Launching DFI TUI..."
bun run start
