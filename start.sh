#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ -f "$SCRIPT_DIR/setup.sh" ]]; then
  exec bash "$SCRIPT_DIR/setup.sh" "$@"
fi

bash -c "$(curl -fsSL https://raw.githubusercontent.com/Vahtera/dfi/main/setup.sh)"
