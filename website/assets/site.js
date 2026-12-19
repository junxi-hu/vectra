(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const english = document.documentElement.lang === 'en';
  const assetRoot = english ? '../' : './';
  const text = english ? {
    openNavigation: 'Open navigation',
    closeNavigation: 'Close navigation',
    sourceArchive: 'ZIP source archive',
    checksumPending: 'See the release checksum file',
    completed: 'completed',
    markedComplete: 'Marked as complete',
    markComplete: 'Mark as complete',
    downloadReady: 'Ready to download',
    downloadConnecting: 'Connecting to the download source…',
    downloadReceiving: 'Downloading…',
    downloadVerifying: 'Verifying SHA256 checksum…',
    downloadDone: 'Download complete',
    downloadCancelled: 'Download cancelled',
    downloadFailed: 'Download interrupted',
    downloadCancel: 'Cancel download',
    downloadRetry: 'Retry download',
    downloadAgain: 'Download again',
    downloadSaveAgain: 'Save file again',
    downloadBrowser: 'Browser download',
    downloadMirror: 'Mirror download',
    downloadSwitchMirror: 'Main connection stalled — switching to the verified mirror…',
    downloadVerifiedOk: 'SHA256 verified — the installer is complete and matches the official release.',
    downloadVerifiedBad: 'SHA256 mismatch. Delete this file and retry via the mirror or browser download.',
    downloadNoCrypto: 'Automatic checksum is unavailable in this browser context. Compare the SHA256 shown above before running the installer.',
    downloadMirrorFailed: 'Automatic download failed. Use “Browser download” or “Mirror download” below.',
  } : {
    openNavigation: '打开导航',
    closeNavigation: '关闭导航',
    sourceArchive: 'ZIP 源码包',
    checksumPending: 'SHA256 见发布校验文件',
    completed: '已完成',
    markedComplete: '已标记为学完',
    markComplete: '标记为已学完',
    downloadReady: '准备下载',
    downloadConnecting: '正在连接下载源…',
    downloadReceiving: '正在下载…',
    downloadVerifying: '正在核对 SHA256…',
    downloadDone: '下载完成',
    downloadCancelled: '已取消下载',
    downloadFailed: '下载中断',
    downloadCancel: '取消下载',
    downloadRetry: '重新下载',
    downloadAgain: '再次下载',
    downloadSaveAgain: '重新保存文件',
    downloadBrowser: '浏览器直接下载',
    downloadMirror: '镜像备用下载',
    downloadSwitchMirror: '主线路连接停滞，正在切换到已验证镜像…',
    downloadVerifiedOk: 'SHA256 校验通过：安装包完整，与官方发布一致。',
    downloadVerifiedBad: 'SHA256 不一致。请删除该文件，并改用镜像或浏览器直接下载。',
    downloadNoCrypto: '当前浏览器环境无法自动校验，请在运行安装包前手动比对上方 SHA256。',
    downloadMirrorFailed: '自动下载失败，请使用下方“浏览器直接下载”或“镜像备用下载”。',
  };

  /* 移动端导航 */
  const menuButton = $('.menu-toggle');
  const mobileNav = $('#mobile-nav');
  const setMenu = (open) => {
    menuButton?.setAttribute('aria-expanded', String(open));
    menuButton?.setAttribute('aria-label', open ? text.closeNavigation : text.openNavigation);
    if (mobileNav) mobileNav.hidden = !open;
    document.body.classList.toggle('menu-open', open);
  };
  menuButton?.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
  $$('a', mobileNav ?? document.createDocumentFragment()).forEach((link) => link.addEventListener('click', () => setMenu(false)));
  window.addEventListener('keydown', (event) => { if (event.key === 'Escape') setMenu(false); });
  window.matchMedia('(min-width: 901px)').addEventListener('change', (event) => { if (event.matches) setMenu(false); });

  /* 所有 IDE 链接在新标签页打开，保留官网教程位置。 */
  $$('[data-ide-link]').forEach((link) => {
    link.target = '_blank';
    link.rel = 'noopener';
  });

  /* 下载元数据 */
  const release = window.VECTRA_RELEASE;
  if (release) {
    const size = $('#download-size');
    const sha = $('#download-sha');
    if (size) size.textContent = release.size ? `${(release.size / 1024).toFixed(1)} KB · ZIP` : text.sourceArchive;
    if (sha) sha.textContent = release.sha256 ? `SHA256 ${release.sha256}` : text.checksumPending;
    const download = $('#source-download');
    if (download && release.source) download.href = `${assetRoot}${release.source}`;
    const installer = release.installer;
    if (installer) {
      const installerSize = $('#installer-size');
      const installerSha = $('#installer-sha');
      const installerLink = $('a[href*="Vectra-Setup"]');
      if (installerSize) installerSize.textContent = `${(installer.size / 1024 / 1024).toFixed(1)} MB · NSIS`;
      if (installerSha) installerSha.textContent = `SHA256 ${installer.sha256}`;
      if (installerLink) installerLink.href = `${assetRoot}downloads/${installer.file}`;
      const mirror = $('#installer-mirror');
      if (mirror) mirror.href = `https://gh-proxy.org/https://github.com/junxi-hu/vectra/releases/download/v${installer.version}/${encodeURIComponent(installer.file)}`;
      const direct = $('#installer-direct');
      if (direct) direct.href = `${assetRoot}downloads/${installer.file}`;
    }
  }

  /* 教程内容 */
  const lessons = {
    hello: english ? {
      index: 'Lesson 1 · Basics', title: 'First output', file: 'hello.vct',
      description: 'Every Vectra program can start with fn main(). print() sends values to the Output panel. Strings need quotes.',
      code: `fn main() {\n  print("Hello, Vectra");\n  print("1 + 2 =", 1 + 2);\n}\n`,
      points: ['main is the entry point', 'print accepts multiple values', 'Statements end with semicolons'],
    } : {
      index: '第 1 课 · 基础',
      title: '第一行输出',
      file: 'hello.vct',
      description: '每个 Vectra 程序都可以从 fn main() 开始。print() 会把值发送到下方的“输出”面板，字符串需要使用引号。',
      code: `fn main() {\n  print("Hello, Vectra");\n  print("1 + 2 =", 1 + 2);\n}\n`,
      points: ['main 是程序入口', 'print 支持多个输出值', '每条语句以分号结束'],
    },
    motion: english ? {
      index: 'Lesson 2 · Live graphics', title: 'Animate a circle', file: 'motion.vct',
      description: 'frame() submits drawing commands and waits for the next refresh. dt is the elapsed time in seconds; using it for movement keeps speed independent of frame rate.',
      code: `import draw;\n\nfn main() {\n  let x = 40.0;\n\n  while (true) {\n    let dt = frame();\n    clear(0x0b1118);\n\n    x = x + 160.0 * dt;\n    if (x > screen_width() - 30) { x = 30.0; }\n\n    circle(x, screen_height() * 0.5, 24, 0x94e3c6);\n  }\n}\n`,
      points: ['Import draw before drawing', 'frame() returns delta time', 'Colors use 0xRRGGBB'],
    } : {
      index: '第 2 课 · 实时绘图',
      title: '让圆形动起来',
      file: 'motion.vct',
      description: 'frame() 会提交这一帧的绘图命令，并等待下一次刷新。dt 是距上一帧的秒数，用它更新位置可以让移动速度与帧率基本无关。',
      code: `import draw;\n\nfn main() {\n  let x = 40.0;\n\n  while (true) {\n    let dt = frame();\n    clear(0x0b1118);\n\n    x = x + 160.0 * dt;\n    if (x > screen_width() - 30) { x = 30.0; }\n\n    circle(x, screen_height() * 0.5, 24, 0x94e3c6);\n  }\n}\n`,
      points: ['先 import draw，再使用绘图函数', 'frame() 返回帧间隔秒数', '颜色格式为 0xRRGGBB'],
    },
    array: english ? {
      index: 'Lesson 3 · Computation', title: 'Arrays and loops', file: 'arrays.vct',
      description: 'With an explicit float[] or int[] type, array() creates a contiguous typed array. This lesson computes a sum of squares and checks the result with an assertion.',
      code: `fn main() {\n  let values: int[] = array(8);\n  let total = 0;\n\n  for (let i = 0; i < len(values); i = i + 1) {\n    values[i] = i * i;\n    total = total + values[i];\n  }\n\n  assert(total == 140, "sum should be 140");\n  print("sum =", total);\n}\n`,
      points: ['Array indices start at zero', 'len() returns the element count', 'for has init, condition, and update'],
    } : {
      index: '第 3 课 · 计算',
      title: '数组与循环',
      file: 'arrays.vct',
      description: '显式声明 float[] 或 int[] 后，array() 会创建连续内存的类型化数组。下面的程序计算平方和，并通过断言检查结果。',
      code: `fn main() {\n  let values: int[] = array(8);\n  let total = 0;\n\n  for (let i = 0; i < len(values); i = i + 1) {\n    values[i] = i * i;\n    total = total + values[i];\n  }\n\n  assert(total == 140, "sum should be 140");\n  print("sum =", total);\n}\n`,
      points: ['数组下标从 0 开始', 'len() 返回元素数量', 'for 包含初始化、条件和更新'],
    },
    three: english ? {
      index: 'Lesson 4 · 3D', title: 'Your first 3D scene', file: 'first-3d.vct',
      description: 'd3_box() returns an integer mesh handle. Keep it to update position, rotation, and scale in later frames without recreating geometry.',
      code: `import three;\n\nfn main() {\n  d3_background(0x091014);\n  d3_camera(0, 4, 9, 0, 0, 0);\n  d3_light(5, 8, 6, 2.4);\n\n  let cube = d3_box(0, 0, 0, 2, 2, 2, 0x68b79a);\n\n  while (true) {\n    let dt = frame();\n    d3_set_rotation(cube, time() * 0.4, time() * 0.7, 0);\n    d3_render();\n  }\n}\n`,
      points: ['The first d3 call initializes WebGL', 'Mesh updates use integer handles', 'd3_render submits the scene each frame'],
    } : {
      index: '第 4 课 · 三维',
      title: '第一个 3D 场景',
      file: 'first-3d.vct',
      description: 'd3_box() 返回整数网格句柄。保存它，就能在后续帧修改位置、旋转和缩放，而不必重复创建几何体。',
      code: `import three;\n\nfn main() {\n  d3_background(0x091014);\n  d3_camera(0, 4, 9, 0, 0, 0);\n  d3_light(5, 8, 6, 2.4);\n\n  let cube = d3_box(0, 0, 0, 2, 2, 2, 0x68b79a);\n\n  while (true) {\n    let dt = frame();\n    d3_set_rotation(cube, time() * 0.4, time() * 0.7, 0);\n    d3_render();\n  }\n}\n`,
      points: ['首次调用 d3 函数会初始化 WebGL', '网格使用整数句柄更新', 'd3_render 按帧提交场景'],
    },
  };

  const escapeHTML = (value) => value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);

  const highlight = (source) => {
    const pattern = /(\/\/[^\n]*|"(?:\\.|[^"\\])*")|\b(fn|let|const|if|else|while|for|return|break|continue|import|true|false)\b|\b(float|int|bool|string|void|any)\b|\b(\d[\d_]*(?:\.\d+)?|0x[0-9a-fA-F]+)\b/g;
    let result = '';
    let last = 0;
    let match;
    while ((match = pattern.exec(source))) {
      result += escapeHTML(source.slice(last, match.index));
      const [full, commentOrString, keyword, type, number] = match;
      const cls = commentOrString ? (full.startsWith('//') ? 'tok-comment' : 'tok-string')
        : keyword ? 'tok-keyword' : type ? 'tok-type' : number ? 'tok-number' : '';
      result += `<span class="${cls}">${escapeHTML(full)}</span>`;
      last = match.index + full.length;
    }
    return result + escapeHTML(source.slice(last));
  };

  let currentLesson = 'hello';
  const completed = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem('vectra-completed-lessons-v1') || '[]');
    if (Array.isArray(saved)) saved.forEach((id) => { if (lessons[id]) completed.add(id); });
  } catch { /* 隐私模式下仅跳过进度持久化。 */ }

  const saveProgress = () => {
    try { localStorage.setItem('vectra-completed-lessons-v1', JSON.stringify([...completed])); } catch { /* 忽略存储限制。 */ }
  };

  const lessonLink = (lesson) => {
    const bytes = new TextEncoder().encode(lesson.code);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const encoded = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    const base = $('#open-lesson-ide')?.getAttribute('href') || './ide/index.html';
    const hash = `#name=${encodeURIComponent(lesson.file)}&code=${encoded}`;
    return `${base.split('#')[0]}${hash}`;
  };

  const updateProgress = () => {
    const count = completed.size;
    const progressText = $('#lesson-progress-text');
    const bar = $('#lesson-progress-bar');
    if (progressText) progressText.textContent = `${count} / ${Object.keys(lessons).length} ${text.completed}`;
    if (bar) bar.style.width = `${count / Object.keys(lessons).length * 100}%`;
    $$('.lesson-item').forEach((button) => button.classList.toggle('completed', completed.has(button.dataset.lesson)));
    const complete = $('#complete-lesson');
    if (complete) {
      const done = completed.has(currentLesson);
      complete.classList.toggle('done', done);
      $('span', complete).textContent = done ? text.markedComplete : text.markComplete;
      complete.setAttribute('aria-pressed', String(done));
    }
  };

  const renderLesson = (id) => {
    const lesson = lessons[id];
    if (!lesson) return;
    currentLesson = id;
    $$('.lesson-item').forEach((button) => {
      const active = button.dataset.lesson === id;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    $('#lesson-kicker').textContent = lesson.index;
    $('#lesson-title').textContent = lesson.title;
    $('#lesson-description').textContent = lesson.description;
    $('#lesson-file').textContent = lesson.file;
    $('#lesson-code').innerHTML = highlight(lesson.code);
    $('#lesson-points').replaceChildren(...lesson.points.map((point) => {
      const li = document.createElement('li');
      li.textContent = point;
      return li;
    }));
    const open = $('#open-lesson-ide');
    open.href = lessonLink(lesson);
    open.target = '_blank';
    open.rel = 'noopener';
    updateProgress();
  };

  $$('.lesson-item').forEach((button) => {
    button.addEventListener('click', () => renderLesson(button.dataset.lesson));
    button.addEventListener('keydown', (event) => {
      const ids = Object.keys(lessons);
      const index = ids.indexOf(button.dataset.lesson);
      let next = index;
      if (event.key === 'ArrowDown') next = (index + 1) % ids.length;
      if (event.key === 'ArrowUp') next = (index - 1 + ids.length) % ids.length;
      if (next !== index) {
        event.preventDefault();
        renderLesson(ids[next]);
        $(`[data-lesson="${ids[next]}"]`)?.focus();
      }
    });
  });

  let toastTimer;
  const showToast = (message) => {
    const toast = $('#site-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 2400);
  };

  $('#copy-lesson')?.addEventListener('click', async () => {
    const code = lessons[currentLesson].code;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(code);
      else {
        const area = document.createElement('textarea');
        area.value = code;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      showToast(english ? 'Lesson code copied' : '课程代码已复制');
    } catch {
      showToast(english ? 'Copy failed. Select the code and copy manually.' : '复制失败，请选中代码后手动复制');
    }
  });

  $('#complete-lesson')?.addEventListener('click', () => {
    if (completed.has(currentLesson)) completed.delete(currentLesson);
    else completed.add(currentLesson);
    saveProgress();
    updateProgress();
  });

  renderLesson('hello');

  /* 0.2 扩展库展示：中英双语文案 + 可一键带入 IDE 的真实示例。 */
  const libraryShowcase = [
    {
      id: 'mathx', name: 'MathX', importLine: 'import mathx;', version: 'v1.0', color: '#7d9bd6',
      description: {
        zh: '确定性种子随机、高斯采样、一维 / 二维值噪声与平滑阻尼插值，适合生成粒子、地形和有机运动。',
        en: 'Seeded randomness, Gaussian samples, 1D/2D value noise, smoothing and frame-rate-independent damping for particles, terrain, and organic motion.',
      },
      functions: ['seed_rng', 'rand_int', 'rand_norm', 'noise1', 'noise2', 'map_range', 'smoothstep', 'damp', 'to_degrees', 'to_radians'],
      file: 'mathx-noise-field.vct',
      code: `import draw;
import mathx;

fn main() {
  seed_rng(7);
  let phase: float[] = array(22);
  for (let i = 0; i < 22; i = i + 1) {
    phase[i] = rand_norm(0.0, 1.0);
  }
  while (true) {
    let dt = frame();
    clear(0x0b1118);
    let t = time() * 0.5;
    for (let i = 0; i < 22; i = i + 1) {
      let x = 28.0 + float(i) * 16.0;
      let y = 190.0 + noise2(float(i) * 0.35, t) * 80.0 + phase[i] * 12.0;
      let radius = 4.0 + abs(phase[i]) * 3.0;
      circle(x, y, radius, 0x7d9bd6);
    }
  }
}
`,
    },
    {
      id: 'stats', name: 'Stats', importLine: 'import stats;', version: 'v1.0', color: '#56b6c2',
      description: {
        zh: '面向连续数值数组的聚合、排序、查找、点积与前缀和。均值 / 中位数等只读统计不会改动原数组。',
        en: 'Aggregation, sorting, lookup, dot products, and prefix sums for numeric arrays. Read-only statistics such as mean and median never mutate the input.',
      },
      functions: ['arr_sum', 'arr_mean', 'arr_median', 'arr_variance', 'arr_std', 'arr_min', 'arr_max', 'arr_sort', 'arr_contains', 'arr_cumsum'],
      file: 'stats-summary.vct',
      code: `import stats;

fn main() {
  let a: float[] = array(8);
  for (let i = 0; i < 8; i = i + 1) {
    a[i] = float(i * i + 1);
  }
  print("data", a);
  print("sum", arr_sum(a));
  print("mean", arr_mean(a));
  print("median", arr_median(a));
  print("std", arr_std(a));
  let ordered = arr_sort(arr_copy(a));
  print("sorted", ordered);
  print("dot", arr_dot(a, ordered));
}
`,
    },
    {
      id: 'colorx', name: 'ColorX + Draw', importLine: 'import colorx;', version: 'v1.0', color: '#e06c75',
      description: {
        zh: '用 RGB / HSL 构造 0xRRGGBB 颜色并混合、调亮、调暗；draw 同步新增椭圆、圆角矩形、三角形、圆弧和多边形。',
        en: 'Build 0xRRGGBB colors from RGB/HSL and mix, lighten, or darken them. Draw also gains ellipses, rounded rectangles, triangles, arcs, and polygons.',
      },
      functions: ['color_rgb', 'color_hsl', 'color_mix', 'color_lighten', 'color_darken', 'ellipse', 'round_rect', 'triangle', 'arc', 'polygon'],
      file: 'colorx-shapes.vct',
      code: `import draw;
import colorx;

fn main() {
  clear(0x0b1118);
  for (let i = 0; i < 12; i = i + 1) {
    let t = float(i) / 11.0;
    let c = color_hsl(190.0 + t * 130.0, 0.68, 0.55);
    round_rect(20.0 + t * 310.0, 34.0, 20.0, 64.0, 6.0, c);
  }
  arc(350.0, 140.0, 20.0, 0.2, 5.4, 4.0, 0xe5c07b);
  ellipse(82.0, 178.0, 56.0, 28.0, color_lighten(0xe06c75, 0.22));
  triangle(158.0, 302.0, 228.0, 202.0, 298.0, 302.0, color_mix(0x79aecb, 0xc678dd, 0.55));
  let pts: float[] = array(10);
  pts[0] = 300.0; pts[1] = 168.0;
  pts[2] = 348.0; pts[3] = 150.0;
  pts[4] = 380.0; pts[5] = 196.0;
  pts[6] = 344.0; pts[7] = 238.0;
  pts[8] = 302.0; pts[9] = 220.0;
  polygon(pts, color_darken(0x83c9ad, 0.1));
}
`,
    },
    {
      id: 'ui', name: 'UI Controls', importLine: 'import ui;', version: 'v1.0', color: '#c678dd',
      description: {
        zh: '即时模式按钮、滑块与复选框：每帧重新声明控件，返回值就是当前交互状态，与 frame() 帧循环天然契合。',
        en: 'Immediate-mode buttons, sliders, and checkboxes. Redeclare controls every frame and read their current state directly inside the frame loop.',
      },
      functions: ['ui_button', 'ui_slider', 'ui_checkbox'],
      file: 'ui-controls.vct',
      code: `import draw;
import colorx;
import ui;

fn main() {
  let count = 0;
  while (true) {
    let dt = frame();
    clear(0x0b1118);
    let hue = ui_slider("hue", "Hue", 24.0, 24.0, 220.0, 0.0, 360.0, 190.0);
    let pulse = ui_checkbox("pulse", "Pulse", 24.0, 64.0, true);
    if (ui_button("add", "Add pulse", 24.0, 98.0)) {
      count = count + 1;
    }
    let radius = 24.0 + min(float(count) * 5.0, 40.0) + hue * 0.05;
    if (pulse) {
      radius = radius + sin(time() * 3.0) * 6.0;
    }
    circle(200.0, 240.0, radius, color_hsl(hue, 0.68, 0.58));
  }
}
`,
    },
  ];

  const libraryGrid = $('#library-grid');
  if (libraryGrid) {
    const ideBase = $('#open-lesson-ide')?.getAttribute('href') || './ide/index.html';
    const encodeSource = (code) => {
      const bytes = new TextEncoder().encode(code);
      let binary = '';
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
      }
      return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    };

    libraryShowcase.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'library-card';
      card.style.setProperty('--lib-color', item.color);

      const head = document.createElement('header');
      head.className = 'lib-card-head';
      const dot = document.createElement('span');
      dot.className = 'lib-dot';
      const titleWrap = document.createElement('div');
      const title = document.createElement('h4');
      title.textContent = item.name;
      const importCode = document.createElement('code');
      importCode.textContent = item.importLine;
      titleWrap.append(title, importCode);
      const version = document.createElement('span');
      version.className = 'lib-version';
      version.textContent = item.version;
      head.append(dot, titleWrap, version);

      const description = document.createElement('p');
      description.className = 'lib-desc';
      description.textContent = english ? item.description.en : item.description.zh;

      const functions = document.createElement('div');
      functions.className = 'lib-functions';
      item.functions.forEach((name) => {
        const chip = document.createElement('code');
        chip.textContent = name;
        functions.appendChild(chip);
      });

      const pre = document.createElement('pre');
      pre.className = 'lib-code';
      const codeEl = document.createElement('code');
      codeEl.innerHTML = highlight(item.code);
      pre.appendChild(codeEl);

      const actions = document.createElement('div');
      actions.className = 'lib-actions';
      const runButton = document.createElement('button');
      runButton.type = 'button';
      runButton.className = 'button button-primary lib-run';
      runButton.textContent = english ? 'Run in IDE' : '在 IDE 中运行';
      runButton.addEventListener('click', () => {
        const hash = `#name=${encodeURIComponent(item.file)}&code=${encodeSource(item.code)}`;
        window.open(`${ideBase.split('#')[0]}${hash}`, '_blank', 'noopener');
      });
      actions.appendChild(runButton);

      card.append(head, description, functions, pre, actions);
      libraryGrid.appendChild(card);
    });
  }

  /* 更新筛选 */
  $$('.filter-button').forEach((button) => {
    button.addEventListener('click', () => {
      const filter = button.dataset.filter;
      $$('.filter-button').forEach((item) => item.classList.toggle('active', item === button));
      $$('.update-entry').forEach((entry) => { entry.hidden = filter !== 'all' && entry.dataset.type !== filter; });
    });
  });

  /* 首屏向量场：低开销、无外部依赖。 */
  const canvas = $('#vector-demo');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0;
    let height = 0;
    let dpr = 1;
    let frame = 0;
    let running = true;
    let lastFpsTime = performance.now();
    let frames = 0;
    const pointer = { x: -9999, y: -9999 };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(performance.now(), 0);
    };

    const draw = (now, dt) => {
      if (!ctx) return;
      const t = now * 0.00042;
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = 'rgba(105, 153, 133, 0.075)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 24; x < width; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
      for (let y = 18; y < height; y += 40) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
      ctx.stroke();

      const columns = width < 430 ? 13 : 19;
      const rows = width < 430 ? 9 : 11;
      const gapX = (width - 54) / Math.max(1, columns - 1);
      const gapY = (height - 62) / Math.max(1, rows - 1);
      const countNode = $('#field-count');
      if (countNode) countNode.textContent = String(columns * rows);

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          const x = 27 + col * gapX;
          const y = 47 + row * gapY;
          let angle = Math.sin(x * 0.012 + t * 2 + row * 0.22) * 0.8
            + Math.cos(y * 0.015 - t * 1.4) * 0.65;
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < 120 && distance > 1) angle += (1 - distance / 120) * 2.4;
          const length = 7 + (Math.sin(angle + t) + 1) * 3;
          const r = 94 + Math.round((Math.sin(angle) + 1) * 30);
          const g = 164 + Math.round((Math.cos(angle) + 1) * 30);
          ctx.strokeStyle = `rgba(${r}, ${g}, 183, ${0.34 + (row / rows) * 0.25})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x - Math.cos(angle) * length * 0.5, y - Math.sin(angle) * length * 0.5);
          ctx.lineTo(x + Math.cos(angle) * length * 0.5, y + Math.sin(angle) * length * 0.5);
          ctx.stroke();
          ctx.fillStyle = 'rgba(142, 201, 173, .55)';
          ctx.fillRect(x - 1, y - 1, 2, 2);
        }
      }
      void dt;
    };

    const loop = (now) => {
      if (!running) return;
      draw(now, 0);
      frames++;
      if (now - lastFpsTime > 1200) {
        const fps = Math.round(frames * 1000 / (now - lastFpsTime));
        const fpsNode = $('#demo-fps');
        if (fpsNode) fpsNode.textContent = `${fps} FPS`;
        frames = 0;
        lastFpsTime = now;
      }
      if (!reducedMotion.matches) frame = requestAnimationFrame(loop);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (reducedMotion.matches) draw(performance.now(), 0);
      else frame = requestAnimationFrame(loop);
    };

    new ResizeObserver(resize).observe(canvas);
    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
    });
    canvas.addEventListener('pointerleave', () => { pointer.x = -9999; pointer.y = -9999; });
    reducedMotion.addEventListener('change', start);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        if (visible && !running) { running = true; start(); }
        else if (!visible && running) { running = false; cancelAnimationFrame(frame); }
      }, { threshold: 0.05 }).observe(canvas);
    }
    start();
  }

  /* 顶部导航滚动阴影：轻量原生监听，动画库未加载时依然生效。 */
  const header = $('.site-header');
  if (header) {
    let ticking = false;
    const syncHeader = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 10);
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(syncHeader);
        ticking = true;
      }
    }, { passive: true });
    syncHeader();
  }

  /* 安装包托管下载：同源流式进度 → 停滞/失败自动切换镜像 → 完成后本地 SHA256 自检。
     任何环节失效时，面板内始终保留浏览器原生直链与镜像链接作为最终落点。 */
  const installerButton = $('#installer-download');
  if (installerButton) {
    const panel = $('#installer-panel');
    const bar = $('#installer-bar');
    const progressbar = $('#installer-progressbar');
    const statusEl = $('#installer-status');
    const percentEl = $('#installer-percent');
    const metaEl = $('#installer-meta');
    const verifyEl = $('#installer-verify');
    const cancelBtn = $('#installer-cancel');
    const retryBtn = $('#installer-retry');
    const directLink = $('#installer-direct');
    const mirrorLink = $('#installer-mirror');
    const downloadLabel = $('#installer-download-label');

    const formatBytes = (value) => {
      if (!Number.isFinite(value) || value <= 0) return '0 MB';
      if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`;
      return `${Math.max(1, Math.round(value / 1024))} KB`;
    };

    const setView = (state) => {
      panel.dataset.state = state;
      // 离开下载进度态时统一清除“未知总长度”流光，避免残留到完成/错误/取消态。
      if (state !== 'downloading') bar.classList.remove('is-indeterminate');
      const busy = state === 'connecting' || state === 'downloading' || state === 'verifying';
      cancelBtn.hidden = !busy;
      retryBtn.hidden = busy || state === 'idle';
      if (state === 'connecting') statusEl.textContent = text.downloadConnecting;
      if (state === 'downloading') statusEl.textContent = text.downloadReceiving;
      if (state === 'verifying') statusEl.textContent = text.downloadVerifying;
      if (state === 'done') statusEl.textContent = text.downloadDone;
      if (state === 'cancelled') statusEl.textContent = text.downloadCancelled;
      if (state === 'error') statusEl.textContent = text.downloadFailed;
    };

    const showVerify = (kind, message) => {
      verifyEl.hidden = false;
      verifyEl.className = `download-verify ${kind}`;
      verifyEl.replaceChildren();
      if (kind === 'ok') {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.innerHTML = '<use href="#i-check"></use>';
        verifyEl.appendChild(svg);
      }
      const span = document.createElement('span');
      span.textContent = message;
      verifyEl.appendChild(span);
    };

    const triggerSave = (href, name) => {
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.download = name;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    };

    // 流式读取；连接超时 20 秒，数据停滞超过 20 秒即中止，交由上层切换下载源。
    const fetchStream = async (url, outerSignal, onProgress) => {
      const inner = new AbortController();
      const onOuterAbort = () => inner.abort();
      if (outerSignal.aborted) inner.abort();
      else outerSignal.addEventListener('abort', onOuterAbort, { once: true });

      let response;
      const connectTimer = setTimeout(() => inner.abort(), 20000);
      try {
        response = await fetch(url, { signal: inner.signal });
      } finally {
        clearTimeout(connectTimer);
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const total = Number(response.headers.get('content-length')) || 0;
      if (!response.body) {
        const blob = await response.blob();
        onProgress?.(blob.size, total || blob.size, 0);
        return blob;
      }

      const reader = response.body.getReader();
      const chunks = [];
      let received = 0;
      let windowStart = performance.now();
      let windowBytes = 0;
      let lastDataAt = performance.now();
      let speed = 0;

      const stallTimer = setInterval(() => {
        if (performance.now() - lastDataAt > 20000) inner.abort();
      }, 1000);

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.length;
          lastDataAt = performance.now();
          const now = performance.now();
          if (now - windowStart >= 300) {
            speed = ((received - windowBytes) * 1000) / (now - windowStart);
            // 如实回传 total：服务器未给 Content-Length 时为 0，由 UI 切换为不确定进度。
            onProgress?.(received, total, speed);
            windowStart = now;
            windowBytes = received;
          }
        }
      } finally {
        clearInterval(stallTimer);
        outerSignal.removeEventListener('abort', onOuterAbort);
      }
      return new Blob(chunks, { type: 'application/octet-stream' });
    };

    let runToken = 0;
    let activeController = null;
    let userCancelled = false;
    let savedObjectUrl = null;
    let currentFileName = 'Vectra-Setup-0.2.0-x64.exe';

    const startDownload = async () => {
      const token = ++runToken;
      userCancelled = false;
      activeController = new AbortController();
      const { signal } = activeController;

      if (savedObjectUrl) {
        URL.revokeObjectURL(savedObjectUrl);
        savedObjectUrl = null;
      }

      panel.hidden = false;
      verifyEl.hidden = true;
      verifyEl.className = 'download-verify';
      bar.style.width = '0%';
      percentEl.textContent = '0%';
      progressbar.setAttribute('aria-valuenow', '0');
      metaEl.textContent = '';
      downloadLabel.textContent = text.downloadReceiving;
      setView('connecting');

      const installer = window.VECTRA_RELEASE?.installer;
      const expectedSha = (installer?.sha256 || '').toLowerCase();
      currentFileName = installer?.file || currentFileName;
      const sources = [installerButton.href, mirrorLink?.href].filter(Boolean);

      let blob = null;
      let usedMirror = false;

      for (let index = 0; index < sources.length; index += 1) {
        if (token !== runToken || signal.aborted) return;
        if (index === 1) {
          usedMirror = true;
          setView('connecting');
          statusEl.textContent = text.downloadSwitchMirror;
          bar.style.width = '0%';
          percentEl.textContent = '0%';
        }
        try {
          blob = await fetchStream(sources[index], signal, (received, total, speed) => {
            if (token !== runToken) return;
            if (panel.dataset.state !== 'downloading') setView('downloading');
            if (total > 0) {
              // 已知总长度：显示真实百分比、已下载/总大小与实时速度。
              bar.classList.remove('is-indeterminate');
              const percent = Math.min(100, (received / total) * 100);
              bar.style.width = `${percent.toFixed(1)}%`;
              percentEl.textContent = `${percent.toFixed(0)}%`;
              progressbar.setAttribute('aria-valuenow', String(Math.round(percent)));
              metaEl.textContent = `${formatBytes(received)} / ${formatBytes(total)} · ${formatBytes(speed)}/s`;
            } else {
              // 分块传输且无 Content-Length：只显示已下载量与速度，用流光表达进行中，不伪造 100%。
              bar.classList.add('is-indeterminate');
              bar.style.width = '100%';
              percentEl.textContent = formatBytes(received);
              progressbar.removeAttribute('aria-valuenow');
              metaEl.textContent = `${formatBytes(received)} · ${formatBytes(speed)}/s`;
            }
          });
          break;
        } catch (error) {
          // 保留控制台原因，便于排查真实用户的网络/中断问题（不影响界面兜底）。
          console.warn('[vectra] 下载源读取失败：', sources[index], error && error.name, error && error.message, error);
          if (userCancelled || signal.aborted) {
            setView('cancelled');
            downloadLabel.textContent = text.downloadAgain;
            return;
          }
          if (index === sources.length - 1) {
            setView('error');
            showVerify('bad', text.downloadMirrorFailed);
            downloadLabel.textContent = text.downloadRetry;
            return;
          }
          // 否则进入下一个源（镜像）。
        }
      }

      if (!blob || token !== runToken) return;

      try {
        setView('verifying');
        if (window.crypto?.subtle) {
          // SubtleCrypto.digest 只接受 ArrayBuffer/ArrayBufferView，必须先把完整 Blob 读成 ArrayBuffer。
          const buffer = await blob.arrayBuffer();
          const digest = await window.crypto.subtle.digest('SHA-256', buffer);
          const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
          if (!expectedSha || hex === expectedSha) {
            showVerify('ok', text.downloadVerifiedOk);
          } else {
            showVerify('bad', `${text.downloadVerifiedBad} (${hex.slice(0, 16)}…)`);
          }
        } else {
          showVerify('pending', text.downloadNoCrypto);
        }

        savedObjectUrl = URL.createObjectURL(blob);
        triggerSave(savedObjectUrl, currentFileName);
        setView('done');
        // 内联宽度优先级高于样式表的 done 规则，完成时显式置满，避免进度条停在节流后的非 100%。
        bar.style.width = '100%';
        percentEl.textContent = '100%';
        progressbar.setAttribute('aria-valuenow', '100');
        metaEl.textContent = `${formatBytes(blob.size)} · ${usedMirror ? text.downloadMirror : text.downloadBrowser}`;
        downloadLabel.textContent = text.downloadAgain;
        retryBtn.textContent = text.downloadSaveAgain;
      } catch (error) {
        console.warn('[vectra] 校验或保存失败：', error && error.name, error && error.message, error);
        setView('error');
        showVerify('bad', text.downloadMirrorFailed);
        downloadLabel.textContent = text.downloadRetry;
      }
    };

    installerButton.addEventListener('click', (event) => {
      // 保留中键、Ctrl/⌘+点击等“打开新标签”的浏览器原生行为。
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (['connecting', 'downloading', 'verifying'].includes(panel.dataset.state)) return;
      startDownload();
    });

    cancelBtn.addEventListener('click', () => {
      userCancelled = true;
      runToken += 1;
      activeController?.abort();
      setView('cancelled');
      downloadLabel.textContent = text.downloadAgain;
    });

    retryBtn.addEventListener('click', () => {
      if (panel.dataset.state === 'done' && savedObjectUrl) {
        triggerSave(savedObjectUrl, currentFileName);
        return;
      }
      startDownload();
    });

    // 初始静态文案兜底（英文页的主体翻译由构建脚本完成）。
    statusEl.textContent = text.downloadReady;
    cancelBtn.textContent = text.downloadCancel;
    retryBtn.textContent = text.downloadRetry;
    directLink.textContent = text.downloadBrowser;
    if (mirrorLink) mirrorLink.textContent = text.downloadMirror;
  }
})();
