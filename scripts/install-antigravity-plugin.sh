#!/bin/sh
# Self-contained Antigravity plugin installer for Intelligent UI for Everyone (iui).
# Run manually on macOS (Neo) or Linux to install ~/.gemini/config/plugins/intelligent-ui/.
set -eu

PLUGIN_DIR="$HOME/.gemini/config/plugins/intelligent-ui"
IUI_BIN="$HOME/.local/bin/iui"
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
REPO_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
SRC_SKILL="$REPO_ROOT/skills/intelligent-ui/SKILL.md"

mkdir -p "$PLUGIN_DIR/skills/intelligent-ui" "$PLUGIN_DIR/rules"

cat > "$PLUGIN_DIR/plugin.json" <<'EOF'
{
  "name": "intelligent-ui",
  "version": "0.8.0",
  "description": "Zero-dependency pure Blood visual explanation compiler (iui) with 49 primitives, 91 aliases, live DIL JSX stream repair, unified <iui> embedding, graph_network, vector_field, zero-token CSV/TSV/JSONL ingest (iui_from_data), density preferences, streaming MCP App inline views, and 11 stdio MCP tools."
}
EOF

cat > "$PLUGIN_DIR/mcp_config.json" <<EOF
{
  "mcpServers": {
    "intelligent-ui": {
      "command": "${IUI_BIN}",
      "args": ["mcp", "--data-dir=\${PLUGIN_DATA}"]
    }
  }
}
EOF

cat > "$PLUGIN_DIR/rules/AGENTS.md" <<'EOF'
# Intelligent UI (`iui`) Plugin Rules

When the user asks for a visual explanation, dashboard, benchmark comparison, architecture diagram, interactive calculator, calculus/3D plot, state machine, timeline, or decision matrix, prefer compiling a compact JSON or DIL spec (or calling `iui_from_data` on local CSV/TSV/JSONL files) through the `intelligent-ui` MCP server (`iui_render`, `iui_from_data`, `iui_dashboard`, `iui_open_file`, `iui_validate`, `iui_export`, `iui_catalog`, `iui_state_read`, `iui_preferences`) instead of improvising raw HTML/CSS by hand.

- Call `iui_catalog` when checking all 49 canonical primitives and 91 accepted shorthand aliases (including `compose`, `function_plot`, `plot_3d`, `state_machine`, `graph_network`, and `vector_field`).
- Pass `inline: true` for flush headerless inline conversation rendering (auto-compacts single-block embeds; supports `repair_stream: true` for both partial JSON and partial `<iui>` DIL JSX, unified `<Tabs>`/`<Block>` embedding, and persistent widget state via `iui_state_save`/`iui_state_load`/`iui_state_read`).
- Use `iui_preferences` (`action: "get"|"set"`) to persist user `density` (`simple|balanced|compact`), `style`, and `theme`.
- Use `iui_open_file` to view saved `.iui.json` specs in the Side Panel.
- Never invent numbers; mark illustrative data explicitly in `subtitle` or `footnote`.
EOF

if [ -f "$SRC_SKILL" ]; then
  cp "$SRC_SKILL" "$PLUGIN_DIR/skills/intelligent-ui/SKILL.md"
else
  cat > "$PLUGIN_DIR/skills/intelligent-ui/SKILL.md" <<'EOF'
---
name: intelligent-ui
description: Generate interactive, mobile-first visual explanations from conversation context using the `iui` Blood compiler (MCP or CLI). Use whenever a user asks for a visual explanation, dashboard, benchmark comparison, architecture diagram, interactive calculator, timeline, decision matrix, or visual summary.
---

# Intelligent UI for Everyone (`iui`)

Call `iui_render` (`spec` object or `spec_json` string, optional `theme`: `auto|dark|light`, optional `inline`: `true`, optional `output_path`) to compile visual explanations instead of writing raw HTML/CSS by hand.

Use `iui_catalog` for the compact list of supported primitives and `iui_validate` to verify a spec before rendering.
EOF
fi

printf 'Installed Antigravity plugin at %s\n' "$PLUGIN_DIR"
printf 'MCP command configured as: %s mcp\n' "$IUI_BIN"
if [ ! -x "$IUI_BIN" ]; then
  printf 'Note: %s is not executable yet. Run scripts/install.sh first.\n' "$IUI_BIN"
fi
