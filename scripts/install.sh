#!/bin/sh
# Zero-npm installer for Intelligent UI for Everyone (iui) on Linux and macOS.
# Works identically from a local checkout or piped standalone:
#   curl -fsSL https://naytewilson.github.io/intelligent-ui-for-everyone/install.sh | sh
set -eu

REPO_SLUG="naytewilson/intelligent-ui-for-everyone"
BIN_DIR="$HOME/.local/bin"
SKILL_DEST="$HOME/.agents/skills/intelligent-ui"
MODE="auto"
RELEASE_TAG="latest"
RUN_SETUP=0

# Detect checkout root only when executed as a real file (not piped via sh -s / curl | sh).
REPO_ROOT=""
case "$0" in
  sh|-sh|dash|-dash|bash|-bash|/bin/sh|/bin/dash|/bin/bash)
    REPO_ROOT=""
    ;;
  *)
    if [ -f "$0" ]; then
      SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
      CAND_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
      if [ -f "$CAND_ROOT/package.blood" ]; then
        REPO_ROOT="$CAND_ROOT"
      fi
    fi
    ;;
esac

usage() {
  cat <<'EOF'
Usage: install.sh [--binary|--source] [--tag <vX.Y.Z>] [--setup]

Options:
  --binary       Download prebuilt release tarball (default when piped / outside checkout).
  --source       Build from local Blood source checkout.
  --tag <tag>    Release tag to download when using --binary (default: latest).
  --setup        Run `iui setup` after installing to wire Antigravity/Claude/Codex/Cursor.
  -h, --help     Show this help message.
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --binary)
      MODE="binary"
      shift
      ;;
    --source)
      MODE="source"
      shift
      ;;
    --setup)
      RUN_SETUP=1
      shift
      ;;
    --tag)
      if [ $# -lt 2 ]; then
        printf 'install.sh: --tag requires a value\n' >&2
        exit 2
      fi
      RELEASE_TAG="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      printf 'install.sh: unknown option: %s\n' "$1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

# Pin /usr/bin before Swift toolchains or alternate clang wrappers in PATH.
PATH="/usr/bin:/bin:$PATH"
export PATH

if [ "$MODE" = "auto" ]; then
  if [ -n "$REPO_ROOT" ] && command -v blood >/dev/null 2>&1; then
    MODE="source"
  else
    MODE="binary"
  fi
fi

OS_RAW=$(uname -s)
ARCH_RAW=$(uname -m)
case "$OS_RAW" in
  Linux) OS_NAME="linux" ;;
  Darwin) OS_NAME="darwin" ;;
  *)
    printf 'install.sh: unsupported OS: %s\n' "$OS_RAW" >&2
    exit 1
    ;;
esac

case "$ARCH_RAW" in
  x86_64|amd64) ARCH_NAME="x86_64" ;;
  arm64|aarch64) ARCH_NAME="arm64" ;;
  *)
    printf 'install.sh: unsupported architecture: %s\n' "$ARCH_RAW" >&2
    exit 1
    ;;
esac

mkdir -p "$BIN_DIR"
SKILL_INSTALLED=0

install_skill_from() {
  src="$1"
  if [ -n "$src" ] && [ -f "$src" ]; then
    mkdir -p "$SKILL_DEST"
    cp "$src" "$SKILL_DEST/SKILL.md"
    mkdir -p "$HOME/.claude/skills" "$HOME/.codex/skills"
    ln -sfn "$SKILL_DEST" "$HOME/.claude/skills/intelligent-ui"
    ln -sfn "$SKILL_DEST" "$HOME/.codex/skills/intelligent-ui"
    printf 'Installed skill: %s/SKILL.md\n' "$SKILL_DEST"
    SKILL_INSTALLED=1
  fi
}

install_from_source() {
  if [ -z "$REPO_ROOT" ] || [ ! -f "$REPO_ROOT/package.blood" ]; then
    printf 'install.sh: --source requires running from inside the repository checkout.\n' >&2
    exit 1
  fi
  if ! command -v blood >/dev/null 2>&1; then
    printf 'install.sh: blood compiler not found in PATH.\n' >&2
    printf 'Install Blood or rerun with --binary to download a release tarball.\n' >&2
    exit 1
  fi
  printf 'Detected %s/%s; using %s\n' "$OS_NAME" "$ARCH_NAME" "$(blood --version)"
  BUILD_OUT="$BIN_DIR/iui.tmp.$$"
  (
    cd "$REPO_ROOT"
    blood build --release --opt z --lto full -o "$BUILD_OUT"
  )
  chmod +x "$BUILD_OUT"
  mv "$BUILD_OUT" "$BIN_DIR/iui"
  printf 'Installed binary: %s\n' "$BIN_DIR/iui"
  install_skill_from "$REPO_ROOT/skills/intelligent-ui/SKILL.md"
}

install_from_binary() {
  if ! command -v curl >/dev/null 2>&1; then
    printf 'install.sh: curl is required for --binary mode.\n' >&2
    exit 1
  fi
  TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/iui-install.XXXXXX")
  trap 'rm -rf "$TMP_DIR"' EXIT HUP INT TERM

  if [ "$RELEASE_TAG" = "latest" ]; then
    BASE_URL="https://github.com/${REPO_SLUG}/releases/latest/download"
  else
    BASE_URL="https://github.com/${REPO_SLUG}/releases/download/${RELEASE_TAG}"
  fi

  TAR_CANDIDATE="iui-${OS_NAME}-${ARCH_NAME}.tar.gz"
  ARCHIVE="$TMP_DIR/$TAR_CANDIDATE"
  URL="${BASE_URL}/${TAR_CANDIDATE}"
  printf 'Downloading %s\n' "$URL"
  if curl -fsSL "$URL" -o "$ARCHIVE"; then
    tar -C "$TMP_DIR" -xzf "$ARCHIVE"
    FOUND_BIN=$(find "$TMP_DIR" -type f -name iui | head -n 1 || true)
    FOUND_SKILL=$(find "$TMP_DIR" -type f -name SKILL.md | head -n 1 || true)
    if [ -n "$FOUND_BIN" ]; then
      chmod +x "$FOUND_BIN"
      mv "$FOUND_BIN" "$BIN_DIR/iui"
      printf 'Installed binary: %s\n' "$BIN_DIR/iui"
      install_skill_from "$FOUND_SKILL"
      return 0
    fi
  fi

  if command -v node >/dev/null 2>&1; then
    NODE_MAJOR=$(node -p "Number(process.versions.node.split('.')[0])" 2>/dev/null || printf '0')
    if [ "$NODE_MAJOR" -ge 20 ]; then
      WASM_URL="${BASE_URL}/intelligent-ui-for-everyone-wasm.tar.gz"
      WASM_ARCHIVE="$TMP_DIR/iui-wasm.tar.gz"
      WASM_DEST="$HOME/.local/share/iui-wasm"
      printf 'Native tarball unavailable for %s/%s; falling back to %s\n' "$OS_NAME" "$ARCH_NAME" "$WASM_URL"
      if curl -fsSL "$WASM_URL" -o "$WASM_ARCHIVE"; then
        rm -rf "$WASM_DEST"
        mkdir -p "$WASM_DEST"
        tar -C "$WASM_DEST" -xzf "$WASM_ARCHIVE" --strip-components=1
        cat > "$BIN_DIR/iui" <<EOF
#!/bin/sh
exec node "$WASM_DEST/npm/bin/iui-wasm.mjs" "\$@"
EOF
        chmod +x "$BIN_DIR/iui"
        printf 'Installed Wasm CLI launcher: %s\n' "$BIN_DIR/iui"
        install_skill_from "$WASM_DEST/skills/intelligent-ui/SKILL.md"
        return 0
      fi
    fi
  fi

  printf 'install.sh: failed to download %s (and Wasm fallback unavailable).\n' "$URL" >&2
  printf 'Try building from source or check available release assets.\n' >&2
  exit 1
}

if [ "$MODE" = "source" ]; then
  install_from_source
else
  install_from_binary
fi

if [ "$SKILL_INSTALLED" -eq 0 ] && [ -n "$REPO_ROOT" ]; then
  install_skill_from "$REPO_ROOT/skills/intelligent-ui/SKILL.md"
fi

if [ "$RUN_SETUP" -eq 1 ]; then
  "$BIN_DIR/iui" setup
fi

printf 'Done. Verify with: %s version\n' "$BIN_DIR/iui"
if [ "$RUN_SETUP" -eq 0 ]; then
  printf 'Wire MCP clients automatically with: %s setup\n' "$BIN_DIR/iui"
fi
