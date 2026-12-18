import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let html = await readFile(path.join(root, 'index.html'), 'utf8');

const dictionary = new Map(Object.entries({
  'lang="zh-CN"': 'lang="en"',
  '<title>Vectra — 让代码直接驱动画面</title>': '<title>Vectra — Code in motion</title>',
  'content="Vectra 是面向实时图形与计算的过程式语言和轻量 IDE。下载源码、学习语法、了解版本与更新。"': 'content="Vectra is a procedural language and lightweight IDE for real-time graphics and computation. Download the source, learn the syntax, compare editions, and read release notes."',
  '跳到主要内容': 'Skip to main content',
  '打开导航': 'Open navigation',
  '关闭导航': 'Close navigation',
  'aria-label="主导航"': 'aria-label="Main navigation"',
  'aria-label="移动端导航"': 'aria-label="Mobile navigation"',
  '下载</a>': 'Download</a>',
  '教程</a>': 'Learn</a>',
  '版本区分</a>': 'Editions</a>',
  '更新公告</a>': 'Updates</a>',
  '打开 IDE': 'Open IDE',
  'Vectra 0.2 开发者预览': 'Vectra 0.2 Developer Preview',
  '让代码直接<br /><span class="hero-title-quiet">驱动画面。</span>': 'Code in motion.<br /> <span class="hero-title-quiet">Build what moves.</span>',
  '一门面向过程的语言，一个轻量 IDE。用连续数组处理计算，用绘图、声音和 3D 库把结果实时呈现。': 'A procedural language and a lightweight IDE. Process data with typed arrays, then bring it to life with drawing, audio, and 3D libraries.',
  '下载开发包': 'Download source',
  '在浏览器中开始': 'Start in browser',
  '无需桌面安装': 'No desktop install',
  'Worker 隔离运行': 'Isolated worker runtime',
  '面向过程': 'Procedural by design',
  '函数、循环与数组，没有额外对象模型': 'Functions, loops, and arrays — no object model required',
  '数值代码由 V8 即时编译执行': 'Numeric hot loops compiled by V8 JIT',
  '连续内存': 'Contiguous memory',
  'Float64Array / Int32Array': 'Float64Array / Int32Array',
  '清单、检查与运行时共用注册接口': 'One registry for manifests, checks, and runtime APIs',
  '从源码到帧，路径保持简短。': 'A short path from source code to pixels.',
  '编辑、检查、运行和预览在同一个工作区完成。耗时任务进入独立线程，停止程序不必关闭 IDE。': 'Edit, inspect, run, and preview in one workspace. Long-running work lives in an isolated thread, so stopping a program never means closing the IDE.',
  '编写 .vct': 'Write .vct',
  '语法高亮与参数补全': 'Highlighting and parameter completion',
  '静态检查': 'Static analysis',
  '作用域、类型与函数签名': 'Scope, types, and signatures',
  'JIT 执行': 'JIT execution',
  '热循环与类型化数组': 'Hot loops and typed arrays',
  '实时呈现': 'Real-time output',
  'Canvas、WebGL 与音频': 'Canvas, WebGL, and audio',
  '当前边界': 'Current status',
  '当前版本使用 JavaScript 代码生成与 V8 JIT。原生 AOT、自动 SIMD 和并行计算仍在路线图中，不在此版本宣称可用。': 'This release uses JavaScript code generation and V8 JIT. Native AOT, automatic SIMD, and parallel computation remain on the roadmap and are not claimed as available.',
  '查看更新记录': 'View release notes',
  '获取 Vectra': 'Get Vectra',
  '选择你的开始方式。': 'Choose how to start.',
  '当前提供完整源码与可直接运行的网页版。<br />桌面安装包尚未发布。': 'Get the complete source or run the web IDE instantly.<br />Windows x64 desktop builds are also available.',
  '当前版本': 'Current release',
  '源码开发包': 'Source distribution',
  '包含语言内核、IDE、绘图 / 声音 / 3D / 输入库、测试脚本与启动脚本。适合本地开发和扩展。': 'Includes the language core, IDE, drawing / audio / 3D / input libraries, tests, and launch scripts. Built for local development and extensions.',
  '完整 TypeScript 源码': 'Complete TypeScript source',
  'Windows 一键启动脚本': 'Windows launch script',
  '语言自检与生产构建': 'Language tests and production build',
  '下载 .zip 开发包': 'Download .zip source',
  '跨平台 · Node.js 20+': 'Cross-platform · Node.js 20+',
  '免安装': 'No install',
  '直接在浏览器中编写和运行。源文件自动保存在当前浏览器，也可以导入、导出 <span class="mono">.vct</span>。': 'Write and run in the browser. Files are saved locally in your browser and can be imported or exported as <span class="mono">.vct</span>.',
  '打开网页版': 'Open web IDE',
  '建议使用支持 Web Worker、ES2022 和 WebGL 的现代浏览器。声音需要一次点击以解除浏览器限制。': 'Use a modern browser with Web Worker, ES2022, and WebGL support. Browsers require a click before audio can start.',
  '桌面安装包': 'Desktop installer',
  '原生窗口与文件对话框，支持 Ctrl+S 保存、另存为，以及 <span class="mono">.vct</span> / <span class="mono">.chi</span> 文件关联。': 'A native window and file dialogs, with Ctrl+S save, Save As, and <span class="mono">.vct</span> / <span class="mono">.chi</span> file associations.',
  '下载安装程序': 'Download installer',
  '网络受限？使用镜像备用下载': 'Slow connection? Try the verified mirror',
  '镜像下载后请核对上方 SHA256。安装包未做代码签名，SmartScreen 可能提示“Windows 已保护你的电脑”。确认文件来源与校验值后，可选择“更多信息 → 仍要运行”。': 'Verify the SHA256 above after downloading from the mirror. The installer is not code-signed, so SmartScreen may show “Windows protected your PC.” Only after confirming the source and checksum, choose “More info → Run anyway.”',
  '可选安装目录': 'Choose install directory',
  '从源码启动': 'Run from source',
  '解压开发包，并安装 <strong>Node.js 20 或更高版本</strong>。': 'Extract the source package and install <strong>Node.js 20 or newer</strong>.',
  '在项目目录执行 <code>npm install</code>，然后执行 <code>npm run dev</code>。': 'In the project directory, run <code>npm install</code>, then <code>npm run dev</code>.',
  '打开终端显示的本地地址，按 <kbd>F5</kbd> 运行第一个程序。': 'Open the local URL printed in the terminal and press <kbd>F5</kbd> to run your first program.',
  '教程': 'Learn',
  '从第一行输出开始。': 'Start with the first line of output.',
  '每一课都包含可运行的 Vectra 源码。<br />复制到编辑器，或直接带到 IDE 中继续修改。': 'Every lesson includes runnable Vectra source.<br />Copy it into the editor or open it directly in the IDE.',
  '第一行输出': 'First output',
  '程序入口与 print': 'Entry point and print',
  '让圆形动起来': 'Animate a circle',
  '帧循环、时间与绘图': 'Frame loop, time, and drawing',
  '数组与循环': 'Arrays and loops',
  '连续内存和批量更新': 'Typed memory and bulk updates',
  '第一个 3D 场景': 'Your first 3D scene',
  '网格句柄与相机': 'Mesh handles and camera',
  '已完成': 'completed',
  '标记为已学完': 'Mark as complete',
  '复制代码': 'Copy code',
  '在 IDE 中打开': 'Open in IDE',
  '运行时没有声音，或提示找不到函数？': 'No sound, or “function not found”?',
  '浏览器要求先有用户交互才能播放声音：先点击一次预览区，再触发 <code>tone()</code>。绘图和 3D 函数需要对应的 <code>import draw;</code> 或 <code>import three;</code>。旧的 <code>.chi</code> 文件仍可导入，新文件统一使用 <code>.vct</code>。': 'Browsers require a user gesture before playing audio: click the preview once, then trigger <code>tone()</code>. Drawing and 3D functions require <code>import draw;</code> and <code>import three;</code>. Legacy <code>.chi</code> files remain importable; new files use <code>.vct</code>.',
  '版本区分': 'Editions',
  '同一个语言内核，不同的使用方式。': 'One language core. Three ways to use it.',
  '按使用场景选择渠道。网页版和源码版都基于 Vectra 0.2 语言与运行时。': 'Choose the channel that fits your workflow. Web and source editions share the Vectra 0.2 language and runtime.',
  '能力': 'Capability',
  '网页版 <span>Web</span>': 'Web <span>Browser</span>',
  '源码开发版 <span>Source</span>': 'Source <span>Node.js</span>',
  '桌面版 <span>Desktop</span>': 'Desktop <span>Windows</span>',
  '当前状态': 'Status',
  '可用': 'Available',
  '可用 · v0.2.0': 'Available · v0.2.0',
  'Windows x64 · v0.2.0': 'Windows x64 · v0.2.0',
  '运行 .vct 程序': 'Run .vct programs',
  '绘图 / 声音 / 3D / 输入': 'Drawing / audio / 3D / input',
  '本地文件导入、保存与导出': 'Open, save, and export files',
  '浏览器下载': 'Browser download',
  '原生对话框与直接保存': 'Native dialogs and direct save',
  '浏览器自动保存': 'Automatic browser save',
  '不适用': 'Not applicable',
  '修改语言内核与运行时': 'Modify language core and runtime',
  '需自行构建': 'Build required',
  '本地项目目录与文件关联': 'File associations / project folders',
  '通过编辑器手动管理': 'Manage manually in editor',
  '文件关联已支持；目录管理规划中': 'Associations supported; folder management planned',
  '安装方式': 'Installation',
  '打开网址': 'Open URL',
  'Node.js 启动': 'Node.js launch',
  '安装程序': 'Installer',
  '版本号说明': 'Versioning',
  '0.x 表示仍在快速迭代的开发者预览阶段。不同小版本可能调整语法、库函数或项目存储方式；更新前请导出重要的 <span class="mono">.vct</span> 源文件。': '0.x releases are developer previews under active iteration. Minor versions may change syntax, library APIs, or workspace storage. Export important <span class="mono">.vct</span> files before updating.',
  '更新公告': 'Updates',
  '发生了什么，<br />都记录在这里。': 'What changed,<br />documented here.',
  '版本发布、语言变化和已知限制会在公告中说明。': 'Release notes, language changes, and known limitations.',
  '全部': 'All',
  '版本': 'Releases',
  '公告': 'Notices',
  '首个 Windows 桌面安装包发布': 'First Windows desktop installer',
  '提供可选安装目录、桌面与开始菜单快捷方式，以及当前用户卸载入口。': 'Choose the install directory, create desktop and Start menu shortcuts, and uninstall for the current user.',
  '关联 <code>.vct</code> 与旧版 <code>.chi</code> 文件，支持单实例打开和启动时读取源码。': 'Associate <code>.vct</code> and legacy <code>.chi</code> files, with single-instance opening and startup source loading.',
  '接入原生打开、保存、另存为与未保存修改确认；本地服务使用随机端口和访问令牌。': 'Native open, Save As, unsaved-change confirmation, and a loopback server with a random port and access token.',
  '安装包暂未代码签名；macOS、Linux 与完整项目目录管理尚未发布。': 'The installer is unsigned. macOS, Linux, and full project-folder management are not yet available.',
  'Vectra 0.2：新名称、新官网与教程入口': 'Vectra 0.2: new name, website, and tutorials',
  '更名：': 'Rebrand: ',
  '驰核 CHI 正式更名为 Vectra，源文件扩展名调整为 <code>.vct</code>，保留旧 <code>.chi</code> 文件兼容。': 'Chi Core is now Vectra. New source files use <code>.vct</code>, with legacy <code>.chi</code> support.',
  '教程：': 'Learn: ',
  '官网加入四节可运行课程，支持复制、学习进度保存和“在 IDE 中打开”。': 'Four runnable lessons with copy, saved progress, and “Open in IDE.”',
  '工作区：': 'Workspace: ',
  '移除四个内置示例项目及示例中心，默认创建空白 <code>main.vct</code>；用户自己的文件不会主动删除。': 'Removed the four bundled examples and example center. New workspaces start with an empty <code>main.vct</code>; user files are not intentionally deleted.',
  '体验：': 'Polish: ',
  '改善小屏标签页、预览布局、辅助文字对比度与库面板抽屉。': 'Improved narrow-screen tabs, preview layout, secondary-text contrast, and the library drawer.',
  '关于桌面安装包与性能后端': 'About the desktop installer and performance backend',
  'Windows 桌面安装包尚未发布。当前下载内容是完整源码开发包，不是已签名的安装程序。现有性能后端为 V8 JIT 与类型化数组；原生 AOT、SIMD 和并行计算仍在规划中。': 'The Windows desktop installer is now available. The source archive is still provided for developers. The current performance backend uses V8 JIT and typed arrays; native AOT, SIMD, and parallel computation remain planned.',
  '初始 IDE 原型': 'Initial IDE prototype',
  '实现词法分析、Parser、作用域与函数检查、JavaScript 代码生成和源码错误定位。': 'Implemented lexing, parsing, scope and function checks, JavaScript generation, and source error locations.',
  '加入 Worker 隔离运行、Canvas 2D、WebGL、合成音频和键盘 / 鼠标输入。': 'Added isolated Worker execution, Canvas 2D, WebGL, synthesized audio, and keyboard / mouse input.',
  '加入 VS Code 风格工作区、函数补全、本地自动保存与源文件导入导出。': 'Added a VS Code-inspired workspace, function completion, local autosave, and source import/export.',
  '新建一个空文件，运行你的想法。': 'Start with an empty file. Run your idea.',
  '不需要先理解整套引擎。从 <code>fn main()</code> 和第一帧开始。': 'No engine architecture required. Begin with <code>fn main()</code> and your first frame.',
  '打开 Vectra IDE': 'Open Vectra IDE',
  '面向过程的实时开发环境。<br />本地优先，源码可得。': 'A procedural environment for real-time creation.<br />Local-first, with source available.',
  '开始': 'Start',
  '下载开发包': 'Download source',
  '阅读教程': 'Read tutorials',
  '网页版 IDE': 'Web IDE',
  '了解': 'Explore',
  '版本区分': 'Editions',
  '更新公告': 'Release notes',
  '技术路线': 'Architecture',
  '本页面不使用追踪脚本': 'No tracking scripts on this page',
  'SHA256 正在计算': 'Computing SHA256',
}));

// 单独处理含动态空格的文案。
const extra = [
  [/(\d+) \/ 4 已完成/g, '$1 / 4 completed'],
  [/aria-label="教程章节"/g, 'aria-label="Tutorial chapters"'],
  [/aria-label="筛选更新类型"/g, 'aria-label="Filter updates"'],
  [/aria-label="Vectra 首页"/g, 'aria-label="Vectra home"'],
  [/language="zh-CN"/g, 'language="en"'],
];

for (const [from, to] of dictionary) {
  if (!html.includes(from)) console.warn(`未匹配英文文案：${from.slice(0, 70)}`);
  html = html.split(from).join(to);
}
for (const [pattern, replacement] of extra) html = html.replace(pattern, replacement);

// 处理因标签、词序或先前替换而未精确命中的文案。
const corrections = new Map(Object.entries({
  '连续内存和批量更新': 'Typed arrays and bulk updates',
  '可用 · v0.2.0': 'Available · v0.2.0',
  '本地项目目录与文件关联': 'File associations / project folders',
  '首个 Windows Desktop installer发布': 'First Windows desktop installer',
  '提供可选安装目录、桌面与开始菜单快捷方式，以及当前用户卸载入口。': 'Choose the install directory, create desktop and Start menu shortcuts, and uninstall for the current user.',
  'Vectra 0.2：新名称、新官网与Learn入口': 'Vectra 0.2: new name, website, and tutorials',
  '官网加入四节可运行课程，支持复制、学习进度保存和“Open in IDE”。': 'Four runnable lessons with copy, saved progress, and “Open in IDE.”',
  '关于Desktop installer与性能后端': 'About the desktop installer and performance backend',
  'Windows Desktop installer尚未发布。当前下载内容是完整Source distribution，不是已签名的Installer。现有性能后端为 V8 JIT 与类型化数组；原生 AOT、SIMD 和并行计算仍在规划中。': 'The Windows desktop installer is available. The source archive remains available for developers. The current performance backend uses V8 JIT and typed arrays; native AOT, SIMD, and parallel computation remain planned.',
  '加入 Worker 隔离运行、Canvas 2D、WebGL、合成音频和键盘 / 鼠标输入。': 'Added isolated Worker execution, Canvas 2D, WebGL, synthesized audio, and keyboard / mouse input.',
  '面向过程的实时开发环境。<br />本地优先，源码可得。': 'A procedural environment for real-time creation.<br />Local-first, with source available.',
  '阅读教程': 'Read tutorials',
  '网络受限？使用镜像备用Download': 'Slow connection? Try the verified mirror',
  '中文</a><span>/</span><strong>EN': '中文</a><span>/</span><strong>EN',
}));
for (const [from, to] of corrections) html = html.split(from).join(to);

// 按元素做最终清理，避免局部替换改变语序后留下中文片段。
const finalText = new Map(Object.entries({
  'aria-label="Vectra 向量场实时演示"': 'aria-label="Vectra live vector field demo"',
  '<span>运行输出</span>': '<span>Output</span>',
  '<strong>过程式</strong>': '<strong>Procedural</strong>',
  '<strong>JIT 热循环</strong>': '<strong>JIT hot loops</strong>',
  '<strong>可扩展库</strong>': '<strong>Extensible libraries</strong>',
  'aria-label="Vectra 编译与运行流程"': 'aria-label="Vectra build and run pipeline"',
  '>正在读取文件大小<': '>Reading archive size<',
  '>SHA256 读取中<': '>Computing SHA256<',
  'aria-label="Learn章节"': 'aria-label="Tutorial chapters"',
  '<small>Contiguous memory和批量更新</small>': '<small>Typed arrays and bulk updates</small>',
  'id="lesson-kicker">第 1 课 · 基础<': 'id="lesson-kicker">Lesson 1 · Basics<',
  '<tr><td>文件关联 / 本地项目目录</td>': '<tr><td>File associations / project folders</td>',
  '<li>提供Choose install directory、桌面与Start菜单快捷方式，以及当前用户卸载入口。</li>': '<li>Choose the install directory, create desktop and Start menu shortcuts, and uninstall for the current user.</li>',
  '<li>加入 Isolated worker runtime、Canvas 2D、WebGL、合成音频和键盘 / 鼠标输入。</li>': '<li>Added isolated Worker execution, Canvas 2D, WebGL, synthesized audio, and keyboard / mouse input.</li>',
  '<p>Procedural by design的实时开发环境。<br />本地优先，源码可得。</p>': '<p>A procedural environment for real-time creation.<br />Local-first, with source available.</p>',
  '>阅读Learn<': '>Read tutorials<',
}));
for (const [from, to] of finalText) html = html.split(from).join(to);
// 统一重建桌面语言切换，避免重复插入；移动菜单保留独立语言入口。
html = html.replace(/\s*<div class="language-switch">[\s\S]*?<\/div>/g, '');
html = html.replace('<div class="nav-actions">', `<div class="language-switch"><a href="../index.html" hreflang="zh-CN">中文</a><span>/</span><strong>EN</strong></div>\n      <div class="nav-actions">`);

html = html.replace('</head>', `  <link rel="alternate" hreflang="zh-CN" href="../index.html" />\n  <link rel="alternate" hreflang="en" href="./index.html" />\n</head>`);
html = html.replace('<a class="wordmark" href="#top" aria-label="Vectra 首页">', '<a class="wordmark" href="#top" aria-label="Vectra home">');
html = html.replace('<a href="en/index.html">English</a>', '<a href="../index.html" hreflang="zh-CN">中文</a>');
html = html.replaceAll('href="./ide/index.html"', 'href="../ide/index.html"');
html = html.replaceAll('href="assets/', 'href="../assets/');
html = html.replaceAll('src="assets/', 'src="../assets/');
html = html.replaceAll('href="downloads/', 'href="../downloads/');
html = html.replace('href="#top"', 'href="#top"');
html = html.replace('data-ide-link href="../ide/index.html" target', 'data-ide-link href="../ide/index.html" target');

await mkdir(path.join(root, 'en'), { recursive: true });
await writeFile(path.join(root, 'en', 'index.html'), html);
console.log('英文页面已生成：en/index.html');
