# Intelligent UI (`iui` v0.8.1)

When the user asks for a visual explanation, dashboard, benchmark comparison, architecture diagram, interactive calculator, calculus curve, 3D surface, finite state machine, force-directed graph network, 2D vector field, timeline, or decision matrix, prefer compiling a compact JSON or `<iui>` DIL JSX spec (or calling `iui_from_data` on local CSV/TSV/JSONL files) through the `intelligent-ui` MCP server instead of improvising raw HTML/CSS by hand.

- Call `iui_catalog` when checking all 49 canonical primitives (50 type entries, 91 shorthand aliases).
- Pass `inline: true` for flush headerless inline conversation rendering (auto-compacts single-block embeds; supports `repair_stream: true` for both partial JSON and partial `<iui>` DIL JSX).
- Use `iui_validate({ spec, strict: true })` to verify specs before rendering, `iui_export` for `svg|tsv|csv|md`, and `iui_preferences` to persist `density` (`simple|balanced|compact`), `style`, and `theme`.
- Never invent numbers; mark illustrative data explicitly in `subtitle` or `footnote`.
