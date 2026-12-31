# Intelligent UI for Everyone (`iui`) — Architecture & Design Spec

**Repository:** `naytewilson/intelligent-ui-for-everyone`
**Tagline:** Intelligent UI for Everyone — ChatGPT-6-grade interactive visual explanations for every AI assistant, compiled in sub-millisecond pure Blood to self-contained, offline, mobile-first HTML.

---

## 1. Problem & Intent

People who experience ChatGPT 6's Intelligent UI immediately notice why plain Markdown walls and freehand LLM HTML fall short: when an LLM improvises raw HTML/CSS per turn, mobile viewports clip text (`Fleet Live (...`), columns jitter, contrast fails, tiny bars disappear, and KPI cards contradict chart rows by rounding drift.

OpenAI solves this with a compiler-driven pipeline: the LLM emits a compact structured format over opinionated primitives, a compiler validates and transforms it, and a styled reactive runtime renders locally with zero extra LLM round-trips. Existing open-source replicas (`CopilotKit/OpenIntelligentUI`, `thesysdev/open-intelligent-ui`) are React SDKs for building custom chat web apps.

**`iui`** brings that architecture to **everyone and every AI client** (Antigravity, Gemini, Claude Code / Artifacts, Codex, Cursor, Hermes, and standalone browsers) without building a custom React frontend:

```text
Conversation context
  -> AI agent selects visual primitives & fills compact JSON spec
  -> `iui` (pure Blood 0.0.28 binary: CLI + native stdio MCP server)
     - supports raw DIL/JSX `compose` transpilation and partial-stream JSON repair (`--repair-stream`)
     - validates schema, resource bounds & arithmetic consistency
     - computes exact percentages, ratios, nice chart axes, squarified treemaps & WCAG AA/AAA ink
     - emits tiered default-deny Content-Security-Policy matching actual page capabilities
     - pre-renders static HTML + crisp inline SVGs (works with JS disabled)
     - tree-shakes minimal inline reactive vanilla JS (local tabs, sliders, scrubbers, checklists, filters)
  -> One 10-35 KB zero-dependency, offline, mobile-first HTML artifact
```

---

## 2. Core Design System ("Depth & Composition")

Synthesized from the Visual Interface Laboratory (25 examples), Amendment 01 (4-tier non-flat elevation), Antigravity `generative_ui` semantic tokens, and clean-room REA security insights:

1. **4-Tier Elevation Hierarchy**
   - `--iui-paper`: open page ground (`#000` dark / `#fff` light) — breathing room between ideas; mosaics, Kanban boards, and product comparisons sit directly on `--iui-paper`.
   - `--iui-card`: elevated rounded surfaces (`18px` radius, `1px` hairline border) for grouped controls/visuals and independent KPI tiles.
   - `--iui-soft`: nested sub-surfaces (device icon tile, Kanban lane, active pill tab, stat tiles, equipment slots).
   - `--iui-track`: troughs for progress meters, bar comparisons, sliders, and radial ring backgrounds.
2. **Dual-Mode Host + Standalone Theming (Zero `:root` Overrides)**
   - Never declares `:root` overrides that fight Antigravity's injected theme variables.
   - Uses property-level fallbacks on `.iui-root`: `var(--background, light-dark(#ffffff, #000000))`, `var(--card, light-dark(#f6f7f9, #18181b))`, `var(--border, light-dark(#e2e4e8, #2e2e32))`, `var(--foreground, light-dark(#141518, #f5f5f7))`, `var(--muted-foreground, light-dark(#5f6368, #9d9da6))`, `var(--success, light-dark(#0e8355, #34c759))`, `var(--chart-1..6, ...)`.
   - Honors live `themechange` events (Antigravity) AND `prefers-color-scheme` + optional standalone `Auto / Light / Dark` toggle.
3. **Hard Invariants Enforced by the Blood Compiler**
   - **Zero math contradictions:** When `before` and `after` are given, Blood computes `% delta`, `ratio`, `saved`, `retained %`, and split percentages from the exact same values everywhere.
   - **WCAG AA/AAA ink selection:** Relative luminance (`L > 0.179 -> #09090b`, else `#ffffff`) computed at compile time (and live on `themechange`) for every colored bar segment, treemap label, and avatar pill.
   - **Zero sub-pixel vanishing bars:** Every non-zero bar enforces a visual floor (`min-width: 4px` / `>= 1.5%`).
   - **Zero mobile truncation (`360px+`):** Responsive wrapping, `tabular-nums`, `clamp()` hero numbers, fixed-width right-aligned value columns, and stacked mobile comparison cards instead of clipped 3-column tables.
   - **True area-proportional squarified treemaps:** Computed algorithmically in Blood for any N items.
   - **Static-first + progressive hydration:** Every chart, gauge, card, and diagram renders statically with JS off (`body:not(.iui-live)`), then activates local interactivity when JS runs.
   - **Tiered default-deny CSP (clean-room sandbox discipline):**
     - Static / no images: `default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`
     - Static + images: adds `img-src data: https: http:`
     - Offline interactive (no remote images): `default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`
     - Interactive + images: adds `https: http:` to `img-src`
   - **Strict HTML/SVG escaping & bounded limits:** All user/LLM strings escaped via Blood's HTML escaper; spec caps prevent runaway DOM size (max sections, blocks, rows, points).

---

## 3. Generalized Block Catalog (v1)

Every JSON document contains `{ title, subtitle?, theme?, footnote?, sections: [ { title?, subtitle?, blocks: [...] } ] }`.

Supported `block.type` primitives (covering all 25 laboratory modules + Blood fleet benchmark):

| Category | Block `type` | Interactive Capabilities |
|---|---|---|
| **Executive & KPIs** | `kpi_grid` | Auto `%`/`×` delta from `before`/`after`, icons, optional area sparklines |
| **Comparisons** | `bar_compare` | Group tabs (`role="tablist"`), `Absolute` / `Normalized (%)` / `Recovered delta` mode switch, global scale lock, tap-to-expand notes |
| **Time Series** | `line_chart` | Multi-series SVG curves + optional area fill & dashed baseline, vertical-bar legend, pointer-drag + slider day/index scrubber |
| **Telemetry** | `radial_gauges` | Host/preset tabs, device icon + status badge, square-isolated round-cap SVG rings, spec rows, storage meter |
| **Distribution** | `donut` | True segmented SVG donut ring with hairline gaps + 3-col vertical-bar legend |
| **Correlation** | `scatter` | Multi-series 2-axis SVG scatter plot with interactive crosshair & floating dark tooltip |
| **Density** | `heatmap` | 7×N grid matrix with rounded opacity values and axis labels |
| **Capacity** | `storage_treemap` | Multi-segment capacity bar + legend + algorithmic squarified area-proportional SVG treemap |
| **Efficiency** | `efficiency_bar` | Retained vs recovered segmented bar + editorial takeaway |
| **Architecture** | `topology` | Dot-grid canvas, multi-layer tinted/bordered node cards with active status dots, orthogonal connectors, optional recovery split bar |
| **Hardware** | `chip_floorplan` | Conceptual multi-block SoC / subsystem floorplan SVG |
| **Calculators & Sims** | `slider_calc` | Preset engines: `compound` (portfolio growth + curve), `projectile` (gravity tabs + live parabola + 3-up readouts), `transfer` (link tabs + live speed bars), `color_studio` (HSL sliders + 5-shade ramp + copy) |
| **Tracking** | `checklist`, `kanban`, `gantt`, `timeline` | Live strikethrough progress bar, inverted `paper->soft->paper` horizontal snap Kanban, week/phase Gantt with current marker, vertical status timeline |
| **Learning & Specs** | `stepper`, `quiz`, `accordion`, `decision_matrix`, `product_compare`, `directory`, `calendar`, `orbit_sim` | Stepped visual learning (2-arc SVG lunar cycle or custom steps), MC quiz, native `<details>`, weighted priority ranker, mobile-safe spec comparison, live search+filter directory, interactive calendar, animated orbit (`prefers-reduced-motion` aware, `step="0.1"`) |
| **Engineering & Traces** | `data_table`, `waterfall`, `flamegraph`, `sequence`, `distribution`, `code_diff` | Sortable/searchable table with TSV export & mobile stacked cards, trace waterfall/flamegraph with click-to-inspect drawer, step-by-step RPC sequence diagram, histogram with `p50`/`p95`/`p99` quantiles & box/whisker, strictly escaped code diff |

### v0.3.0 Additions
- **Visual Critic (`critic.blood`):** Checks cross-block KPI/bar math drift, donut slice density (`>6`), KPI label length (`>48` chars), inline height budget (`>450px`), and transfer efficiency (`<=0`). Wired into `iui validate --strict` and MCP `iui_validate({ strict: true })`.
- **Multi-Format Export (`export.blood`):** `export_primary_svg`, `export_tabular` (RFC 4180 CSV / TSV), and `export_markdown`. Exposed via `iui export --format svg|tsv|csv|md` and MCP `iui_export`.
- **Two-Way MCP App Steering (`app/viewer.ts`):** `iui:select` CustomEvents from interactive widgets feed a flush action footer (`Attach context`, `Ask agent`, `Open in Side Panel`, SVG/HTML downloads, `Copy MD`). `iui_dashboard` owns the Antigravity `aux_pane` entrypoint (`Intelligent UI Dashboard`), while `iui_render` remains inline-only.
- **Style Presets & Print (`theme.blood`):** Scoped `.iui-root[data-style="minimal"|"editorial"|"blueprint"|"high_contrast"]` rules (zero `:root` overrides) plus `@media print` stylesheet.
- **Inline CSP Caveat:** Inside SEP-1865 inline MCP App sandboxes, remote `https://` images are blocked by host CSP; use inline SVG or `data:` URIs inline, or open standalone HTML in the Side Panel.
- **Shareable Playground & `npx` Runner:** `docs/index.html` supports `#spec=` URL fragments (`deflate-raw` + base64url), style preset picker, and SVG download; `npm/bin/iui-wasm.mjs` provides a zero-dependency Node 20+ CLI + stdio MCP runner backed by `docs/iui.wasm`.
| **Editorial & HUD** | `editorial`, `hud_card`, `skill_tree`, `alerts`, `specimen` | 1+2 bento mosaic + split image/spec cards + swipe gallery (with procedural SVG fallback), themed RPG/profile HUD + dependency-gated skill tree, semantic status/empty-state grid, typography/palette specimen |

---

## 4. Architecture & Delivery Surfaces (Approach A)

- **Zero external dependencies, zero FFI, pure Blood `0.0.28`** (`std` only) -> compiles cleanly on Linux x86_64, macOS arm64, and is structurally ready for `--target wasm32` in v1.5.
- **CLI (`iui`)**:
  - `iui render [spec.json] [-o out.html] [--theme auto|dark|light]`
  - `iui validate [spec.json]`
  - `iui catalog [--json]`
  - `iui mcp` (pure-Blood NDJSON stdio MCP server exposing `iui_render`, `iui_validate`, `iui_catalog`, supporting MCP `2025-11-25` & `2026-07-28`)
  - `iui bench [spec.json|-] [--iters N] [--theme T] [--layout standalone|inline] [--style S]`
  - `iui version`
- **Cross-Agent Skill Pack (`skills/intelligent-ui/SKILL.md`)**: Teaches Antigravity, Claude Code, Gemini, Codex, Cursor, and Hermes how to map conversation context to the right primitives and render via `iui mcp` or `iui render`.
- **Pre-rendered Showcase (`docs/showcase/`)**: Live HTML outputs compiled by `iui` itself from JSON specs (`blood-v028.html`, `laboratory.html`).

---

## 5. Non-Goals (v1)

- No React/Node/Python runtime dependencies.
- No server-side remote iframe hosting (offline single-file artifacts only).
- No arbitrary user-supplied JS code execution inside JSON specs (strictly declarative catalog + built-in safe reactive kernels).
- **v0.8.1 Status:** Ships 49 primitives (50 entries, 91 aliases) including `graph_network` & `vector_field`, live DIL JSX stream repair, unified `<iui>` embedding (`<Tabs>` + `<Block>`), pure-Blood `iui setup`, standalone `docs/install.sh` (`curl | sh`), zero-account GitHub Release Wasm `npx` runner (`docs/iui.wasm`, 0 imports), native repo-root Antigravity plugin packaging, and offline Gemini Agent cloud VM tarball (`iui-gemini-cloud-vm.tar.gz`).
