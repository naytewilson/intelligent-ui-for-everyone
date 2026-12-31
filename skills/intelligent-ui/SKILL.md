---
name: intelligent-ui
description: Generate ChatGPT-6-grade interactive, mobile-first visual explanations from conversation context using the `iui` Blood compiler (MCP or CLI). Use whenever a user asks for a visual explanation, dashboard, benchmark comparison, architecture diagram, interactive calculator, timeline, decision matrix, or visual summary instead of writing raw HTML/CSS by hand.
---

# Intelligent UI for Everyone (`iui`)

Never improvise raw HTML/CSS layout from scratch when presenting data, comparisons, systems, calculators, or timelines. Separate **context -> compact JSON spec** from rendering by invoking `iui` (`iui_render` MCP tool or `iui render` CLI).

## Why Use `iui` Instead of Freehand HTML
- **4-tier depth grammar:** Open ground (`--iui-paper`) between ideas, elevated rounded cards (`--iui-card`) for grouped controls/KPIs, nested surfaces (`--iui-soft`), and pill troughs (`--iui-track`).
- **Math consistency:** Pass raw `before` and `after` numbers and let `iui` compute exact percentages, ratios, and splits so KPI cards never contradict chart rows.
- **Mobile-first (`360px+`):** Zero truncation, fixed right-aligned numeric columns, responsive stacked mobile comparison cards, tactile pill sliders.
- **Verified contrast & security:** Automatic WCAG AA/AAA ink selection on filled segments, strict HTML/URL escaping, and tiered default-deny CSP (zero network for static and offline-interactive widgets).
- **Adaptive theming:** Honors Antigravity's injected theme tokens (`--background`, `--card`, `--border`, `--foreground`, `--muted-foreground`, `--success`, `--chart-*`) with `light-dark(...)` standalone fallbacks.

## Component Selection Rules

Choose the smallest set of primitives that makes the user's answer obvious in 2 seconds:

| User Context / Question | Pick These `block.type` Values |
|---|---|
| Before/after benchmarks, RAM/CPU/latency wins | `kpi_grid` (`before`/`after`) + `bar_compare` + `topology` (`split`) + `efficiency_bar` |
| Live host / cluster status | `radial_gauges` + `kpi_grid` (`sparkline`) |
| Time-series trends | `line_chart` (pointer-drag + slider scrub) |
| Shares, budgets, disk usage | `donut` or `storage_treemap` (true area-proportional squarified treemap) |
| Tradeoffs / XY correlation | `scatter` (crosshair tooltip) or `decision_matrix` (weighted priority tabs) |
| System architecture / data flow | `topology` (dot-grid + tinted layers) or `chip_floorplan` |
| "What if I change X?" | `slider_calc` (`compound`, `projectile`, `transfer`, `color_studio`, `formula`) |
| Project status / roadmap | `checklist` + `kanban` + `gantt` + `timeline` |
| Teaching a multi-step concept | `stepper` (`lunar` or custom `steps`) + `quiz` + `accordion` |
| Comparing 2 products/options | `product_compare` (never clips on mobile) |
| Moodboards / visual direction | `editorial` (1+2 mosaic, split cards, swipe gallery; avoid remote `https://` images inside inline MCP App) |
| Searchable inventory | `directory` + `alerts` |
| Narrative prose & callouts | `prose` (inline `[[var_id|Label]]` interactive tokens) |
| Equations & live math | `math_eq` (`\frac`, `\sqrt`, `\sum`, Greek, `live_expr`) |
| 2D geometry, optics & vectors | `diagram_2d` (sliders, derived vars, rays, lenses, angles, pins) |
| Interactive budget / what-if planner | `scenario_table` (editable cells, toggle rows, `SUM`/`COUNT`) |
| Code execution walkthrough | `code_walkthrough` (highlighted lines, memory cells, var badges) |
| Spatial / network geo maps | `geo_map` (`world`, `us_regions`, `custom`, Bezier route arcs) |
| Custom declarative micro-apps (DIL / JSX) | `compose` (or raw `<iui>`/`useState` DIL syntax with `<Tabs>`, `<Block>`, and embedded `<FunctionPlot>`, `<Plot3D>`, `<GraphNetwork>`, `<VectorField>`, `<LineChart>`, `<DataTable>` + live `repair_stream`) |
| Force-directed graphs & call/dep networks | `graph_network` (draggable nodes, cluster coloring, 1-hop spotlight, Dijkstra shortest path) |
| 2D ODE phase portraits & flow fields | `vector_field` (presets `pendulum`, `van_der_pol`, `lotka_volterra`, `saddle`, RK4 streamlines, tap-to-seed) |
| Probability & Monte Carlo simulators | `probability_sim` (`monty_hall`, `clt`, `dice`, `custom`) |
| Synchronized multi-track timers | `sync_timer` (`finish_together`, `sequential`, speed multiplier, scalable checklist) |
| Interactive study flashcards | `flashcards` (3D flip, `Got it`/`Needs review`, shuffle, keyboard nav) |
| Continuous calculus & curves | `function_plot` (`functions`, discontinuity split, integral shading, tangent scrubber) |
| 3D surfaces | `plot_3d` (orthographic `z=f(x,y)` mesh, painter sort, drag-to-orbit yaw/pitch) |
| Finite state machines | `state_machine` (curved bidirectional arcs, self-loops, clickable events, sequence step) |
| Raw CSV / TSV / JSONL / JSON files | `iui_from_data` MCP tool (or `iui ingest`) — zero-token profiling into KPIs + charts + table |
| Tables, traces, RPCs, latency, diffs | `data_table` (arbitrary-key dynamic columns, right-aligned numbers), `waterfall`/`flamegraph`, `sequence`, `distribution`, `code_diff` |

## Execution Workflow

1. **Extract exact context:** Never invent numbers. Mark illustrative data explicitly in `subtitle` or `footnote`. If comparing across measurement methodologies (e.g., macOS `vmmap` vs. Linux `PSS + Swap`), state it in `footnote`.
2. **Call `iui_catalog`** if you need a quick refresher on all 49 canonical primitives (50 type entries, 91 shorthand aliases), style presets (`default|minimal|editorial|blueprint|high_contrast`), density modes (`simple|balanced|compact`), and fields.
3. **Validate complex specs with `iui_validate({ spec, strict: true })`** (or `iui validate --strict`) to catch math drift, donut >6 slices, long KPI labels, inline height >450px, and transfer efficiency `<= 0`.
4. **Choose the inline, Side Panel, or export path:**
   - **Native Inline MCP App (default in Antigravity / MCP Apps hosts):** Call `iui_render({ spec: { title, subtitle, style?, density?, sections: [...] }, inline: true })` (or omit `title`/`eyebrow`/`subtitle` for a flush headerless, auto-compacted inline embed; pass `repair_stream: true` for partial streaming JSON previews). `include_html` defaults to `false` when `inline: true` to save context tokens. The viewer supports two-way steering (`Attach context`, `Ask agent`, `Simple` density toggle persisted via `iui_preferences`, 2× `PNG` export, `Present` slide bar, `Share` `#spec=` URL, SVG/HTML downloads, `Copy MD`) and enforces CSP that blocks remote `https://` images inline — use inline SVG or `data:` URIs inline.
   - **Side Panel Dashboard (`iui_dashboard`):** Opens the `Intelligent UI Dashboard` in Antigravity's `aux_pane` (empty `{}` renders the live capability overview, or pass a custom `spec`).
   - **Inline + One-Click Side-Panel File Viewer (Antigravity v2.43.0+):** Pass `output_path` alongside `inline: true` in `iui_render` — files are written atomically with `0644` permissions and the viewer shows an **"Open in Side Panel"** button.
   - **Export (`iui_export` / `iui export --format svg|tsv|csv|md`):** Extract primary SVG, RFC 4180 CSV, TSV, or Markdown directly from any spec.
   - **Native `<agent-embed>` Inline Artifact (`generative_ui` fallback):** Call `iui_render({ spec, inline: true, include_html: true })` (or `iui render --inline spec.json -o widget.html`), save the HTML with `write_file` + `ArtifactMetadata { UserFacing: true, RequestFeedback: false }`, and emit `<agent-embed src="file:///<artifact_path>/widget.html"></agent-embed>` for compact (`<= 450px`) single-purpose visuals.
   - **Standalone full-page artifact:** Pass `output_path` for multi-section dashboards or wide interactive views, and link the `.html` file.
5. **Never duplicate the whole visual** as a redundant Markdown wall in chat.
