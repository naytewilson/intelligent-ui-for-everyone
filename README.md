# Intelligent UI for Everyone (`iui` v0.6.0)

**ChatGPT-6-grade interactive visual explanations for every AI assistant—compiled in sub-millisecond pure Blood (`0.0.28`) into zero-dependency, offline, mobile-first HTML.**

When LLMs write raw HTML/CSS from scratch, mobile viewports truncate labels, columns jitter, contrast fails WCAG, tiny bars vanish, and KPI summaries contradict chart rows. **`iui`** fixes this structurally by separating **context → compact JSON spec** from a **deterministic Blood compiler & visual design system**.

## Why `iui`?

- **One tiny native binary (~1.0 MiB Linux x86_64, zero runtime deps, zero FFI):** Runs via CLI (`iui render`), native stdio MCP server (`iui mcp`), or zero-dep `npx` Wasm runner (`npm/bin/iui-wasm.mjs`).
- **40 composable visual primitives (51+ shorthand LLM aliases including `flamegraph`):** Executive KPI grids with area sparklines, interactive comparison explorers (tabs + Absolute / Normalized / Recovered delta), pointer-scrubbable line charts (with legend toggle, annotations & log scale), round-cap radial gauges, SVG donuts (auto-rolling >6 slices into `Other`), crosshair scatter plots, heatmaps, **algorithmic area-proportional squarified treemaps**, clickable dot-grid topology v2 graphs (inline detail drawer + edge labels), live slider calculators (compound finance, projectile physics, transfer speed, HSL color studio, and **safe recursive-descent `formula` evaluator** with curve SVG), **sortable/searchable `data_table`**, **trace `waterfall`/`flamegraph`**, **step-by-step RPC `sequence`**, **statistical `distribution` (`p50`/`p95`/`p99` + box/whisker)**, **strictly escaped `code_diff`**, **narrative `prose`/callouts with interactive `[[var_id|Label]]` tokens**, **zero-CDN TeX-lite `math_eq`**, **analytical `diagram_2d` optics/vector/geometry diagrams**, **editable `scenario_table` what-if planners**, **step-by-step `code_walkthrough`**, **offline `geo_map`**, checklists, Kanban boards, Gantt charts, stepped visual explainers, mobile-safe product comparisons, weighted decision matrices, search directories, calendars, quizzes, editorial mosaics, and themed HUD/skill trees.
- **4-tier depth hierarchy + 5 scoped style presets:** `default`, `minimal`, `editorial`, `blueprint`, and `high_contrast` scoped strictly to `.iui-root[data-style="..."]` (zero `:root` overrides), plus `@media print` stylesheet.
- **Static-SSR first + tree-shaken local JS:** Every visual renders cleanly even with JavaScript disabled; interactive widgets inject only the minimal local JS handlers they actually use (zero extra LLM round-trips).
- **Visual critic, multi-format export & hard security guarantees:**
  - `iui validate --strict` / MCP `iui_validate({ strict: true })` runs the visual critic (math drift, donut >6 slices, KPI label length, inline height budget, transfer efficiency `<= 0`).
  - `iui export --format svg|tsv|csv|md` / MCP `iui_export` extracts primary SVG, RFC 4180 CSV, TSV, or Markdown.
  - Exact WCAG 2.1 luminance contrast selection (`#09090b` vs `#ffffff`), atomic `0644` file writes, strict HTML/SVG escaping, safe URL filtering, and **tiered default-deny Content-Security-Policy**.

---

## Quick Start

### Build from source (Blood `0.0.28+`)

```sh
blood check
BLOOD_NO_VERDICT_CACHE=1 blood test --release --engine native
blood lint
blood build --release --opt z --lto full iui.main -o ./iui
```

### Render a visual explanation via CLI

```sh
./iui render examples/blood-v028-performance.json --style blueprint -o docs/showcase/blood-v028.html
./iui render examples/visual-interface-lab.json -o docs/showcase/laboratory.html
./iui validate --strict examples/blood-v028-performance.json
./iui export examples/blood-v028-performance.json --format md
./iui catalog
# Or run via zero-dep Node 20+ Wasm runner:
node npm/bin/iui-wasm.mjs render examples/blood-v028-performance.json -o out.html
```

### Connect as an MCP Server (Antigravity, Claude Code, Codex, Hermes, Cursor)

Point any MCP client at `./iui mcp` over stdio:

```json
{
  "mcpServers": {
    "intelligent-ui": {
      "command": "/path/to/iui",
      "args": ["mcp"]
    }
  }
}
```

Tools exposed (`MCP 2025-11-25` & `2026-07-28`):
- `iui_render` — compiles a JSON `spec` (or `spec_json`) with optional `theme`, `style`, `inline`, `output_path` (atomic `0644`), and `include_html` (defaults to `false` when `inline: true` or `output_path` is set). Renders **inline-only** via SEP-1865 MCP App (`ui://intelligent-ui/viewer.html`, `text/html;profile=mcp-app`, `scrollable: false`).
- `iui_dashboard` — opens the **Antigravity Side Panel (`aux_pane`)** entrypoint `Intelligent UI Dashboard` (empty `{}` renders a live capability overview, or pass a custom `spec`).
- `iui_validate` — validates a spec; pass `strict: true` to run the visual critic (`critic_warnings`).
- `iui_export` — exports `svg`, `tsv`, `csv`, or `md` (optional `output_path` written atomically with `0644`).
- `iui_catalog` — returns the compact 40-primitive catalog (51+ shorthand aliases).
- `iui_state_save` / `iui_state_load` / `iui_state_read` — atomic `0600` persistent widget state (app-only save/load, model-visible read-only `iui_state_read`).
- Resource `ui://intelligent-ui/viewer.html` — embeds the bundled `@modelcontextprotocol/ext-apps` SDK directly inside pure Blood for live theme sync, streaming `ontoolinputpartial` previews, **two-way steering** (anchored glass popover with `Ask`, `Deep dive ↗`, `+ Compare (N)`, `Pin`), persistent widget state, and one-click **"Open in Side Panel"**. Note: inline MCP App CSP blocks remote `https://` images; use inline SVG or `data:` URIs inline, or open standalone HTML in the Side Panel.

### Install the Cross-Agent Skill

Copy [`skills/intelligent-ui/SKILL.md`](skills/intelligent-ui/SKILL.md) into your agent's skills directory (`~/.agents/skills/intelligent-ui/`, `.claude/skills/`, etc.).

---

## Showcase & Live Wasm Playground

- **Live in-browser playground (GitHub Pages):** https://naytewilson.github.io/intelligent-ui-for-everyone/ — powered by a **927 KB (`949,706` bytes) zero-import pure-Blood `wasm32` module** (`docs/iui.wasm`, `--release --opt z --lto full`), with shareable `#spec=` URLs (`deflate-raw` + base64url), style preset picker, and SVG download.
- **Native binary:** `1,046,944` bytes (~1.0 MiB) Linux x86_64 (`--release --opt z --lto full`).
- [`examples/blood-v028-performance.json`](examples/blood-v028-performance.json) → [`docs/showcase/blood-v028.html`](docs/showcase/blood-v028.html) (`39,259` bytes)
- [`examples/visual-interface-lab.json`](examples/visual-interface-lab.json) → [`docs/showcase/laboratory.html`](docs/showcase/laboratory.html) (`193,214` bytes)

## Architecture & Docs

- [`docs/DESIGN.md`](docs/DESIGN.md) — Architecture, design grammar, security model, and invariants
- [`docs/SCHEMA.md`](docs/SCHEMA.md) — Complete 34-primitive JSON schema reference
- [`docs/PLAN.md`](docs/PLAN.md) — Implementation plan and verification gates

## Roadmap

- **v0.6.0 (current):** Pure-Blood `0.0.28` CLI + stdio MCP server (`iui_render`, `iui_dashboard`, `iui_open_file`, `iui_validate`, `iui_export`, `iui_catalog`, `iui_state_save`, `iui_state_load`, `iui_state_read`, `iui_preferences`) + 44 canonical primitives (65+ LLM aliases) adding DIL/JSX `compose` transpiler, partial-stream JSON repair (`--repair-stream`), GPT-6 interactive micro-apps (`probability_sim`, `sync_timer`, `flashcards`), arbitrary-key `table` inference, flush headerless auto-compact inline embeds, `density` preferences (`simple|balanced|compact`), and `@Visualize` export triad (2× PNG / Present / Share).
- **v0.5.0:** Pure-Blood `0.0.28` CLI + stdio MCP server + 40 canonical primitives (51+ LLM aliases) including `prose`, `math_eq`, `diagram_2d`, `scenario_table`, `code_walkthrough`, `geo_map` + streaming MCP App viewer with anchored popover steering + persistent widget state (`--data-dir`) + micro-motion tweening + `hideFloatingComposer: true`.

## License

MIT
