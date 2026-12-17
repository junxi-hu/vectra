export type ChiType =
  | 'void'
  | 'any'
  | 'float'
  | 'int'
  | 'bool'
  | 'string'
  | 'float[]'
  | 'int[]';

export interface ParamDef {
  name: string;
  type: ChiType;
  optional?: boolean;
  description?: string;
}

export interface FunctionDef {
  name: string;
  returns: ChiType;
  params: ParamDef[];
  description: string;
  async?: boolean;
  variadic?: boolean;
  /** 可直接映射到高性能 JavaScript 数学函数。 */
  inline?: string;
}

export interface LibraryManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  color: string;
  functions: FunctionDef[];
}

const p = (name: string, type: ChiType = 'float', description = ''): ParamDef => ({
  name,
  type,
  description,
});

export const CORE_LIBRARY: LibraryManifest = {
  id: 'core',
  name: '核心运行时',
  version: '1.0',
  description: '数学、时间、数组、日志与帧同步。所有程序自动可用。',
  color: '#83c9ad',
  functions: [
    { name: 'print', returns: 'void', params: [p('value', 'any', '要输出的值'), p('rest', 'any', '继续输出更多值')], variadic: true, description: '向控制台输出一个或多个值，以空格分隔。' },
    { name: 'time', returns: 'float', params: [], description: '高精度运行时间，单位为秒。' },
    { name: 'random', returns: 'float', params: [], description: '返回 [0, 1) 区间的伪随机数。', inline: 'Math.random' },
    { name: 'rand', returns: 'float', params: [p('min'), p('max')], description: '返回指定区间内的随机浮点数。' },
    { name: 'clamp', returns: 'float', params: [p('value'), p('min'), p('max')], description: '把数值限制在最小值与最大值之间。' },
    { name: 'lerp', returns: 'float', params: [p('a'), p('b'), p('t')], description: '线性插值 a + (b - a) * t。' },
    { name: 'sin', returns: 'float', params: [p('x')], description: '正弦。', inline: 'Math.sin' },
    { name: 'cos', returns: 'float', params: [p('x')], description: '余弦。', inline: 'Math.cos' },
    { name: 'tan', returns: 'float', params: [p('x')], description: '正切。', inline: 'Math.tan' },
    { name: 'asin', returns: 'float', params: [p('x')], description: '反正弦。', inline: 'Math.asin' },
    { name: 'acos', returns: 'float', params: [p('x')], description: '反余弦。', inline: 'Math.acos' },
    { name: 'atan', returns: 'float', params: [p('x')], description: '反正切。', inline: 'Math.atan' },
    { name: 'atan2', returns: 'float', params: [p('y'), p('x')], description: '由 y/x 求方位角。', inline: 'Math.atan2' },
    { name: 'sqrt', returns: 'float', params: [p('x')], description: '平方根。', inline: 'Math.sqrt' },
    { name: 'abs', returns: 'float', params: [p('x')], description: '绝对值。', inline: 'Math.abs' },
    { name: 'floor', returns: 'int', params: [p('x')], description: '向下取整。', inline: 'Math.floor' },
    { name: 'ceil', returns: 'int', params: [p('x')], description: '向上取整。', inline: 'Math.ceil' },
    { name: 'round', returns: 'int', params: [p('x')], description: '四舍五入为整数。', inline: 'Math.round' },
    { name: 'pow', returns: 'float', params: [p('x'), p('y')], description: '幂运算。', inline: 'Math.pow' },
    { name: 'exp', returns: 'float', params: [p('x')], description: '自然指数。', inline: 'Math.exp' },
    { name: 'log', returns: 'float', params: [p('x')], description: '自然对数。', inline: 'Math.log' },
    { name: 'min', returns: 'float', params: [p('a'), p('b')], description: '较小值。', inline: 'Math.min' },
    { name: 'max', returns: 'float', params: [p('a'), p('b')], description: '较大值。', inline: 'Math.max' },
    { name: 'len', returns: 'int', params: [p('value', 'any')], description: '返回数组长度。' },
    { name: 'int', returns: 'int', params: [p('value', 'any')], description: '截断小数或转换为整数。' },
    { name: 'float', returns: 'float', params: [p('value', 'any')], description: '转换为浮点数。' },
    { name: 'string', returns: 'string', params: [p('value', 'any')], description: '转换为字符串。' },
    { name: 'array', returns: 'any', params: [{ ...p('size', 'int'), }, { ...p('init', 'any', '初始值，默认 0'), optional: true }], description: '创建连续内存数值数组；由变量类型决定 Float64Array 或 Int32Array。' },
    { name: 'frame', returns: 'float', params: [], description: '呈现画面、处理消息并等待下一帧，返回距上一帧的秒数。', async: true },
    { name: 'sleep', returns: 'void', params: [p('ms', 'int')], description: '异步休眠指定毫秒，不阻塞编辑器。', async: true },
    { name: 'exit', returns: 'void', params: [], description: '结束当前程序。' },
    { name: 'assert', returns: 'void', params: [p('condition', 'bool'), { ...p('message', 'string', '断言失败信息'), optional: true }], description: '条件为假时抛出运行时错误。' },
  ],
};

export const DRAW_LIBRARY: LibraryManifest = {
  id: 'draw',
  name: 'Draw 2D',
  version: '1.0',
  description: '轻量即时模式二维绘图。颜色使用 0xRRGGBB。',
  color: '#79aecb',
  functions: [
    { name: 'clear', returns: 'void', params: [p('color', 'int')], description: '用纯色清空画布。' },
    { name: 'rect', returns: 'void', params: [p('x'), p('y'), p('w'), p('h'), p('color', 'int')], description: '绘制填充矩形。' },
    { name: 'circle', returns: 'void', params: [p('x'), p('y'), p('radius'), p('color', 'int')], description: '绘制填充圆。' },
    { name: 'line', returns: 'void', params: [p('x1'), p('y1'), p('x2'), p('y2'), p('width'), p('color', 'int')], description: '绘制线段。' },
    { name: 'text', returns: 'void', params: [p('value', 'string'), p('x'), p('y'), p('size'), p('color', 'int')], description: '绘制等宽文本，y 为基线位置。' },
    { name: 'screen_width', returns: 'float', params: [], description: '画布宽度（CSS 像素）。' },
    { name: 'screen_height', returns: 'float', params: [], description: '画布高度（CSS 像素）。' },
  ],
};

export const AUDIO_LIBRARY: LibraryManifest = {
  id: 'audio',
  name: 'Audio 合成',
  version: '1.0',
  description: '低延迟振荡器与音效合成，音频在主线程输出。',
  color: '#ac96cb',
  functions: [
    { name: 'tone', returns: 'void', params: [p('frequency'), p('duration'), { ...p('volume', 'float', '0~1，默认 0.08'), optional: true }, { ...p('wave', 'string', 'sine / square / triangle / sawtooth'), optional: true }], description: '播放一个合成音符。' },
    { name: 'audio_volume', returns: 'void', params: [p('volume')], description: '设置主音量（0~1）。' },
    { name: 'audio_stop', returns: 'void', params: [], description: '停止当前全部合成声音。' },
  ],
};

export const THREE_LIBRARY: LibraryManifest = {
  id: 'three',
  name: 'Three 3D',
  version: '1.0',
  description: 'WebGL 3D 场景，使用整数句柄操作网格，避免每帧创建对象。',
  color: '#c8ad78',
  functions: [
    { name: 'd3_init', returns: 'void', params: [], description: '初始化 3D 视口、灯光与相机；首次调用其他 d3 函数时也会自动初始化。' },
    { name: 'd3_background', returns: 'void', params: [p('color', 'int')], description: '设置场景背景色。' },
    { name: 'd3_camera', returns: 'void', params: [p('x'), p('y'), p('z'), p('targetX'), p('targetY'), p('targetZ')], description: '设置透视相机位置与观察目标。' },
    { name: 'd3_light', returns: 'void', params: [p('x'), p('y'), p('z'), { ...p('intensity', 'float', '默认 2.2'), optional: true }], description: '设置平行光位置与强度。' },
    { name: 'd3_box', returns: 'int', params: [p('x'), p('y'), p('z'), p('sx'), p('sy'), p('sz'), p('color', 'int')], description: '创建立方体并返回网格句柄。' },
    { name: 'd3_sphere', returns: 'int', params: [p('x'), p('y'), p('z'), p('radius'), p('color', 'int')], description: '创建球体并返回网格句柄。' },
    { name: 'd3_set_position', returns: 'void', params: [p('id', 'int'), p('x'), p('y'), p('z')], description: '设置网格位置。' },
    { name: 'd3_set_rotation', returns: 'void', params: [p('id', 'int'), p('x'), p('y'), p('z')], description: '设置网格欧拉角（弧度）。' },
    { name: 'd3_set_scale', returns: 'void', params: [p('id', 'int'), p('x'), p('y'), p('z')], description: '设置网格缩放。' },
    { name: 'd3_remove', returns: 'void', params: [p('id', 'int')], description: '从场景移除并释放网格句柄。' },
    { name: 'd3_render', returns: 'void', params: [], description: '渲染当前 3D 场景。' },
  ],
};

export const INPUT_LIBRARY: LibraryManifest = {
  id: 'input',
  name: 'Input 输入',
  version: '1.0',
  description: '键盘、指针与鼠标按键。键盘使用 W、A、Space 等按键名。',
  color: '#ce947b',
  functions: [
    { name: 'key_down', returns: 'bool', params: [p('key', 'string')], description: '按键当前是否按住。' },
    { name: 'key_pressed', returns: 'bool', params: [p('key', 'string')], description: '按键在本帧是否刚按下。' },
    { name: 'mouse_x', returns: 'float', params: [], description: '指针在预览画布中的 X 坐标。' },
    { name: 'mouse_y', returns: 'float', params: [], description: '指针在预览画布中的 Y 坐标。' },
    { name: 'mouse_down', returns: 'bool', params: [{ ...p('button', 'int', '0=左键，2=右键'), optional: true }], description: '鼠标键是否按住，默认左键。' },
  ],
};

export const LIBRARIES: LibraryManifest[] = [
  CORE_LIBRARY,
  DRAW_LIBRARY,
  AUDIO_LIBRARY,
  THREE_LIBRARY,
  INPUT_LIBRARY,
];

export const LIBRARY_MAP = new Map(LIBRARIES.map((lib) => [lib.id, lib]));

/**
 * 注册扩展库的唯一入口。清单会自动驱动静态检查、补全、悬停文档和库面板。
 * 内置库不允许覆盖；注销函数可用于热重载或插件卸载。
 */
export function registerLibrary(manifest: LibraryManifest): () => void {
  if (!/^[a-z][a-z0-9_]*$/.test(manifest.id)) {
    throw new Error(`库 id 必须使用小写字母、数字和下划线，并以字母开头：${manifest.id}`);
  }
  if (LIBRARY_MAP.has(manifest.id)) throw new Error(`库已存在：${manifest.id}`);
  const names = new Set<string>();
  for (const fn of manifest.functions) {
    if (names.has(fn.name)) throw new Error(`库 ${manifest.id} 中函数重复：${fn.name}`);
    names.add(fn.name);
  }
  LIBRARIES.push(manifest);
  LIBRARY_MAP.set(manifest.id, manifest);
  return () => {
    const index = LIBRARIES.indexOf(manifest);
    if (index >= 0) LIBRARIES.splice(index, 1);
    if (LIBRARY_MAP.get(manifest.id) === manifest) LIBRARY_MAP.delete(manifest.id);
  };
}

export const BUILTIN_CONSTANTS: Record<string, { type: ChiType; js: string; description: string }> = {
  PI: { type: 'float', js: 'Math.PI', description: '圆周率 π。' },
  TAU: { type: 'float', js: '(Math.PI * 2)', description: '一周角 2π。' },
  E: { type: 'float', js: 'Math.E', description: '自然常数 e。' },
};

export function getAllFunctions(imports: Set<string>): Map<string, FunctionDef & { library: string }> {
  const result = new Map<string, FunctionDef & { library: string }>();
  for (const lib of LIBRARIES) {
    if (lib.id !== 'core' && !imports.has(lib.id)) continue;
    for (const fn of lib.functions) {
      result.set(fn.name, { ...fn, library: lib.id });
    }
  }
  return result;
}
