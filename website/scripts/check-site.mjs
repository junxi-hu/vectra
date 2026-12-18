import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, '..');
const chrome = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 9331;
const profile = path.join(process.env.TEMP, `vectra-cdp-${Date.now()}`);
const browser = spawn(chrome, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--window-size=1440,1000', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let ws;
let nextId = 0;
const pending = new Map();
const errors = [];

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((item) => item.type === 'page');
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
          ws.onopen = resolve;
          ws.onerror = reject;
        });
        ws.onmessage = (event) => {
          const message = JSON.parse(event.data);
          if (message.id && pending.has(message.id)) {
            const { resolve, reject } = pending.get(message.id);
            pending.delete(message.id);
            if (message.error) reject(new Error(JSON.stringify(message.error)));
            else resolve(message.result);
          }
          if (message.method === 'Runtime.exceptionThrown') {
            errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
          }
        };
        return;
      }
    } catch { /* 等待调试端口。 */ }
    await sleep(250);
  }
  throw new Error('无法连接浏览器调试端口');
}

function send(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}

async function navigate(url) {
  await send('Page.navigate', { url });
  await sleep(900);
}

async function screenshot(name) {
  const result = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82, captureBeyondViewport: false });
  await writeFile(path.join(site, name), Buffer.from(result.data, 'base64'));
}

try {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  // 允许 headless 浏览器把 Blob 安装包写入临时配置目录，避免下载被拦截。
  try { await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: profile }); } catch { /* 新版内核可能要求 Browser 域，忽略即可 */ }

  await navigate('http://127.0.0.1:5190/');
  const home = await evaluate(`({
    title: document.title,
    lessons: document.querySelectorAll('.lesson-item').length,
    releaseSize: document.querySelector('#download-size').textContent,
    shaLength: document.querySelector('#download-sha').textContent.length,
    updateEntries: document.querySelectorAll('.update-entry').length,
    canvasPixels: document.querySelector('#vector-demo').width > 0
  })`);

  // 端到端验证托管下载：同源流式拉取完整安装包，并在浏览器内完成 SHA256 核对。
  const installer = await evaluate(`(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    document.querySelector('#installer-download').click();
    for (let i = 0; i < 240; i += 1) {
      await wait(250);
      const state = document.querySelector('#installer-panel').dataset.state;
      if (state === 'done' || state === 'error' || state === 'cancelled') {
        return {
          state,
          status: document.querySelector('#installer-status').textContent,
          percent: document.querySelector('#installer-percent').textContent,
          meta: document.querySelector('#installer-meta').textContent,
          verify: document.querySelector('#installer-verify').textContent,
          barWidth: document.querySelector('#installer-bar').style.width,
        };
      }
    }
    return { state: 'timeout' };
  })()`);

  const lesson = await evaluate(`(() => {
    document.querySelector('[data-lesson="array"]').click();
    document.querySelector('#complete-lesson').click();
    const link = document.querySelector('#open-lesson-ide').href;
    return {
      title: document.querySelector('#lesson-title').textContent,
      codeHasAssert: document.querySelector('#lesson-code').textContent.includes('assert(total == 140'),
      progress: document.querySelector('#lesson-progress-text').textContent,
      link,
      completedStored: localStorage.getItem('vectra-completed-lessons-v1')
    };
  })()`);

  const filter = await evaluate(`(() => {
    document.querySelector('[data-filter="notice"]').click();
    const visible = [...document.querySelectorAll('.update-entry')].filter(x => !x.hidden);
    return { count: visible.length, title: visible[0]?.querySelector('h3')?.textContent };
  })()`);

  await evaluate(`document.querySelector('[data-filter="all"]').click()`);
  await screenshot('website-download-check.jpg');

  // 沿真实教程链接进入构建后的 IDE。
  await navigate(lesson.link);
  await sleep(1600);
  const ide = await evaluate(`({
    title: document.title,
    file: document.querySelector('#breadcrumb-file')?.textContent,
    code: window.__vectra?.getSource().slice(0, 80),
    examples: document.querySelectorAll('[data-example-id]').length,
    brand: document.querySelector('.brand-name')?.textContent
  })`);
  await evaluate(`window.__vectra.run()`);
  await sleep(1200);
  const run = await evaluate(`({
    status: document.querySelector('#status-text')?.textContent,
    logs: [...document.querySelectorAll('.log-line .log-text')].map(x => x.textContent),
    errors: [...document.querySelectorAll('.log-line.error .log-text')].map(x => x.textContent)
  })`);

  // 移动视口与菜单。
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await navigate('http://127.0.0.1:5190/');
  const mobile = await evaluate(`(() => {
    const button = document.querySelector('.menu-toggle');
    button.click();
    const open = !document.querySelector('#mobile-nav').hidden;
    const navRect = document.querySelector('#mobile-nav').getBoundingClientRect();
    return { open, navWidth: Math.round(navRect.width), bodyOverflow: document.body.classList.contains('menu-open') };
  })()`);
  await screenshot('website-mobile-check.jpg');

  const zipResponse = await fetch('http://127.0.0.1:5190/downloads/vectra-ide-0.2.0-source.zip', { method: 'HEAD' });

  // 英文页：清空同源课程进度后重新加载，验证动态文案和相对资源路径。
  await evaluate(`localStorage.removeItem('vectra-completed-lessons-v1')`);
  await navigate('http://127.0.0.1:5190/en/');
  const englishHome = await evaluate(`(() => {
    const clone = document.body.cloneNode(true);
    clone.querySelectorAll('script, style').forEach((node) => node.remove());
    const han = (clone.textContent.match(/[\\u4e00-\\u9fff]+/g) || []).filter((word) => word !== '中文');
    return {
      lang: document.documentElement.lang,
      title: document.title,
      switches: document.querySelectorAll('.language-switch').length,
      mobileLanguage: document.querySelector('#mobile-nav a[href="../index.html"]')?.textContent,
      sourceHref: document.querySelector('#source-download')?.getAttribute('href'),
      installerHref: document.querySelector('a[href*="Vectra-Setup"]')?.getAttribute('href'),
      mirrorHref: document.querySelector('#installer-mirror')?.href,
      sourceSize: document.querySelector('#download-size')?.textContent,
      initialProgress: document.querySelector('#lesson-progress-text')?.textContent,
      han,
    };
  })()`);
  const englishLesson = await evaluate(`(() => {
    document.querySelector('[data-lesson="array"]').click();
    document.querySelector('#complete-lesson').click();
    return {
      title: document.querySelector('#lesson-title').textContent,
      index: document.querySelector('#lesson-kicker').textContent,
      progress: document.querySelector('#lesson-progress-text').textContent,
      complete: document.querySelector('#complete-lesson span').textContent,
      link: document.querySelector('#open-lesson-ide').href,
    };
  })()`);
  await screenshot('website-en-check.jpg');
  const englishZipResponse = await fetch('http://127.0.0.1:5190/downloads/vectra-ide-0.2.0-source.zip', { method: 'HEAD' });

  console.log(JSON.stringify({ home, installer, lesson: { ...lesson, link: `${lesson.link.slice(0, 95)}…` }, filter, ide, run, mobile, englishHome, englishLesson: { ...englishLesson, link: `${englishLesson.link.slice(0, 95)}…` }, zipStatus: zipResponse.status, englishZipStatus: englishZipResponse.status, runtimeErrors: errors }, null, 2));
  if (errors.length || run.errors.length || zipResponse.status !== 200 || englishZipResponse.status !== 200) process.exitCode = 1;
  if (installer.state !== 'done' || !installer.verify.includes('SHA256 校验通过') || installer.percent !== '100%') process.exitCode = 1;
  if (englishHome.lang !== 'en' || englishHome.switches !== 1 || englishHome.han.length || !englishHome.sourceHref?.startsWith('../downloads/') || !englishHome.installerHref?.startsWith('../downloads/') || !englishHome.mirrorHref?.startsWith('https://gh-proxy.org/')) process.exitCode = 1;
  if (englishLesson.progress !== '1 / 4 completed' || englishLesson.complete !== 'Marked as complete' || !englishLesson.link.includes('/ide/index.html#')) process.exitCode = 1;
} finally {
  try { ws?.close(); } catch { /* 忽略关闭异常。 */ }
  browser.kill();
}
