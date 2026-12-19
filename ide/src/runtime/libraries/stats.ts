// 数组与统计算法扩展库。
// 约定：arr_sum / arr_mean 等只读函数不会修改原数组；
// arr_sort / arr_reverse / arr_fill 为显式原地操作，会修改并返回同一个数组。
// 所有函数对 TypedArray、普通数组和越界/空数组均做了防御。

type AnyArray = ArrayLike<unknown>;

function lengthOf(value: unknown): number {
  if (ArrayBuffer.isView(value) || Array.isArray(value)) return (value as AnyArray).length;
  return 0;
}

function numberAt(value: unknown, index: number): number {
  const n = Number((value as AnyArray)[index]);
  return Number.isFinite(n) ? n : 0;
}

function toNumberArray(value: unknown): number[] {
  const length = lengthOf(value);
  const result = new Array<number>(length);
  for (let i = 0; i < length; i += 1) result[i] = numberAt(value, i);
  return result;
}

function sortInPlace(value: unknown, comparator: (a: number, b: number) => number): unknown {
  if (ArrayBuffer.isView(value)) {
    (value as unknown as { sort: (cmp?: (a: number, b: number) => number) => unknown }).sort(comparator);
  } else if (Array.isArray(value)) {
    (value as number[]).sort(comparator);
  }
  return value;
}

export const statsApi = {
  /** 元素总和；空数组返回 0。 */
  arr_sum(a: unknown): number {
    const n = lengthOf(a);
    let total = 0;
    for (let i = 0; i < n; i += 1) total += numberAt(a, i);
    return total;
  },

  /** 算术平均值；空数组返回 0。 */
  arr_mean(a: unknown): number {
    const n = lengthOf(a);
    if (n === 0) return 0;
    let total = 0;
    for (let i = 0; i < n; i += 1) total += numberAt(a, i);
    return total / n;
  },

  /** 中位数；内部复制后排序，不修改原数组。 */
  arr_median(a: unknown): number {
    const sorted = toNumberArray(a).sort((x, y) => x - y);
    const n = sorted.length;
    if (n === 0) return 0;
    const mid = n >> 1;
    if (n % 2 === 1) return sorted[mid];
    return (sorted[mid - 1] + sorted[mid]) / 2;
  },

  /** 总体方差（除以 n）；空数组返回 0。 */
  arr_variance(a: unknown): number {
    const n = lengthOf(a);
    if (n === 0) return 0;
    let mean = 0;
    for (let i = 0; i < n; i += 1) mean += numberAt(a, i);
    mean /= n;
    let acc = 0;
    for (let i = 0; i < n; i += 1) {
      const d = numberAt(a, i) - mean;
      acc += d * d;
    }
    return acc / n;
  },

  /** 总体标准差；空数组返回 0。 */
  arr_std(a: unknown): number {
    return Math.sqrt(statsApi.arr_variance(a));
  },

  /** 最小值；空数组返回 0。 */
  arr_min(a: unknown): number {
    const n = lengthOf(a);
    if (n === 0) return 0;
    let result = numberAt(a, 0);
    for (let i = 1; i < n; i += 1) result = Math.min(result, numberAt(a, i));
    return result;
  },

  /** 最大值；空数组返回 0。 */
  arr_max(a: unknown): number {
    const n = lengthOf(a);
    if (n === 0) return 0;
    let result = numberAt(a, 0);
    for (let i = 1; i < n; i += 1) result = Math.max(result, numberAt(a, i));
    return result;
  },

  /** 按数值升序原地排序（必须传入数值比较器，避免 TypedArray/数组按字典序），返回同一数组。 */
  arr_sort(a: unknown): unknown {
    return sortInPlace(a, (x, y) => x - y);
  },

  /** 把每个元素填充为 value，原地修改并返回同一数组。 */
  arr_fill(a: unknown, value: number): unknown {
    if (ArrayBuffer.isView(a)) {
      (a as unknown as { fill: (v: number) => unknown }).fill(Number(value));
    } else if (Array.isArray(a)) {
      (a as unknown[]).fill(value);
    }
    return a;
  },

  /** 返回 value 第一次出现的下标，不存在返回 -1。 */
  arr_index_of(a: unknown, value: number): number {
    const n = lengthOf(a);
    for (let i = 0; i < n; i += 1) {
      if (numberAt(a, i) === Number(value)) return i;
    }
    return -1;
  },

  /** 是否包含 value。 */
  arr_contains(a: unknown, value: number): boolean {
    return statsApi.arr_index_of(a, value) >= 0;
  },

  /** 原地反转元素顺序并返回同一数组。 */
  arr_reverse(a: unknown): unknown {
    if (ArrayBuffer.isView(a)) {
      (a as unknown as { reverse: () => unknown }).reverse();
    } else if (Array.isArray(a)) {
      (a as unknown[]).reverse();
    }
    return a;
  },

  /** 复制为同类型的新数组（TypedArray 使用 slice，普通数组浅拷贝）。 */
  arr_copy(a: unknown): unknown {
    if (ArrayBuffer.isView(a)) return (a as unknown as { slice: () => unknown }).slice();
    if (Array.isArray(a)) return (a as unknown[]).slice();
    return [];
  },

  /** 两个等长数值数组的点积；按较短长度计算，空数组返回 0。 */
  arr_dot(a: unknown, b: unknown): number {
    const n = Math.min(lengthOf(a), lengthOf(b));
    let total = 0;
    for (let i = 0; i < n; i += 1) total += numberAt(a, i) * numberAt(b, i);
    return total;
  },

  /** 计算前缀和，返回新的 Float64Array。 */
  arr_cumsum(a: unknown): Float64Array {
    const n = lengthOf(a);
    const result = new Float64Array(n);
    let acc = 0;
    for (let i = 0; i < n; i += 1) {
      acc += numberAt(a, i);
      result[i] = acc;
    }
    return result;
  },
};
