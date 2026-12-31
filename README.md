# Intelligent UI for Everyone (`iui` v0.7.0)

**ChatGPT-6-grade interactive visual explanations for every AI assistant—compiled in sub-millisecond pure Blood (`0.0.28`) into zero-dependency, offline, mobile-first HTML.**

When LLMs write raw HTML/CSS from scratch, mobile viewports truncate labels, columns jitter, contrast fails WCAG, tiny bars vanish, and KPI summaries contradict chart rows. **`iui`** fixes this structurally by separating **context → compact JSON / DIL spec (or raw CSV/TSV/JSONL)** from a **deterministic Blood compiler & visual design system**.

## Why `iui`?

- **One tiny native binary (~1.6 MiB Linux x86_64, ~1.3 MiB macOS arm64, zero runtime deps, zero FFI):** Runs via CLI (`iui render` / `iui ingest`), native stdio MCP server (`iui mcp`), or zero-dep `npx` Wasm runner (`npm/bin/iui-wasm.mjs` — **full 11-tool + SEP-1865 MCP App parity**).
- **47 composable visual primitives (48 type entries, 77+ shorthand LLM aliases including `flamegraph`):** Executive KPI grids with area sparklines, interactive comparison explorers, pointer-scrubbable line charts (legend toggle, annotations, log scale), round-cap radial gauges, SVG donuts (auto-rolling >6 slices into `Other`), crosshair scatter plots, heatmaps, algorithmic area-proportional squarified treemaps, clickable dot-grid topology v2/v3 graphs, live slider calculators (`compound`, `projectile`, `transfer`, `color_studio`, safe recursive-descent `formula`), sortable/searchable `data_table` (with dynamic arbitrary-key column inference), `waterfall`/`flamegraph`, `sequence`, `distribution`, `code_diff`, `prose` callouts with `[[var_id|Label]]` tokens, TeX-lite `math_eq`, analytical `diagram_2d` optics/vector diagrams, editable `scenario_table`, `code_walkthrough`, offline `geo_map`, **DIL/JSX `useState` `compose` micro-apps**, **`probability_sim` (Monty Hall / CLT)**, **finish-together `sync_timer`**, **3D-flip `flashcards`**, **continuous calculus `function_plot`** (discontinuity splitting, definite integral shading, live derivative tangent), **orthographic drag-to-orbit `plot_3d`**, and **interactive `state_machine` FSMs**.
- **Zero-token tabular ingest (`iui ingest` / MCP `iui_from_data`):** Point `iui` directly at a local `.csv`, `.tsv`, `.jsonl`, or `.json` file so the LLM never burns context copying rows — auto-profiling columns (`min`, `mean`, `p50`, `p95`, `max`) and emitting KPIs, histograms/trends/scatter plots, and a sortable `data_table`.
- **4-tier depth hierarchy + 5 scoped style presets + 3 density modes:** `default`, `minimal`, `editorial`, `blueprint`, and `high_contrast` scoped strictly to `.iui-root[data-style="..."]` (zero `:root` overrides), persisted `density` (`simple|balanced|compact`), `@media print`, and flush headerless auto-compact inline embeds.
- **Static-SSR first + tree-shaken local JS + zero `eval()`:** Every visual renders cleanly with JS disabled; 1-block `kpi_grid` inline stays `< 8,000 B`.
- **Visual critic, multi-format export & hard security guarantees:**
  - `iui validate --strict` / MCP `iui_validate({ strict: true })` runs the visual critic.
  - `iui export --format svg|tsv|csv|md` / MCP `iui_export` extracts primary SVG, RFC 4180 CSV, TSV, or Markdown.
  - Exact WCAG 2.1 luminance contrast selection (`#09090b` vs `#ffffff`), atomic `0644` file writes, atomic `0600` state/preferences persistence, strict HTML/SVG escaping, and **tiered default-deny Content-Security-Policy**.

---

## Quick Start

### Install prebuilt binary (or Wasm fallback)

```sh
sh scripts/install.sh --binary --tag v0.7.0
```

### Build from source (Blood `0.0.28+`)

```sh
blood check --all-errors
BLOOD_NO_VERDICT_CACHE=1 blood test --release --engine native
blood lint
sh scripts/install.sh
```

### Render, ingest, validate & export via CLI

```sh
iui render examples/chatgpt6-stem-ingest-showcase.json -o docs/showcase/chatgpt6-stem-showcase.html
iui ingest examples/fleet-telemetry.csv --title "ANVIL Fleet" -o /tmp/fleet.html
iui validate --strict examples/blood-v028-performance.json
iui export examples/blood-v028-performance.json --format md
iui bench examples/chatgpt6-dil-showcase.json --iters 25
iui catalog
# Or run via zero-dep Node 20+ Wasm runner (full 11-tool + SEP-1865 MCP App parity):
node npm/bin/iui-wasm.mjs mcp
```

### Connect as an MCP Server (Antigravity, Claude Code, Codex, Hermes, Cursor)

Point any MCP client at `iui mcp` (native) or `npx intelligent-ui-for-everyone mcp` (Wasm):

```json
{
  "mcpServers": {
    "intelligent-ui": {
      "command": "/path/to/iui",
      "args": ["mcp", "--data-dir=/path/to/state"]
    }
  }
}
```

Tools exposed (**11 tools**, `MCP 2025-11-25` & `2026-07-28`):
- `iui_render` — compiles a JSON or DIL `spec`/`spec_json` with optional `theme`, `style`, `density`, `repair_stream`, `inline`, `output_path`, and `include_html`. Renders inline via SEP-1865 MCP App (`ui://intelligent-ui/viewer.html`, `text/html;profile=mcp-app`, `scrollable: false`).
- `iui_from_data` — zero-token ingest from local `path` (`.csv`/`.tsv`/`.jsonl`/`.json`) or raw `data` string directly into an interactive visual.
- `iui_dashboard` — opens the Antigravity Side Panel (`aux_pane`) entrypoint `Intelligent UI Dashboard` (`hideFloatingComposer: true`).
- `iui_open_file` — opens `.iui.json` files in the Antigravity custom file viewer.
- `iui_validate` — validates a spec; pass `strict: true` for visual critic checks (`critic_warnings`).
- `iui_export` — exports `svg`, `tsv`, `csv`, or `md`.
- `iui_catalog` — returns the compact 47-primitive catalog (48 type entries, 77+ aliases).
- `iui_state_save` / `iui_state_load` / `iui_state_read` — atomic `0600` persistent widget state (app-only save/load, model-visible read).
- `iui_preferences` — persists user `density` (`simple|balanced|compact`), `style`, and `theme` (`0600` `_prefs.json`).
- Resource `ui://intelligent-ui/viewer.html` — bundled `@modelcontextprotocol/ext-apps` SDK with live theme sync, `ontoolinputpartial` streaming, anchored steering popover, persistent state, `2× PNG` / `Present` / `Share` (`#spec=`) triad, and one-click **"Open in Side Panel"**.

### Install the Cross-Agent Skill

Copy [`skills/intelligent-ui/SKILL.md`](skills/intelligent-ui/SKILL.md) into your agent's skills directory (`~/.agents/skills/intelligent-ui/`, `.claude/skills/`, etc.), or run `scripts/install.sh` / `scripts/install-antigravity-plugin.sh`.

---

## Showcase & Live Wasm Playground

- **Live in-browser playground (GitHub Pages):** https://naytewilson.github.io/intelligent-ui-for-everyone/ — powered by a zero-import pure-Blood `wasm32` module (`docs/iui.wasm`, `--release --opt z --lto full`), with shareable `#spec=` URLs, raw DIL JSX & STEM presets, style picker, and SVG download.
- [`examples/chatgpt6-stem-ingest-showcase.json`](examples/chatgpt6-stem-ingest-showcase.json) → [`docs/showcase/chatgpt6-stem-showcase.html`](docs/showcase/chatgpt6-stem-showcase.html)
- [`examples/chatgpt6-dil-showcase.json`](examples/chatgpt6-dil-showcase.json) → [`docs/showcase/chatgpt6-dil-showcase.html`](docs/showcase/chatgpt6-dil-showcase.html)
- [`examples/fleet-telemetry.csv`](examples/fleet-telemetry.csv) — sample CSV for `iui ingest` / `iui_from_data`
- [`examples/blood-v028-performance.json`](examples/blood-v028-performance.json) → [`docs/showcase/blood-v028.html`](docs/showcase/blood-v028.html)
- [`examples/visual-interface-lab.json`](examples/visual-interface-lab.json) → [`docs/showcase/laboratory.html`](docs/showcase/laboratory.html)

## Architecture & Docs

- [`docs/DESIGN.md`](docs/DESIGN.md) — Architecture, design grammar, security model, and invariants
- [`docs/SCHEMA.md`](docs/SCHEMA.md) — Complete **47-primitive** JSON schema reference
- [`docs/PLAN.md`](docs/PLAN.md) — Implementation plan and verification gates

## Roadmap

- **v0.7.0 (current):** 47 canonical primitives (48 entries, 77+ aliases), zero-token tabular ingest (`iui ingest` + MCP `iui_from_data`), continuous calculus `function_plot`, orthographic drag-to-orbit `plot_3d`, interactive `state_machine` FSMs, **full 11-tool + SEP-1865 MCP App parity in `wasm/` + `npm/bin/iui-wasm.mjs`**, prebuilt native + Wasm GitHub Releases, Monty Hall round-count fix, `0` `blood lint` advice, and updated GitHub Pages presets.
- **v0.6.0:** 44 canonical primitives (65+ aliases), DIL/JSX `compose` transpiler, partial-stream JSON repair, `probability_sim`, `sync_timer`, `flashcards`, arbitrary-key `table` inference, flush headerless auto-compact inline embeds, `density` preferences, `@Visualize` export triad.
- **v0.5.0:** 40 canonical primitives (51+ aliases), `prose`, `math_eq`, `diagram_2d`, `scenario_table`, `code_walkthrough`, `geo_map`, streaming MCP App viewer, persistent widget state.

## License

MIT
