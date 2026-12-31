# `iui` JSON Scene Schema Reference

Top-level document object:

```json
{
  "eyebrow": "Optional uppercase kicker",
  "title": "Main heading",
  "subtitle": "Concise context line",
  "theme": "auto",
  "style": "default",
  "density": "balanced",
  "compact": false,
  "inline": false,
  "footnote": "Provenance, methodology, or accounting disclaimer",
  "sections": [
    {
      "title": "Section heading",
      "subtitle": "Optional section subtitle",
      "blocks": [ /* one or more block objects */ ]
    }
  ]
}
```

For single-section visuals, you may pass top-level `"blocks": [...]` instead of `"sections"`.

---

## Block Reference (49 Primitives · 50 Type Entries · 91 Aliases)

| `type` | Key Fields |
|---|---|
| `kpi_grid` | `columns` (`2`\|`3`), `items: [{ label, icon?, value?, delta?, positive?, sub?, before?, after?, unit?, approx?, hero?, sparkline?: [f64], color? }]` |
| `bar_compare` | `groups?: [str]`, `before_label?`, `after_label?`, `mode_selector?`, `rows: [{ title, sub?, group?, before, after, unit?, approx?, delta_label?, ratio_label?, note? }]` |
| `line_chart` | `title`, `unit?`, `scale?` (`"linear"`\|`"log"`), `labels: [str]`, `series: [{ name, color?, area?, dashed?, values: [f64] }]`, `annotations?: [{ index, label, color? }]` |
| `radial_gauges` | `nodes: [{ tab?, name, subtitle?, status?, icon?, gauges: [{ label, value?, sub?, percent, color? }], meta?: [{ label, value }], bar_label?, bar_value?, bar_percent? }]` |
| `donut` | `unit?`, `slices: [{ label, value, color? }]` (auto-rolls >6 slices into `"Other"` preserving exact total) |
| `scatter` | `x_label`, `y_label`, `scale?` (`"linear"`\|`"log"`), `series: [{ name, color?, points: [{ x, y }] }]` |
| `heatmap` | `title`, `rows: [str]`, `col_labels?: [str]`, `values: [[f64]]` |
| `storage_treemap` | `title`, `used_label?`, `capacity_label?`, `unit?`, `items: [{ label, value, color? }]` |
| `efficiency_bar` | `label`, `before`, `after`, `color?`, `takeaway?` |
| `compose` | DIL/JSX micro-app: `state?: { k: val }`, `children: [{ type, ...attrs, children? }]` (also accepts raw DIL `<iui>`/`useState` input) |
| `probability_sim` | `mode?` (`"monty_hall"`\|`"clt"`\|`"dice"`\|`"custom"`), `title?`, `seed?`, `sample_size?`, `outcomes?: [{ label, weight, value, color? }]` |
| `sync_timer` | `mode?` (`"finish_together"`\|`"sequential"`), `title?`, `tracks: [{ label, duration_sec, detail?, color? }]`, `scales?: [num]`, `items?: [{ label, amount, unit? }]` |
| `flashcards` | `title?`, `subtitle?`, `cards: [{ front, back, tag?, hint? }]` |
| `topology` | `title?`, `subtitle?`, `dot_grid?`, `edge_labels?: [str]`, `footer_left?`, `footer_right?`, `layers: [[{ title, subtitle?, value?, delta?, icon?, color?, active?, detail?, metrics?: [{ label, value }], tile_columns?: 2\|3, tiles?: [{ icon?, label, sub? }], specs?: [{ label?, value, sub? }], inset?: { title, sub? } }]]`, `flows?: [[{ direction?: "down"\|"up"\|"both", color?, label, sub? }]]`, `split?: { label, unit?, items: [{ label, value, color? }] }` |
| `chip_floorplan` | `title`, `footer?`, `note?`, `blocks: [{ name, cores?, color? }]` |
| `slider_calc` | `preset`: `"compound"` (`start`, `monthly`, `years`, `rate`) \| `"projectile"` (`title?`, `angle`, `speed`) \| `"transfer"` (`gb`, `efficiency`, clamped `1..100%`) \| `"color_studio"` (`hue`, `saturation`, `lightness`) \| `"formula"` (`title?`, `sliders: [{ id, label, min, max, step, value, unit?, prefix? }]`, `outputs: [{ label, expr, unit?, prefix?, positive? }]`, `curve?: { x_var, min, max, expr, label? }`) |
| `checklist` | `title`, `subtitle?`, `items: [{ title, category?, done? }]` |
| `kanban` | `columns: [{ name, color?, cards: [{ id, title, assignee? }] }]` |
| `gantt` | `columns?: [str]`, `current?: f64`, `caption?`, `tasks: [{ name, start, span, color? }]` |
| `timeline` | `items: [{ status: "done"|"active"|"pending", title, time?, detail? }]` |
| `stepper` | `mode`: `"lunar"` \| `"steps"`, `title?`, `steps?: [{ title, desc }]` |
| `product_compare` | `left_name`, `left_subtitle?`, `left_image?`, `right_name`, `right_subtitle?`, `right_image?`, `note?`, `rows: [{ label, left, right }]` |
| `decision_matrix` | `criteria: [str]`, `options: [{ name, scores: [f64] }]` |
| `directory` | `placeholder?`, `categories?: [str]`, `items: [{ name, category, detail?, badge? }]` |
| `calendar` | `month`, `days`, `start_weekday` (`0`=Sun..`6`=Sat), `selected`, `events: [{ day, title, time? }]` |
| `quiz` | `question`, `choices: [str]`, `answer`, `explanation` |
| `orbit_sim` | `title?`, `note?` (speed slider `step="0.1"`) |
| `editorial` | `lead?`, `caption?`, `mosaic?: [{ image?, alt? }]`, `features?: [{ image?, title, body, meta1?, meta2? }]`, `gallery_title?`, `gallery?: [{ image?, title, subtitle? }]` (note: inline MCP App CSP blocks remote `https://` images; use inline SVG or `data:` URIs inline) |
| `hud_card` | `eyebrow?`, `title`, `subtitle?`, `bar_label?`, `bar_text?`, `bar_percent`, `stats?: [{ label, value, icon? }]`, `slots_title?`, `slots?: [{ label, icon?, color? }]` |
| `skill_tree` | `title?`, `nodes: [{ id, name, parent? }]` |
| `accordion` | `items: [{ title, body, open? }]` |
| `alerts` | `items: [{ kind: "success"|"warning"|"error"|"info", title, body }]`, `empty_title?`, `empty_body?` |
| `specimen` | `code?` |
| `data_table` | `title?`, `columns: [{ key, label, align?, bar?, unit? }]`, `rows: [{ ... }]` (sort, search, status pills, mobile stacked cards, TSV export) |
| `waterfall` | `title?`, `unit?`, `total_ms?`, `spans: [{ name, start, duration, depth?, color?, detail? }]` (click-to-inspect detail drawer) |
| `flamegraph` | Alias of `waterfall` sharing the interactive span drawer renderer |
| `sequence` | `title?`, `actors: [str]`, `steps: [{ from, to, label, detail?, latency?, color?, dashed? }]` (Prev/Next + slider scrubber) |
| `distribution` | `title?`, `unit?`, `values: [f64]`, `markers?: [{ label, value, color? }]` (histogram + `p50`/`p95`/`p99` + box/whisker) |
| `code_diff` | `title?`, `lines: [{ op: "add"|"del"|"ctx", text }]` (strictly escaped gutter) |
| `prose` | `title?`, `body`, `tone?`, `tokens?: [{ id, label, tone? }]` (inline `[[var_id\|Label]]` pills) |
| `math_eq` | `tex`, `label?`, `live_expr?`, `unit?` (zero-CDN TeX-lite math) |
| `diagram_2d` | `x_range`, `y_range`, `sliders?`, `vars?`, `outputs?`, `elements` (rays, lenses, angles, pins) |
| `scenario_table` | `params?`, `cols`, `row_expr?`, `rows`, `totals?` (editable what-if planner) |
| `code_walkthrough` | `lines`, `steps` (line highlights, memory cells, mutated var badges) |
| `geo_map` | `scope` (`"world"`\|`"us_regions"`\|`"custom"`), `pins`, `routes?` (offline Bezier arcs) |
| `compose` | DIL/JSX micro-app (`useState`, `Card`, `Row`, `Stack`, `Grid`, `If`, `Slider`, `Button`, `Toggle`, `Select`, `Stat`, `Progress`, `Bars`, `{{expr}}`) |
| `probability_sim` | `mode` (`"monty_hall"`\|`"clt"`\|`"dice"`\|`"custom"`), `seed?`, `sample_size?`, `outcomes?` |
| `sync_timer` | `mode` (`"finish_together"`\|`"sequential"`), `tracks`, `items?` (scalable checklist) |
| `flashcards` | `cards: [{ front, back, tag?, hint? }]` (3D flip, mastery tracking, shuffle, keyboard nav) |
| `function_plot` | `expr?` or `functions: [{ expr, label?, color?, dashed? }]`, `x_range?`, `y_range?`, `samples?`, `params?`, `integral?`, `tangent_at?` |
| `plot_3d` | `expr`, `x_range?`, `y_range?`, `grid?` (`6..22`), `yaw?`, `pitch?`, `params?` |
| `state_machine` | `initial?`, `states: [{ id, label?, kind?, x?, y?, detail? }]`, `transitions: [{ from, to, event, guard?, action?, color? }]`, `sequence?` |
| `graph_network` | `title?`, `directed?`, `highlight_path?: [from, to]`, `nodes: [{ id, label?, group?, weight?, detail?, x?, y? }]`, `edges: [{ source\|from, target\|to, label?, weight?, dashed? }]` |
| `vector_field` | `title?`, `preset?` (`"pendulum"`\|`"van_der_pol"`\|`"lotka_volterra"`\|`"saddle"`), `dx?`, `dy?`, `x_range?`, `y_range?`, `grid?` (`8..20`), `params?`, `seeds?: [[x, y]]` |

## Style Presets (`"style"` or `--style`)
`default` (standard 4-tier depth), `minimal`, `editorial`, `blueprint`, `high_contrast`. Scoped strictly to `.iui-root[data-style="..."]` (zero `:root` overrides).

## Built-in Icons
`cpu`, `bolt`, `layers`, `activity`, `laptop`, `desktop`, `cloud`, `drive`, `folder`, `branch`, `sword`, `shield`, `gem`, `crown`, `check`, `alert`, `error`, `info`, `clock`, `heart`, `brain`, `copy`, `server`, `cube`, `gamepad`, `code`, `file`, `terminal`.

## Built-in Color Names (or `#rgb` / `#rrggbb`)
`blue`, `violet`, `purple`, `green`, `emerald`, `lime`, `amber`, `yellow`, `orange`, `coral`, `red`, `muted`, `gray`.
