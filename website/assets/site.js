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
  } : {
    openNavigation: '打开导航',
    closeNavigation: '关闭导航',
    sourceArchive: 'ZIP 源码包',
    checksumPending: 'SHA256 见发布校验文件',
    completed: '已完成',
    markedComplete: '已标记为学完',
    markComplete: '标记为已学完',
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
})();
