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
  output_path?: string;
  body_html?: string;
  error?: string;
}

interface IuiSelection {
  kind?: string;
  label?: string;
  summary: string;
}

type HostCtx = {
  theme?: string;
  styles?: { variables?: Record<string, string | undefined> };
};

const mount = document.getElementById('iui-mount');
const app = new App({ name: 'Intelligent UI', version: '0.3.0' }, {});

let forcedTheme: 'dark' | 'light' | null = null;
let currentSelection: IuiSelection | null = null;
let currentResult: IuiStructuredResult | null = null;
let attachBtn: HTMLButtonElement | null = null;
let askBtn: HTMLButtonElement | null = null;
let statusEl: HTMLSpanElement | null = null;
let baseStatus = '';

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
  baseStatus = hasAbsPath ? parts[parts.length - 1] || outputPath : '';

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

function showMessage(heading: string, detail: string): void {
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
  const spec = (args as { spec?: { title?: string } } | undefined)?.spec;
  const label = typeof spec?.title === 'string' && spec.title ? spec.title : 'Visual explanation';
  showMessage(`Rendering ${label}…`, 'Compiling via pure Blood 0.0.28');
};

app.ontoolresult = (result) => {
  const sc = parseResult(result);
  currentResult = sc;
  currentSelection = null;
  if (sc.ok === false) {
    showMessage('Intelligent UI render error', sc.error || 'Compilation failed.');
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
    'Payload exceeded the inline trajectory limit; open the generated HTML file directly.'
  );
};

app.onhostcontextchanged = (ctx) => {
  applyHostCtx(ctx as HostCtx);
};

void app.connect().then(() => {
  applyHostCtx(app.getHostContext() as HostCtx | undefined);
  syncSteeringButtons();
});
