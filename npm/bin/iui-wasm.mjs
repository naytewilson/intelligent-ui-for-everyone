#!/usr/bin/env node
// Zero-dependency Node 20+ ESM CLI & NDJSON stdio MCP server backed by pure Blood iui.wasm.
// Full 11-tool parity + SEP-1865 MCP App inline viewer (ui://intelligent-ui/viewer.html).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const VERSION = '0.8.1';
const MAX_STATE_BYTES = 65536;
const MAX_STATE_FILES = 128;
const VALID_DENSITIES = new Set(['simple', 'balanced', 'compact']);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const enc = new TextEncoder();
const dec = new TextDecoder();

function resolveWasmPath() {
  const candidates = [
    path.resolve(__dirname, 'iui.wasm'),
    path.resolve(__dirname, '..', 'iui.wasm'),
    path.resolve(__dirname, '..', '..', 'docs', 'iui.wasm'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`iui.wasm not found (checked: ${candidates.join(', ')})`);
}

async function loadWasm() {
  const wasmPath = resolveWasmPath();
  const bytes = fs.readFileSync(wasmPath);
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const exports = instance.exports;
  if (typeof exports.__wasm_call_ctors === 'function') {
    exports.__wasm_call_ctors();
  }
  return { exports, wasmPath, byteLength: bytes.byteLength };
}

function callOutOnly(e, fnName, initCap = 65536) {
  let outCap = initCap;
  let op = e.blood_alloc(outCap, 16) >>> 0;
  try {
    let n = e[fnName](op, outCap);
    if (n < -1) {
      e.blood_free(op, outCap);
      outCap = (-n) + 16;
      op = e.blood_alloc(outCap, 16) >>> 0;
      n = e[fnName](op, outCap);
    }
    if (n <= 0) {
      throw new Error(`${fnName} returned no data`);
    }
    const mem = new Uint8Array(e.memory.buffer);
    return dec.decode(mem.subarray(op, op + n));
  } finally {
    e.blood_free(op, outCap);
  }
}

function callStrAndOut(e, fnName, arg1, initCap = 65536) {
  const b1 = enc.encode(arg1);
  const p1 = e.blood_alloc(b1.length || 1, 16) >>> 0;
  let outCap = Math.max(initCap, b1.length * 4);
  let op = e.blood_alloc(outCap, 16) >>> 0;
  try {
    let mem = new Uint8Array(e.memory.buffer);
    mem.set(b1, p1);
    let n = e[fnName](p1, b1.length, op, outCap);
    if (n < -1) {
      e.blood_free(op, outCap);
      outCap = (-n) + 16;
      op = e.blood_alloc(outCap, 16) >>> 0;
      n = e[fnName](p1, b1.length, op, outCap);
    }
    if (n <= 0) return null;
    mem = new Uint8Array(e.memory.buffer);
    return dec.decode(mem.subarray(op, op + n));
  } finally {
    e.blood_free(p1, b1.length || 1);
    e.blood_free(op, outCap);
  }
}

function callTwoStrAndOut(e, fnName, arg1, arg2, initCap = 65536) {
  const b1 = enc.encode(arg1);
  const b2 = enc.encode(arg2);
  const p1 = e.blood_alloc(b1.length || 1, 16) >>> 0;
  const p2 = e.blood_alloc(b2.length || 1, 16) >>> 0;
  let outCap = Math.max(initCap, b1.length * 16);
  let op = e.blood_alloc(outCap, 16) >>> 0;
  try {
    let mem = new Uint8Array(e.memory.buffer);
    mem.set(b1, p1);
    mem.set(b2, p2);
    let n = e[fnName](p1, b1.length, p2, b2.length, op, outCap);
    if (n < -1) {
      e.blood_free(op, outCap);
      outCap = (-n) + 16;
      op = e.blood_alloc(outCap, 16) >>> 0;
      n = e[fnName](p1, b1.length, p2, b2.length, op, outCap);
    }
    if (n <= 0) return null;
    mem = new Uint8Array(e.memory.buffer);
    return dec.decode(mem.subarray(op, op + n));
  } finally {
    e.blood_free(p1, b1.length || 1);
    e.blood_free(p2, b2.length || 1);
    e.blood_free(op, outCap);
  }
}

function callValidate(e, specStr, strict) {
  const sb = enc.encode(specStr);
  const sp = e.blood_alloc(sb.length || 1, 16) >>> 0;
  let outCap = 16384;
  let op = e.blood_alloc(outCap, 16) >>> 0;
  try {
    let mem = new Uint8Array(e.memory.buffer);
    mem.set(sb, sp);
    let n = e.iui_validate_buf(sp, sb.length, strict ? 1 : 0, op, outCap);
    if (n < -1) {
      e.blood_free(op, outCap);
      outCap = (-n) + 16;
      op = e.blood_alloc(outCap, 16) >>> 0;
      n = e.iui_validate_buf(sp, sb.length, strict ? 1 : 0, op, outCap);
    }
    if (n <= 0) return { ok: false, error: 'validation returned no data' };
    mem = new Uint8Array(e.memory.buffer);
    return JSON.parse(dec.decode(mem.subarray(op, op + n)));
  } finally {
    e.blood_free(sp, sb.length || 1);
    e.blood_free(op, outCap);
  }
}

function compileExt(e, specStr, opts = {}) {
  const raw = callTwoStrAndOut(e, 'iui_compile_ext_buf', specStr, JSON.stringify(opts), 65536);
  if (!raw) return { ok: false, error: 'Compilation failed: check JSON syntax and block schema.' };
  return JSON.parse(raw);
}

function ingestData(e, dataStr, opts = {}) {
  const raw = callTwoStrAndOut(e, 'iui_ingest_buf', dataStr, JSON.stringify(opts), 65536);
  if (!raw) return { ok: false, error: 'Ingest failed.' };
  return JSON.parse(raw);
}

function fnv1a64Hex(str) {
  let h = 14695981039346656037n;
  const prime = 1099511628211n;
  const mask = 0xffffffffffffffffn;
  const bytes = enc.encode(str);
  for (let i = 0; i < bytes.length; i++) {
    h ^= BigInt(bytes[i]);
    h = (h * prime) & mask;
  }
  return h.toString(16).padStart(16, '0');
}

function isValidStateId(id) {
  return typeof id === 'string' && id.length >= 1 && id.length <= 64 && /^[A-Za-z0-9_-]+$/.test(id);
}

function resolveDataDir(cliOverride) {
  if (cliOverride && cliOverride.trim()) return cliOverride.trim();
  if (process.env.IUI_DATA_DIR && process.env.IUI_DATA_DIR.trim()) return process.env.IUI_DATA_DIR.trim();
  return path.join(os.homedir(), '.local', 'share', 'iui', 'state');
}

function writeAtomic(filePath, content, mode) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = path.join(dir, `.${path.basename(filePath)}.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmp, content, { encoding: 'utf8', mode });
  fs.renameSync(tmp, filePath);
  try { fs.chmodSync(filePath, mode); } catch { /* ignore on fs without chmod */ }
}

function prefsPath(dataDir) {
  return path.join(dataDir, '_prefs.json');
}

function loadPrefs(dataDir) {
  const p = prefsPath(dataDir);
  if (!fs.existsSync(p)) return { density: 'balanced', style: '', theme: '' };
  try {
    const obj = JSON.parse(fs.readFileSync(p, 'utf8'));
    const density = VALID_DENSITIES.has(obj?.density) ? obj.density : 'balanced';
    return {
      density,
      style: typeof obj?.style === 'string' ? obj.style : '',
      theme: typeof obj?.theme === 'string' ? obj.theme : '',
    };
  } catch {
    return { density: 'balanced', style: '', theme: '' };
  }
}

function savePrefs(dataDir, prefs) {
  if (!VALID_DENSITIES.has(prefs.density)) {
    return { ok: false, error: `invalid density '${prefs.density}' (expected simple|balanced|compact)` };
  }
  const payload = { ok: true, density: prefs.density, style: prefs.style || '', theme: prefs.theme || '' };
  writeAtomic(prefsPath(dataDir), JSON.stringify(payload), 0o600);
  return payload;
}

function stateSave(dataDir, stateId, stateJson) {
  if (!isValidStateId(stateId)) return { ok: false, error: 'invalid state_id (expected [A-Za-z0-9_-]{1,64})' };
  const bufLen = Buffer.byteLength(stateJson, 'utf8');
  if (bufLen > MAX_STATE_BYTES) return { ok: false, error: `state payload exceeds maximum size of ${MAX_STATE_BYTES} bytes` };
  try { JSON.parse(stateJson); } catch { return { ok: false, error: 'state payload is not valid JSON' }; }
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const fp = path.join(dataDir, `${stateId}.json`);
  const existed = fs.existsSync(fp);
  if (!existed) {
    const existing = fs.readdirSync(dataDir).filter((f) => f.endsWith('.json') && !f.startsWith('_'));
    if (existing.length >= MAX_STATE_FILES) {
      return { ok: false, error: `state store limit (${MAX_STATE_FILES} files) reached` };
    }
  }
  writeAtomic(fp, stateJson, 0o600);
  return { ok: true, state_id: stateId, bytes: bufLen, updated: existed };
}

function stateLoad(dataDir, stateId) {
  if (!isValidStateId(stateId)) return { ok: false, error: 'invalid state_id (expected [A-Za-z0-9_-]{1,64})' };
  const fp = path.join(dataDir, `${stateId}.json`);
  if (!fs.existsSync(fp)) return { ok: true, found: false, state_id: stateId };
  const raw = fs.readFileSync(fp, 'utf8');
  try {
    return { ok: true, found: true, state_id: stateId, state: JSON.parse(raw) };
  } catch {
    return { ok: false, error: 'corrupted state payload' };
  }
}

function stateList(dataDir) {
  if (!fs.existsSync(dataDir)) return { ok: true, states: [] };
  const states = fs.readdirSync(dataDir)
    .filter((f) => f.endsWith('.json') && !f.startsWith('_'))
    .map((f) => f.slice(0, -5))
    .sort();
  return { ok: true, states };
}

function readInputSync(filePath) {
  if (!filePath || filePath === '-') return fs.readFileSync(0, 'utf8');
  return fs.readFileSync(filePath, 'utf8');
}

function parseFlags(args) {
  const opts = { pos: [] };
  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    if (a === '-o' || a === '--out') { opts.out = args[++i]; continue; }
    if (a === '-f' || a === '--format') { opts.format = args[++i]; continue; }
    if (a === '-t' || a === '--theme') { opts.theme = args[++i]; continue; }
    if (a === '--title') { opts.title = args[++i]; continue; }
    if (a === '-s' || a === '--style') { opts.style = args[++i]; continue; }
    if (a === '--density') { opts.density = args[++i]; continue; }
    if (a === '-l' || a === '--layout') { opts.layout = args[++i]; continue; }
    if (a === '-n' || a === '--iters') { opts.iters = Number(args[++i] || 25); continue; }
    if (a === '--max-rows') { opts.maxRows = Number(args[++i] ?? 50); continue; }
    if (a === '--data-dir' || a === '--data_dir') { opts.dataDir = args[++i]; continue; }
    if (a.startsWith('--data-dir=')) { opts.dataDir = a.slice(11); continue; }
    if (a === '--inline') { opts.inline = true; continue; }
    if (a === '--repair-stream') { opts.repairStream = true; continue; }
    if (a === '--strict') { opts.strict = true; continue; }
    if (a === '--spec-only') { opts.specOnly = true; continue; }
    if (a === '--all') { opts.all = true; continue; }
    if (a === '--antigravity' || a === '--agy') { opts.antigravity = true; continue; }
    if (a === '--claude') { opts.claude = true; continue; }
    if (a === '--codex') { opts.codex = true; continue; }
    if (a === '--cursor') { opts.cursor = true; continue; }
    if (a === '--dry-run') { opts.dryRun = true; continue; }
    if (a === '--bin') { opts.bin = args[++i]; continue; }
    if (a === '--home') { opts.home = args[++i]; continue; }
    opts.pos.push(a);
  }
  return opts;
}

function usageText() {
  return [
    `iui ${VERSION} — Intelligent UI for Everyone (Wasm)`,
    '',
    'Usage:',
    '  iui render [spec.json|app.dil|-] [-o out.html] [--theme auto|dark|light] [--style default|minimal|editorial|blueprint|high_contrast] [--density simple|balanced|compact] [--inline] [--repair-stream]',
    '  iui ingest [data.csv|tsv|jsonl|json|-] [-o out.html] [--spec-only] [--format auto|csv|tsv|jsonl|json] [--title "..."] [--max-rows N] [--theme ...] [--style ...] [--density ...] [--inline]',
    '  iui validate [spec.json|-] [--strict]',
    '  iui export [spec.json|-] --format svg|tsv|csv|md [-o out]',
    '  iui bench [spec.json|-] [--iters N] [--theme auto|dark|light] [--layout standalone|inline] [--style default|minimal|editorial|blueprint|high_contrast]',
    '  iui setup [--all|--antigravity|--claude|--codex|--cursor] [--bin <path>] [--home <dir>] [--dry-run]',
    '  iui catalog',
    '  iui mcp [--data-dir <dir>]',
    '  iui version',
    '',
  ].join('\n');
}

function cmdRender(exports, args) {
  const f = parseFlags(args);
  let src;
  try { src = readInputSync(f.pos[0]); } catch (err) {
    process.stderr.write(`iui render: read error: ${err.message}\n`);
    return 1;
  }
  const res = compileExt(exports, src, {
    theme: f.theme || '',
    style: f.style || '',
    density: f.density || '',
    inline: Boolean(f.inline),
    repair_stream: Boolean(f.repairStream),
  });
  if (!res.ok) {
    process.stderr.write(`iui render: ${res.error}\n`);
    return 1;
  }
  for (const w of (res.warnings || [])) process.stderr.write(`iui warning: ${w}\n`);
  if (f.out) {
    writeAtomic(f.out, res.html, 0o644);
    return 0;
  }
  process.stdout.write(res.html);
  return 0;
}

function cmdIngest(exports, args) {
  const f = parseFlags(args);
  let raw;
  try { raw = readInputSync(f.pos[0]); } catch (err) {
    process.stderr.write(`iui ingest: read error: ${err.message}\n`);
    return 1;
  }
  const ing = ingestData(exports, raw, {
    format: f.format || 'auto',
    title: f.title || '',
    max_rows: f.maxRows !== undefined ? f.maxRows : 50,
    inline: Boolean(f.inline),
  });
  if (!ing.ok) {
    process.stderr.write(`iui ingest: ${ing.error}\n`);
    return 1;
  }
  const specStr = JSON.stringify(ing.spec);
  let outText;
  if (f.specOnly) {
    outText = specStr + '\n';
  } else {
    const res = compileExt(exports, specStr, {
      theme: f.theme || '',
      style: f.style || '',
      density: f.density || '',
      inline: Boolean(f.inline),
      repair_stream: false,
    });
    if (!res.ok) {
      process.stderr.write(`iui ingest: compile error: ${res.error}\n`);
      return 1;
    }
    outText = res.html;
  }
  if (f.out) {
    writeAtomic(f.out, outText, 0o644);
    return 0;
  }
  process.stdout.write(outText);
  return 0;
}

function cmdValidate(exports, args) {
  const f = parseFlags(args);
  let src;
  try { src = readInputSync(f.pos[0]); } catch (err) {
    process.stderr.write(`iui validate: read error: ${err.message}\n`);
    return 1;
  }
  const res = callValidate(exports, src, Boolean(f.strict));
  process.stdout.write(JSON.stringify(res) + '\n');
  return res.ok ? 0 : 1;
}

function cmdExport(exports, args) {
  const f = parseFlags(args);
  const fmt = f.format || 'md';
  let src;
  try { src = readInputSync(f.pos[0]); } catch (err) {
    process.stderr.write(`iui export: read error: ${err.message}\n`);
    return 1;
  }
  const out = callTwoStrAndOut(exports, 'iui_export_buf', src, fmt, 65536);
  if (out === null) {
    process.stderr.write(`iui export: failed exporting format '${fmt}'\n`);
    return 1;
  }
  if (f.out) {
    writeAtomic(f.out, out, 0o644);
    return 0;
  }
  process.stdout.write(out);
  return 0;
}

function cmdBench(exports, args) {
  const f = parseFlags(args);
  let src;
  try { src = readInputSync(f.pos[0]); } catch (err) {
    process.stderr.write(`iui bench: read error: ${err.message}\n`);
    return 1;
  }
  const iters = Math.max(1, Math.min(1000, Math.floor(f.iters || 25)));
  const inlineFlag = (f.layout || 'standalone') === 'inline';
  const opts = { theme: f.theme || '', style: f.style || 'default', density: '', inline: inlineFlag, repair_stream: false };
  const samples = [];
  let bytes = 0;
  let hash = '';
  let deterministic = true;
  for (let i = 0; i < iters; i++) {
    const t0 = performance.now();
    const res = compileExt(exports, src, opts);
    const dt = performance.now() - t0;
    if (!res.ok) {
      process.stdout.write(JSON.stringify({ ok: false, error: res.error }) + '\n');
      return 1;
    }
    const h = fnv1a64Hex(res.html);
    if (i === 0) { hash = h; bytes = res.bytes; }
    else if (h !== hash) deterministic = false;
    samples.push(Number(dt.toFixed(3)));
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  const median = sorted[Math.floor(sorted.length / 2)];
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  process.stdout.write(JSON.stringify({
    ok: true,
    spec: f.pos[0] || 'stdin',
    iters,
    bytes,
    fnv1a64: hash,
    deterministic,
    theme: f.theme || 'auto',
    layout: f.layout || 'standalone',
    style: f.style || 'default',
    min_ms: sorted[0],
    median_ms: median,
    mean_ms: Number((sum / sorted.length).toFixed(3)),
    p95_ms: p95,
    max_ms: sorted[sorted.length - 1],
    samples_ms: samples,
  }) + '\n');
  return 0;
}

function mcpOk(id, result) {
  return { jsonrpc: '2.0', id: id ?? null, result };
}

function mcpErr(id, code, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function mcpToolOk(id, text, structuredContent) {
  const result = { content: [{ type: 'text', text }], isError: false };
  if (structuredContent !== undefined) result.structuredContent = structuredContent;
  return mcpOk(id, result);
}

function mcpToolErr(id, message) {
  return mcpOk(id, { content: [{ type: 'text', text: message }], isError: true });
}

function extractSpecString(args) {
  if (args && args.spec !== undefined && args.spec !== null && typeof args.spec === 'object') {
    return JSON.stringify(args.spec);
  }
  if (args && typeof args.spec_json === 'string' && args.spec_json.length > 0) {
    return args.spec_json;
  }
  return null;
}

function replyRender(id, res, outPath, fileHtml, includeHtml, stateId, density, repairStream, specJson) {
  if (outPath) {
    try { writeAtomic(outPath, fileHtml, 0o644); } catch (err) {
      return mcpToolErr(id, `failed writing ${outPath}: ${err.message}`);
    }
  }
  const meta = {
    ok: true,
    title: res.title,
    theme: res.theme,
    inline: res.inline,
    bytes: res.bytes,
    block_count: res.block_count,
    interactive: res.interactive,
    csp_tier: res.csp_tier,
    warnings: res.warnings || [],
    ...(outPath ? { output_path: outPath } : {}),
    ...(stateId ? { state_id: stateId } : {}),
    ...(density ? { density } : {}),
    repair_stream: Boolean(repairStream),
  };
  const textPayload = includeHtml ? { ...meta, html: res.html } : meta;
  const sc = {
    ...meta,
    ...(specJson && specJson.length <= 32768 ? { spec_json: specJson } : {}),
    ...(res.body_html && res.body_html.length <= 800000 ? { body_html: res.body_html } : {}),
  };
  return mcpToolOk(id, JSON.stringify(textPayload), sc);
}

function resolveDensity(args, dataDir) {
  if (typeof args.density === 'string' && VALID_DENSITIES.has(args.density)) return args.density;
  return loadPrefs(dataDir).density;
}

function handleRenderTool(exports, id, args, dataDir, specOverride, forceStandalone) {
  const specStr = specOverride !== undefined ? specOverride : extractSpecString(args);
  if (specStr === null) return mcpToolErr(id, "missing required 'spec' object or 'spec_json' string");
  const density = resolveDensity(args, dataDir);
  const inlineFlag = forceStandalone ? false : Boolean(args.inline);
  const outPath = typeof args.output_path === 'string' ? args.output_path : '';
  const includeHtml = forceStandalone
    ? false
    : (args.include_html !== undefined ? Boolean(args.include_html) : (outPath.length === 0 && !inlineFlag));
  const repairStream = Boolean(args.repair_stream);
  const opts = {
    theme: typeof args.theme === 'string' ? args.theme : '',
    style: typeof args.style === 'string' ? args.style : '',
    density,
    inline: inlineFlag,
    repair_stream: repairStream,
  };
  const res = compileExt(exports, specStr, opts);
  if (!res.ok) return mcpToolErr(id, `compile failed: ${res.error}`);
  let fileHtml = res.html;
  if (inlineFlag && outPath) {
    const sres = compileExt(exports, specStr, { ...opts, inline: false });
    if (!sres.ok) return mcpToolErr(id, `compile failed: ${sres.error}`);
    fileHtml = sres.html;
  }
  const stateId = isValidStateId(args.state_id)
    ? args.state_id
    : (res.interactive && res.title ? fnv1a64Hex(res.title) : '');
  return replyRender(id, res, outPath, fileHtml, includeHtml, stateId, density, repairStream, specStr);
}

function handleToolCall(exports, id, params, dataDir) {
  const name = typeof params?.name === 'string' ? params.name : '';
  const args = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};

  if (name === 'iui_render') return handleRenderTool(exports, id, args, dataDir, undefined, false);
  if (name === 'iui_dashboard') {
    const specStr = extractSpecString(args) ?? callOutOnly(exports, 'iui_default_dashboard_buf', 8192);
    return handleRenderTool(exports, id, args, dataDir, specStr, true);
  }
  if (name === 'iui_open_file') {
    const specStr = extractSpecString(args);
    if (specStr !== null) return handleRenderTool(exports, id, { ...args, inline: true, include_html: false }, dataDir, specStr, false);
    if (typeof args.path === 'string' && args.path) {
      try {
        const text = fs.readFileSync(args.path, 'utf8');
        return handleRenderTool(exports, id, { ...args, inline: true, include_html: false }, dataDir, text, false);
      } catch (err) {
        return mcpToolErr(id, `failed reading ${args.path}: ${err.message}`);
      }
    }
    const uri = typeof args.uri === 'string' ? args.uri : (args.file?.resourceUri || '');
    if (uri) {
      const payload = { ok: true, uri, resourceUri: 'ui://intelligent-ui/viewer.html' };
      return mcpToolOk(id, JSON.stringify(payload), payload);
    }
    return mcpToolErr(id, "missing required 'uri', 'path', or 'spec'");
  }
  if (name === 'iui_from_data') {
    let rawData = typeof args.data === 'string' ? args.data : '';
    if (!rawData && typeof args.path === 'string' && args.path) {
      try { rawData = fs.readFileSync(args.path, 'utf8'); } catch (err) {
        return mcpToolErr(id, `failed reading ${args.path}: ${err.message}`);
      }
    }
    if (!rawData) return mcpToolErr(id, "missing required 'path' or 'data'");
    const inlineFlag = args.inline !== undefined ? Boolean(args.inline) : true;
    const ing = ingestData(exports, rawData, {
      format: typeof args.format === 'string' ? args.format : 'auto',
      title: typeof args.title === 'string' ? args.title : '',
      max_rows: typeof args.max_rows === 'number' ? args.max_rows : 50,
      inline: inlineFlag,
    });
    if (!ing.ok) return mcpToolErr(id, `ingest failed: ${ing.error}`);
    return handleRenderTool(exports, id, { ...args, inline: inlineFlag }, dataDir, JSON.stringify(ing.spec), false);
  }
  if (name === 'iui_validate') {
    const specStr = extractSpecString(args);
    if (specStr === null) return mcpToolErr(id, "missing required 'spec' object or 'spec_json' string");
    const payload = callValidate(exports, specStr, Boolean(args.strict));
    return mcpToolOk(id, JSON.stringify(payload), payload);
  }
  if (name === 'iui_export') {
    const specStr = extractSpecString(args);
    if (specStr === null) return mcpToolErr(id, "missing required 'spec' object or 'spec_json' string");
    const fmt = typeof args.format === 'string' ? args.format : 'md';
    const content = callTwoStrAndOut(exports, 'iui_export_buf', specStr, fmt, 65536);
    if (content === null) return mcpToolErr(id, `export failed for format '${fmt}'`);
    if (typeof args.output_path === 'string' && args.output_path) {
      try { writeAtomic(args.output_path, content, 0o644); } catch (err) {
        return mcpToolErr(id, `failed writing ${args.output_path}: ${err.message}`);
      }
      return mcpToolOk(id, JSON.stringify({ ok: true, format: fmt, bytes: Buffer.byteLength(content, 'utf8'), output_path: args.output_path }));
    }
    return mcpToolOk(id, JSON.stringify({ ok: true, format: fmt, bytes: Buffer.byteLength(content, 'utf8'), content }));
  }
  if (name === 'iui_catalog') {
    return mcpToolOk(id, callOutOnly(exports, 'iui_catalog_buf', 65536));
  }
  if (name === 'iui_state_save') {
    const rawState = typeof args.state === 'string' ? args.state : (args.state !== undefined ? JSON.stringify(args.state) : '');
    const res = stateSave(dataDir, args.state_id, rawState);
    return res.ok ? mcpToolOk(id, JSON.stringify(res), res) : mcpToolErr(id, res.error);
  }
  if (name === 'iui_state_load') {
    const res = stateLoad(dataDir, args.state_id);
    return res.ok ? mcpToolOk(id, JSON.stringify(res), res) : mcpToolErr(id, res.error);
  }
  if (name === 'iui_state_read') {
    const res = args.state_id ? stateLoad(dataDir, args.state_id) : stateList(dataDir);
    return res.ok ? mcpToolOk(id, JSON.stringify(res), res) : mcpToolErr(id, res.error);
  }
  if (name === 'iui_preferences') {
    const action = typeof args.action === 'string' ? args.action : 'get';
    const cur = loadPrefs(dataDir);
    if (action === 'get') {
      const payload = { ok: true, ...cur };
      return mcpToolOk(id, JSON.stringify(payload), payload);
    }
    if (action === 'set') {
      const res = savePrefs(dataDir, {
        density: args.density !== undefined ? args.density : cur.density,
        style: args.style !== undefined ? args.style : cur.style,
        theme: args.theme !== undefined ? args.theme : cur.theme,
      });
      return res.ok ? mcpToolOk(id, JSON.stringify(res), res) : mcpToolErr(id, res.error);
    }
    return mcpToolErr(id, `invalid action '${action}' (expected get|set)`);
  }
  return mcpToolErr(id, `unknown tool: ${name}`);
}

function handleMcpMessage(exports, msg, dataDir) {
  if (!msg || typeof msg !== 'object') return mcpErr(null, -32600, 'invalid request');
  const { id, method, params } = msg;
  if (typeof method !== 'string' || method.length === 0) return null;
  if (method.startsWith('notifications/')) return null;
  if (method === 'initialize') {
    const requested = typeof params?.protocolVersion === 'string' ? params.protocolVersion : '2025-11-25';
    const supported = new Set(['2026-07-28', '2025-11-25', '2024-11-05']);
    const protocolVersion = supported.has(requested) ? requested : '2025-11-25';
    return mcpOk(id, {
      protocolVersion,
      capabilities: { tools: {}, resources: {} },
      serverInfo: { name: 'iui', version: VERSION },
    });
  }
  if (method === 'ping') return mcpOk(id, {});
  if (method === 'tools/list') {
    return mcpOk(id, JSON.parse(callOutOnly(exports, 'iui_mcp_tools_buf', 65536)));
  }
  if (method === 'resources/list') {
    return mcpOk(id, JSON.parse(callOutOnly(exports, 'iui_mcp_resources_list_buf', 16384)));
  }
  if (method === 'resources/read') {
    const uri = typeof params?.uri === 'string' ? params.uri : '';
    const body = callStrAndOut(exports, 'iui_mcp_resource_read_buf', uri, 524288);
    if (!body) return mcpErr(id, -32002, `resource not found: ${uri}`);
    return mcpOk(id, JSON.parse(body));
  }
  if (method === 'tools/call') {
    return handleToolCall(exports, id, params, dataDir);
  }
  return mcpErr(id, -32601, `method not found: ${method}`);
}

function writeFileAtomic(filePath, content, mode) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  writeAtomic(filePath, content, mode);
}

function cmdSetup(args) {
  const f = parseFlags(args);
  const homeDir = f.home || os.homedir();
  const launcherBin = f.bin || path.join(homeDir, '.local', 'bin', 'iui');
  const anyTarget = Boolean(f.antigravity || f.claude || f.codex || f.cursor || f.all);
  const doAgy = f.all || f.antigravity || !anyTarget;
  const doClaude = f.all || f.claude || !anyTarget;
  const doCodex = f.all || f.codex || !anyTarget;
  const doCursor = f.all || f.cursor || !anyTarget;
  const dryRun = Boolean(f.dryRun);
  const isWasmCmd = launcherBin.endsWith('.mjs');
  const entry = isWasmCmd
    ? { command: 'node', args: [launcherBin, 'mcp'] }
    : { command: launcherBin, args: ['mcp'] };
  const skillMd = '---\nname: intelligent-ui\ndescription: Generate ChatGPT-6-grade interactive, mobile-first visual explanations using iui (MCP or CLI).\n---\n\n# Intelligent UI for Everyone (iui v0.8.1)\n\nCall `iui_render`, `iui_from_data`, `iui_catalog`, `iui_validate`, `iui_export`, and `iui_preferences` instead of raw HTML/CSS.\n';
  const targets = [];
  let allOk = true;
  const skillPath = path.join(homeDir, '.agents', 'skills', 'intelligent-ui', 'SKILL.md');
  try {
    if (!dryRun) writeFileAtomic(skillPath, skillMd, 0o644);
    targets.push({ target: 'skill', path: skillPath, ok: true, status: 'updated' });
  } catch (err) {
    allOk = false;
    targets.push({ target: 'skill', path: skillPath, ok: false, status: err.message });
  }
  const upsertJson = (target, fp) => {
    try {
      const existed = fs.existsSync(fp);
      const parsed = existed ? JSON.parse(fs.readFileSync(fp, 'utf8') || '{}') : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('JSON root must be an object');
      const prev = parsed.mcpServers && typeof parsed.mcpServers === 'object' ? parsed.mcpServers : {};
      parsed.mcpServers = { ...prev, 'intelligent-ui': entry };
      if (!dryRun) writeFileAtomic(fp, JSON.stringify(parsed, null, 2) + '\n', 0o600);
      targets.push({ target, path: fp, ok: true, status: existed ? 'updated' : 'created' });
    } catch (err) {
      allOk = false;
      targets.push({ target, path: fp, ok: false, status: err.message });
    }
  };
  if (doAgy) {
    const pdir = path.join(homeDir, '.gemini', 'config', 'plugins', 'intelligent-ui');
    try {
      if (!dryRun) {
        writeFileAtomic(path.join(pdir, 'plugin.json'), JSON.stringify({ name: 'intelligent-ui', version: VERSION, description: 'iui v0.8.1 MCP plugin (49 primitives, 91 aliases, 11 tools).' }, null, 2) + '\n', 0o644);
        writeFileAtomic(path.join(pdir, 'mcp_config.json'), JSON.stringify({ mcpServers: { 'intelligent-ui': { command: entry.command, args: [...entry.args, '--data-dir=${PLUGIN_DATA}'] } } }, null, 2) + '\n', 0o600);
        writeFileAtomic(path.join(pdir, 'rules', 'AGENTS.md'), '# Intelligent UI (iui v0.8.1)\n\nPrefer `iui_render` and `iui_from_data` over hand-written raw HTML/CSS.\n', 0o644);
        writeFileAtomic(path.join(pdir, 'skills', 'intelligent-ui', 'SKILL.md'), skillMd, 0o644);
      }
      targets.push({ target: 'antigravity', path: pdir, ok: true, status: 'updated' });
    } catch (err) {
      allOk = false;
      targets.push({ target: 'antigravity', path: pdir, ok: false, status: err.message });
    }
  }
  if (doClaude) upsertJson('claude', path.join(homeDir, '.claude.json'));
  if (doCursor) upsertJson('cursor', path.join(homeDir, '.cursor', 'mcp.json'));
  if (doCodex) {
    const cp = path.join(homeDir, '.codex', 'config.toml');
    try {
      const prev = fs.existsSync(cp) ? fs.readFileSync(cp, 'utf8') : '';
      const esc = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      const sec = `[mcp_servers.intelligent-ui]\ncommand = "${esc(entry.command)}"\nargs = [${entry.args.map((x) => `"${esc(x)}"`).join(', ')}]\n`;
      const cleaned = prev.replace(/\[mcp_servers\.intelligent-ui\][\s\S]*?(?=\n\[|$)/g, '').trimEnd();
      const next = cleaned ? `${cleaned}\n\n${sec}` : sec;
      if (!dryRun) writeFileAtomic(cp, next, 0o600);
      targets.push({ target: 'codex', path: cp, ok: true, status: 'updated' });
    } catch (err) {
      allOk = false;
      targets.push({ target: 'codex', path: cp, ok: false, status: err.message });
    }
  }
  process.stdout.write(JSON.stringify({ ok: allOk, version: VERSION, dry_run: dryRun, bin: launcherBin, targets }) + '\n');
  return allOk ? 0 : 1;
}

function cmdMcp(exports, args) {
  const f = parseFlags(args);
  const dataDir = resolveDataDir(f.dataDir);
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try { parsed = JSON.parse(trimmed); } catch {
      process.stdout.write(JSON.stringify(mcpErr(null, -32700, 'malformed JSON input')) + '\n');
      return;
    }
    const reply = handleMcpMessage(exports, parsed, dataDir);
    if (reply !== null) process.stdout.write(JSON.stringify(reply) + '\n');
  });
  return 0;
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'help';

  if (cmd === 'version' || cmd === '--version' || cmd === '-V') {
    process.stdout.write(`iui ${VERSION}\n`);
    return;
  }
  if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
    process.stdout.write(usageText());
    return;
  }

  let wasm;
  try {
    wasm = await loadWasm();
  } catch (err) {
    process.stderr.write(`iui: failed to load Wasm module: ${err.message}\n`);
    process.exitCode = 1;
    return;
  }

  if (cmd === 'catalog') {
    process.stdout.write(callOutOnly(wasm.exports, 'iui_catalog_buf', 65536) + '\n');
    return;
  }
  if (cmd === 'render') { process.exitCode = cmdRender(wasm.exports, args); return; }
  if (cmd === 'ingest') { process.exitCode = cmdIngest(wasm.exports, args); return; }
  if (cmd === 'validate') { process.exitCode = cmdValidate(wasm.exports, args); return; }
  if (cmd === 'export') { process.exitCode = cmdExport(wasm.exports, args); return; }
  if (cmd === 'bench') { process.exitCode = cmdBench(wasm.exports, args); return; }
  if (cmd === 'setup') { process.exitCode = cmdSetup(args); return; }
  if (cmd === 'mcp') { cmdMcp(wasm.exports, args); return; }

  process.stderr.write(`iui: unknown subcommand '${cmd}'\n`);
  process.stderr.write(usageText());
  process.exitCode = 2;
}

main().catch((err) => {
  process.stderr.write(`iui: fatal error: ${err.message}\n`);
  process.exitCode = 1;
});
