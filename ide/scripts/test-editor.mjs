import { spawn } from 'node:child_process';
import path from 'node:path';

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 9341;
const profile = path.join(process.env.TEMP, `vectra-editor-${Date.now()}`);
const browser = spawn(edge, [
  '--headless=new', '--no-sandbox', '--disable-gpu',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--window-size=1440,900', 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let ws;
let id = 0;
const pending = new Map();

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = pages.find((item) => item.type === 'page');
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
        ws.onmessage = (event) => {
          const msg = JSON.parse(event.data);
          if (msg.id && pending.has(msg.id)) {
            const { resolve, reject } = pending.get(msg.id);
            pending.delete(msg.id);
            msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
          }
        };
        return;
      }
    } catch { /* 等待浏览器。 */ }
    await sleep(250);
  }
  throw new Error('无法连接浏览器');
}

function send(method, params = {}) {
  const callId = ++id;
  return new Promise((resolve, reject) => {
    pending.set(callId, { resolve, reject });
    ws.send(JSON.stringify({ id: callId, method, params }));
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function key(keyName, code, windowsVirtualKeyCode, text) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode, text });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode });
}

try {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:5188/' });
  await sleep(1800);
  await evaluate(`document.querySelector('.cm-content').focus(); window.__vectra.stop(); true`);
  await evaluate(`(() => { const view = window.__vectra.editor; if (!view) return false; view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: 'fn main() {\\n  let x: int[] = array(2);\\n}\\n' }, selection: { anchor: 18 } }); return true; })()`);
  await sleep(300);

  // 在文档末尾另起一行输入成对字符。
  await key('End', 'End', 35);
  await key('Enter', 'Enter', 13, '\r');
  for (const ch of ['(', '[', '{', '"', "'"]) {
    await send('Input.insertText', { text: ch });
  }
  const pairs = await evaluate(`window.__vectra.getSource()`);
  const selection = await evaluate(`(() => { const view = window.__vectra.editor; return { from: view.state.selection.main.from, text: view.state.doc.toString() }; })()`);

  const colors = await evaluate(`(() => {
    const query = (cls) => { const node = document.querySelector('.' + cls); return node ? getComputedStyle(node).color : null; };
    return {
      keyword: query('tok-keyword'), fn: query('tok-function'), type: query('tok-type'),
      number: query('tok-number'), string: query('tok-string'), bracket: query('tok-bracket'),
      selection: document.querySelector('.cm-selectionBackground') ? getComputedStyle(document.querySelector('.cm-selectionBackground')).backgroundColor : null,
      matching: !!document.querySelector('.cm-matchingBracket')
    };
  })()`);

  // 选中一行，读取选区与相同词高亮数量。
  const selected = await evaluate(`(() => {
    const view = window.__vectra.editor;
    const line = view.state.doc.line(2);
    view.dispatch({ selection: { anchor: line.from, head: line.to } });
    view.focus();
    return { selected: view.state.doc.sliceString(line.from, line.to) };
  })()`);
  await sleep(250);
  const selectionUi = await evaluate(`({ selectionMatches: document.querySelectorAll('.cm-selectionMatch').length, selectionBackground: getComputedStyle(document.querySelector('.cm-selectionBackground')).backgroundColor })`);

  console.log(JSON.stringify({ pairs, selection, colors, selected, selectionUi }, null, 2));
  if (!pairs.includes('([{\"\'')) throw new Error('自动配对未插入');
  if (!colors.keyword || !colors.fn || !colors.type || !colors.number) throw new Error('彩色高亮缺失');
} finally {
  try { ws?.close(); } catch { /* 忽略。 */ }
  browser.kill();
}
