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

// 纯计算扩展库（mathx / stats / colorx）与 Worker 共用同一份 TypeScript 实现。
const libraryBundle = await build({
  entryPoints: ['src/runtime/libraries/index.ts'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  target: 'node20',
});
const librarySource = libraryBundle.outputFiles[0].text;
const { mathxApi, statsApi, colorxApi } = await import(`data:text/javascript;base64,${Buffer.from(librarySource).toString('base64')}`);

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
    mathx: mathxApi,
    stats: statsApi,
    colorx: colorxApi,
    ui: {
      ui_button: () => false,
      ui_slider: (_id, _label, _x, _y, _width, min, _max, initial) => (initial === undefined ? min : initial),
      ui_checkbox: (_id, _label, _x, _y, initial = false) => initial,
    },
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

// MathX：确定性随机可复现、噪声有界且稳定、插值/角度公式正确。
const mathxTest = execute(`
import mathx;
fn main() {
  seed_rng(42);
  let a1 = rand_int(0, 1000);
  let a2 = rand_int(0, 1000);
  seed_rng(42);
  let b1 = rand_int(0, 1000);
  let b2 = rand_int(0, 1000);
  assert(a1 == b1, "seeded sequence 1 repeats");
  assert(a2 == b2, "seeded sequence 2 repeats");
  assert(a1 >= 0, "rand_int lower bound");
  assert(a1 <= 1000, "rand_int upper bound");
  let g = rand_norm(0.0, 1.0);
  assert(g == g, "gaussian is finite");
  let n1 = noise2(1.5, 2.5);
  let n2 = noise2(1.5, 2.5);
  assert(n1 == n2, "noise deterministic");
  assert(n1 >= -1.0, "noise lower bound");
  assert(n1 <= 1.0, "noise upper bound");
  assert(noise1(3.2) >= -1.0, "noise1 lower bound");
  assert(noise1(3.2) <= 1.0, "noise1 upper bound");
  assert(map_range(5.0, 0.0, 10.0, 0.0, 100.0) == 50.0, "map_range");
  assert(smoothstep(0.0, 1.0, 0.5) == 0.5, "smoothstep midpoint");
  assert(abs(to_degrees(PI) - 180.0) < 0.0001, "to_degrees(PI)");
  assert(abs(to_radians(180.0) - PI) < 0.0001, "to_radians(180)");
  let d = damp(0.0, 10.0, 100000.0, 0.016);
  assert(d > 9.9, "damp converges quickly");
  print("mathx ok", a1, n1);
}
`);
result = await mathxTest.run();
assert.equal(result.output[0].startsWith('mathx ok'), true);

// Stats：聚合、中位数、方差、排序/反转/复制、点积与前缀和。
const statsTest = execute(`
import stats;
fn main() {
  let a: float[] = array(5);
  for (let i = 0; i < 5; i = i + 1) { a[i] = float(i + 1); }
  assert(arr_sum(a) == 15.0, "arr_sum");
  assert(arr_mean(a) == 3.0, "arr_mean");
  assert(arr_median(a) == 3.0, "arr_median odd");
  assert(arr_variance(a) == 2.0, "arr_variance");
  assert(arr_std(a) > 1.4, "arr_std lower");
  assert(arr_std(a) < 1.5, "arr_std upper");
  assert(arr_min(a) == 1.0, "arr_min");
  assert(arr_max(a) == 5.0, "arr_max");
  assert(arr_contains(a, 3.0), "arr_contains");
  assert(arr_index_of(a, 4.0) == 3, "arr_index_of");
  assert(arr_index_of(a, 99.0) == -1, "arr_index_of missing");
  assert(arr_dot(a, a) == 55.0, "arr_dot");
  let c = arr_cumsum(a);
  assert(c[0] == 1.0, "cumsum first");
  assert(c[4] == 15.0, "cumsum last");
  let b = arr_copy(a);
  arr_reverse(b);
  assert(b[0] == 5.0, "arr_reverse");
  arr_sort(b);
  assert(b[0] == 1.0, "arr_sort first");
  assert(b[4] == 5.0, "arr_sort last");
  let m: float[] = array(4);
  m[0] = 4.0; m[1] = 1.0; m[2] = 3.0; m[3] = 2.0;
  assert(arr_median(m) == 2.5, "arr_median even");
  print("stats ok");
}
`);
result = await statsTest.run();
assert.deepEqual(result.output, ['stats ok']);

// ColorX：打包/拆包、HSL、混合与明暗。
const colorxTest = execute(`
import colorx;
fn main() {
  let red = color_rgb(255, 0, 0);
  assert(red == 16711680, "color_rgb red");
  assert(color_red(red) == 255, "color_red");
  assert(color_green(red) == 0, "color_green");
  assert(color_blue(red) == 0, "color_blue");
  assert(color_mix(0x000000, 0xffffff, 0.5) == 8421504, "color_mix mid gray");
  assert(color_hsl(0.0, 1.0, 0.5) == 16711680, "color_hsl red");
  assert(color_red(color_lighten(0x000000, 1.0)) == 255, "color_lighten");
  assert(color_blue(color_darken(0xffffff, 1.0)) == 0, "color_darken");
  print("colorx ok");
}
`);
result = await colorxTest.run();
assert.deepEqual(result.output, ['colorx ok']);

// Draw 新图元与 UI 即时控件：静态签名、代码生成与宿主默认值都应正常。
const drawUiTest = execute(`
import draw;
import ui;
fn main() {
  clear(0x0b1118);
  ellipse(10.0, 10.0, 5.0, 3.0, 0xff0000);
  round_rect(20.0, 20.0, 12.0, 10.0, 3.0, 0x00ff00);
  triangle(0.0, 0.0, 10.0, 0.0, 5.0, 10.0, 0x0000ff);
  arc(50.0, 50.0, 10.0, 0.0, 3.14, 2.0, 0xffffff);
  let pts: float[] = array(6);
  pts[0] = 0.0; pts[1] = 0.0; pts[2] = 10.0; pts[3] = 0.0; pts[4] = 5.0; pts[5] = 10.0;
  polygon(pts, 0xffff00);
  let clicked = ui_button("ok", "OK", 20.0, 20.0);
  let volume = ui_slider("vol", "Volume", 20.0, 60.0, 220.0, 0.0, 100.0, 40.0);
  let muted = ui_checkbox("mute", "Mute", 20.0, 100.0, true);
  assert(clicked == false, "button edge defaults false");
  assert(volume == 40.0, "slider initial value");
  assert(muted == true, "checkbox initial value");
  print("draw-ui ok");
}
`);
result = await drawUiTest.run();
assert.deepEqual(result.output, ['draw-ui ok']);

// 四个新库都必须被清单识别并能通过静态检查。
for (const libraryId of ['mathx', 'stats', 'colorx', 'ui']) {
  const checked = compileChi(`import ${libraryId};\nfn main() {}\n`);
  assert.deepEqual(checked.check.issues.filter((issue) => issue.severity === 'error'), [], `${libraryId} 应无静态错误`);
}

console.log('Vectra 语言自检通过：算术、全局变量、函数、for/while、TypedArray、异步传播、库检查、语法诊断、mathx/stats/colorx 扩展库、Draw 新图元与 UI 控件。');
