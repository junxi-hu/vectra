// 数学与噪声扩展库：纯计算实现，随机/噪声状态保存在运行时对象内。
// 每个 Worker 运行环境各自持有一个实例，停止并重新运行程序时状态自然重置。

/** 确定性 32 位 PRNG（mulberry32），同一 seed 永远得到同一序列。 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clampNumber = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

const lerpNumber = (a: number, b: number, t: number): number => a + (b - a) * t;

export class MathxRuntime {
  private rng: () => number = mulberry32(0x5eed1234);
  private spareGaussian: number | null = null;
  private perm: Uint8Array;

  constructor() {
    // 未显式播种时也使用固定排列表，保证噪声结果稳定可复现。
    this.perm = new Uint8Array(512);
    for (let i = 0; i < 512; i += 1) this.perm[i] = i & 255;
  }

  /** 重新播种确定性随机源，并重建噪声排列表。 */
  seed_rng(seed: number): void {
    const s = Number.isFinite(seed) ? Math.trunc(Number(seed)) : 1;
    this.rng = mulberry32(s);
    this.spareGaussian = null;
    const base = new Uint8Array(256);
    for (let i = 0; i < 256; i += 1) base[i] = i;
    // Fisher–Yates 洗牌，随机交换仍走确定性 PRNG。
    for (let i = 255; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = base[i];
      base[i] = base[j];
      base[j] = tmp;
    }
    for (let i = 0; i < 512; i += 1) this.perm[i] = base[i & 255];
  }

  /** 返回闭区间 [min, max] 内的确定性随机整数。 */
  rand_int(min: number, max: number): number {
    const lo = Math.trunc(Math.min(Number(min), Number(max)));
    const hi = Math.trunc(Math.max(Number(min), Number(max)));
    if (hi <= lo) return lo;
    return lo + Math.floor(this.rng() * (hi - lo + 1));
  }

  /** Box–Muller 高斯分布采样，默认标准正态（均值 0、标准差 1）。 */
  rand_norm(mean = 0, std = 1): number {
    let z: number;
    if (this.spareGaussian !== null) {
      z = this.spareGaussian;
      this.spareGaussian = null;
    } else {
      let u = 0;
      let v = 0;
      while (u === 0) u = this.rng();
      while (v === 0) v = this.rng();
      const magnitude = Math.sqrt(-2 * Math.log(u));
      z = magnitude * Math.cos(2 * Math.PI * v);
      this.spareGaussian = magnitude * Math.sin(2 * Math.PI * v);
    }
    return Number(mean) + z * Number(std);
  }

  private hash2(ix: number, iy: number): number {
    return this.perm[(this.perm[ix & 255] + iy) & 511] / 255;
  }

  /** 一维平滑值噪声，输出约为 [-1, 1]。 */
  noise1(x: number): number {
    const xi = Math.floor(x);
    const xf = x - xi;
    const u = fade(xf);
    const a = this.perm[xi & 255] / 255;
    const b = this.perm[(xi + 1) & 255] / 255;
    return lerpNumber(a, b, u) * 2 - 1;
  }

  /** 二维平滑值噪声，输出约为 [-1, 1]；相同坐标永远得到相同结果。 */
  noise2(x: number, y: number): number {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = fade(xf);
    const v = fade(yf);
    const aa = this.hash2(xi, yi);
    const ba = this.hash2(xi + 1, yi);
    const ab = this.hash2(xi, yi + 1);
    const bb = this.hash2(xi + 1, yi + 1);
    const top = lerpNumber(aa, ba, u);
    const bottom = lerpNumber(ab, bb, u);
    return lerpNumber(top, bottom, v) * 2 - 1;
  }

  /** 把数值从一个线性区间重映射到另一个线性区间。 */
  map_range(value: number, inMin: number, inMax: number, outMin: number, outMax: number): number {
    if (inMax === inMin) return outMin;
    const t = (Number(value) - inMin) / (inMax - inMin);
    return outMin + (outMax - outMin) * t;
  }

  /** Hermite 平滑插值：edge0 处为 0，edge1 处为 1，两端导数为 0。 */
  smoothstep(edge0: number, edge1: number, x: number): number {
    let t: number;
    if (edge0 === edge1) t = x < edge0 ? 0 : 1;
    else t = clampNumber((Number(x) - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  /** 帧率无关的指数阻尼，lambda 越大越快逼近目标。 */
  damp(current: number, target: number, lambda: number, dt: number): number {
    const alpha = 1 - Math.exp(-Math.max(0, Number(lambda)) * Math.max(0, Number(dt)));
    return lerpNumber(Number(current), Number(target), alpha);
  }

  to_degrees(radians: number): number {
    return Number(radians) * 180 / Math.PI;
  }

  to_radians(degrees: number): number {
    return Number(degrees) * Math.PI / 180;
  }
}

export const mathxApi = new MathxRuntime();
