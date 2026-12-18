<div align="center">

<img src="website/assets/vectra-icon.png" alt="Vectra 标志" width="88" />

# Vectra

### 让代码直接驱动画面

**Vectra** 是一门面向实时图形与计算的过程式语言，也是一个轻量集成开发环境（IDE）。
用连续类型化数组处理数值，用内置的 2D 绘图、WebGL 3D 与合成音频把结果实时呈现——
可在浏览器中直接运行，也可安装 Windows 桌面版，或从完整源码启动。

**A procedural language and lightweight IDE for real-time graphics, simulation and creative coding.**
Built with CodeMirror 6, a Worker-isolated runtime, TypedArray memory and V8 JIT code generation.

[![Release v0.2.0](https://img.shields.io/badge/release-v0.2.0-2ea44f)](https://github.com/junxi-hu/vectra/releases/tag/v0.2.0)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Desktop](https://img.shields.io/badge/desktop-Windows%20x64-0078d4)](https://github.com/junxi-hu/vectra/releases/tag/v0.2.0)
[![Web IDE](https://img.shields.io/badge/web%20IDE-open-2ea44f)](https://junxi-hu.github.io/vectra/ide/)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933)](https://nodejs.org/)

[官方网站](https://junxi-hu.github.io/vectra/) ·
[中文首页](https://junxi-hu.github.io/vectra/) ·
[English](https://junxi-hu.github.io/vectra/en/) ·
[网页版 IDE](https://junxi-hu.github.io/vectra/ide/) ·
[下载 Windows 安装包](#下载与校验)

**简体中文** · [English](#english)

</div>

<a id="chinese"></a>

[![Vectra 官方网站首页 — 让代码直接驱动画面](website/assets/preview-home.jpg)](https://junxi-hu.github.io/vectra/)

> 上图为 Vectra 中英双语官方网站首页，右侧是由 Vectra 实时驱动的向量场演示（Canvas 2D，Worker 隔离运行）。

---

## 目录

- [这是什么](#这是什么)
- [特性](#特性)
- [快速开始](#快速开始)
- [第一个程序](#第一个程序)
- [下载与校验](#下载与校验)
- [仓库结构](#仓库结构)
- [技术栈](#技术栈)
- [路线图与已知限制](#路线图与已知限制)
- [参与贡献](#参与贡献)
- [许可证](#许可证)
- [English](#english)

## 这是什么

Vectra（前身名为“驰核 CHI”）是一个本地优先、源码可得的小型编程平台，由三部分组成：

1. **一门过程式语言**：函数、循环、强类型局部变量与连续数组，没有额外的对象模型；
2. **一个 VS Code 风格的轻量 IDE**：语法高亮、参数补全、静态检查、错误定位、一键运行；
3. **一套实时运行时**：Canvas 2D、WebGL 3D、合成音频与键盘 / 鼠标输入，程序运行在独立 Worker 线程中。

同一个语言内核提供三种使用方式：**网页版 IDE**（打开网址即用）、**源码开发版**（Node.js 20+，可修改语言内核）、
**Windows 桌面版**（Electron + NSIS 安装包，支持原生文件对话框与 `.vct` / `.chi` 文件关联）。

## 特性

- **过程式、易上手**：从 `fn main()` 入口和 `print()` 开始，语法精简，适合教学与创意编程。
- **面向数值性能设计**：底层使用 `Float64Array` / `Int32Array` 连续内存，数值代码经 JavaScript 代码生成后由 V8 JIT 即时编译。
- **实时图形与声音**：内置 `draw`（Canvas 2D）、`three`（WebGL 3D）、合成音频 `tone()` 与输入库，用帧循环 `frame()` 逐帧呈现。
- **Worker 隔离运行**：用户程序在独立线程执行，死循环或重计算不会冻结编辑器，可随时停止。
- **现代编辑体验**：CodeMirror 6 提供彩色语法、自动括号 / 引号配对、增强括号匹配、函数补全与内联诊断。
- **完整的语言工具链**：词法分析、Parser、作用域与类型检查、函数签名校验、代码生成与源码错误定位。
- **三端一致**：网页版自动保存到浏览器并支持导入 / 导出 `.vct`；桌面版支持 `Ctrl+S` 原生保存、另存为与文件关联；源码版跨平台运行。
- **中英双语官网与教程**：[官方网站](https://junxi-hu.github.io/vectra/)提供 4 节可运行课程（输出、动画、数组、3D 场景）、学习进度保存与“在 IDE 中打开”。
- **可靠的安装包下载体验**：官网同站托管 EXE，页面内显示真实进度 / 速度，停滞自动切换镜像，下载完成后在浏览器本地计算并核对 SHA256。

## 快速开始

### 方式一：网页版 IDE（零安装，推荐先试）

直接打开：<https://junxi-hu.github.io/vectra/ide/>

建议使用支持 Web Worker、ES2022 与 WebGL 的现代浏览器。源文件会自动保存在当前浏览器中，也可以导入、导出 `.vct` 文件。
声音需要先点击一次预览区以解除浏览器的自动播放限制。

### 方式二：Windows 桌面安装包

1. 前往官网下载区：<https://junxi-hu.github.io/vectra/#download>，点击“下载安装程序”；
   也可以直接使用 [GitHub Release](https://github.com/junxi-hu/vectra/releases/tag/v0.2.0) 中的 `Vectra-Setup-0.2.0-x64.exe`。
2. 等待页面内下载与 **SHA256 自动校验**完成（约 77.3 MiB）。
3. 运行安装程序，可自选安装目录、创建桌面与开始菜单快捷方式。
4. 安装包**暂未进行代码签名**，首次运行时 SmartScreen 可能提示“Windows 已保护你的电脑”。
   请先对照[下载与校验](#下载与校验)中的 SHA256 确认文件完整，再选择 **“更多信息 → 仍要运行”**。

### 方式三：从源码运行（Windows / macOS / Linux）

需要 **Node.js 20 或更高版本**。

```bash
git clone https://github.com/junxi-hu/vectra.git
cd vectra/ide
npm install
npm run dev
```

然后打开终端显示的本地地址 <http://127.0.0.1:5188/>，按 `F5` 或点击运行按钮执行程序。

也可以从官网下载 `vectra-ide-0.2.0-source.zip` 源码开发包：解压后进入 `vectra-ide-0.2.0/` 目录，
Windows 可双击 **`启动Vectra.cmd`**（首次启动会自动安装依赖），或在该目录执行 `npm install` 与 `npm run dev`。

常用开发命令（在 `ide/` 目录）：

```bash
npm run check          # TypeScript 严格类型检查
npm run test:language  # 语言核心自检测试
npm run build          # 类型检查 + 生产构建到 dist/
npm run preview        # 本地预览生产构建
```

### 从源码构建 Windows 桌面安装包

桌面工程位于 `desktop/`，打包前需要先产出 IDE 的生产构建：

```bash
cd ide
npm install
npm run build          # 生成 ide/dist
cd ../desktop
npm install
npm run dist:win       # 通过 electron-builder 生成 NSIS x64 安装包到 desktop/release/
```

### 在本地运行 / 构建官方网站

```bash
cd website
npm install
npm run dev          # 本地静态服务器：http://127.0.0.1:5190/
npm run check:site   # 站点、中英文页面、教程、下载链路与运行时错误自检（Windows + Edge）
npm run build        # 生成 website/dist，并重新打包源码 zip 与发布元数据
```

## 第一个程序

每个 Vectra 程序都可以从 `fn main()` 开始，`print()` 会把值输出到“运行输出”面板：

```vectra
fn main() {
  print("Hello, Vectra");
  print("1 + 2 =", 1 + 2);
}
```

下面的小程序用帧循环和 Canvas 2D 让一个圆形动起来（来自官网教程第 2 课）：

```vectra
import draw;

fn main() {
  let x = 40.0;

  while (true) {
    let dt = frame();
    clear(0x0b1118);

    x = x + 160.0 * dt;
    if (x > screen_width() - 30) { x = 30.0; }

    circle(x, screen_height() * 0.5, 24, 0x94e3c6);
  }
}
```

更多可运行示例（数组与循环、第一个 3D 场景等）见官网教程：<https://junxi-hu.github.io/vectra/#learn>。

## 下载与校验

当前版本：**v0.2.0（2026-12）**。

| 渠道 | 地址 | 说明 |
| --- | --- | --- |
| 官方网站下载区 | <https://junxi-hu.github.io/vectra/#download> | 实时进度、速度显示、可取消 / 重试、SHA256 自动校验、镜像兜底 |
| 网页版 IDE | <https://junxi-hu.github.io/vectra/ide/> | 免安装，在浏览器中编写与运行 |
| Windows 安装包（官网直链） | [Vectra-Setup-0.2.0-x64.exe](https://junxi-hu.github.io/vectra/downloads/Vectra-Setup-0.2.0-x64.exe) | 81,074,123 字节（约 77.3 MiB），NSIS x64 |
| GitHub Release | <https://github.com/junxi-hu/vectra/releases/tag/v0.2.0> | 安装包、源码包与历史版本 |
| GitHub Release 直链 | [Vectra-Setup-0.2.0-x64.exe](https://github.com/junxi-hu/vectra/releases/download/v0.2.0/Vectra-Setup-0.2.0-x64.exe) | 与官网托管为同一文件 |
| 镜像备用下载（gh-proxy） | [通过 gh-proxy 下载](https://gh-proxy.org/https://github.com/junxi-hu/vectra/releases/download/v0.2.0/Vectra-Setup-0.2.0-x64.exe) | 主线路缓慢或中断时使用，支持断点 Range |
| 源码开发包 | [vectra-ide-0.2.0-source.zip](https://junxi-hu.github.io/vectra/downloads/vectra-ide-0.2.0-source.zip) | 含语言内核、IDE、运行时、测试与启动脚本 |

Windows 安装包的 **SHA256**（官网下载完成后会自动核对；使用浏览器或镜像下载时也建议手动比对）：

```text
45791186777fc8ea0b83b44bcfd3c007ee6cb64dc65c53d8aea5ee08d122244a  Vectra-Setup-0.2.0-x64.exe
```

在 PowerShell 中可使用以下命令计算本地文件哈希：

```powershell
Get-FileHash .\Vectra-Setup-0.2.0-x64.exe -Algorithm SHA256
```

## 仓库结构

```text
vectra/
├─ ide/         # Vectra 语言内核 + Web IDE（TypeScript / Vite / CodeMirror 6）
│  ├─ src/language/   # 词法分析、语法解析、AST、作用域 / 类型检查、代码生成与库清单
│  ├─ src/runtime/    # Worker、预览画布、绘图 / 声音 / 3D / 输入扩展与通信协议
│  ├─ src/ide/        # 编辑器、运行器与工作台
│  └─ scripts/        # 语言核心自检测试
├─ desktop/     # Electron 桌面壳、渲染层装配与 NSIS 安装包构建脚本
├─ website/     # 中英双语官网、下载托管、教程、GSAP 动效与站点自检脚本
│  ├─ assets/         # 样式、站点脚本、GSAP / ScrollTrigger 本地副本与图片
│  ├─ scripts/        # 本地服务器、英文页生成、站点检查与构建脚本
│  └─ en/             # 自动生成的英文页面（请勿直接手改）
└─ .github/workflows/deploy-pages.yml   # 官网构建、从 Release 校验安装包并部署 GitHub Pages
```

安装包与源码压缩包等二进制文件不直接提交到 Git（由 `.gitignore` 排除）；
GitHub Actions 部署官网时会从 `v0.2.0` Release 下载安装包、校验 SHA256 后发布到 Pages。

## 技术栈

- **语言与编辑器**：TypeScript 5、Vite 5、CodeMirror 6、`@lezer/highlight`、three.js。
- **运行时与性能**：Web Worker 隔离、Canvas 2D、WebGL、Web Audio 合成音频、`Float64Array` / `Int32Array` 连续内存、JavaScript 代码生成 + V8 JIT。
- **桌面端**：Electron 33、electron-builder（NSIS，Windows x64），`.vct` / `.chi` 文件关联与单实例启动。
- **官方网站**：语义化 HTML + 原生 CSS / JavaScript、GSAP 3 与 ScrollTrigger（本地托管，含减少动态效果降级）、Node.js 静态服务器与 CDP 自动化检查、GitHub Actions + GitHub Pages。

## 路线图与已知限制

当前版本为 **0.x 开发者预览**，我们会在官网“更新公告”中记录语言与库的变化。

计划中的方向：

- Windows 安装包的**代码签名**（当前未签名，可能触发 SmartScreen）；
- **macOS 与 Linux** 桌面安装包；
- 完整的**本地项目目录管理**（桌面版已支持 `.vct` / `.chi` 文件关联、原生打开 / 保存 / 另存为）；
- 原生 **AOT** 后端、自动 **SIMD** 与并行计算（当前性能后端为 V8 JIT + TypedArray）。

已知限制：

- 桌面安装包目前仅提供 **Windows x64** 版本；
- 小版本之间可能调整语法、内置函数或本地存储方式，升级前请导出重要的 `.vct` 源文件；
- 官网的浏览器内 SHA256 校验依赖 Web Crypto API，在 HTTPS 与 `127.0.0.1` 安全上下文中可用。

## 参与贡献

欢迎提交 Issue 反馈缺陷、提出建议，也欢迎直接发起 Pull Request。

- 修改语言内核或运行时后，请在 `ide/` 目录运行 `npm run check` 与 `npm run test:language`。
- 修改官网时请注意：`website/en/index.html` 由 `website/scripts/make-english.mjs` 自动生成，**不要直接编辑英文 HTML**；
  应修改生成脚本中的词典与兜底文案，再运行 `node scripts/make-english.mjs` 或 `npm run build` 重新生成。
- 提交官网相关改动前，建议在 Windows 上运行 `website/` 目录的 `npm run check:site` 完成回归。
- 较大的功能或语法变更，建议先开 Issue 讨论设计方向。

## 许可证

本项目基于 **MIT License** 发布，Copyright © 2026 junxi-hu，详见 [LICENSE](./LICENSE)。

---

<a id="english"></a>

## English

<div align="center">

**[Website](https://junxi-hu.github.io/vectra/)** ·
**[English Docs](https://junxi-hu.github.io/vectra/en/)** ·
**[Web IDE](https://junxi-hu.github.io/vectra/ide/)** ·
**[Download](https://junxi-hu.github.io/vectra/#download)** ·
**[GitHub Release v0.2.0](https://github.com/junxi-hu/vectra/releases/tag/v0.2.0)**

</div>

**Vectra** is a procedural programming language and a lightweight IDE for real-time graphics, simulation and creative coding.
It combines a compact typed language, a CodeMirror 6 editor, and a Worker-isolated runtime with Canvas 2D, WebGL (three.js),
synthesized audio and keyboard/mouse input. Numerical code runs over contiguous `Float64Array` / `Int32Array` memory and is
accelerated by V8 JIT through JavaScript code generation.

The same language core ships as:

- a **zero-install Web IDE** at <https://junxi-hu.github.io/vectra/ide/>;
- a **Windows x64 desktop installer** (Electron + NSIS) with native file dialogs and `.vct` / legacy `.chi` file associations;
- a **source distribution** that runs cross-platform on Node.js 20+.

### Highlights

- Simple procedural model: `fn main()`, functions, loops, typed locals and dense arrays — no object model to learn.
- Real-time visuals and sound: `import draw;` for Canvas 2D, `import three;` for WebGL, `tone()` for audio, `frame()` for the frame loop.
- Isolated Worker runtime: a hanging program never freezes the editor and can be stopped at any time.
- CodeMirror 6 editing: syntax highlighting, auto-closing brackets, bracket matching, completions and inline diagnostics.
- Full toolchain: lexer, parser, scope/type checker, signature validation, JavaScript code generation and source-mapped errors.
- Bilingual (Chinese / English) website with four runnable tutorials, progress tracking and one-click “Open in IDE”.
- Managed EXE downloads with real progress and speed, automatic mirror failover, and in-browser SHA-256 verification.

### Quick start

**Use the Web IDE:** open <https://junxi-hu.github.io/vectra/ide/> in a modern browser (Web Worker, ES2022 and WebGL required).

**Run from source** (Node.js 20+):

```bash
git clone https://github.com/junxi-hu/vectra.git
cd vectra/ide
npm install
npm run dev
# open http://127.0.0.1:5188/
```

Useful scripts in `ide/`: `npm run check` (strict TypeScript), `npm run test:language` (language core tests),
`npm run build` (production bundle).

**Build the Windows desktop installer:**

```bash
cd ide && npm install && npm run build
cd ../desktop && npm install && npm run dist:win
# NSIS x64 installer is written to desktop/release/
```

**Run the website locally:**

```bash
cd website
npm install
npm run dev          # http://127.0.0.1:5190/
npm run check:site   # full site/download/runtime regression (Windows + Edge)
npm run build        # build website/dist and repack the source zip
```

### Example

```vectra
import draw;

fn main() {
  let x = 40.0;
  while (true) {
    let dt = frame();
    clear(0x0b1118);
    x = x + 160.0 * dt;
    if (x > screen_width() - 30) { x = 30.0; }
    circle(x, screen_height() * 0.5, 24, 0x94e3c6);
  }
}
```

More runnable lessons (output, motion, arrays, first 3D scene): <https://junxi-hu.github.io/vectra/#learn>.

### Downloads and checksum

- Website download section: <https://junxi-hu.github.io/vectra/#download>
- Windows installer (81,074,123 bytes, ~77.3 MiB):
  [website mirror](https://junxi-hu.github.io/vectra/downloads/Vectra-Setup-0.2.0-x64.exe) ·
  [GitHub Release](https://github.com/junxi-hu/vectra/releases/download/v0.2.0/Vectra-Setup-0.2.0-x64.exe) ·
  [gh-proxy mirror](https://gh-proxy.org/https://github.com/junxi-hu/vectra/releases/download/v0.2.0/Vectra-Setup-0.2.0-x64.exe)
- Source distribution: [vectra-ide-0.2.0-source.zip](https://junxi-hu.github.io/vectra/downloads/vectra-ide-0.2.0-source.zip)

SHA-256 of `Vectra-Setup-0.2.0-x64.exe`:

```text
45791186777fc8ea0b83b44bcfd3c007ee6cb64dc65c53d8aea5ee08d122244a
```

The installer is **not code-signed** yet. If Windows SmartScreen shows “Windows protected your PC”, verify the checksum above,
then choose **More info → Run anyway**.

### Repository layout

```text
ide/       Language core (lexer/parser/checker/codegen), Worker runtime and Web IDE
desktop/   Electron shell, renderer staging and NSIS packaging
website/   Bilingual site, downloads, tutorials, GSAP polish and self-check scripts
.github/   GitHub Actions workflow that builds and deploys the site to GitHub Pages
```

Binary installers and archives are not committed to Git; CI downloads the EXE from the `v0.2.0` GitHub Release,
verifies its SHA-256, and publishes the built site to GitHub Pages.

### Roadmap and limitations

- Code signing for the Windows installer; macOS and Linux desktop builds.
- Full local project/folder management (file associations and native open/save are already supported).
- Native AOT backend, automatic SIMD and parallel execution (the current backend is V8 JIT plus TypedArrays).
- The desktop app is Windows x64-only for now, and 0.x releases may change syntax or library APIs — export important `.vct` files before upgrading.

### Contributing

Issues and pull requests are welcome. After changing the language core, run `npm run check` and `npm run test:language` in `ide/`.
The English pages under `website/en/` are generated by `website/scripts/make-english.mjs` — edit the generator, not the generated HTML —
and run `npm run check:site` in `website/` before submitting website changes.

### License

[MIT License](./LICENSE) © 2026 junxi-hu.
