# Intelligent UI for Everyone (`iui`) Implementation Plan

> **For agentic workers:** Follow task-by-task with TDD (`blood test --release --engine native`), `blood check`, `blood lint`, `bandage`, and live `390x844` mobile browser verification.

**Goal:** Build `iui` (v0.8.1), a pure-Blood `0.0.28` CLI + stdio MCP server + cross-agent skill pack that compiles compact JSON scene specs or unified DIL/JSX micro-apps into zero-dependency, offline, mobile-first, ChatGPT-6-grade interactive HTML artifacts (49 primitives, 50 entries, 91 aliases).

**Architecture:** Modular pure-Blood (`std`-only, zero FFI) pipeline: JSON Cursor parser & validator -> math/WCAG/squarified-treemap geometry engine -> 4-tier depth theme + tiered CSP emitter -> 25+ static-SSR + tree-shaken reactive widget renderers -> CLI & NDJSON stdio MCP server.

**Tech Stack:** Blood `0.0.28` (`std.json`, `std.bytes`, `std.sys`, `std.text`, `std.num`, `std.os`), self-contained HTML5/CSS3/SVG/vanilla-JS output, Chrome DevTools mobile verification (`390x844` dark & light).

**Spec:** `docs/DESIGN.md`

## Global Constraints

- Pure Blood `0.0.28` (`std`-only, zero `unsafe`, zero FFI, zero Python/Node runtime deps).
- 0 `blood lint` findings, clean `bandage` + `bandage complexity`, `BLOOD_NO_VERDICT_CACHE=1 blood test --release --engine native` passing.
- Generated HTML: zero external CDNs, zero `:root` overrides, tiered default-deny `<meta http-equiv="Content-Security-Policy">`, WCAG AA/AAA contrast on all filled segments, `overflowX: false` at `390x844` mobile, works statically with JS disabled.
- All user/LLM strings HTML/attribute-escaped (no raw script injection).

## Review Focus

1. **XSS / HTML injection** in titles, labels, tooltips, notes, URLs (`<script>`, `"`, `'`, `&`, `javascript:` URLs in editorial images -> escaped / rejected).
2. **Division-by-zero / empty / negative / extreme numeric inputs** (`before = 0`, `after = 0`, empty series, single point, `0.1%` tiny bars, 100-item caps) -> graceful fallback, non-zero bar floor, zero traps.
3. **Math consistency** across `kpi_grid`, `bar_compare`, `topology`, and `efficiency_bar` -> single source of truth via `math.blood`.
4. **Dual-mode theming** (Antigravity injected semantic vars + standalone light/dark `light-dark(...)` + live `themechange`) -> readable ink in both modes.
5. **MCP protocol edge cases** (`initialize`, `notifications/initialized`, `ping`, `tools/list`, malformed JSON, unknown tool, large multi-chunk NDJSON lines, broken pipe).

---

### Task 1: Core Utilities, HTML Escaping, Math, WCAG & Squarified Treemap (`src/util.blood`, `src/math.blood`)
- **Files:** `src/util.blood`, `src/math.blood`, `src/math_tests.blood`
- **Deliverables:** HTML/attr/JSON escaping, safe URL scheme filter (`https://`, `http://`, `data:image/`), rounded float formatting (`fmt_f1`, `fmt_f2`, `fmt_int_commas`), exact delta/ratio/share math, WCAG 2.1 relative luminance & `pick_ink`, nice 1-2-5 axis ticks, algorithmic squarified treemap layout.
- **Verify:** `blood test --release --engine native` covering XSS payloads, `0` denominators, exact `66.33 -> 6.80 = -89.7%`, WCAG luminance (`#34a878` -> `#09090b`, `#15803d` -> `#ffffff`), treemap total area conservation.

### Task 2: Theme CSS, Icons, CSP Profiles & Reactive JS Kernel (`src/theme.blood`, `src/icons.blood`, `src/runtime.blood`)
- **Files:** `src/theme.blood`, `src/icons.blood`, `src/runtime.blood`
- **Deliverables:** 4-tier depth CSS (`.iui-root`, zero `:root` overrides, `light-dark()` fallbacks, `37x24px` pill sliders, `.iui-choices` tabs, mobile responsive comparison cards, `body:not(.iui-live)`), crisp inline SVG icon registry, 4-tier default-deny CSP builder, tree-shaken per-widget vanilla JS fragments (tabs, mode switcher, accordion, chart pointer-drag scrubber, scatter tooltip, checklist, skill tree, slider calculators, stepper, directory filter, calendar, quiz, decision matrix, orbit sim, `themechange` contrast sync).

### Task 3: Scene Spec Parser, Validator & Data/Chart Renderers (`src/render_data.blood`)
- **Files:** `src/render_data.blood`, `src/json_helpers.blood`
- **Deliverables:** Forgiving `std.json.Cursor` helpers + structural validator (returns structured error/warning list); renderers for `kpi_grid`, `bar_compare`, `line_chart`, `radial_gauges`, `donut`, `scatter`, `heatmap`, `storage_treemap`, `efficiency_bar`.

### Task 4: Architecture, Interactive Simulators, Tracking, Learning & Editorial Renderers (`src/render_interactive.blood`, `src/render_editorial.blood`)
- **Files:** `src/render_interactive.blood`, `src/render_editorial.blood`
- **Deliverables:** Renderers for `topology`, `chip_floorplan`, `slider_calc` (`compound`, `projectile`, `transfer`, `color_studio`), `checklist`, `kanban`, `gantt`, `timeline`, `stepper` (`lunar`, `steps`), `product_compare`, `decision_matrix`, `directory`, `calendar`, `quiz`, `orbit_sim`, `editorial`, `hud_card`, `skill_tree`, `accordion`, `alerts`, `specimen`.

### Task 5: Document Assembler, CLI & Native Blood MCP Server (`src/compiler.blood`, `src/mcp.blood`, `src/main.blood`, `src/compiler_tests.blood`)
- **Files:** `src/compiler.blood`, `src/mcp.blood`, `src/main.blood`, `src/compiler_tests.blood`
- **Deliverables:** Full document assembler (`compile_json`), CLI (`render`, `validate`, `catalog`, `mcp`, `version`), pure-Blood NDJSON stdio MCP server (`iui_render`, `iui_validate`, `iui_catalog`), end-to-end tests including MCP JSON-RPC round-trips and malformed input tests.

### Task 6: Cross-Agent Skills, JSON Examples, Pre-Rendered Showcase & Public Repo Release
- **Files:** `README.md`, `docs/SCHEMA.md`, `skills/intelligent-ui/SKILL.md`, `examples/blood-v028-performance.json`, `examples/visual-interface-lab.json`, `docs/showcase/blood-v028.html`, `docs/showcase/laboratory.html`
- **Verify:** Full Blood gate (`blood check && BLOOD_NO_VERDICT_CACHE=1 blood test --release --engine native && blood lint && bandage && bandage complexity && blood build --release --opt z --lto full iui.main -o ./iui`), CLI + MCP live smoke tests, Chrome DevTools `390x844` dark & light mobile screenshot verification of BOTH compiled showcase HTMLs, GitHub repo creation (`naytewilson/intelligent-ui-for-everyone`, public), clean commit & push!

### Task 7: v0.3.0 Release — Formula Engine, Engineering Primitives, Critic, Export, Dashboard & Playground
- **Files:** `formula.blood`, `render_engineering.blood`, `critic.blood`, `export.blood`, `compiler.blood`, `mcp.blood`, `main.blood`, `app/viewer.ts`, `mcp_app.blood`, `mcp_app_sdk.blood`, `theme.blood`, `runtime.blood`, `util.blood`, `render_data.blood`, `render_interactive.blood`, `render_editorial.blood`, `docs/index.html`, `npm/`, `scripts/install*.sh`, `.github/workflows/release.yml`.
- **Deliverables:** 34 primitives (35 type aliases including `flamegraph`), `formula` safe recursive-descent calculator with curve SVG, visual critic (`--strict`), SVG/TSV/CSV/MD export, `iui_dashboard` `aux_pane` entrypoint, two-way MCP App steering, 5 scoped style presets + `@media print`, `0644` atomic file writes, `include_html: false` default for inline renders, `#spec=` shareable playground URL, zero-dep `npm` Wasm runner.
- **Verify:** All 5 Blood gates (`check`, 11/11 native release tests, `lint` 0, `bandage` 0 / 0.0% dup, `bandage complexity` 0), native + `wasm32` builds, showcase regeneration, `npm/bin/iui-wasm.mjs` smoke test, `node --check` on extracted viewer `<script>`, Dell + Neo install & live MCP refresh.
