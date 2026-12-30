#!/usr/bin/env node
// Zero-dependency Node 20+ ESM CLI & NDJSON stdio MCP server backed by pure Blood iui.wasm.

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const VERSION = '0.3.0';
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

function compileInWasm(e, specStr, themeStr = '') {
  const sb = enc.encode(specStr);
  const tb = enc.encode(themeStr);
  const sp = e.blood_alloc(sb.length || 1, 16) >>> 0;
  const tp = e.blood_alloc(tb.length || 1, 16) >>> 0;
  let outCap = Math.max(65536, sb.length * 16);
  let op = e.blood_alloc(outCap, 16) >>> 0;
  try {
    let mem = new Uint8Array(e.memory.buffer);
    mem.set(sb, sp);
    mem.set(tb, tp);
    let n = e.iui_compile_buf(sp, sb.length, tp, tb.length, op, outCap);
    if (n < -1) {
      e.blood_free(op, outCap);
      outCap = (-n) + 16;
      op = e.blood_alloc(outCap, 16) >>> 0;
      n = e.iui_compile_buf(sp, sb.length, tp, tb.length, op, outCap);
    }
    if (n <= 0) {
      return { ok: false, error: 'Compilation failed: check JSON syntax and block schema.' };
    }
    mem = new Uint8Array(e.memory.buffer);
    const html = dec.decode(mem.subarray(op, op + n));
    return { ok: true, html, bytes: n };
  } finally {
    e.blood_free(sp, sb.length || 1);
    e.blood_free(tp, tb.length || 1);
    e.blood_free(op, outCap);
  }
}

function catalogFromWasm(e) {
  let outCap = 65536;
  let op = e.blood_alloc(outCap, 16) >>> 0;
  try {
    let n = e.iui_catalog_buf(op, outCap);
    if (n < -1) {
      e.blood_free(op, outCap);
      outCap = (-n) + 16;
      op = e.blood_alloc(outCap, 16) >>> 0;
      n = e.iui_catalog_buf(op, outCap);
    }
    if (n <= 0) {
      throw new Error('iui_catalog_buf returned no data');
    }
    const mem = new Uint8Array(e.memory.buffer);
    return dec.decode(mem.subarray(op, op + n));
  } finally {
    e.blood_free(op, outCap);
  }
}

function readInputSync(filePath) {
  if (!filePath || filePath === '-') {
    return fs.readFileSync(0, 'utf8');
  }
  return fs.readFileSync(filePath, 'utf8');
}

function usageText() {
  return [
    `iui ${VERSION} — Intelligent UI for Everyone (Wasm)`,
    '',
    'Usage:',
    '  iui render [file|-] [-o out.html] [--theme auto|dark|light] [--inline]',
    '  iui validate [file|-]',
    '  iui catalog',
    '  iui mcp',
    '  iui version',
    '',
  ].join('\n');
}

function countBlocks(specStr) {
  try {
    const obj = JSON.parse(specStr);
    if (!obj || typeof obj !== 'object') return 0;
    if (Array.isArray(obj.blocks)) return obj.blocks.length;
    if (Array.isArray(obj.sections)) {
      return obj.sections.reduce((acc, s) => acc + (Array.isArray(s?.blocks) ? s.blocks.length : 0), 0);
    }
  } catch {
    // Caller handles invalid JSON.
  }
  return 0;
}

function extractTitle(specStr) {
  try {
    const obj = JSON.parse(specStr);
    return typeof obj?.title === 'string' ? obj.title : '';
  } catch {
    return '';
  }
}

function applyInlineIfNeeded(specStr, inlineFlag) {
  if (!inlineFlag) return specStr;
  try {
    const obj = JSON.parse(specStr);
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      obj.inline = true;
      return JSON.stringify(obj);
    }
  } catch {
    // Keep original so Wasm reports syntax error.
  }
  return specStr;
}

function cmdRender(exports, args) {
  let inputPath = '';
  let outputPath = '';
  let theme = '';
  let inlineFlag = false;

  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    if ((a === '-o' || a === '--out') && i + 1 < args.length) {
      outputPath = args[++i];
      continue;
    }
    if (a === '--theme' && i + 1 < args.length) {
      theme = args[++i];
      continue;
    }
    if (a === '--inline') {
      inlineFlag = true;
      continue;
    }
    if (!inputPath) {
      inputPath = a;
    }
  }

  let src;
  try {
    src = readInputSync(inputPath);
  } catch (err) {
    process.stderr.write(`iui render: read error: ${err.message}\n`);
    return 1;
  }

  const res = compileInWasm(exports, applyInlineIfNeeded(src, inlineFlag), theme);
  if (!res.ok) {
    process.stderr.write(`iui render: ${res.error}\n`);
    return 1;
  }

  if (outputPath) {
    try {
      fs.writeFileSync(outputPath, res.html, 'utf8');
    } catch (err) {
      process.stderr.write(`iui render: write error (${outputPath}): ${err.message}\n`);
      return 1;
    }
    return 0;
  }
  process.stdout.write(res.html);
  return 0;
}

function cmdValidate(exports, args) {
  const inputPath = args[1] || '';
  let src;
  try {
    src = readInputSync(inputPath);
  } catch (err) {
    process.stderr.write(`iui validate: read error: ${err.message}\n`);
    return 1;
  }

  const res = compileInWasm(exports, src, '');
  if (!res.ok) {
    process.stdout.write(JSON.stringify({ ok: false, error: res.error }) + '\n');
    return 1;
  }
  process.stdout.write(JSON.stringify({
    ok: true,
    blocks: countBlocks(src),
    bytes: res.bytes,
  }) + '\n');
  return 0;
}

function toolsManifest() {
  return {
    tools: [
      {
        name: 'iui_render',
        description: 'Compile a compact JSON visual explanation spec into self-contained, mobile-first HTML via pure Blood iui.wasm.',
        inputSchema: {
          type: 'object',
          properties: {
            spec: { type: 'object' },
            spec_json: { type: 'string' },
            theme: { type: 'string', enum: ['auto', 'dark', 'light'] },
            inline: { type: 'boolean' },
            output_path: { type: 'string' },
            include_html: { type: 'boolean' },
          },
        },
      },
      {
        name: 'iui_validate',
        description: 'Validate a visual explanation JSON spec for schema and syntax without writing HTML.',
        inputSchema: {
          type: 'object',
          properties: {
            spec: { type: 'object' },
            spec_json: { type: 'string' },
          },
        },
      },
      {
        name: 'iui_catalog',
        description: 'Return the compact catalog of supported visual primitives and document fields.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
    ],
  };
}

function mcpOk(id, result) {
  return { jsonrpc: '2.0', id: id ?? null, result };
}

function mcpErr(id, code, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function mcpToolOk(id, text, structuredContent) {
  const result = { content: [{ type: 'text', text }], isError: false };
  if (structuredContent !== undefined) {
    result.structuredContent = structuredContent;
  }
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

function handleMcpMessage(exports, msg) {
  if (!msg || typeof msg !== 'object') {
    return mcpErr(null, -32600, 'invalid request');
  }
  const { id, method, params } = msg;
  if (typeof method !== 'string' || method.length === 0) {
    return null;
  }
  if (method.startsWith('notifications/')) {
    return null;
  }
  if (method === 'initialize') {
    const requested = typeof params?.protocolVersion === 'string' ? params.protocolVersion : '2025-11-25';
    const supported = new Set(['2026-07-28', '2025-11-25', '2024-11-05']);
    const protocolVersion = supported.has(requested) ? requested : '2025-11-25';
    return mcpOk(id, {
      protocolVersion,
      capabilities: { tools: {} },
      serverInfo: { name: 'iui', version: VERSION },
    });
  }
  if (method === 'ping') {
    return mcpOk(id, {});
  }
  if (method === 'tools/list') {
    return mcpOk(id, toolsManifest());
  }
  if (method === 'tools/call') {
    const name = typeof params?.name === 'string' ? params.name : '';
    const args = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
    if (name === 'iui_catalog') {
      try {
        return mcpToolOk(id, catalogFromWasm(exports));
      } catch (err) {
        return mcpToolErr(id, `catalog error: ${err.message}`);
      }
    }
    if (name === 'iui_validate') {
      const specStr = extractSpecString(args);
      if (specStr === null) {
        return mcpToolErr(id, "missing required 'spec' object or 'spec_json' string");
      }
      const res = compileInWasm(exports, specStr, '');
      const payload = {
        ok: res.ok,
        block_count: res.ok ? countBlocks(specStr) : 0,
        error: res.ok ? '' : res.error,
      };
      return mcpToolOk(id, JSON.stringify(payload), payload);
    }
    if (name === 'iui_render') {
      const specStr = extractSpecString(args);
      if (specStr === null) {
        return mcpToolErr(id, "missing required 'spec' object or 'spec_json' string");
      }
      const theme = typeof args.theme === 'string' ? args.theme : '';
      const outPath = typeof args.output_path === 'string' ? args.output_path : '';
      const inlineFlag = Boolean(args.inline);
      const includeHtml = args.include_html !== undefined ? Boolean(args.include_html) : (outPath.length === 0 && !inlineFlag);
      const res = compileInWasm(exports, applyInlineIfNeeded(specStr, inlineFlag), theme);
      if (!res.ok) {
        return mcpToolErr(id, `compile failed: ${res.error}`);
      }
      if (outPath) {
        try {
          fs.writeFileSync(outPath, res.html, 'utf8');
        } catch (err) {
          return mcpToolErr(id, `failed writing ${outPath}: ${err.message}`);
        }
      }
      const meta = {
        ok: true,
        title: extractTitle(specStr),
        theme: theme || 'auto',
        inline: inlineFlag,
        bytes: res.bytes,
        block_count: countBlocks(specStr),
        ...(outPath ? { output_path: outPath } : {}),
      };
      const textPayload = includeHtml ? { ...meta, html: res.html } : meta;
      return mcpToolOk(id, JSON.stringify(textPayload), meta);
    }
    return mcpToolErr(id, `unknown tool: ${name}`);
  }
  return mcpErr(id, -32601, `method not found: ${method}`);
}

function cmdMcp(exports) {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
    terminal: false,
  });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(JSON.stringify(mcpErr(null, -32700, 'malformed JSON input')) + '\n');
      return;
    }
    const reply = handleMcpMessage(exports, parsed);
    if (reply !== null) {
      process.stdout.write(JSON.stringify(reply) + '\n');
    }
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
    process.stdout.write(catalogFromWasm(wasm.exports) + '\n');
    return;
  }
  if (cmd === 'render') {
    process.exitCode = cmdRender(wasm.exports, args);
    return;
  }
  if (cmd === 'validate') {
    process.exitCode = cmdValidate(wasm.exports, args);
    return;
  }
  if (cmd === 'mcp') {
    cmdMcp(wasm.exports);
    return;
  }

  process.stderr.write(`iui: unknown subcommand '${cmd}'\n`);
  process.stderr.write(usageText());
  process.exitCode = 2;
}

main().catch((err) => {
  process.stderr.write(`iui: fatal error: ${err.message}\n`);
  process.exitCode = 1;
});
