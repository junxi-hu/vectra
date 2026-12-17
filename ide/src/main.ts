import './styles/main.css';
import { ChiEditor } from './ide/editor';
import { Runner, type RuntimeLog } from './ide/runner';
import { compileVectra } from './language/compiler';
import { LIBRARIES, registerLibrary } from './language/api';
import { PreviewRenderer } from './runtime/preview';
import type { CheckIssue } from './language/checker';

interface OpenFile {
  id: string;
  name: string;
  source: string;
  dirty: boolean;
  diskPath?: string;
}

interface DesktopFilePayload {
  path?: string;
  name: string;
  source: string;
}

interface DesktopBridge {
  isDesktop: true;
  openFile: () => Promise<DesktopFilePayload | null>;
  saveFile: (payload: { path?: string; name: string; source: string }) => Promise<{ canceled: boolean; path?: string; name?: string }>;
  saveFileAs: (payload: { path?: string; name: string; source: string }) => Promise<{ canceled: boolean; path?: string; name?: string }>;
  getStartupFile: () => Promise<DesktopFilePayload | null>;
  setDirty: (dirty: boolean) => void;
  setWindowTitle: (title: string) => void;
  onMenu: (action: string, callback: (value?: unknown) => void) => () => void;
  onOpenFile: (callback: (file: DesktopFilePayload) => void) => () => void;
}

const desktop = (window as Window & { vectraDesktop?: DesktopBridge }).vectraDesktop;

interface WorkspaceState {
  files: { id: string; name: string; source: string; diskPath?: string }[];
  activeId: string;
}

const STORAGE_KEY = 'vectra-workspace-v2';
const LEGACY_STORAGE_KEY = 'chi-ide-workspace-v1';
const LAYOUT_KEY = 'vectra-layout-v2';
const DEFAULT_FILE_NAME = 'main.vct';
const DEFAULT_SOURCE = 'fn main() {\n  print("Vectra ready");\n}\n';
const BUNDLED_EXAMPLE_IDS = new Set(['particles', 'audio', 'cube3d', 'bench']);
const isBundledExample = (file: { id: string }): boolean =>
  BUNDLED_EXAMPLE_IDS.has(file.id) || /^example-(particles|audio|cube3d|bench)-/.test(file.id);
const PENDING_LESSON_KEY = 'vectra-open-lesson';

const ICONS = {
  files: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/></svg>',
  libraries: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5zM4 18.5A2.5 2.5 0 0 1 6.5 16H20"/><path d="M8 7h8M8 11h6"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1z"/></svg>',
  play: '<svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor"><path d="M2.5 1.5v9l8-4.5z"/></svg>',
  stop: '<svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor"><rect x="2" y="2" width="8" height="8" rx="1"/></svg>',
  plus: '+',
  download: '↓',
  upload: '↑',
  trash: '×',
};

function createDefaultWorkspace(): WorkspaceState {
  return {
    files: [{ id: `main-${Date.now()}`, name: DEFAULT_FILE_NAME, source: DEFAULT_SOURCE }],
    activeId: '',
  };
}

function loadWorkspace(): WorkspaceState {
  try {
    const hash = new URLSearchParams(location.hash.startsWith('#') ? location.hash.slice(1) : location.hash);
    const encoded = hash.get('code');
    if (encoded) {
      const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      const source = new TextDecoder().decode(bytes);
      const requestedName = hash.get('name')?.replace(/[\\/:*?"<>|]/g, '-') || 'lesson.vct';
      history.replaceState(null, '', `${location.pathname}${location.search}`);
      return {
        files: [{
          id: `lesson-${Date.now()}`,
          name: /\.(vct|chi)$/i.test(requestedName) ? requestedName : `${requestedName}.vct`,
          source,
        }],
        activeId: '',
      };
    }
    const pending = localStorage.getItem(PENDING_LESSON_KEY);
    if (pending) {
      localStorage.removeItem(PENDING_LESSON_KEY);
      const lesson = JSON.parse(pending) as { name?: string; source?: string };
      if (typeof lesson.source === 'string') {
        return {
          files: [{
            id: `lesson-${Date.now()}`,
            name: lesson.name?.endsWith('.vct') ? lesson.name : `${lesson.name ?? 'lesson'}.vct`,
            source: lesson.source,
          }],
          activeId: '',
        };
      }
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (Array.isArray(parsed.files)) {
        parsed.files = parsed.files.filter((file) => !isBundledExample(file));
        if (parsed.files.length) return parsed;
      }
    }
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as WorkspaceState;
      if (Array.isArray(legacy.files)) {
        legacy.files = legacy.files.filter((file) => !isBundledExample(file));
        if (legacy.files.length) return legacy;
      }
    }
  } catch { /* 本地数据损坏时创建空白项目。 */ }
  return createDefaultWorkspace();
}

const workspace = loadWorkspace();
const files: OpenFile[] = workspace.files.map((file) => ({ ...file, dirty: false }));
let activeId = workspace.activeId && files.some((file) => file.id === workspace.activeId)
  ? workspace.activeId
  : files[0].id;
let sidebarView: 'files' | 'libraries' = 'files';
let bottomTab: 'console' | 'issues' | 'performance' = 'console';
let logs: RuntimeLog[] = [];
let issues: CheckIssue[] = [];
let runStatus: 'idle' | 'running' | 'done' | 'error' = 'idle';
let elapsed = 0;
let fps = 0;
let frameMs = 0;
let lastSave = new Date().toLocaleTimeString('zh-CN', { hour12: false });
let toastTimer: number | undefined;

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <div class="ide">
    <header class="titlebar">
      <div class="brand"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span class="brand-name">Vectra<span class="brand-divider">/</span>IDE</span><span class="brand-version">VCT 0.2</span></div>
      <nav class="menu-bar">
        <button class="menu-button" data-action="new">文件</button>
        <button class="menu-button" data-action="syntax">语法</button>
        <button class="menu-button" data-action="run">运行</button>
        <button class="menu-button" data-action="architecture">架构</button>
        <button class="menu-button" data-action="help">帮助</button>
      </nav>
      <div class="title-center"><span class="title-centerdot"></span>面向过程的实时创作环境</div>
      <div class="window-actions"><span>JIT</span><span class="window-separator"></span><span>LOCAL</span></div>
    </header>

    <div class="workbench" id="workbench">
      <aside class="activitybar">
        <button class="activity-button active" data-view="files" title="资源管理器">${ICONS.files}</button>
        <button class="activity-button" data-view="libraries" title="库与 API">${ICONS.libraries}</button>
        <button class="activity-button" data-action="find" title="搜索">${ICONS.search}</button>
        <div class="activity-spacer"></div>
        <button class="activity-button" data-action="help" title="语法与快捷键">${ICONS.settings}</button>
      </aside>

      <aside class="sidebar" id="sidebar"></aside>
      <div class="split-handle" id="sidebar-split"></div>

      <main class="editor-column" id="editor-column">
        <div class="tabs-row" id="tabs-row">
          <div class="editor-actions">
            <button class="run-button" id="run-button" data-action="run" title="运行程序（F5）">${ICONS.play}<span>运行</span><span class="run-key" aria-hidden="true">F5</span></button>
            <button class="stop-button" id="stop-button" data-action="stop" title="F6" style="display:none">${ICONS.stop}<span>停止</span></button>
          </div>
        </div>
        <div class="breadcrumb"><span class="breadcrumb-root">工作区</span><span class="breadcrumb-separator">/</span><span class="breadcrumb-language">VCT</span><span class="breadcrumb-separator">/</span><span class="current" id="breadcrumb-file"></span><span class="breadcrumb-hint">过程式 · 强类型提示</span></div>
        <div class="editor-host" id="editor-host"></div>
        <section class="bottom-panel">
          <div class="panel-tabs">
            <button class="panel-tab" data-bottom="console">输出</button>
            <button class="panel-tab" data-bottom="issues">问题<span class="count" id="issue-count">0</span></button>
            <button class="panel-tab" data-bottom="performance">性能</button>
            <div class="panel-actions">
              <button class="icon-button" data-action="clear-console" title="清空输出">${ICONS.trash}</button>
            </div>
          </div>
          <div class="panel-body" id="panel-body"></div>
        </section>
      </main>

      <div class="split-handle" id="preview-split"></div>
      <aside class="right-panel">
        <div class="preview-header"><span class="preview-live" id="preview-live"></span><span>实时预览</span><span class="preview-engine">2D / GL</span><span class="preview-size" id="preview-size">— × —</span></div>
        <div class="preview-stage" id="preview-stage">
          <div class="preview-host" id="preview-host">
            <canvas id="chi-canvas-2d"></canvas>
            <canvas id="chi-canvas-3d"></canvas>
          </div>
          <i class="frame-corner tl" aria-hidden="true"></i><i class="frame-corner tr" aria-hidden="true"></i><i class="frame-corner bl" aria-hidden="true"></i><i class="frame-corner br" aria-hidden="true"></i>
          <div class="preview-toolbar">
            <button data-action="clear-preview">清空画面</button>
            <button data-action="screenshot">保存截图</button>
          </div>
          <div class="preview-overlay"><span class="overlay-signal"></span>帧输出<span class="overlay-divider">/</span>目标 60 FPS</div>
        </div>
      </aside>
    </div>

    <footer class="statusbar idle" id="statusbar">
      <span class="status-item"><span class="status-dot"></span><span id="status-text">就绪</span></span>
      <span class="status-item clickable" data-bottom="issues" id="status-issues">0 个问题</span>
      <span class="status-item" id="status-elapsed">上次运行 —</span>
      <span class="status-item right" id="status-fps">FPS —</span>
      <span class="status-item right status-runtime">V8 JIT</span>
      <span class="status-item right">UTF-8</span>
      <span class="status-item right">Vectra</span>
      <span class="status-item status-saved" id="status-saved">已自动保存</span>
    </footer>
  </div>
  <div class="toast-region" id="toast-region"></div>
  <input type="file" id="file-input" accept=".vct,.chi,.txt" hidden />
`;

const editor = new ChiEditor(document.querySelector<HTMLElement>('#editor-host')!, activeFile().source);
const renderer = new PreviewRenderer(
  document.querySelector<HTMLElement>('#preview-stage')!,
  document.querySelector<HTMLCanvasElement>('#chi-canvas-2d')!,
  document.querySelector<HTMLCanvasElement>('#chi-canvas-3d')!,
);
const runner = new Runner(renderer, {
  onLogs: (newLogs) => {
    logs.push(...newLogs);
    if (logs.length > 500) logs = logs.slice(-500);
    if (bottomTab !== 'console') {
      bottomTab = 'console';
      renderPanel();
    } else renderPanel();
  },
  onStatus: (status, value) => {
    runStatus = status;
    if (value !== undefined) elapsed = value;
    updateRunUI();
    if (status === 'error') {
      bottomTab = 'issues';
      renderPanel();
    }
  },
  onError: (message, line, column) => {
    const issue: CheckIssue = {
      message, line: line ?? 1, column: column ?? 1, length: 1, severity: 'error',
    };
    issues = [...issues.filter((item) => item.message !== message), issue];
    if (line) editor.reveal(line, column);
    renderPanel();
  },
  onFrame: (nextFps, nextMs) => {
    fps = nextFps;
    frameMs = nextMs;
    const fpsNode = document.querySelector('#status-fps');
    if (fpsNode) fpsNode.textContent = `FPS ${fps.toFixed(0)} · DRAW ${frameMs.toFixed(1)} ms`;
  },
});

editor.onChange((source) => {
  const file = activeFile();
  file.source = source;
  file.dirty = true;
  saveWorkspace();
  renderTabs();
  lastSave = '刚刚';
  const found = source.match(/import\s+(draw|audio|three|input)/g);
  void found;
});

function activeFile(): OpenFile {
  return files.find((file) => file.id === activeId) ?? files[0];
}

function saveWorkspace(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      files: files.map(({ id, name, source, diskPath }) => ({ id, name, source, diskPath })),
      activeId,
    }));
  } catch { /* 存储空间不足时仍可导出文件。 */ }
  if (desktop) {
    const file = activeFile();
    desktop.setDirty(Boolean(file?.dirty));
    desktop.setWindowTitle(file ? `${file.dirty ? '● ' : ''}${file.name}` : 'Vectra IDE');
  }
}

function toast(message: string, error = false): void {
  const region = document.querySelector<HTMLElement>('#toast-region')!;
  const node = document.createElement('div');
  node.className = `toast${error ? ' error' : ''}`;
  node.textContent = message;
  region.appendChild(node);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node.remove(), 3000);
}

function renderTabs(): void {
  const row = document.querySelector<HTMLElement>('#tabs-row')!;
  row.querySelectorAll('.tab').forEach((node) => node.remove());
  const actions = row.querySelector('.editor-actions')!;
  for (const file of files) {
    const tab = document.createElement('div');
    tab.className = `tab${file.id === activeId ? ' active' : ''}`;
    tab.dataset.fileId = file.id;
    tab.innerHTML = `<span class="chi-badge">VCT</span><span>${file.name}</span>${file.dirty ? '<span class="file-dirty">●</span>' : ''}<button class="tab-close" title="关闭">×</button>`;
    tab.addEventListener('click', (event) => {
      if ((event.target as HTMLElement).classList.contains('tab-close')) return;
      switchFile(file.id);
    });
    tab.querySelector('.tab-close')?.addEventListener('click', (event) => {
      event.stopPropagation();
      closeFile(file.id);
    });
    row.insertBefore(tab, actions);
  }
  document.querySelector('#breadcrumb-file')!.textContent = activeFile().name;
  document.querySelector('#status-saved')!.textContent = activeFile().dirty ? `未导出 · 本地已保存 ${lastSave}` : `本地已保存 ${lastSave}`;
}

function closeMobileSidebar(): void {
  document.querySelector('#sidebar')?.classList.remove('mobile-open');
}

function switchFile(id: string): void {
  closeMobileSidebar();
  if (id === activeId) return;
  activeId = id;
  editor.setValue(activeFile().source);
  issues = editor.check();
  renderTabs();
  renderSidebar();
  renderPanel();
  saveWorkspace();
}

function closeFile(id: string): void {
  if (files.length === 1) {
    toast('至少保留一个编辑标签；可使用“新建文件”重置。');
    return;
  }
  const index = files.findIndex((file) => file.id === id);
  files.splice(index, 1);
  if (activeId === id) {
    activeId = files[Math.max(0, index - 1)].id;
    editor.setValue(activeFile().source);
  }
  renderTabs();
  renderSidebar();
  saveWorkspace();
}

function newFile(): void {
  let number = files.length + 1;
  let name = `untitled-${number}.vct`;
  while (files.some((file) => file.name === name)) name = `untitled-${++number}.vct`;
  const file: OpenFile = {
    id: `local-${Date.now()}`,
    name,
    source: DEFAULT_SOURCE,
    dirty: true,
  };
  files.push(file);
  activeId = file.id;
  editor.setValue(file.source);
  renderTabs();
  renderSidebar();
  editor.focus();
  saveWorkspace();
  closeMobileSidebar();
}

async function saveActiveFile(saveAs = false, closeAfterSave = false): Promise<void> {
  const file = activeFile();
  if (!file) return;
  if (!desktop) {
    exportFile();
    return;
  }
  const payload = { path: saveAs ? undefined : file.diskPath, name: file.name, source: file.source };
  const result = saveAs ? await desktop.saveFileAs(payload) : await desktop.saveFile(payload);
  if (result.canceled || !result.path) return;
  file.diskPath = result.path;
  file.name = result.name ?? result.path.split(/[\\/]/).pop() ?? file.name;
  file.dirty = false;
  lastSave = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  saveWorkspace();
  renderTabs();
  renderSidebar();
  toast(`已保存 ${file.name}`);
  if (closeAfterSave) window.close();
}

function openDesktopFile(file: DesktopFilePayload): void {
  const existingByPath = files.find((item) => item.diskPath && item.diskPath === file.path);
  const existingByName = files.find((item) => item.name === file.name && !item.diskPath && !item.dirty);
  const target = existingByPath ?? existingByName;
  if (target) {
    target.source = file.source;
    target.diskPath = file.path;
    target.dirty = false;
    activeId = target.id;
  } else {
    const imported: OpenFile = {
      id: `desktop-${Date.now()}`,
      name: file.name,
      source: file.source,
      diskPath: file.path,
      dirty: false,
    };
    files.push(imported);
    activeId = imported.id;
  }
  editor.setValue(activeFile().source);
  issues = editor.check();
  renderTabs();
  renderSidebar();
  saveWorkspace();
  toast(`已打开 ${file.name}`);
}

async function openFileDialog(): Promise<void> {
  if (!desktop) {
    document.querySelector<HTMLInputElement>('#file-input')!.click();
    return;
  }
  const file = await desktop.openFile();
  if (file) openDesktopFile(file);
}

function exportFile(): void {
  if (desktop) {
    void saveActiveFile(true);
    return;
  }
  const blob = new Blob([activeFile().source], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = /\.(vct|chi)$/i.test(activeFile().name) ? activeFile().name : `${activeFile().name}.vct`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  activeFile().dirty = false;
  lastSave = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  renderTabs();
  toast(`已导出 ${anchor.download}`);
}

function importFile(file: File): void {
  const reader = new FileReader();
  reader.onload = () => {
    const source = String(reader.result ?? '');
    const existing = files.find((item) => item.name === file.name);
    if (existing) {
      existing.source = source;
      existing.dirty = true;
      activeId = existing.id;
    } else {
      const imported: OpenFile = { id: `import-${Date.now()}`, name: file.name, source, dirty: true };
      files.push(imported);
      activeId = imported.id;
    }
    editor.setValue(source);
    renderTabs();
    renderSidebar();
    saveWorkspace();
    toast(`已导入 ${file.name}`);
  };
  reader.readAsText(file, 'UTF-8');
}

function ensureImport(library: string): void {
  const source = editor.value;
  const importRegex = /^import\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/gm;
  const imports = [...source.matchAll(importRegex)].map((match) => match[1]);
  if (imports.includes(library) || library === 'core') return;
  const insertion = `import ${library};\n`;
  const firstFunction = source.search(/^(fn|let|const)\s/m);
  const pos = firstFunction >= 0 ? firstFunction : 0;
  editor.view.dispatch({ changes: { from: pos, insert: pos > 0 ? `${insertion}\n` : `${insertion}\n` } });
}

function insertFunction(library: string, name: string, params: { name: string }[]): void {
  ensureImport(library);
  const view = editor.view;
  const selection = view.state.selection.main;
  const args = params.map((p) => p.name).join(', ');
  const text = `${name}(${args})`;
  view.dispatch({ changes: { from: selection.from, to: selection.to, insert: text } });
  closeMobileSidebar();
  editor.focus();
  toast(`已插入 ${name}，请把参数占位名替换为实际值。`);
}

function renderSidebar(): void {
  document.querySelectorAll('.activity-button[data-view]').forEach((button) => {
    button.classList.toggle('active', button.getAttribute('data-view') === sidebarView);
  });
  const sidebar = document.querySelector<HTMLElement>('#sidebar')!;
  if (sidebarView === 'files') {
    sidebar.innerHTML = `
      <div class="sidebar-header"><span>资源管理器</span><button class="icon-button" data-action="new-file" title="新建 .vct 文件">＋</button></div>
      <div class="sidebar-scroll">
        <div class="project-name"><span class="project-name-text">Vectra 工作区</span><span class="local-badge">本地</span></div>
        <div class="file-list">
          ${files.map((file) => `<div class="file-row ${file.id === activeId ? 'active' : ''}" data-file-id="${file.id}"><span class="file-icon">VCT</span><span class="file-name">${file.name}</span>${file.dirty ? '<span class="file-dirty" title="尚未导出">●</span>' : ''}</div>`).join('')}
        </div>
        <div class="sidebar-note"><span class="note-title">从空文件开始</span>使用 <kbd>F5</kbd> 运行，<kbd>F6</kbd> 停止。<br>点击上方库图标，可查看并插入绘图、声音、3D 与输入函数。<br><br>源文件自动保存在当前浏览器；导出请按 <kbd>Ctrl S</kbd>。</div>
      </div>`;
    sidebar.querySelectorAll<HTMLElement>('.file-row').forEach((row) => row.addEventListener('click', () => switchFile(row.dataset.fileId!)));
  } else if (sidebarView === 'libraries') {
    sidebar.innerHTML = `
      <div class="sidebar-header"><span>库与 API</span><span class="section-count">${LIBRARIES.length}</span></div>
      <div class="sidebar-scroll library-list">
        ${LIBRARIES.map((lib) => `
          <div class="library-card" data-library="${lib.id}">
            <button class="library-head">
              <span class="library-dot" style="background:${lib.color}"></span>
              <span class="library-name">${lib.name}</span>
              <span class="library-version">v${lib.version}</span>
            </button>
            <div class="library-detail">${lib.description}</div>
            ${lib.functions.map((fn) => `<button class="library-fn" data-fn="${fn.name}" data-lib="${lib.id}"><span>${fn.name}</span><span class="library-fn-return">${fn.returns}</span></button><div class="library-fn-tip">${fn.description}<br><span style="color:#6f8799">${fn.params.map((p) => `${p.name}: ${p.type}${p.optional ? '?' : ''}`).join(' · ') || '无参数'}</span></div>`).join('')}
          </div>`).join('')}
        <div class="sidebar-note">点击函数可插入当前光标位置。<br>第三方库可通过 LibraryManifest + RuntimeProvider 接入。</div>
      </div>`;
    sidebar.querySelectorAll<HTMLElement>('.library-head').forEach((head) => {
      head.addEventListener('click', () => head.closest('.library-card')?.classList.toggle('expanded'));
    });
    sidebar.querySelectorAll<HTMLButtonElement>('.library-fn').forEach((button) => {
      button.addEventListener('click', () => {
        const lib = LIBRARIES.find((item) => item.id === button.dataset.lib)!;
        const fn = lib.functions.find((item) => item.name === button.dataset.fn)!;
        insertFunction(lib.id, fn.name, fn.params);
      });
    });
  }
}

function renderPanel(): void {
  document.querySelectorAll<HTMLButtonElement>('.panel-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.bottom === bottomTab);
  });
  const body = document.querySelector<HTMLElement>('#panel-body')!;
  if (bottomTab === 'console') {
    body.innerHTML = logs.length
      ? logs.map((log) => `<div class="log-line ${log.level}"><span class="log-time">${log.time}</span><span class="log-level">${log.level.toUpperCase()}</span><span class="log-text"></span></div>`).join('')
      : '<div class="console-empty">程序输出将显示在这里。<br>使用 print() 查看数值、数组与运行耗时。</div>';
    body.querySelectorAll('.log-text').forEach((node, index) => { node.textContent = logs[index].text; });
    body.scrollTop = body.scrollHeight;
  } else if (bottomTab === 'issues') {
    body.innerHTML = issues.length
      ? issues.map((issue, index) => `<div class="issue-row" data-issue-index="${index}"><span class="issue-dot ${issue.severity}"></span><span class="issue-message"></span><span class="issue-location">${activeFile().name}:${issue.line}:${issue.column}</span></div>`).join('')
      : '<div class="console-empty">未发现语法或类型问题。</div>';
    body.querySelectorAll<HTMLElement>('.issue-row').forEach((row) => {
      const issue = issues[Number(row.dataset.issueIndex)];
      row.querySelector('.issue-message')!.textContent = issue.message;
      row.addEventListener('click', () => editor.reveal(issue.line, issue.column));
    });
  } else {
    body.innerHTML = `<div class="metrics-view">
      <div class="metric-box"><div class="metric-value">${fps ? fps.toFixed(0) : '—'}</div><div class="metric-label">预览帧率 FPS</div></div>
      <div class="metric-box"><div class="metric-value">${frameMs ? frameMs.toFixed(2) : '—'}</div><div class="metric-label">主线程呈现 ms / 帧</div></div>
      <div class="metric-box"><div class="metric-value">${elapsed ? elapsed.toFixed(3) : '—'}</div><div class="metric-label">上次运行总时长 s</div></div>
      <div class="metric-note">当前后端：解析器 → 静态检查 → JavaScript 代码生成 → V8 JIT。<br>热循环保持同步执行；frame() / sleep() 才会生成 await。数值数组使用 Float64Array / Int32Array，绘制命令按帧批量提交。<br>原生 Cranelift / LLVM AOT 与 SIMD 已在架构中预留，不在当前版本宣称已启用。</div>
    </div>`;
  }
  const errors = issues.filter((issue) => issue.severity === 'error').length;
  document.querySelector('#issue-count')!.textContent = String(issues.length);
  document.querySelector('#status-issues')!.textContent = `${errors} 个错误 · ${issues.length - errors} 个警告`;
}

function updateRunUI(): void {
  const running = runStatus === 'running';
  document.querySelector<HTMLButtonElement>('#run-button')!.disabled = running;
  document.querySelector<HTMLElement>('#run-button')!.style.display = running ? 'none' : '';
  document.querySelector<HTMLElement>('#stop-button')!.style.display = running ? '' : 'none';
  const statusbar = document.querySelector<HTMLElement>('#statusbar')!;
  statusbar.className = `statusbar ${runStatus}`;
  const labels = { idle: '就绪', running: '正在运行', done: '运行完成', error: '运行错误' };
  document.querySelector('#status-text')!.textContent = labels[runStatus];
  document.querySelector('#status-elapsed')!.textContent = elapsed ? `上次运行 ${elapsed.toFixed(3)} s` : '上次运行 —';
  document.querySelector('#preview-live')!.classList.toggle('running', running);
}

function run(): void {
  if (runner.isRunning) return;
  issues = editor.check();
  const errors = issues.filter((issue) => issue.severity === 'error');
  renderPanel();
  if (errors.length) {
    bottomTab = 'issues';
    renderPanel();
    editor.reveal(errors[0].line, errors[0].column);
    toast(`有 ${errors.length} 个错误，请先修复。`, true);
    return;
  }

  logs = [];
  elapsed = 0;
  fps = 0;
  frameMs = 0;
  renderPanel();
  try {
    const compiled = compileVectra(editor.value);
    runner.start(compiled);
  } catch (error) {
    toast(`编译失败：${(error as Error).message}`, true);
    runStatus = 'error';
    updateRunUI();
  }
}

function stop(): void {
  runner.stop();
  runStatus = 'idle';
  updateRunUI();
  toast('程序已停止，运行线程已终止。');
}

function showModal(title: string, content: string): void {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `<section class="modal"><div class="modal-head"><span class="modal-title">${title}</span><button class="icon-button modal-close">×</button></div><div class="modal-body">${content}</div></section>`;
  document.body.appendChild(backdrop);
  const close = () => backdrop.remove();
  backdrop.addEventListener('click', (event) => { if (event.target === backdrop) close(); });
  backdrop.querySelector('.modal-close')?.addEventListener('click', close);
  const escape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') { close(); window.removeEventListener('keydown', escape); }
  };
  window.addEventListener('keydown', escape);
}

const HELP_HTML = `
  <p>Vectra（VCT）是一门面向过程的强类型提示语言。当前实现优先缩短编辑—运行反馈，并利用 V8 JIT 执行数值热循环。</p>
  <h3>第一个程序</h3>
  <pre>import draw;

fn main() {
  let x: float = 40;
  while (true) {
    let dt = frame();
    clear(0x0b1118);
    x = x + 120 * dt;
    circle(x, 180, 28, 0x7ce7c4);
  }
}</pre>
  <h3>语法</h3>
  <p><code>fn name(a: float, b: int) -> float</code>、<code>let</code>、<code>const</code>、<code>if / else</code>、<code>while</code>、<code>for</code>、<code>return</code>、<code>break</code>、<code>continue</code>。</p>
  <p>数值类型：<code>float</code>、<code>int</code>、<code>bool</code>、<code>string</code>；连续数组：<code>float[]</code>、<code>int[]</code>。数组下标从 0 开始，暂不支持多维数组、对象、类、闭包与模块间 import。</p>
  <h3>快捷键</h3>
  <div class="shortcut-grid"><kbd>F5</kbd><span>编译并运行</span><kbd>F6</kbd><span>强制停止运行线程</span><kbd>Ctrl + S</kbd><span>导出 .chi 源文件</span><kbd>Ctrl + F</kbd><span>当前文件查找</span><kbd>Ctrl + Z</kbd><span>撤销</span><kbd>Tab</kbd><span>缩进 / 接受补全</span></div>
  <h3>输入</h3>
  <p>点击预览区域后，键盘事件才会进入程序，避免在编辑器打字时触发游戏逻辑。鼠标坐标以预览画布左上角为原点。音频需要至少一次用户点击才能启动。</p>
`;

const ARCH_HTML = `
  <p>版本：Vectra Core 0.2。工作区与现有游戏项目完全隔离。</p>
  <h3>编译流水线</h3>
  <p>Lexer → Parser AST → Checker（作用域、参数、类型、异步传播）→ JavaScript Generator → Blob 外独立 Worker 中的 V8 JIT。源码行号映射回编辑器。</p>
  <h3>运行时与扩展接口</h3>
  <p><code>LibraryManifest</code> 声明库版本、函数、参数、返回类型和中文文档，同时驱动检查、补全和库面板。Worker 内的 Host Provider 负责实现；主线程 PreviewRenderer 负责 Canvas、WebGL 和 Audio。</p>
  <p>新增网络、物理、手柄等库时：注册清单 → 实现 Provider → 增加命令协议（如有呈现需求）。解析器与 IDE 主布局无需修改。</p>
  <h3>性能边界（当前版本）</h3>
  <p>已启用：JIT 热循环、TypedArray、数学函数内联、按帧批量绘制、Worker 隔离、DPR 上限、共享输入快照。</p>
  <p>未宣称完成：LLVM/Cranelift 原生机器码、自动 SIMD、结构体内存布局、并行调度、GPU Compute。这些位置已预留，但不应把当前 JavaScript 后端等同于原生 AOT。</p>
`;

function handleAction(action: string, actionValue?: unknown): void {
  switch (action) {
    case 'new':
      showModal('文件', `<h3>新建与打开</h3><p><button class="run-button" id="modal-new">新建 .vct 文件</button></p><p><button class="menu-button" id="modal-import" style="border:1px solid #314454">打开本地源文件</button></p><h3>保存</h3><p>${desktop ? 'Ctrl+S 保存到磁盘，Ctrl+Shift+S 另存为。' : 'Ctrl+S 导出当前 .vct 文件。'}</p>`);
      document.querySelector('#modal-new')?.addEventListener('click', () => { document.querySelector('.modal-backdrop')?.remove(); newFile(); });
      document.querySelector('#modal-import')?.addEventListener('click', () => void openFileDialog());
      document.querySelector('#modal-export')?.addEventListener('click', exportFile);
      break;
    case 'syntax': showModal('Vectra 语法速查', HELP_HTML); break;
    case 'help': showModal('Vectra IDE · 帮助', HELP_HTML); break;
    case 'architecture': showModal('架构与性能路线', ARCH_HTML); break;
    case 'run': run(); break;
    case 'stop': stop(); break;
    case 'find': editor.openSearch(); break;
    case 'open': void openFileDialog(); break;
    case 'save': void saveActiveFile(false, Boolean((actionValue as { closeAfterSave?: boolean } | undefined)?.closeAfterSave)); break;
    case 'save-as': void saveActiveFile(true); break;
    case 'clear-console': logs = []; renderPanel(); break;
    case 'clear-preview': runner.clearPreview(); break;
    case 'screenshot': screenshot(); break;
  }
}

function screenshot(): void {
  const source = document.querySelector<HTMLCanvasElement>('#chi-canvas-2d')!;
  const threeCanvas = document.querySelector<HTMLCanvasElement>('#chi-canvas-3d')!;
  const output = document.createElement('canvas');
  output.width = source.width;
  output.height = source.height;
  const ctx = output.getContext('2d')!;
  ctx.fillStyle = '#080c11';
  ctx.fillRect(0, 0, output.width, output.height);
  if (threeCanvas.style.opacity !== '0') ctx.drawImage(threeCanvas, 0, 0);
  ctx.drawImage(source, 0, 0);
  output.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chi-frame-${Date.now()}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('已保存当前预览帧。');
  }, 'image/png');
}

document.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action], [data-view], [data-bottom]');
  if (!target) return;
  if (target.dataset.view) {
    const nextView = target.dataset.view as typeof sidebarView;
    const sidebar = document.querySelector<HTMLElement>('#sidebar')!;
    if (nextView === sidebarView && sidebar.classList.contains('mobile-open')) {
      closeMobileSidebar();
    } else {
      sidebarView = nextView;
      renderSidebar();
      if (window.innerWidth <= 900) sidebar.classList.add('mobile-open');
    }
  }
  if (target.dataset.bottom) {
    bottomTab = target.dataset.bottom as typeof bottomTab;
    renderPanel();
  }
  if (target.dataset.action) handleAction(target.dataset.action);
});

document.addEventListener('click', (event) => {
  const sidebar = document.querySelector('#sidebar');
  const target = event.target as HTMLElement;
  if (sidebar?.classList.contains('mobile-open') && !target.closest('#sidebar') && !target.closest('.activity-button[data-view]')) {
    closeMobileSidebar();
  }
});

document.querySelector('#file-input')!.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.files?.[0]) importFile(input.files[0]);
  input.value = '';
  closeMobileSidebar();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMobileSidebar();
  if (event.key === 'F5') {
    event.preventDefault();
    run();
  } else if (event.key === 'F6') {
    event.preventDefault();
    stop();
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    void saveActiveFile(event.shiftKey);
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'o') {
    event.preventDefault();
    void openFileDialog();
  }
});

function initSplitters(): void {
  const layout = (() => {
    try { return JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? '{}'); } catch { return {}; }
  })();
  const workbench = document.querySelector<HTMLElement>('#workbench')!;
  if (layout.sidebar) workbench.style.gridTemplateColumns = `48px ${layout.sidebar}px 5px minmax(380px, 1fr) 5px ${layout.preview ?? 430}px`;
  if (layout.bottom) document.querySelector<HTMLElement>('#editor-column')!.style.setProperty('--bottom-height', `${layout.bottom}px`);

  const bind = (handleId: string, onMove: (delta: number, total: number) => void) => {
    const handle = document.querySelector<HTMLElement>(handleId)!;
    handle.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      handle.classList.add('dragging');
      handle.setPointerCapture(event.pointerId);
      const startX = event.clientX;
      const startWidth = handleId === '#sidebar-split'
        ? document.querySelector<HTMLElement>('.sidebar')!.getBoundingClientRect().width
        : document.querySelector<HTMLElement>('.right-panel')!.getBoundingClientRect().width;
      const move = (moveEvent: PointerEvent) => onMove(moveEvent.clientX - startX, startWidth);
      const up = () => {
        handle.classList.remove('dragging');
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        const current = getComputedStyle(workbench).gridTemplateColumns.split(' ');
        try {
          localStorage.setItem(LAYOUT_KEY, JSON.stringify({
            sidebar: parseFloat(current[1]),
            preview: parseFloat(current[5]),
            bottom: parseFloat(getComputedStyle(document.querySelector('#editor-column')!).getPropertyValue('--bottom-height')) || 190,
          }));
        } catch { /* 忽略布局持久化失败。 */ }
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
    });
  };

  bind('#sidebar-split', (delta, width) => {
    const next = Math.max(170, Math.min(360, width + delta));
    workbench.style.gridTemplateColumns = `48px ${next}px 5px minmax(380px, 1fr) 5px ${layout.preview ?? 430}px`;
  });
  bind('#preview-split', (delta, width) => {
    const next = Math.max(280, Math.min(760, width - delta));
    const columns = getComputedStyle(workbench).gridTemplateColumns.split(' ');
    workbench.style.gridTemplateColumns = `48px ${parseFloat(columns[1]) || 232}px 5px minmax(380px, 1fr) 5px ${next}px`;
  });
}

function updatePreviewSize(): void {
  const stage = document.querySelector<HTMLElement>('#preview-stage')!;
  const update = () => {
    const rect = stage.getBoundingClientRect();
    const node = document.querySelector('#preview-size');
    if (node) node.textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
  };
  new ResizeObserver(update).observe(stage);
  update();
}

renderTabs();
renderSidebar();
renderPanel();
saveWorkspace();
updateRunUI();
initSplitters();
updatePreviewSize();
setTimeout(() => { issues = editor.check(); renderPanel(); }, 400);

if (desktop) {
  void desktop.getStartupFile().then((file) => { if (file) openDesktopFile(file); });
  desktop.onOpenFile((file) => openDesktopFile(file));
  for (const action of ['new', 'open', 'save', 'save-as', 'export', 'run', 'stop', 'syntax'] as const) {
    desktop.onMenu(action, (value) => handleAction(action, value));
  }
  desktop.onMenu('about', () => showModal('关于 Vectra', `
    <p><strong>Vectra Desktop 0.2.0</strong></p>
    <p>面向过程的实时开发环境，包含 VCT 语言核心、Canvas 2D、WebGL、合成音频和输入库。</p>
    <p>当前运行后端：V8 JIT + TypedArray。原生 AOT 与桌面本地项目管理仍在持续开发。</p>
  `));
  saveWorkspace();
}

// 暴露有限的调试入口，便于自动化验证语言核心；不参与用户 API。
Object.assign(window, { __vectra: { compile: compileVectra, getSource: () => editor.value, editor: editor.view, run, stop, registerLibrary } });
