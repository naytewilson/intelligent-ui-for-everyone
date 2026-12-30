# Intelligent UI for Everyone (`iui`)

**ChatGPT-6-grade interactive visual explanations for every AI assistant—compiled in sub-millisecond pure Blood (`0.0.28`) into zero-dependency, offline, mobile-first HTML.**

When LLMs write raw HTML/CSS from scratch, mobile viewports truncate labels, columns jitter, contrast fails WCAG, tiny bars vanish, and KPI summaries contradict chart rows. **`iui`** fixes this structurally by separating **context → compact JSON spec** from a **deterministic Blood compiler & visual design system**.

## Why `iui`?

- **One tiny native binary (~1 MiB, zero runtime deps, zero FFI):** Runs via CLI (`iui render`) or as a native stdio MCP server (`iui mcp`) for Antigravity, Claude Code, Gemini, Codex, Cursor, and Hermes.
- **29 composable visual primitives:** Executive KPI grids with area sparklines, interactive comparison explorers (tabs + Absolute / Normalized / Recovered delta), pointer-scrubbable line charts, round-cap radial gauges, SVG donuts, crosshair scatter plots, heatmaps, **algorithmic area-proportional squarified treemaps**, dot-grid topology graphs, live slider calculators (compound finance, projectile physics, transfer speed, HSL color studio), checklists, Kanban boards, Gantt charts, stepped visual explainers, mobile-safe product comparisons, weighted decision matrices, search directories, calendars, quizzes, editorial mosaics, and themed HUD/skill trees.
- **4-tier depth hierarchy ("Depth & Composition"):** Open page ground between independent ideas, elevated hairline-bordered surfaces for grouped controls, nested sub-surfaces, and tactile pill troughs—automatically adapting to host theme variables (Antigravity `generative_ui`) AND standalone light/dark browsers via `light-dark(...)`.
- **Static-SSR first + tree-shaken local JS:** Every visual renders cleanly even with JavaScript disabled; interactive widgets inject only the minimal local JS handlers they actually use (zero extra LLM round-trips).
- **Hard correctness & security guarantees:**
  - Exact arithmetic reconciliation (`before`/`after` → `%`, ratios, splits computed from one source of truth).
  - Exact WCAG 2.1 luminance contrast selection (`#09090b` vs `#ffffff`) on filled segments and treemaps.
  - Non-zero bar visibility floor (`>= 1.5%`) and responsive stacked mobile tables (`<= 440px`).
  - Strict HTML/SVG escaping, safe URL scheme filtering, and **tiered default-deny Content-Security-Policy** (static visuals emit zero `script-src` and zero remote origins).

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
./iui render examples/blood-v028-performance.json -o docs/showcase/blood-v028.html
./iui render examples/visual-interface-lab.json -o docs/showcase/laboratory.html
./iui validate examples/blood-v028-performance.json
./iui catalog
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
- `iui_render` — compiles a JSON `spec` (or `spec_json`) into an interactive visual **rendered directly inline via SEP-1865 MCP App (`ui://intelligent-ui/viewer.html`, `text/html;profile=mcp-app`, `scrollable: false`)** and/or saved as self-contained HTML (`inline: true` emits flush transparent `<agent-embed>` mode).
- `iui_validate` — validates a spec without emitting HTML.
- `iui_catalog` — returns the compact 29-primitive catalog so any model picks the right blocks on turn 1.
- Resource `ui://intelligent-ui/viewer.html` — embeds the bundled `@modelcontextprotocol/ext-apps` SDK directly inside the pure-Blood binary (zero runtime Node dependency) for live theme sync, zero-scroll inline chat rendering, and one-click **"Open in Side Panel"** launch into Antigravity v2.43.0's offline sandboxed HTML viewer (`Preview` / `Raw` toggle + `Refresh`) whenever `output_path` is provided.

### Install the Cross-Agent Skill

Copy [`skills/intelligent-ui/SKILL.md`](skills/intelligent-ui/SKILL.md) into your agent's skills directory (`~/.agents/skills/intelligent-ui/`, `.claude/skills/`, etc.).

---

## Showcase & Live Wasm Playground

- **Live in-browser playground (GitHub Pages):** https://naytewilson.github.io/intelligent-ui-for-everyone/ — powered by a **416 KB zero-import pure-Blood `wasm32` module** (`docs/iui.wasm`, compiling `blood-v028` in ~0.2 ms and all 25 patterns in ~1.8 ms right in the browser).
- [`examples/blood-v028-performance.json`](examples/blood-v028-performance.json) → [`docs/showcase/blood-v028.html`](docs/showcase/blood-v028.html)
- [`examples/visual-interface-lab.json`](examples/visual-interface-lab.json) → [`docs/showcase/laboratory.html`](docs/showcase/laboratory.html)

## Architecture & Docs

- [`docs/DESIGN.md`](docs/DESIGN.md) — Architecture, design grammar, security model, and invariants
- [`docs/SCHEMA.md`](docs/SCHEMA.md) — Complete 29-primitive JSON schema reference
- [`docs/PLAN.md`](docs/PLAN.md) — Implementation plan and verification gates

## Roadmap

- **v0.2 (current):** Pure-Blood `0.0.28` CLI + stdio MCP server + 29 primitives + cross-agent skill pack + **416 KB zero-import `wasm32` browser playground** live on GitHub Pages.

## License

MIT
