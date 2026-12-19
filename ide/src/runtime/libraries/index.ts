// 扩展纯计算库的统一出口，主要供语言自检脚本在 Node 中打包加载；
// Worker 运行时也可以按需直接引用各模块。
export { mathxApi, MathxRuntime } from './mathx';
export { statsApi } from './stats';
export { colorxApi } from './colorx';
