const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');

const isDev = !app.isPackaged;
const rendererRoot = path.join(__dirname, '..', 'renderer');
const APP_NAME = 'Vectra';
const APP_VERSION = '0.2.0';
const TOKEN = crypto.randomBytes(18).toString('hex');
const singleInstance = app.requestSingleInstanceLock();

/** @type {BrowserWindow | null} */
let mainWindow = null;
let server = null;
let startupFilePath = null;
let dirty = false;
let closingConfirmed = false;
let closeAfterSave = false;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

function parseFileArgument(argv) {
  const args = argv.slice(app.isPackaged ? 1 : 2);
  return args.find((arg) => !arg.startsWith('--') && /\.(vct|chi)$/i.test(arg)) || null;
}

async function startStaticServer() {
  server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const cookies = Object.fromEntries(String(req.headers.cookie || '').split(';').map((item) => {
        const index = item.indexOf('=');
        return index < 0 ? ['', ''] : [item.slice(0, index).trim(), item.slice(index + 1).trim()];
      }));
      const authorized = url.searchParams.get('token') === TOKEN || cookies.vectra_token === TOKEN;
      // 首次 HTML 请求通过查询 Token 换取 HttpOnly Cookie，后续相对资源与 Worker 自动携带。
      if (!authorized && url.pathname !== '/favicon.ico') {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      let pathname = decodeURIComponent(url.pathname);
      if (pathname === '/' || pathname === '/index.html') pathname = '/index.html';
      const target = path.resolve(rendererRoot, `.${pathname}`);
      if (!target.startsWith(`${rendererRoot}${path.sep}`) && target !== path.join(rendererRoot, 'index.html')) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      const data = await fs.readFile(target);
      const headers = {
        'Content-Type': MIME[path.extname(target)] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      };
      if (url.searchParams.get('token') === TOKEN && pathname === '/index.html') {
        headers['Set-Cookie'] = `vectra_token=${TOKEN}; HttpOnly; SameSite=Strict; Path=/`;
      }
      res.writeHead(200, headers);
      res.end(data);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('无法启动桌面版本地服务');
  return `http://127.0.0.1:${address.port}/?token=${TOKEN}`;
}

function sendMenu(action, value) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send(`vectra:menu:${action}`, value);
}

function buildMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        { label: '新建文件', accelerator: 'CmdOrCtrl+N', click: () => sendMenu('new') },
        { label: '打开…', accelerator: 'CmdOrCtrl+O', click: () => sendMenu('open') },
        { type: 'separator' },
        { label: '保存', accelerator: 'CmdOrCtrl+S', click: () => sendMenu('save') },
        { label: '另存为…', accelerator: 'CmdOrCtrl+Shift+S', click: () => sendMenu('save-as') },
        { label: '导出源文件…', accelerator: 'CmdOrCtrl+E', click: () => sendMenu('export') },
        { type: 'separator' },
        { label: '退出', role: 'quit' },
      ],
    },
    {
      label: '编辑',
      submenu: [
        { label: '撤销', role: 'undo' },
        { label: '重做', role: 'redo' },
        { type: 'separator' },
        { label: '剪切', role: 'cut' },
        { label: '复制', role: 'copy' },
        { label: '粘贴', role: 'paste' },
        { label: '全选', role: 'selectAll' },
      ],
    },
    {
      label: '运行',
      submenu: [
        { label: '运行程序', accelerator: 'F5', click: () => sendMenu('run') },
        { label: '停止程序', accelerator: 'F6', click: () => sendMenu('stop') },
      ],
    },
    {
      label: '视图',
      submenu: [
        { label: '重新加载', accelerator: 'CmdOrCtrl+R', click: (_item, window) => window?.webContents.reload() },
        { label: '开发者工具', accelerator: 'CmdOrCtrl+Shift+I', click: (_item, window) => window?.webContents.toggleDevTools() },
        { type: 'separator' },
        { label: '实际大小', role: 'resetZoom' },
        { label: '放大', role: 'zoomIn' },
        { label: '缩小', role: 'zoomOut' },
        { label: '全屏', role: 'togglefullscreen' },
      ],
    },
    {
      label: '帮助',
      submenu: [
        { label: 'Vectra 语法与快捷键', click: () => sendMenu('syntax') },
        { label: '关于 Vectra', click: () => sendMenu('about') },
        {
          label: '打开官方网站',
          click: () => shell.openExternal('http://127.0.0.1:5190/').catch(() => {}),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createWindow() {
  const url = await startStaticServer();
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0a0f12',
    title: 'Vectra IDE',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.on('page-title-updated', (event) => event.preventDefault());
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:\/\//.test(target)) void shell.openExternal(target);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, target) => {
    if (!target.startsWith(url.split('?')[0])) {
      event.preventDefault();
      if (/^https?:\/\//.test(target)) void shell.openExternal(target);
    }
  });

  mainWindow.on('close', async (event) => {
    if (closingConfirmed || !dirty) return;
    event.preventDefault();
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: '保存修改？',
      message: '当前文件有尚未保存的修改。',
      detail: '未保存内容仍保留在本地工作区，但建议先保存为 .vct 源文件。',
      buttons: ['保存', '不保存', '取消'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });
    if (result.response === 2) return;
    if (result.response === 0) {
      closeAfterSave = true;
      sendMenu('save', { closeAfterSave: true });
      return;
    }
    closingConfirmed = true;
    mainWindow?.close();
  });

  mainWindow.on('closed', () => { mainWindow = null; });
  await mainWindow.loadURL(url);

  if (startupFilePath) {
    const file = await readSourceFile(startupFilePath);
    if (file) mainWindow.webContents.send('vectra:open-file-payload', file);
    startupFilePath = null;
  }
}

async function readSourceFile(filePath) {
  try {
    const source = (await fs.readFile(filePath, 'utf8')).replace(/^\uFEFF/, '');
    return { path: filePath, name: path.basename(filePath), source };
  } catch (error) {
    await dialog.showMessageBox(mainWindow ?? undefined, {
      type: 'error',
      title: '无法打开文件',
      message: path.basename(filePath),
      detail: error.message,
    });
    return null;
  }
}

function sourceFilters() {
  return [
    { name: 'Vectra 源文件', extensions: ['vct', 'chi'] },
    { name: '所有文件', extensions: ['*'] },
  ];
}

ipcMain.handle('vectra:open-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow ?? undefined, {
    title: '打开 Vectra 源文件',
    properties: ['openFile'],
    filters: sourceFilters(),
  });
  if (result.canceled || !result.filePaths[0]) return null;
  return readSourceFile(result.filePaths[0]);
});

ipcMain.handle('vectra:save-file', async (_event, payload) => {
  if (!payload || typeof payload.source !== 'string') return { canceled: true };
  let target = payload.path;
  if (!target) {
    const result = await dialog.showSaveDialog(mainWindow ?? undefined, {
      title: '保存 Vectra 源文件',
      defaultPath: payload.name || 'main.vct',
      filters: sourceFilters(),
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    target = result.filePath;
  }
  try {
    await fs.writeFile(target, payload.source, 'utf8');
    return { canceled: false, path: target, name: path.basename(target) };
  } catch (error) {
    await dialog.showMessageBox(mainWindow ?? undefined, { type: 'error', title: '保存失败', message: error.message });
    return { canceled: true, error: error.message };
  }
});

ipcMain.handle('vectra:save-file-as', async (_event, payload) => {
  const result = await dialog.showSaveDialog(mainWindow ?? undefined, {
    title: '另存为 Vectra 源文件',
    defaultPath: payload?.path || payload?.name || 'main.vct',
    filters: sourceFilters(),
  });
  if (result.canceled || !result.filePath) return { canceled: true };
  try {
    await fs.writeFile(result.filePath, String(payload?.source ?? ''), 'utf8');
    return { canceled: false, path: result.filePath, name: path.basename(result.filePath) };
  } catch (error) {
    await dialog.showMessageBox(mainWindow ?? undefined, { type: 'error', title: '另存失败', message: error.message });
    return { canceled: true, error: error.message };
  }
});

ipcMain.handle('vectra:get-startup-file', async () => {
  if (!startupFilePath) return null;
  const file = await readSourceFile(startupFilePath);
  startupFilePath = null;
  return file;
});

ipcMain.on('vectra:set-dirty', (_event, value) => {
  dirty = Boolean(value);
  if (!dirty && closeAfterSave && mainWindow && !mainWindow.isDestroyed()) {
    closeAfterSave = false;
    closingConfirmed = true;
    mainWindow.close();
  }
});
ipcMain.on('vectra:set-title', (_event, title) => {
  if (mainWindow && typeof title === 'string') mainWindow.setTitle(`${title} — Vectra IDE`);
});

app.on('second-instance', (_event, argv) => {
  const file = parseFileArgument(argv);
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    if (file) void readSourceFile(file).then((payload) => {
      if (payload) mainWindow?.webContents.send('vectra:open-file-payload', payload);
    });
  }
});

app.whenReady().then(async () => {
  if (!singleInstance) {
    app.quit();
    return;
  }
  startupFilePath = parseFileArgument(process.argv);
  buildMenu();
  await createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });
}).catch((error) => {
  console.error(error);
  dialog.showErrorBox('Vectra 启动失败', error.stack || error.message);
  app.quit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  if (server) server.close();
});
