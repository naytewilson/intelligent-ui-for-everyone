import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
  McpUiOpenLinkResultSchema,
} from '@modelcontextprotocol/ext-apps';

declare global {
  interface Window {
    iuiHydrate?: (scope?: ParentNode) => void;
    iuiContrast?: () => void;
    iuiCollectState?: (scope?: ParentNode) => unknown;
    iuiApplyState?: (scope: ParentNode | null | undefined, state: unknown) => void;
  }
}

interface IuiRect {
  left: number;
  top: number;
  right?: number;
  bottom?: number;
  width?: number;
  height?: number;
}

interface IuiStructuredResult {
  ok?: boolean;
  title?: string;
  theme?: string;
  inline?: boolean;
  state_id?: string;
  uri?: string;
  resourceUri?: string;
  output_path?: string;
  body_html?: string;
  error?: string;
}

interface IuiSelection {
  kind?: string;
  label?: string;
  summary: string;
  rect?: IuiRect;
}

interface IuiResourceContent {
  text?: string;
  blob?: string;
}

interface IuiToolInputArgs {
  uri?: string;
  theme?: string;
  style?: string;
  state_id?: string;
  spec?: Record<string, unknown> & {
    title?: string;
    blocks?: unknown[];
    sections?: unknown[];
  };
  spec_json?: string;
  file?: { name?: string; resourceUri?: string };
}

type HostCtx = {
  theme?: string;
  uri?: string;
  file?: { name?: string; resourceUri?: string };
  styles?: { variables?: Record<string, string | undefined> };
};

const STREAM_INTERVAL_MS = 120;
const STATE_SAVE_DEBOUNCE_MS = 350;
const POPOVER_MARGIN = 8;

const mount = document.getElementById('iui-mount');
const app = new App({ name: 'Intelligent UI', version: '0.5.0' }, {});

let forcedTheme: 'dark' | 'light' | null = null;
let currentSelection: IuiSelection | null = null;
let currentResult: IuiStructuredResult | null = null;
let currentStateId: string | null = null;
let attachBtn: HTMLButtonElement | null = null;
let askBtn: HTMLButtonElement | null = null;
let statusEl: HTMLSpanElement | null = null;
let baseStatus = '';
let activeFileUri: string | null = null;
let activeFileName = '';
let activeFileTheme: string | undefined;
let activeFileStyle: string | undefined;
let inFlightFileUri: string | null = null;
let lastLoadedFileUri: string | null = null;

// Progressive streaming state
let streamInFlight = false;
let streamCancelled = false;
let streamSeq = 0;
let lastStreamTs = 0;
let streamTimer: number | null = null;
let pendingStreamArgs: IuiToolInputArgs | null = null;
let lastStreamKey = '';

// Widget persistence state
let saveStateTimer: number | null = null;
let pendingStatePayload: unknown = undefined;

// Floating tap-to-steer popover & multi-select basket
let popoverEl: HTMLDivElement | null = null;
const compareBasket = new Map<string, IuiSelection>();

function ensureViewerStyles(): void {
  if (document.getElementById('iui-viewer-runtime-css')) return;
  const style = document.createElement('style');
  style.id = 'iui-viewer-runtime-css';
  style.textContent =
    '@keyframes iui-shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}' +
    '.iui-skeleton{height:14px;border-radius:8px;background:linear-gradient(90deg,rgba(148,163,184,.14) 25%,rgba(148,163,184,.3) 50%,rgba(148,163,184,.14) 75%);background-size:200% 100%;animation:iui-shimmer 1.2s ease-in-out infinite}' +
    '[data-iui-popover]{position:fixed;z-index:9999;display:flex;align-items:center;gap:6px;flex-wrap:wrap;max-width:calc(100vw - 16px);padding:6px 8px;border-radius:12px;' +
    'background:rgba(24,24,27,.82);color:#fafafa;border:1px solid rgba(255,255,255,.16);box-shadow:0 10px 28px rgba(0,0,0,.32);' +
    'backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);font:500 12px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}' +
    '@media (prefers-color-scheme:light){:root:not([data-theme="dark"]) [data-iui-popover]{background:rgba(255,255,255,.88);color:#09090b;border-color:rgba(9,9,11,.12);box-shadow:0 10px 28px rgba(9,9,11,.14)}}' +
    '[data-theme="light"] [data-iui-popover]{background:rgba(255,255,255,.88);color:#09090b;border-color:rgba(9,9,11,.12);box-shadow:0 10px 28px rgba(9,9,11,.14)}' +
    '[data-iui-popover] button{appearance:none;border:1px solid rgba(148,163,184,.28);background:rgba(148,163,184,.14);color:inherit;border-radius:8px;padding:4px 8px;font:inherit;cursor:pointer;white-space:nowrap}' +
    '[data-iui-popover] button:hover{background:rgba(148,163,184,.28)}' +
    '[data-iui-popover] button[data-active="true"]{background:rgba(88,139,217,.35);border-color:rgba(88,139,217,.75)}' +
    '[data-iui-popover] .iui-pop-close{border-color:transparent;background:transparent;padding:4px 6px;font-size:14px;line-height:1}';
  document.head.appendChild(style);
}

function slugName(title?: string): string {
  const s = (title || 'intelligent-ui')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'intelligent-ui';
}

function downloadBlob(content: string, mime: string, filename: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function extractPrimarySvg(): string | null {
  const svg = mount?.querySelector('svg');
  if (!svg) return null;
  let markup = svg.outerHTML;
  if (!/\bxmlns=/.test(markup)) {
    markup = markup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return markup;
}

function buildMarkdownSummary(): string {
  const lines: string[] = [];
  if (currentResult?.title) lines.push(`# ${currentResult.title}`, '');
  if (currentSelection?.summary) {
    const label = currentSelection.label || currentSelection.kind || 'Selection';
    lines.push(`> **${label}:** ${currentSelection.summary}`, '');
  }
  const text = mount?.querySelector('.iui-root')?.textContent || '';
  const cleaned = text.replace(/\s+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim();
  if (cleaned) lines.push(cleaned);
  return lines.join('\n').trim();
}

async function copyText(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below when clipboard API is blocked in sandbox.
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const copied = document.execCommand('copy');
    ta.remove();
    return copied;
  } catch {
    return false;
  }
}

function makeFooterBtn(label: string, onClick: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'iui-btn';
  btn.style.padding = '4px 10px';
  btn.style.fontSize = '12px';
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  return btn;
}

function setStatus(msg: string): void {
  if (statusEl) statusEl.textContent = msg;
}

function selectionKey(sel: IuiSelection): string {
  return `${sel.kind || ''}|${sel.label || ''}|${sel.summary}`;
}

function pushBasketContext(): Promise<void> {
  const items = Array.from(compareBasket.values());
  const count = items.length;
  const groupLabel = `${count} iui selection${count === 1 ? '' : 's'}`;
  return app
    .updateModelContext({
      content: items.map((item) => ({
        type: 'text',
        text: item.summary,
        _meta: {
          'com.google.antigravity/ui': {
            label: item.label || item.kind || 'Selection',
            description: item.summary,
            group: { label: groupLabel },
          },
        },
      })),
    })
    .then(() => {
      setStatus(count > 0 ? `Comparing ${count}` : 'Compare cleared');
    })
    .catch(() => {
      setStatus('Context unavailable');
    });
}

function hidePopover(): void {
  if (popoverEl) {
    popoverEl.remove();
    popoverEl = null;
  }
}

function showPopover(sel: IuiSelection): void {
  ensureViewerStyles();
  hidePopover();
  const caps = app.getHostCapabilities();
  const canMsg = Boolean(caps?.message);
  const canCtx = Boolean(caps?.updateModelContext);

  const pop = document.createElement('div');
  pop.setAttribute('data-iui-popover', '');
  pop.setAttribute('role', 'toolbar');
  pop.setAttribute('aria-label', 'Selection actions');

  const mkPopBtn = (label: string, onClick: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  };

  if (canMsg) {
    pop.appendChild(
      mkPopBtn('Ask', () => {
        void app
          .sendMessage({
            role: 'user',
            content: [{ type: 'text', text: 'Explain and drill down on: ' + sel.summary }],
          })
          .then(() => {
            setStatus('Sent to chat');
            hidePopover();
          })
          .catch(() => setStatus('Send unavailable'));
      })
    );

    pop.appendChild(
      mkPopBtn('Deep dive ↗', () => {
        void app
          .sendMessage({
            role: 'user',
            content: [{ type: 'text', text: 'Deep dive on: ' + sel.summary }],
            _meta: { 'com.google.antigravity/message': { target: 'new' } },
          })
          .then(() => {
            setStatus('Opened deep dive');
            hidePopover();
          })
          .catch(() => setStatus('Deep dive unavailable'));
      })
    );
  }

  if (canCtx) {
    const key = selectionKey(sel);
    const compareBtn = mkPopBtn('', () => {
      if (compareBasket.has(key)) {
        compareBasket.delete(key);
      } else {
        compareBasket.set(key, sel);
      }
      const inBasket = compareBasket.has(key);
      compareBtn.setAttribute('data-active', inBasket ? 'true' : 'false');
      compareBtn.textContent = `+ Compare (${compareBasket.size})`;
      void pushBasketContext();
    });
    compareBtn.setAttribute('data-active', compareBasket.has(key) ? 'true' : 'false');
    compareBtn.textContent = `+ Compare (${compareBasket.size})`;
    pop.appendChild(compareBtn);

    pop.appendChild(
      mkPopBtn('Pin', () => {
        void app
          .updateModelContext({
            content: [
              {
                type: 'text',
                text: sel.summary,
                _meta: {
                  'com.google.antigravity/ui': {
                    label: sel.label || sel.kind || 'Selection',
                    description: sel.summary,
                  },
                },
              },
            ],
          })
          .then(() => {
            setStatus('Context pinned');
            hidePopover();
          })
          .catch(() => setStatus('Pin unavailable'));
      })
    );
  }

  const closeBtn = mkPopBtn('×', hidePopover);
  closeBtn.className = 'iui-pop-close';
  closeBtn.setAttribute('aria-label', 'Close actions');
  pop.appendChild(closeBtn);

  // Start hidden off-corner so we can measure real width/height before clamping.
  pop.style.left = `${POPOVER_MARGIN}px`;
  pop.style.top = `${POPOVER_MARGIN}px`;
  document.body.appendChild(pop);
  popoverEl = pop;

  const pRect = pop.getBoundingClientRect();
  const maxLeft = Math.max(POPOVER_MARGIN, window.innerWidth - pRect.width - POPOVER_MARGIN);
  const maxTop = Math.max(POPOVER_MARGIN, window.innerHeight - pRect.height - POPOVER_MARGIN);

  let rawLeft = POPOVER_MARGIN;
  let rawTop = POPOVER_MARGIN;
  if (sel.rect && Number.isFinite(sel.rect.left) && Number.isFinite(sel.rect.top)) {
    const anchorW = sel.rect.width ?? ((sel.rect.right ?? sel.rect.left) - sel.rect.left);
    const anchorBottom = sel.rect.bottom ?? sel.rect.top + (sel.rect.height ?? 0);
    rawLeft = sel.rect.left + anchorW / 2 - pRect.width / 2;
    rawTop = anchorBottom + 8;
    if (rawTop > maxTop) {
      rawTop = sel.rect.top - pRect.height - 8;
    }
  } else {
    rawLeft = (window.innerWidth - pRect.width) / 2;
    rawTop = window.innerHeight - pRect.height - 16;
  }

  const clampedLeft = Math.min(Math.max(rawLeft, POPOVER_MARGIN), maxLeft);
  const clampedTop = Math.min(Math.max(rawTop, POPOVER_MARGIN), maxTop);
  pop.style.left = `${Math.round(clampedLeft)}px`;
  pop.style.top = `${Math.round(clampedTop)}px`;
}

function syncSteeringButtons(): void {
  const caps = app.getHostCapabilities();
  const hasSel = Boolean(currentSelection && currentSelection.summary);
  if (attachBtn) attachBtn.hidden = !(hasSel && Boolean(caps?.updateModelContext));
  if (askBtn) askBtn.hidden = !(hasSel && Boolean(caps?.message));
  if (statusEl) {
    statusEl.textContent = hasSel
      ? currentSelection?.label || currentSelection?.kind || baseStatus
      : baseStatus;
  }
}

function attachActionFooter(outputPath?: string): void {
  const root = mount?.querySelector('.iui-root');
  if (!root) return;

  const hasAbsPath = typeof outputPath === 'string' && outputPath.startsWith('/');
  const parts = hasAbsPath ? outputPath.split('/') : [];
  baseStatus = hasAbsPath ? parts[parts.length - 1] || outputPath : activeFileName;

  const bar = document.createElement('div');
  bar.className = 'iui-row-wrap iui-rule';
  bar.style.paddingTop = '10px';
  bar.style.gap = '8px';
  bar.setAttribute('data-iui-footer', '');

  const label = document.createElement('span');
  label.className = 'iui-xs';
  label.textContent = baseStatus;
  statusEl = label;

  const actions = document.createElement('div');
  actions.style.display = 'flex';
  actions.style.flexWrap = 'wrap';
  actions.style.alignItems = 'center';
  actions.style.gap = '6px';

  if (activeFileUri) {
    const uriToReload = activeFileUri;
    const reloadBtn = makeFooterBtn('Reload', () => {
      void loadAntigravityFile(uriToReload);
    });
    reloadBtn.setAttribute('data-iui-reload', '');
    actions.appendChild(reloadBtn);
  }

  attachBtn = makeFooterBtn('Attach context', () => {
    const sel = currentSelection;
    if (!sel) return;
    void app
      .updateModelContext({
        content: [
          {
            type: 'text',
            text: sel.summary,
            _meta: { 'com.google.antigravity/ui': { label: sel.label || sel.kind || 'Selection' } },
          },
        ],
      })
      .then(() => setStatus('Context attached'))
      .catch(() => setStatus('Attach unavailable'));
  });
  actions.appendChild(attachBtn);

  askBtn = makeFooterBtn('Ask agent', () => {
    const sel = currentSelection;
    if (!sel) return;
    void app
      .sendMessage({
        role: 'user',
        content: [{ type: 'text', text: 'Explain and drill down on: ' + sel.summary }],
      })
      .then(() => setStatus('Sent to chat'))
      .catch(() => setStatus('Send unavailable'));
  });
  actions.appendChild(askBtn);

  actions.appendChild(
    makeFooterBtn('SVG', () => {
      const svg = extractPrimarySvg();
      if (!svg) {
        setStatus('No SVG in view');
        return;
      }
      downloadBlob(svg, 'image/svg+xml;charset=utf-8', `${slugName(currentResult?.title)}.svg`);
      setStatus('Exported SVG');
    })
  );

  actions.appendChild(
    makeFooterBtn('HTML', () => {
      const html = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
      downloadBlob(html, 'text/html;charset=utf-8', `${slugName(currentResult?.title)}.html`);
      setStatus('Exported HTML');
    })
  );

  actions.appendChild(
    makeFooterBtn('Copy MD', () => {
      void copyText(buildMarkdownSummary()).then((copied) => {
        setStatus(copied ? 'Copied MD' : 'Copy unavailable');
      });
    })
  );

  if (hasAbsPath && outputPath) {
    const sideBtn = makeFooterBtn('Open in Side Panel', () => {
      const uri = 'file://' + encodeURI(outputPath);
      void app
        .request(
          {
            method: 'com.google.antigravity/toggle-aux-pane',
            params: { tabType: 'fileView', uri },
          },
          McpUiOpenLinkResultSchema
        )
        .then((res) => {
          if (res?.isError) {
            sideBtn.hidden = true;
            setStatus(`Saved to ${baseStatus}`);
          }
        })
        .catch(() => {
          sideBtn.hidden = true;
          setStatus(`Saved to ${baseStatus}`);
        });
    });
    sideBtn.setAttribute('data-open-sidepane', '');
    actions.appendChild(sideBtn);
  }

  bar.appendChild(label);
  bar.appendChild(actions);
  root.appendChild(bar);
  syncSteeringButtons();
}

function clearHostColorOverrides(): void {
  const style = document.documentElement.style;
  const toRemove: string[] = [];
  for (let i = 0; i < style.length; i++) {
    const name = style.item(i);
    if (name && name.startsWith('--color-')) toRemove.push(name);
  }
  for (const name of toRemove) style.removeProperty(name);
}

function escHtml(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      default: return '&#39;';
    }
  });
}

function parseResult(result: unknown): IuiStructuredResult {
  const r = result as {
    structuredContent?: IuiStructuredResult;
    content?: Array<{ type?: string; text?: string }>;
  } | null;
  if (r?.structuredContent && typeof r.structuredContent === 'object') {
    return r.structuredContent;
  }
  const text = r?.content?.find((c) => c.type === 'text' && typeof c.text === 'string')?.text;
  if (text) {
    try {
      return JSON.parse(text) as IuiStructuredResult;
    } catch {
      return { ok: false, error: 'Invalid JSON payload returned by iui_render.' };
    }
  }
  return { ok: false, error: 'No renderable payload received.' };
}

function showMessage(heading: string, detail: string, allowReload = false): void {
  currentSelection = null;
  attachBtn = null;
  askBtn = null;
  statusEl = null;
  baseStatus = '';
  hidePopover();
  if (!mount) return;
  mount.innerHTML =
    '<main class="iui-root"><article class="iui-surface iui-stack-sm" style="gap:4px">' +
    `<div style="font-weight:600">${escHtml(heading)}</div>` +
    `<div class="iui-sub">${escHtml(detail)}</div>` +
    '</article></main>';
  if (allowReload && activeFileUri) {
    const article = mount.querySelector('article');
    if (article) {
      const uriToReload = activeFileUri;
      const row = document.createElement('div');
      row.style.marginTop = '8px';
      const btn = makeFooterBtn('Reload', () => {
        void loadAntigravityFile(uriToReload);
      });
      btn.setAttribute('data-iui-reload', '');
      row.appendChild(btn);
      article.appendChild(row);
    }
  }
}

function showStreamingSkeleton(title: string): void {
  ensureViewerStyles();
  if (!mount) return;
  mount.setAttribute('data-iui-streaming', 'true');
  mount.innerHTML =
    '<main class="iui-root"><article class="iui-surface iui-stack-sm" style="gap:10px">' +
    `<div style="font-weight:600">${escHtml(title)}…</div>` +
    '<div class="iui-skeleton" style="width:72%"></div>' +
    '<div class="iui-skeleton" style="width:94%;height:32px"></div>' +
    '<div class="iui-skeleton" style="width:58%"></div>' +
    '</article></main>';
}

function clearStreamingState(): void {
  if (streamTimer !== null) {
    clearTimeout(streamTimer);
    streamTimer = null;
  }
  pendingStreamArgs = null;
  lastStreamKey = '';
  mount?.removeAttribute('data-iui-streaming');
}

function extractCompletedPartialSpec(input: IuiToolInputArgs | undefined): Record<string, unknown> | null {
  const rawSpec = input?.spec;
  if (!rawSpec || typeof rawSpec !== 'object') return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawSpec)) {
    if (k !== 'blocks' && k !== 'sections') out[k] = v;
  }
  const hasBlocks = Array.isArray(rawSpec.blocks) && rawSpec.blocks.length > 0;
  const hasSections = Array.isArray(rawSpec.sections) && rawSpec.sections.length > 0;
  if (!hasBlocks && !hasSections) return null;

  if (hasBlocks && Array.isArray(rawSpec.blocks)) {
    const done = rawSpec.blocks.filter((item) => item && typeof item === 'object' && 'type' in (item as object));
    if (done.length > 0) out.blocks = done;
  }
  if (hasSections && Array.isArray(rawSpec.sections)) {
    const done = rawSpec.sections.filter((item) => item && typeof item === 'object');
    if (done.length > 0) out.sections = done;
  }
  return out.blocks || out.sections ? out : null;
}

function snapshotWidgetState(): unknown {
  if (!mount || !window.iuiCollectState) return undefined;
  try {
    return window.iuiCollectState(mount);
  } catch {
    return undefined;
  }
}

function applyWidgetState(state: unknown): void {
  if (!mount || !window.iuiApplyState || state === undefined || state === null) return;
  try {
    window.iuiApplyState(mount, state);
  } catch {
    // Ignore incompatible persisted state shapes.
  }
}

function scheduleStreamRender(input: IuiToolInputArgs): void {
  pendingStreamArgs = input;
  if (streamInFlight || streamCancelled) return;
  const wait = Math.max(0, STREAM_INTERVAL_MS - (Date.now() - lastStreamTs));
  if (streamTimer !== null) return;
  streamTimer = window.setTimeout(() => {
    streamTimer = null;
    void flushStreamRender();
  }, wait);
}

async function flushStreamRender(): Promise<void> {
  if (streamInFlight || streamCancelled || !pendingStreamArgs) return;
  const input = pendingStreamArgs;
  pendingStreamArgs = null;
  const partialSpec = extractCompletedPartialSpec(input);
  if (!partialSpec) return;

  const key = JSON.stringify(partialSpec);
  if (key === lastStreamKey) return;
  lastStreamKey = key;

  const seq = ++streamSeq;
  streamInFlight = true;
  lastStreamTs = Date.now();
  try {
    const toolArgs: Record<string, unknown> = { spec: partialSpec, inline: true };
    if (typeof input.theme === 'string' && input.theme) toolArgs.theme = input.theme;
    if (typeof input.style === 'string' && input.style) toolArgs.style = input.style;
    const res = await app.callServerTool({ name: 'iui_render', arguments: toolArgs });
    if (streamCancelled || seq !== streamSeq) return;
    const sc = parseResult(res);
    if (sc.ok !== false && typeof sc.body_html === 'string' && sc.body_html.length > 0 && mount) {
      const saved = snapshotWidgetState();
      mount.setAttribute('data-iui-streaming', 'true');
      mount.innerHTML = sc.body_html;
      if (window.iuiHydrate) window.iuiHydrate(mount);
      applyWidgetState(saved);
      if (window.iuiContrast) window.iuiContrast();
    }
  } catch {
    // Ignore transient partial compile errors; final ontoolresult will render authoritatively.
  } finally {
    streamInFlight = false;
    if (!streamCancelled && pendingStreamArgs) {
      scheduleStreamRender(pendingStreamArgs);
    }
  }
}

function loadPersistedState(stateId: string): void {
  if (!app.getHostCapabilities()?.serverTools) return;
  void app
    .callServerTool({ name: 'iui_state_load', arguments: { state_id: stateId } })
    .then((res) => {
      if (currentStateId !== stateId) return;
      const parsed = parseResult(res) as { ok?: boolean; found?: boolean; state?: unknown };
      if (parsed && parsed.ok !== false && parsed.found && parsed.state !== undefined && parsed.state !== null) {
        applyWidgetState(parsed.state);
      }
    })
    .catch(() => {
      // State persistence is optional when host blocks server tool calls.
    });
}

function scheduleSaveState(state: unknown): void {
  if (!currentStateId || !app.getHostCapabilities()?.serverTools) return;
  pendingStatePayload = state;
  if (saveStateTimer !== null) clearTimeout(saveStateTimer);
  const sid = currentStateId;
  saveStateTimer = window.setTimeout(() => {
    saveStateTimer = null;
    const payload = pendingStatePayload;
    pendingStatePayload = undefined;
    if (!sid || payload === undefined) return;
    void app
      .callServerTool({
        name: 'iui_state_save',
        arguments: { state_id: sid, state: payload },
      })
      .catch(() => {
        // Ignore silent save failure.
      });
  }, STATE_SAVE_DEBOUNCE_MS);
}

function extractAntigravityFileUri(src: { uri?: string; file?: { name?: string; resourceUri?: string } } | undefined): string | null {
  if (!src) return null;
  const direct = typeof src.uri === 'string' && src.uri.startsWith('antigravity-file://') ? src.uri : '';
  if (direct) return direct;
  const nested =
    typeof src.file?.resourceUri === 'string' && src.file.resourceUri.startsWith('antigravity-file://')
      ? src.file.resourceUri
      : '';
  return nested || null;
}

function basenameFromUri(uri: string): string {
  const clean = uri.split('?')[0].split('#')[0];
  const parts = clean.split('/');
  const last = parts[parts.length - 1] || '';
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

function decodeResourceText(contents: IuiResourceContent[] | undefined): string {
  const first = contents && contents.length > 0 ? contents[0] : undefined;
  if (!first) throw new Error('Empty resource contents.');
  if (typeof first.text === 'string') return first.text;
  if (typeof first.blob === 'string') {
    const bin = atob(first.blob);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  }
  throw new Error('Resource entry has neither text nor blob.');
}

function renderStructuredResult(sc: IuiStructuredResult): void {
  clearStreamingState();
  streamCancelled = false;
  currentResult = sc;
  currentSelection = null;
  currentStateId = typeof sc.state_id === 'string' && sc.state_id ? sc.state_id : null;
  hidePopover();

  if (sc.ok === false) {
    showMessage('Intelligent UI render error', sc.error || 'Compilation failed.', Boolean(activeFileUri));
    return;
  }
  if (sc.theme === 'dark' || sc.theme === 'light') {
    forcedTheme = sc.theme;
    clearHostColorOverrides();
    applyDocumentTheme(sc.theme);
    document.documentElement.style.colorScheme = sc.theme;
  } else {
    forcedTheme = null;
    document.documentElement.style.colorScheme = 'light dark';
  }
  if (typeof sc.body_html === 'string' && sc.body_html.length > 0 && mount) {
    const saved = snapshotWidgetState();
    mount.innerHTML = sc.body_html;
    if (window.iuiHydrate) window.iuiHydrate(mount);
    applyWidgetState(saved);
    if (window.iuiContrast) window.iuiContrast();
    attachActionFooter(sc.output_path);
    if (currentStateId) loadPersistedState(currentStateId);
    return;
  }
  showMessage(
    sc.title || 'Visual rendered',
    'Payload exceeded the inline trajectory limit; open the generated HTML file directly.',
    Boolean(activeFileUri)
  );
}

async function loadAntigravityFile(uri: string): Promise<void> {
  if (!uri.startsWith('antigravity-file://')) return;
  activeFileUri = uri;
  if (!activeFileName) activeFileName = basenameFromUri(uri);
  inFlightFileUri = uri;
  showMessage(`Loading ${activeFileName || 'visual spec'}…`, 'Reading via resources/read');
  try {
    const readRes = (await app.request(
      { method: 'resources/read', params: { uri } },
      McpUiOpenLinkResultSchema
    )) as { contents?: IuiResourceContent[] };
    const rawText = decodeResourceText(readRes?.contents);
    let spec: unknown;
    try {
      spec = JSON.parse(rawText);
    } catch {
      throw new Error('File is not valid JSON.');
    }
    const toolArgs: Record<string, unknown> = { spec, inline: true };
    if (activeFileTheme) toolArgs.theme = activeFileTheme;
    if (activeFileStyle) toolArgs.style = activeFileStyle;
    const renderRes = await app.callServerTool({
      name: 'iui_render',
      arguments: toolArgs,
    });
    lastLoadedFileUri = uri;
    renderStructuredResult(parseResult(renderRes));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showMessage('Intelligent UI file error', msg, true);
  } finally {
    if (inFlightFileUri === uri) inFlightFileUri = null;
  }
}

function applyHostCtx(ctx: HostCtx | undefined): void {
  if (!ctx) return;
  if (!forcedTheme && (ctx.theme === 'light' || ctx.theme === 'dark')) {
    applyDocumentTheme(ctx.theme);
  }
  if (ctx.styles?.variables) {
    if (forcedTheme) {
      const filtered: Record<string, string | undefined> = {};
      for (const [k, v] of Object.entries(ctx.styles.variables)) {
        if (!k.startsWith('--color-')) filtered[k] = v;
      }
      applyHostStyleVariables(filtered);
    } else {
      applyHostStyleVariables(ctx.styles.variables);
    }
  }
  if (window.iuiContrast) window.iuiContrast();
}

window.addEventListener('iui:select', (ev: Event) => {
  const detail = (ev as CustomEvent<Partial<IuiSelection> | undefined>).detail;
  if (!detail || typeof detail.summary !== 'string' || !detail.summary.trim()) return;
  currentSelection = {
    kind: typeof detail.kind === 'string' ? detail.kind : undefined,
    label: typeof detail.label === 'string' ? detail.label : undefined,
    summary: detail.summary.trim(),
    rect: detail.rect && typeof detail.rect === 'object' ? detail.rect : undefined,
  };
  syncSteeringButtons();
  showPopover(currentSelection);
});

window.addEventListener('iui:statechange', (ev: Event) => {
  const detail = (ev as CustomEvent<unknown>).detail;
  const state = detail !== undefined ? detail : snapshotWidgetState();
  if (state !== undefined) scheduleSaveState(state);
});

document.addEventListener('keydown', (ev: KeyboardEvent) => {
  if (ev.key === 'Escape') hidePopover();
});

document.addEventListener('pointerdown', (ev: PointerEvent) => {
  if (popoverEl && !popoverEl.contains(ev.target as Node)) {
    hidePopover();
  }
});

app.ontoolinputpartial = ({ arguments: args }) => {
  streamCancelled = false;
  const input = args as IuiToolInputArgs | undefined;
  const title = typeof input?.spec?.title === 'string' && input.spec.title ? input.spec.title : 'Visual explanation';
  if (!mount?.hasAttribute('data-iui-streaming')) {
    showStreamingSkeleton(title);
  }
  if (input && app.getHostCapabilities()?.serverTools) {
    scheduleStreamRender(input);
  }
};

app.ontoolcancelled = () => {
  streamCancelled = true;
  streamSeq += 1;
  clearStreamingState();
  showMessage('Visual generation cancelled', 'The tool call was cancelled before completion.');
};

app.ontoolinput = ({ arguments: args }) => {
  streamCancelled = false;
  const input = args as IuiToolInputArgs | undefined;
  if (typeof input?.theme === 'string' && input.theme) activeFileTheme = input.theme;
  if (typeof input?.style === 'string' && input.style) activeFileStyle = input.style;
  if (typeof input?.file?.name === 'string' && input.file.name) activeFileName = input.file.name;
  const fileUri = extractAntigravityFileUri(input);
  if (fileUri) {
    if (inFlightFileUri !== fileUri) {
      void loadAntigravityFile(fileUri);
    }
    return;
  }
  const label = typeof input?.spec?.title === 'string' && input.spec.title ? input.spec.title : 'Visual explanation';
  showMessage(`Rendering ${label}…`, 'Compiling via pure Blood 0.0.28');
};

app.ontoolresult = (result) => {
  const sc = parseResult(result);
  const fileUri = typeof sc.uri === 'string' && sc.uri.startsWith('antigravity-file://') ? sc.uri : null;
  if (fileUri && !sc.body_html) {
    activeFileUri = fileUri;
    if (!activeFileName) activeFileName = basenameFromUri(fileUri);
    if (inFlightFileUri !== fileUri && lastLoadedFileUri !== fileUri) {
      void loadAntigravityFile(fileUri);
    }
    return;
  }
  renderStructuredResult(sc);
};

app.onhostcontextchanged = (ctx) => {
  applyHostCtx(ctx as HostCtx);
};

void app.connect().then(() => {
  const ctx = app.getHostContext() as HostCtx | undefined;
  applyHostCtx(ctx);
  syncSteeringButtons();
  const ctxUri = extractAntigravityFileUri(ctx);
  if (ctxUri && inFlightFileUri !== ctxUri && lastLoadedFileUri !== ctxUri) {
    if (typeof ctx?.file?.name === 'string' && ctx.file.name) activeFileName = ctx.file.name;
    void loadAntigravityFile(ctxUri);
  }
});
