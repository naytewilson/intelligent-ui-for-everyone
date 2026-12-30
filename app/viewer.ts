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
  }
}

interface IuiStructuredResult {
  ok?: boolean;
  title?: string;
  theme?: string;
  inline?: boolean;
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
}

interface IuiResourceContent {
  text?: string;
  blob?: string;
}

interface IuiToolInputArgs {
  uri?: string;
  theme?: string;
  style?: string;
  spec?: { title?: string };
  file?: { name?: string; resourceUri?: string };
}

type HostCtx = {
  theme?: string;
  uri?: string;
  file?: { name?: string; resourceUri?: string };
  styles?: { variables?: Record<string, string | undefined> };
};

const mount = document.getElementById('iui-mount');
const app = new App({ name: 'Intelligent UI', version: '0.4.0' }, {});

let forcedTheme: 'dark' | 'light' | null = null;
let currentSelection: IuiSelection | null = null;
let currentResult: IuiStructuredResult | null = null;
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
  currentResult = sc;
  currentSelection = null;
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
    mount.innerHTML = sc.body_html;
    if (window.iuiHydrate) window.iuiHydrate(mount);
    if (window.iuiContrast) window.iuiContrast();
    attachActionFooter(sc.output_path);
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
  };
  syncSteeringButtons();
});

app.ontoolinput = ({ arguments: args }) => {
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
