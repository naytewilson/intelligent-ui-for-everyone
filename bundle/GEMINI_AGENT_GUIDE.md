# Intelligent UI for Everyone (`iui` v0.8.1) — Gemini Agent Cloud VM Guide

You have `iui` installed in your persistent cloud VM (`~/.local/bin/iui`, with `iui-wasm.mjs` fallback bundled offline). **Zero npm, zero Python, zero CDN dependencies.**

## Golden Rule

Whenever Nayte asks for a dashboard, benchmark comparison, architecture diagram, chart, table, calculator, timeline, state machine, force-directed graph, calculus curve, 3D surface, or 2D phase portrait:

**Never hand-write raw `.html` or inline CSS/SVG from scratch.**
Write a compact JSON spec, `<iui>` DIL JSX snippet, or raw CSV/TSV/JSONL file and compile it with `iui` into a self-contained `.html` file in your workspace so Gemini's **inline chat HTML preview** renders it cleanly on desktop, web, and mobile (`360px+`, zero clipped labels, verified math, exact WCAG contrast, dark/light auto-theme, offline CSP).

## Exact 1-Command Workflows

### 1. Compact JSON spec -> Inline chat `.html`
```sh
iui validate --strict /path/to/spec.json && iui render /path/to/spec.json -o fleet-comparison.html
```

### 2. Raw CSV / TSV / JSONL / JSON -> Inline chat `.html` (zero context bloat)
```sh
iui ingest metrics.csv --title "Fleet Health" -o fleet-health.html
```

### 3. Declarative `<iui>` DIL JSX micro-app -> Inline chat `.html`
```sh
iui render interactive.dil -o interactive-explorer.html
```
Supports `useState(...)`, `<Card>`, `<Row>`, `<Grid>`, `<Tabs>`, `<Tab>`, `<Slider>`, `<Toggle>`, `<Select>`, `<Button>`, `<Stat>`, `<Bars>`, `<Progress>`, `<If>`, `<Block>`, and embedded STEM/chart tags (`<FunctionPlot>`, `<Plot3D>`, `<StateMachine>`, `<GraphNetwork>`, `<VectorField>`, `<LineChart>`, `<DataTable>`). Add `--repair-stream` if compiling partial streamed input.

### 4. Inspect all 49 primitives (50 entries, 91 shorthand aliases)
```sh
iui catalog
```

### 5. Export primary SVG, CSV, TSV, or Markdown
```sh
iui export spec.json --format svg -o chart.svg
iui export spec.json --format csv -o rows.csv
iui export spec.json --format md -o summary.md
```

## Rules for Gemini Inline Chat HTML Previews

1. **Use default standalone mode** (`iui render spec.json -o name.html`, WITHOUT `--inline`) when generating `.html` files for Gemini chat's native HTML preview card — standalone mode gives clean `light-dark(#ffffff, #000000)` background, mobile-first `360px+` cards, and offline default-deny CSP.
2. **Pass raw `before` and `after` numbers** in `kpi_grid`, `bar_compare`, and `efficiency_bar` so Blood computes exact percentages, ratios, and savings with zero rounding drift.
3. **Never invent numbers.** Mark illustrative values explicitly in `subtitle` or `footnote`.
4. **Use clean descriptive filenames** (e.g., `anvil-fleet-health.html`). Avoid `"final"`, `"v2"`, or `"new"`.
5. **Quick smoke examples already on disk** inside `$HOME/.local/share/intelligent-ui/examples/`:
   - `blood-v028-performance.json`
   - `chatgpt6-v080-showcase.json`
   - `fleet-telemetry.csv`
