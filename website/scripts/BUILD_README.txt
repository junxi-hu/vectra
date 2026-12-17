Vectra IDE 0.2.0 源码开发包
============================

启动方式
--------
1. 安装 Node.js 20 或更高版本。
2. 解压本压缩包。
3. Windows 可双击“启动Vectra.cmd”，首次启动会自动安装依赖。
   也可以在当前目录执行：
       npm install
       npm run dev
4. 打开终端显示的 http://127.0.0.1:5188/

开发与验证
----------
npm run check          TypeScript 严格检查
npm run test:language  语言核心自检
npm run build          生成 dist 静态构建
npm run preview        预览生产构建

源文件
------
新文件使用 .vct 扩展名；旧的 .chi 文件仍可导入。
默认入口为 main.vct，只包含一句 Vectra ready 输出。
内置示例项目已移除；可在官网教程中打开课程代码。

性能说明
--------
当前后端为 JavaScript 代码生成 + V8 JIT + TypedArray。
原生 AOT、SIMD 与并行计算仍在路线图中。
Windows 桌面安装包可从官网或 GitHub Releases 下载；桌面版源码位于完整仓库的 desktop 目录。
本源码包按 MIT 许可证发布，完整仓库根目录另有 LICENSE 文件。

目录
----
src/language   词法、语法、检查、代码生成与库清单
src/runtime    Worker、绘图、声音、3D 与输入
src/ide        编辑器与工作台
scripts        语言自检测试

Vectra Project · 2026-12-16
