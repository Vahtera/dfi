#!/usr/bin/env bash
# start.sh — DFI bootstrap launcher
#
# One-command entry point for DFI (Dotfiles Installer).
#
# What it does:
#   1. Checks for git and curl.
#   2. Downloads the latest standalone DFI binary from the Vahtera/dfi GitHub repo.
#   3. Clones the Vahtera/dotfiles repo into a temp dir (fresh clone every launch).
#   4. Launches the DFI TUI, passing it the dotfiles directory.
#   5. Cleans up everything on exit / Ctrl+C (binary + dotfiles temp dir).
#
# No Bun or Node installation is required — the binary is self-contained.
#
# Usage: ./start.sh   or   bash -c "$(curl -fsSL ...)"
#
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DOTFILES_REPO="https://github.com/Vahtera/dotfiles"
DFI_REPO="https://github.com/Vahtera/dfi"

# Resolve latest release assets via the GitHub API (no auth needed for public repos).
LATEST_API="https://api.github.com/repos/Vahtera/dfi/releases/latest"

log() { printf '[dfi] %s\n' "$*"; }
err() { printf '[dfi] error: %s\n' "$*" >&2; }

have() { command -v "$1" >/dev/null 2>&1; }

# ---------------------------------------------------------------------------
# Cleanup: remove temp dirs (dotfiles clone + downloaded binary) on exit / signals.
# ---------------------------------------------------------------------------
CLEANUP_DIRS=()
CLEANUP_FILES=()
cleanup() {
  for d in "${CLEANUP_DIRS[@]:-}"; do
    if [[ -n "$d" && -d "$d" ]]; then
      log "cleaning up $d"
      rm -rf "$d" 2>/dev/null || true
    fi
  done
  for f in "${CLEANUP_FILES[@]:-}"; do
    if [[ -n "$f" && -f "$f" ]]; then
      log "removing $f"
      rm -f "$f" 2>/dev/null || true
    fi
  done
}
trap cleanup EXIT INT TERM

# ---------------------------------------------------------------------------
# 1. Prerequisites: git and curl
# ---------------------------------------------------------------------------
for req in git curl; do
  if ! have "$req"; then
    err "$req is required but not installed. Please install $req and re-run."
    exit 1
  fi
done

# ---------------------------------------------------------------------------
# 2. Download latest standalone DFI binary from GitHub releases
# ---------------------------------------------------------------------------
WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/dfi.XXXXXX")"
CLEANUP_DIRS+=("$WORK_DIR")

BINARY="$WORK_DIR/dfi"
log "Downloading latest DFI binary from $DFI_REPO ..."

# Determine the platform asset name.
PLATFORM="$(uname -s | tr '[:upper:]' '[:lower:]')"
ARCH="$(uname -m)"
case "$ARCH" in
  x86_64|amd64) ARCH="x86_64" ;;
  aarch64|arm64) ARCH="aarch64" ;;
esac

# Query the GitHub API for the latest release asset download URL.
ASSET_URL=""
if have jq; then
  API_RESPONSE="$(curl -fsSL "$LATEST_API" 2>/dev/null || true)"
  if [[ -n "$API_RESPONSE" ]]; then
    ASSET_URL="$(printf '%s' "$API_RESPONSE" | jq -r --arg platform "$PLATFORM" --arg arch "$ARCH" \
      '.assets[] | select(.name | test($platform + ".*" + $arch + "$")) | .browser_download_url' | head -n1)"
  fi
fi

# Fallback: try a predictable asset filename if the API lookup failed.
if [[ -z "$ASSET_URL" || "$ASSET_URL" == "null" ]]; then
  ASSET_URL="${DFI_REPO}/releases/latest/download/dfi-${PLATFORM}-${ARCH}"
fi

log "Fetching $ASSET_URL ..."
curl -fsSL --retry 3 --connect-timeout 20 -o "$BINARY" "$ASSET_URL"
chmod +x "$BINARY"
CLEANUP_FILES+=("$BINARY")

# ---------------------------------------------------------------------------
# 3. Clone dotfiles repo (fresh clone every launch, never reuse existing)
# ---------------------------------------------------------------------------
DOTFILES_TMP="$(mktemp -d "${TMPDIR:-/tmp}/dfi-dotfiles.XXXXXX")"
DOTFILES_DIR="$DOTFILES_TMP/dotfiles"
CLEANUP_DIRS+=("$DOTFILES_TMP")

log "Cloning dotfiles repository ($DOTFILES_REPO) ..."
git clone --depth 1 -- "$DOTFILES_REPO" "$DOTFILES_DIR" >/dev/null 2>&1

# ---------------------------------------------------------------------------
# 4. Launch DFI TUI, passing the dotfiles directory
# ---------------------------------------------------------------------------
log "Launching DFI TUI..."
"$BINARY" --dotfiles-dir "$DOTFILES_DIR"
