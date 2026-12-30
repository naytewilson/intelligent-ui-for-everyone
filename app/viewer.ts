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

function attachSidePanelBar(outputPath: string): void {
  const root = mount?.querySelector('.iui-root');
  if (!root || !outputPath.startsWith('/')) return;
  const parts = outputPath.split('/');
  const baseName = parts[parts.length - 1] || outputPath;
  const bar = document.createElement('div');
  bar.className = 'iui-between iui-rule';
  const label = document.createElement('span');
  label.className = 'iui-xs';
  label.textContent = baseName;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'iui-btn';
  btn.setAttribute('data-open-sidepane', '');
  btn.textContent = 'Open in Side Panel';
  btn.addEventListener('click', async () => {
    const uri = 'file://' + encodeURI(outputPath);
    try {
      const res = await app.request(
        {
          method: 'com.google.antigravity/toggle-aux-pane',
          params: { tabType: 'fileView', uri },
        },
        McpUiOpenLinkResultSchema
      );
      if (res?.isError) {
        btn.hidden = true;
        label.textContent = `Saved to ${baseName}`;
      }
    } catch {
      btn.hidden = true;
      label.textContent = `Saved to ${baseName}`;
    }
  });
  bar.appendChild(label);
  bar.appendChild(btn);
  root.appendChild(bar);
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

const mount = document.getElementById('iui-mount');

function showMessage(heading: string, detail: string): void {
  if (!mount) return;
  mount.innerHTML =
    '<main class="iui-root"><article class="iui-surface iui-stack-sm" style="gap:4px">' +
    `<div style="font-weight:600">${escHtml(heading)}</div>` +
    `<div class="iui-sub">${escHtml(detail)}</div>` +
    '</article></main>';
}

function applyHostCtx(ctx: { theme?: string; styles?: { variables?: Record<string, string | undefined> } } | undefined): void {
  if (!ctx) return;
  if (ctx.theme === 'light' || ctx.theme === 'dark') {
    applyDocumentTheme(ctx.theme);
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
  if (window.iuiContrast) window.iuiContrast();
}

const app = new App({ name: 'Intelligent UI', version: '0.2.0' }, {});

app.ontoolinput = ({ arguments: args }) => {
  const spec = (args as { spec?: { title?: string } } | undefined)?.spec;
  const label = typeof spec?.title === 'string' && spec.title ? spec.title : 'Visual explanation';
  showMessage(`Rendering ${label}…`, 'Compiling via pure Blood 0.0.28');
};

app.ontoolresult = (result) => {
  const sc = parseResult(result);
  if (sc.ok === false) {
    showMessage('Intelligent UI render error', sc.error || 'Compilation failed.');
    return;
  }
  if (sc.theme === 'dark' || sc.theme === 'light') {
    document.documentElement.style.colorScheme = sc.theme;
  } else {
    document.documentElement.style.colorScheme = 'light dark';
  }
  if (typeof sc.body_html === 'string' && sc.body_html.length > 0 && mount) {
    mount.innerHTML = sc.body_html;
    if (window.iuiHydrate) window.iuiHydrate(mount);
    if (window.iuiContrast) window.iuiContrast();
    if (typeof sc.output_path === 'string' && sc.output_path.startsWith('/')) {
      attachSidePanelBar(sc.output_path);
    }
    return;
  }
  showMessage(
    sc.title || 'Visual rendered',
    'Payload exceeded the inline trajectory limit; open the generated HTML file directly.'
  );
};

app.onhostcontextchanged = (ctx) => {
  applyHostCtx(ctx as { theme?: string; styles?: { variables?: Record<string, string | undefined> } });
};

void app.connect().then(() => {
  applyHostCtx(app.getHostContext() as { theme?: string; styles?: { variables?: Record<string, string | undefined> } } | undefined);
});
