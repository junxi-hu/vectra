const { app, BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

process.env.VECTRA_SMOKE_TEST = '1';

app.whenReady().then(async () => {
  const started = Date.now();
  let win = null;
  while (!win && Date.now() - started < 15000) {
    win = BrowserWindow.getAllWindows()[0];
    if (!win) await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (!win) {
    console.error('SMOKE_FAIL: 未找到主窗口');
    app.exit(1);
    return;
  }

  try {
    await win.webContents.executeJavaScript('new Promise(r => setTimeout(r, 1800))');
    const result = await win.webContents.executeJavaScript(`({
      title: document.title,
      ide: !!document.querySelector('.ide'),
      editor: !!document.querySelector('.cm-editor'),
      desktop: !!window.vectraDesktop?.isDesktop,
      brand: document.querySelector('.brand-name')?.textContent,
      source: window.__vectra?.getSource(),
      errors: [...document.querySelectorAll('.log-line.error .log-text')].map(x => x.textContent)
    })`);
    const output = path.join(__dirname, '..', 'release', 'smoke-result.json');
    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.writeFile(output, JSON.stringify(result, null, 2));
    console.log(`SMOKE_RESULT ${JSON.stringify(result)}`);
    const ok = result.ide && result.editor && result.desktop && result.brand.includes('Vectra');
    app.exit(ok ? 0 : 2);
  } catch (error) {
    console.error('SMOKE_FAIL', error);
    app.exit(1);
  }
});

setTimeout(() => {
  console.error('SMOKE_FAIL: 超时');
  app.exit(1);
}, 30000);
