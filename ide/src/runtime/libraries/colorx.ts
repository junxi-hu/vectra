// 颜色扩展库：统一使用 0xRRGGBB 整数（本版本不包含 alpha 通道），
// 与 draw 库既有颜色格式完全一致，可直接传给所有绘图函数。

const clampByte = (value: number): number => Math.max(0, Math.min(255, Math.round(Number(value) || 0)));
const clamp01 = (value: number): number => Math.max(0, Math.min(1, Number(value) || 0));

function packColor(r: number, g: number, b: number): number {
  return ((clampByte(r) << 16) | (clampByte(g) << 8) | clampByte(b)) >>> 0;
}

/** HSL（h: 0~360 度，s/l: 0~1）转 0xRRGGBB。 */
function hslToRgb(h: number, s: number, l: number): number {
  const hue = ((Number(h) % 360) + 360) % 360 / 360;
  const sat = clamp01(s);
  const light = clamp01(l);
  if (sat === 0) {
    const gray = clampByte(light * 255);
    return packColor(gray, gray, gray);
  }
  const q = light < 0.5 ? light * (1 + sat) : light + sat - light * sat;
  const p = 2 * light - q;
  const hue2rgb = (t: number): number => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return packColor(hue2rgb(hue + 1 / 3) * 255, hue2rgb(hue) * 255, hue2rgb(hue - 1 / 3) * 255);
}

export const colorxApi = {
  /** 由 0~255 的红、绿、蓝通道组合颜色，超出范围会被截断。 */
  color_rgb(r: number, g: number, b: number): number {
    return packColor(r, g, b);
  },

  /** 由 HSL 生成颜色：h 为 0~360 色相，s、l 为 0~1 的饱和度与亮度。 */
  color_hsl(h: number, s: number, l: number): number {
    return hslToRgb(h, s, l);
  },

  /** 在两种颜色之间做线性插值，t=0 返回 c1，t=1 返回 c2。 */
  color_mix(c1: number, c2: number, t: number): number {
    const k = clamp01(t);
    const a = Number(c1) >>> 0;
    const b = Number(c2) >>> 0;
    const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k;
    const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k;
    const bl = (a & 255) + ((b & 255) - (a & 255)) * k;
    return packColor(r, g, bl);
  },

  /** 向白色混合 amount（0~1），amount 越大颜色越亮。 */
  color_lighten(c: number, amount: number): number {
    return colorxApi.color_mix(Number(c) >>> 0, 0xffffff, clamp01(amount));
  },

  /** 向黑色混合 amount（0~1），amount 越大颜色越暗。 */
  color_darken(c: number, amount: number): number {
    return colorxApi.color_mix(Number(c) >>> 0, 0x000000, clamp01(amount));
  },

  /** 取出红色通道（0~255）。 */
  color_red(c: number): number {
    return (Number(c) >>> 16) & 255;
  },

  /** 取出绿色通道（0~255）。 */
  color_green(c: number): number {
    return (Number(c) >>> 8) & 255;
  },

  /** 取出蓝色通道（0~255）。 */
  color_blue(c: number): number {
    return Number(c) & 255;
  },
};
