#!/bin/sh
# Offline self-contained installer for Gemini Agent's cloud persistent storage VM.
# Zero network calls, zero npm login, zero Python.
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
IUI_HOME="${IUI_HOME:-$HOME/.local/share/intelligent-ui}"
BIN_DIR="${IUI_BIN_DIR:-$HOME/.local/bin}"

while [ $# -gt 0 ]; do
  case "$1" in
    --prefix)
      if [ $# -lt 2 ]; then
        printf 'install-gemini-vm.sh: --prefix requires a directory\n' >&2
        exit 2
      fi
      IUI_HOME="$2"
      shift 2
      ;;
    --bin-dir)
      if [ $# -lt 2 ]; then
        printf 'install-gemini-vm.sh: --bin-dir requires a directory\n' >&2
        exit 2
      fi
      BIN_DIR="$2"
      shift 2
      ;;
    -h|--help)
      printf 'Usage: install-gemini-vm.sh [--prefix <dir>] [--bin-dir <dir>]\n'
      exit 0
      ;;
    *)
      printf 'install-gemini-vm.sh: unknown option: %s\n' "$1" >&2
      exit 2
      ;;
  esac
done

mkdir -p "$IUI_HOME/bin" "$IUI_HOME/wasm" "$IUI_HOME/skills/intelligent-ui" "$IUI_HOME/examples" "$BIN_DIR"

for f in "$SCRIPT_DIR"/bin/*; do
  [ -f "$f" ] || continue
  cp -f "$f" "$IUI_HOME/bin/"
  chmod +x "$IUI_HOME/bin/$(basename -- "$f")"
done

cp -f "$SCRIPT_DIR/wasm/iui.wasm" "$IUI_HOME/wasm/iui.wasm"
cp -f "$SCRIPT_DIR/wasm/iui-wasm.mjs" "$IUI_HOME/wasm/iui-wasm.mjs"
chmod +x "$IUI_HOME/wasm/iui-wasm.mjs"
cp -f "$SCRIPT_DIR/skills/intelligent-ui/SKILL.md" "$IUI_HOME/skills/intelligent-ui/SKILL.md"
cp -f "$SCRIPT_DIR/GEMINI_AGENT_GUIDE.md" "$IUI_HOME/GEMINI_AGENT_GUIDE.md"
cp -f "$SCRIPT_DIR"/examples/* "$IUI_HOME/examples/"

OS_RAW=$(uname -s)
ARCH_RAW=$(uname -m)
ENGINE=""

install_wasm_wrapper() {
  if ! command -v node >/dev/null 2>&1; then
    printf 'install-gemini-vm.sh: no compatible native binary and node not found in PATH\n' >&2
    exit 1
  fi
  cat > "$BIN_DIR/iui" <<EOF
#!/bin/sh
exec node "$IUI_HOME/wasm/iui-wasm.mjs" "\$@"
EOF
  chmod +x "$BIN_DIR/iui"
  ENGINE="wasm-node"
}

if [ "$OS_RAW" = "Linux" ] && { [ "$ARCH_RAW" = "x86_64" ] || [ "$ARCH_RAW" = "amd64" ]; } && [ -x "$IUI_HOME/bin/iui-linux-x86_64" ]; then
  if "$IUI_HOME/bin/iui-linux-x86_64" version >/dev/null 2>&1; then
    cp -f "$IUI_HOME/bin/iui-linux-x86_64" "$BIN_DIR/iui"
    chmod +x "$BIN_DIR/iui"
    ENGINE="native-linux-x86_64"
  fi
elif [ "$OS_RAW" = "Darwin" ] && { [ "$ARCH_RAW" = "arm64" ] || [ "$ARCH_RAW" = "aarch64" ]; } && [ -x "$IUI_HOME/bin/iui-darwin-arm64" ]; then
  if "$IUI_HOME/bin/iui-darwin-arm64" version >/dev/null 2>&1; then
    cp -f "$IUI_HOME/bin/iui-darwin-arm64" "$BIN_DIR/iui"
    chmod +x "$BIN_DIR/iui"
    ENGINE="native-darwin-arm64"
  fi
fi

if [ -z "$ENGINE" ]; then
  install_wasm_wrapper
fi

if [ -d /usr/local/bin ] && [ -w /usr/local/bin ] && [ "$BIN_DIR" != "/usr/local/bin" ]; then
  ln -sfn "$BIN_DIR/iui" /usr/local/bin/iui 2>/dev/null || true
fi

# Ensure BIN_DIR is on PATH in login/interactive shells.
for rc in "$HOME/.profile" "$HOME/.bashrc"; do
  if [ -d "$HOME" ]; then
    if [ ! -f "$rc" ] || ! grep -Fq "$BIN_DIR" "$rc" 2>/dev/null; then
      printf '\nexport PATH="%s:$PATH"\n' "$BIN_DIR" >> "$rc"
    fi
  fi
done

# Install cross-agent SKILL.md
mkdir -p "$HOME/.agents/skills/intelligent-ui"
cp -f "$IUI_HOME/skills/intelligent-ui/SKILL.md" "$HOME/.agents/skills/intelligent-ui/SKILL.md"
if [ -d "$HOME/.gemini" ]; then
  mkdir -p "$HOME/.gemini/skills/intelligent-ui"
  cp -f "$IUI_HOME/skills/intelligent-ui/SKILL.md" "$HOME/.gemini/skills/intelligent-ui/SKILL.md"
fi

# Offline self-test
SELFTEST_HTML=$(mktemp "${TMPDIR:-/tmp}/iui-vm-selftest.XXXXXX.html")
trap 'rm -f "$SELFTEST_HTML"' EXIT HUP INT TERM
"$BIN_DIR/iui" validate --strict "$IUI_HOME/examples/blood-v028-performance.json" >/dev/null
"$BIN_DIR/iui" render "$IUI_HOME/examples/blood-v028-performance.json" -o "$SELFTEST_HTML"
test -s "$SELFTEST_HTML"
VER=$("$BIN_DIR/iui" version | sed 's/^iui //')

printf '{"ok":true,"version":"%s","engine":"%s","bin":"%s","home":"%s","guide":"%s"}\n' \
  "$VER" "$ENGINE" "$BIN_DIR/iui" "$IUI_HOME" "$IUI_HOME/GEMINI_AGENT_GUIDE.md"
