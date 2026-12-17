const port = process.env.CDP_PORT || '9333';
const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = pages.find((item) => item.type === 'page');
if (!page) throw new Error('未找到应用页面');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let id = 0;
const pending = new Map();
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
  }
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const callId = ++id;
  pending.set(callId, { resolve, reject });
  ws.send(JSON.stringify({ id: callId, method, params }));
});
const evaluate = async (expression) => {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
};
await new Promise((resolve) => setTimeout(resolve, 1500));
const result = await evaluate(`({
  title: document.title,
  ide: !!document.querySelector('.ide'),
  editor: !!document.querySelector('.cm-editor'),
  desktop: !!window.vectraDesktop?.isDesktop,
  source: window.__vectra?.getSource(),
  brand: document.querySelector('.brand-name')?.textContent
})`);
console.log(JSON.stringify(result, null, 2));
if (!result.ide || !result.editor || !result.desktop) process.exitCode = 1;
ws.close();
