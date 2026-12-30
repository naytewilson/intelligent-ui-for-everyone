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
| "What if I change X?" | `slider_calc` (`compound`, `projectile`, `transfer`, `color_studio`) |
| Project status / roadmap | `checklist` + `kanban` + `gantt` + `timeline` |
| Teaching a multi-step concept | `stepper` (`lunar` or custom `steps`) + `quiz` + `accordion` |
| Comparing 2 products/options | `product_compare` (never clips on mobile) |
| Moodboards / visual direction | `editorial` (1+2 mosaic, split cards, swipe gallery) |
| Searchable inventory | `directory` + `alerts` |

## Execution Workflow

1. **Extract exact context:** Never invent numbers. Mark illustrative data explicitly in `subtitle` or `footnote`. If comparing across measurement methodologies (e.g., macOS `vmmap` vs. Linux `PSS + Swap`), state it in `footnote`.
2. **Call `iui_catalog`** if you need a quick refresher on block fields.
3. **Choose the inline or standalone path:**
   - **Native Inline MCP App (default in Antigravity / MCP Apps hosts):** Call `iui_render({ spec: { title, subtitle, sections: [...] }, inline: true })`. The server exposes `ui://intelligent-ui/viewer.html` (`text/html;profile=mcp-app`, `prefersBorder: false`, `scrollable: false` up to `10,000 px`), so the host renders the interactive visual **directly inline in the conversation** with automatic theme sync and zero extra steps.
   - **Inline + One-Click Side-Panel File Viewer (Antigravity v2.43.0+):** Pass `output_path` alongside `inline: true` in `iui_render` — it renders inline in chat **and** adds an **"Open in Side Panel"** button that launches Antigravity's offline sandboxed HTML File Viewer (`Preview` / `Raw` toggle + `Refresh` reload). Because `iui` outputs zero-CDN static-SSR HTML, saved reports preview cleanly offline even with scripts restricted.
   - **Native `<agent-embed>` Inline Artifact (`generative_ui` fallback):** Call `iui_render({ spec, inline: true, include_html: true })` (or `iui render --inline spec.json -o widget.html`), save the HTML with `write_file` + `ArtifactMetadata { UserFacing: true, RequestFeedback: false }`, and emit `<agent-embed src="file:///<artifact_path>/widget.html"></agent-embed>` for compact (`<= 450px`) single-purpose visuals.
   - **Standalone full-page artifact:** Pass `output_path` for multi-section dashboards or wide interactive views, and link the `.html` file.
4. **Never duplicate the whole visual** as a redundant Markdown wall in chat.
