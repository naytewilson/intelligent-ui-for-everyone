#!/bin/sh
# Native-first, zero-npm Wasm-fallback MCP launcher for the Intelligent UI Antigravity plugin.
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PLUGIN_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)

if [ -x "$HOME/.local/bin/iui" ]; then
  exec "$HOME/.local/bin/iui" mcp "$@"
fi

if command -v iui >/dev/null 2>&1; then
  exec iui mcp "$@"
fi

OS_NAME=$(uname -s | tr '[:upper:]' '[:lower:]')
ARCH_NAME=$(uname -m)
case "$ARCH_NAME" in
  amd64) ARCH_NAME="x86_64" ;;
  aarch64) ARCH_NAME="arm64" ;;
esac

BUNDLED_BIN="$PLUGIN_ROOT/bin/iui-${OS_NAME}-${ARCH_NAME}"
if [ -x "$BUNDLED_BIN" ] && "$BUNDLED_BIN" version >/dev/null 2>&1; then
  exec "$BUNDLED_BIN" mcp "$@"
fi

if command -v node >/dev/null 2>&1 && [ -f "$PLUGIN_ROOT/npm/bin/iui-wasm.mjs" ]; then
  exec node "$PLUGIN_ROOT/npm/bin/iui-wasm.mjs" mcp "$@"
fi

printf 'intelligent-ui: no native iui binary or Node.js 20+ Wasm runtime found.\n' >&2
exit 1
