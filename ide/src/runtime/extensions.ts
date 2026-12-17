/**
 * 运行时扩展接口。
 *
 * 纯计算、网络、存储等不需要 DOM 的库可在 Worker 中注册：
 * 1. 在 LibraryManifest 中声明同名函数；
 * 2. 调用 registerRuntimeProvider(id, factory)；
 * 3. 编译器会把调用生成为 __host.<id>.<fn>(...)。
 *
 * Canvas / WebGL / Audio 等主线程能力应通过按帧批量命令接入，
 * 避免在 Worker 中直接访问 DOM。
 */
export type ChiRuntimeValue = number | string | boolean | null | undefined | ArrayLike<number>;
export type ChiRuntimeFunction = (...args: ChiRuntimeValue[]) => unknown;
export type ChiRuntimeApi = Record<string, ChiRuntimeFunction>;

export interface RuntimeProviderContext {
  libraryId: string;
  now: () => number;
  print: (...values: unknown[]) => void;
}

export type RuntimeProviderFactory = (context: RuntimeProviderContext) => ChiRuntimeApi;

const providers = new Map<string, RuntimeProviderFactory>();

export function registerRuntimeProvider(libraryId: string, factory: RuntimeProviderFactory): () => void {
  if (providers.has(libraryId)) throw new Error(`运行时提供者已注册：${libraryId}`);
  providers.set(libraryId, factory);
  return () => {
    if (providers.get(libraryId) === factory) providers.delete(libraryId);
  };
}

export function createRuntimeApis(context: Omit<RuntimeProviderContext, 'libraryId'>): ChiRuntimeApi {
  const apis: ChiRuntimeApi = {};
  for (const [id, factory] of providers) {
    apis[id] = factory({ ...context, libraryId: id }) as unknown as ChiRuntimeFunction;
  }
  return apis;
}
