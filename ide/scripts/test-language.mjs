import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundled = await build({
  entryPoints: ['src/language/compiler.ts'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  target: 'node20',
});
const source = bundled.outputFiles[0].text;
const { compileChi } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

function execute(code, { frames = 0 } = {}) {
  const compiled = compileChi(code);
  const errors = compiled.check.issues.filter((issue) => issue.severity === 'error');
  assert.deepEqual(errors, [], `静态检查错误：${errors.map((e) => e.message).join('; ')}\n${code}`);
  const output = [];
  let frameCalls = 0;
  const host = {
    print: (...args) => output.push(args.join(' ')),
    time: () => 1.25,
    frame: async () => { frameCalls++; return 0.016; },
    sleep: async () => undefined,
    exit: () => { throw new Error('exit'); },
    assert: (condition, message = '断言失败') => { if (!condition) throw new Error(message); },
    rand: (a = 0, b = 1) => a + (b - a) * 0.5,
    clamp: (x, a, b) => Math.max(a, Math.min(b, x)),
    lerp: (a, b, t) => a + (b - a) * t,
    int: (x) => Math.trunc(Number(x)),
    float: (x) => Number(x),
    string: (x) => String(x),
    len: (x) => x.length,
    array: (n, initial = 0, kind = 'float') => {
      const A = kind === 'int' ? Int32Array : Float64Array;
      const value = new A(n);
      if (initial) value.fill(initial);
      return value;
    },
    arrayFrom: (items, kind = 'float') => kind === 'int' ? Int32Array.from(items) : Float64Array.from(items),
    input: { key_down: () => false, key_pressed: () => false, mouse_x: () => 0, mouse_y: () => 0, mouse_down: () => false },
    draw: new Proxy({ screen_width: () => 0, screen_height: () => 0 }, { get: (target, key) => key in target ? target[key] : () => undefined }),
    audio: new Proxy({}, { get: () => () => undefined }),
    three: new Proxy({}, { get: () => () => 1 }),
    missing: (name) => { throw new Error(`missing ${name}`); },
  };
  const factory = new Function('__hostArguments', `"use strict";\n${compiled.code}`);
  const api = factory(host, {});
  return {
    output,
    run: async () => {
      await api.run();
      if (api.main) await api.main();
      return { output, frameCalls };
    },
    compiled,
    get frameCalls() { return frameCalls; },
  };
}

const math = execute(`
const N = 8;
let globalSum = 0;
fn twice(x: float) -> float { return x * 2.0; }
fn main() {
  let values: int[] = array(N);
  for (let i = 0; i < N; i = i + 1) { values[i] = i * i; }
  let total = 0;
  for (let j = 0; j < len(values); j = j + 1) { total += values[j]; }
  assert(total == 140, "sum should be 140");
  globalSum = total;
  let label = total > 100 ? "big" : "small";
  print(twice(3.5), globalSum, label, PI > 3.0);
}
`);
let result = await math.run();
assert.equal(result.output[0], '7 140 big true');

const asyncTest = execute(`
fn waitOne() { let dt = frame(); return dt; }
fn waitTwo() { let value = waitOne(); return value; }
fn main() {
  let a = waitTwo();
  let b = waitTwo();
  print(a + b);
}
`);
result = await asyncTest.run();
assert.equal(result.output[0], '0.032');
assert.equal(asyncTest.frameCalls, 2);

const syntax = execute(`
import draw;
import input;
fn main() {
  let x = 0;
  while (x < 3) {
    if (key_down("a")) { x = x + 1; } else { x += 1; }
  }
  for (;;) { break; }
  print(clamp(12, 0, 10), lerp(0, 10, 0.5), screen_width());
}
`);
result = await syntax.run();
assert.equal(result.output[0], '10 5 0');

const invalid = compileChi(`
fn main() {
  let x = missing_name;
  circle(x);
}
`);
assert.ok(invalid.check.issues.some((issue) => issue.message.includes('未定义')));

const syntaxInvalid = (() => {
  try { compileChi(`fn main() { print("unfinished");`); return false; }
  catch { return true; }
})();
assert.ok(syntaxInvalid, '未闭合代码块应抛出语法错误');

const wrongArgs = compileChi(`import draw; fn main() { rect(1, 2); }`);
assert.ok(wrongArgs.check.issues.some((issue) => issue.message.includes('参数不足')));

const unknownLibrary = compileChi(`import network; fn main() {}`);
assert.ok(unknownLibrary.check.issues.some((issue) => issue.message.includes('未知库')));

const starterSource = 'fn main() {\n  print("Vectra ready");\n}\n';
const starter = compileChi(starterSource);
assert.deepEqual(starter.check.issues.filter((issue) => issue.severity === 'error'), []);
assert.doesNotThrow(() => new Function('__hostArguments', `"use strict";\n${starter.code}`));
const starterResult = await execute(starterSource).run();
assert.deepEqual(starterResult.output, ['Vectra ready']);

console.log('Vectra 语言自检通过：算术、全局变量、函数、for/while、TypedArray、异步传播、库检查、语法诊断与空白启动程序。');
