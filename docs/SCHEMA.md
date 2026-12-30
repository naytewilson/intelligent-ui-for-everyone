# `iui` JSON Scene Schema Reference

Top-level document object:

```json
{
  "eyebrow": "Optional uppercase kicker",
  "title": "Main heading",
  "subtitle": "Concise context line",
  "theme": "auto",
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

## Block Reference (29 Primitives)

| `type` | Key Fields |
|---|---|
| `kpi_grid` | `columns` (`2`\|`3`), `items: [{ label, icon?, value?, delta?, positive?, sub?, before?, after?, unit?, approx?, hero?, sparkline?: [f64], color? }]` |
| `bar_compare` | `groups?: [str]`, `before_label?`, `after_label?`, `mode_selector?`, `rows: [{ title, sub?, group?, before, after, unit?, approx?, delta_label?, ratio_label?, note? }]` |
| `line_chart` | `title`, `unit?`, `labels: [str]`, `series: [{ name, color?, area?, dashed?, values: [f64] }]` |
| `radial_gauges` | `nodes: [{ tab?, name, subtitle?, status?, icon?, gauges: [{ label, value?, sub?, percent, color? }], meta?: [{ label, value }], bar_label?, bar_value?, bar_percent? }]` |
| `donut` | `unit?`, `slices: [{ label, value, color? }]` |
| `scatter` | `x_label`, `y_label`, `series: [{ name, color?, points: [{ x, y }] }]` |
| `heatmap` | `title`, `rows: [str]`, `col_labels?: [str]`, `values: [[f64]]` |
| `storage_treemap` | `title`, `used_label?`, `capacity_label?`, `unit?`, `items: [{ label, value, color? }]` |
| `efficiency_bar` | `label`, `before`, `after`, `color?`, `takeaway?` |
| `topology` | `title?`, `subtitle?`, `dot_grid?`, `footer_left?`, `footer_right?`, `layers: [[{ title, subtitle?, value?, delta?, icon?, color?, active? }]]`, `split?: { label, unit?, items: [{ label, value, color? }] }` |
| `chip_floorplan` | `title`, `footer?`, `note?`, `blocks: [{ name, cores?, color? }]` |
| `slider_calc` | `preset`: `"compound"` (`start`, `monthly`, `years`, `rate`) \| `"projectile"` (`title?`, `angle`, `speed`) \| `"transfer"` (`gb`, `efficiency`) \| `"color_studio"` (`hue`, `saturation`, `lightness`) |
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
| `orbit_sim` | `title?`, `note?` |
| `editorial` | `lead?`, `caption?`, `mosaic?: [{ image?, alt? }]`, `features?: [{ image?, title, body, meta1?, meta2? }]`, `gallery_title?`, `gallery?: [{ image?, title, subtitle? }]` |
| `hud_card` | `eyebrow?`, `title`, `subtitle?`, `bar_label?`, `bar_text?`, `bar_percent`, `stats?: [{ label, value, icon? }]`, `slots_title?`, `slots?: [{ label, icon?, color? }]` |
| `skill_tree` | `title?`, `nodes: [{ id, name, parent? }]` |
| `accordion` | `items: [{ title, body, open? }]` |
| `alerts` | `items: [{ kind: "success"|"warning"|"error"|"info", title, body }]`, `empty_title?`, `empty_body?` |
| `specimen` | `code?` |

## Built-in Icons
`cpu`, `bolt`, `layers`, `activity`, `laptop`, `desktop`, `cloud`, `drive`, `folder`, `branch`, `sword`, `shield`, `gem`, `crown`, `check`, `alert`, `error`, `info`, `clock`, `heart`, `brain`, `copy`, `server`.

## Built-in Color Names (or `#rgb` / `#rrggbb`)
`blue`, `violet`, `purple`, `green`, `emerald`, `lime`, `amber`, `yellow`, `orange`, `coral`, `red`, `muted`, `gray`.
