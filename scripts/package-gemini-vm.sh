#!/bin/sh
# Builds the self-contained offline tarball for Gemini Agent's cloud persistent storage VM.
# Bundles Linux x86_64 (+ optional macOS arm64) native Blood binaries, zero-import iui.wasm,
# iui-wasm.mjs fallback, SKILL.md, examples, GEMINI_AGENT_GUIDE.md, and install-gemini-vm.sh.
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
REPO_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
VERSION="0.8.1"
LINUX_BIN="/home/nayte/.local/bin/iui"
DARWIN_BIN=""
OUT_DIR="$REPO_ROOT/dist"

while [ $# -gt 0 ]; do
  case "$1" in
    --linux-bin) LINUX_BIN="$2"; shift 2 ;;
    --darwin-bin) DARWIN_BIN="$2"; shift 2 ;;
    --out-dir) OUT_DIR="$2"; shift 2 ;;
    --version) VERSION="$2"; shift 2 ;;
    -h|--help)
      printf 'Usage: package-gemini-vm.sh [--linux-bin <path>] [--darwin-bin <path>] [--out-dir <dir>] [--version <x.y.z>]\n'
      exit 0
      ;;
    *)
      printf 'package-gemini-vm.sh: unknown option: %s\n' "$1" >&2
      exit 2
      ;;
  esac
done

mkdir -p "$OUT_DIR"
WORK=$(mktemp -d "${TMPDIR:-/tmp}/iui-gemini-vm.XXXXXX")
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

STAGE="$WORK/iui-gemini-cloud-vm"
mkdir -p "$STAGE/bin" "$STAGE/wasm" "$STAGE/skills/intelligent-ui" "$STAGE/examples"

cp -f "$REPO_ROOT/bundle/install-gemini-vm.sh" "$STAGE/install-gemini-vm.sh"
cp -f "$REPO_ROOT/bundle/GEMINI_AGENT_GUIDE.md" "$STAGE/GEMINI_AGENT_GUIDE.md"
chmod +x "$STAGE/install-gemini-vm.sh"

if [ -n "$LINUX_BIN" ] && [ -f "$LINUX_BIN" ]; then
  cp -f "$LINUX_BIN" "$STAGE/bin/iui-linux-x86_64"
  chmod +x "$STAGE/bin/iui-linux-x86_64"
fi

if [ -n "$DARWIN_BIN" ] && [ -f "$DARWIN_BIN" ]; then
  cp -f "$DARWIN_BIN" "$STAGE/bin/iui-darwin-arm64"
  chmod +x "$STAGE/bin/iui-darwin-arm64"
fi

cp -f "$REPO_ROOT/docs/iui.wasm" "$STAGE/wasm/iui.wasm"
cp -f "$REPO_ROOT/npm/bin/iui-wasm.mjs" "$STAGE/wasm/iui-wasm.mjs"
chmod +x "$STAGE/wasm/iui-wasm.mjs"

cp -f "$REPO_ROOT/skills/intelligent-ui/SKILL.md" "$STAGE/skills/intelligent-ui/SKILL.md"
cp -f "$REPO_ROOT/examples/blood-v028-performance.json" "$STAGE/examples/"
cp -f "$REPO_ROOT/examples/chatgpt6-v080-showcase.json" "$STAGE/examples/"
cp -f "$REPO_ROOT/examples/fleet-telemetry.csv" "$STAGE/examples/"

TAR_MAIN="$OUT_DIR/iui-gemini-cloud-vm.tar.gz"
TAR_VER="$OUT_DIR/iui-gemini-cloud-vm-v${VERSION}.tar.gz"
tar -C "$WORK" -czf "$TAR_MAIN" iui-gemini-cloud-vm
cp -f "$TAR_MAIN" "$TAR_VER"

if command -v sha256sum >/dev/null 2>&1; then
  (cd "$OUT_DIR" && sha256sum "$(basename -- "$TAR_MAIN")" "$(basename -- "$TAR_VER")" > iui-gemini-cloud-vm.SHA256SUMS.txt)
fi

ls -lh "$TAR_MAIN" "$TAR_VER"
