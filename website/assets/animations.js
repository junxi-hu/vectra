/*
 * Vectra 官网滚动动效
 * 依赖本地 GSAP + ScrollTrigger；库加载失败或系统开启“减少动态效果”时整体退出，
 * 所有内容保持默认可见，不影响下载、教程与筛选等核心功能。
 */
(() => {
  'use strict';

  /* 滚动监听导航高亮：不依赖 GSAP，优先保证可用性。 */
  const navLinks = new Map();
  document.querySelectorAll('.desktop-nav a[href^="#"]').forEach((link) => {
    const section = document.querySelector(link.getAttribute('href'));
    if (section) navLinks.set(section, link);
  });
  if (navLinks.size && 'IntersectionObserver' in window) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const link = navLinks.get(entry.target);
        if (!link || !entry.isIntersecting) return;
        navLinks.forEach((item) => item.classList.remove('is-active'));
        link.classList.add('is-active');
      });
    }, { rootMargin: '-40% 0px -55% 0px', threshold: 0 });
    navLinks.forEach((_, section) => spy.observe(section));
  }

  if (!window.gsap || !window.ScrollTrigger) return;
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  // 系统开启“减少动态效果”时不做任何入场或滚动动画。
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const isCompact = () => window.innerWidth <= 900;

  /* 首屏时间线：按信息层级依次进入。 */
  if (document.querySelector('.hero-copy')) {
    const hero = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.06 });
    hero
      .from('.release-line', { y: 14, opacity: 0, duration: 0.5 })
      .from('.hero h1', { y: 32, opacity: 0, duration: 0.85 }, '-=0.26')
      .from('.hero-lead', { y: 22, opacity: 0, duration: 0.65 }, '-=0.55')
      .from('.hero-actions > *', { y: 18, opacity: 0, duration: 0.55, stagger: 0.1 }, '-=0.42')
      .from('.hero-meta > span', { y: 12, opacity: 0, duration: 0.45, stagger: 0.07 }, '-=0.34');
    if (document.querySelector('.hero-instrument')) {
      // GSAP 会读取样式表中 .35deg 的初始旋转并作为终点，不会覆盖原有倾斜设计。
      hero.from('.hero-instrument', { y: 44, opacity: 0, scale: 0.982, duration: 1.05, ease: 'power4.out' }, '-=0.88');
    }
  }

  /* 滚动进入视口时的分组显现；选择器不存在的分组直接跳过。 */
  const groups = [
    { selector: '.fact-grid > div', y: 22, stagger: 0.09 },
    { selector: '.section-heading', y: 28 },
    { selector: '.pipeline-node', y: 24, stagger: 0.12 },
    { selector: '.pipeline-line', opacityOnly: true, stagger: 0.1 },
    { selector: '.workflow-note', y: 20 },
    { selector: '.download-grid > *', y: 34, stagger: 0.12 },
    { selector: '.install-steps > h3', y: 18 },
    { selector: '.install-steps ol > li', y: 22, stagger: 0.1 },
    { selector: '.lesson-list', x: -26 },
    { selector: '.lesson-content', y: 28 },
    { selector: '.help-details', y: 20 },
    { selector: '.edition-table-wrap', y: 26 },
    { selector: '.version-note', y: 18 },
    { selector: '.updates-intro', y: 26 },
    { selector: '.update-entry', y: 24, stagger: 0.08 },
    { selector: '.closing-inner > *', y: 26, stagger: 0.12 },
    { selector: '.footer-grid > *', y: 18, stagger: 0.08 },
  ];

  groups.forEach((group) => {
    const targets = gsap.utils.toArray(group.selector);
    if (!targets.length) return;
    const hiddenVars = { opacity: 0 };
    if (!group.opacityOnly) {
      hiddenVars.x = group.x ?? 0;
      hiddenVars.y = group.y ?? 24;
    }
    gsap.set(targets, hiddenVars);
    ScrollTrigger.batch(targets, {
      start: 'top 89%',
      once: true,
      onEnter: (batch) => {
        gsap.to(batch, {
          opacity: 1,
          x: 0,
          y: 0,
          duration: group.duration ?? 0.7,
          ease: 'power3.out',
          stagger: group.stagger ?? 0,
          overwrite: true,
        });
      },
    });
  });

  /* 教程切换：站点脚本已同步替换文本，这里对面板做一次轻量过渡。 */
  const lessonPanel = document.querySelector('#lesson-panel');
  if (lessonPanel) {
    document.querySelectorAll('.lesson-item').forEach((item) => {
      item.addEventListener('click', () => {
        gsap.fromTo(
          lessonPanel,
          { opacity: 0.35, y: 10 },
          { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out', overwrite: true },
        );
      });
    });
  }

  /* 桌面端 Hero 视差：仅使用 transform；窄屏与触屏关闭以保证流畅。 */
  if (!isCompact()) {
    const heroEl = document.querySelector('.hero');
    if (heroEl && document.querySelector('.hero-copy')) {
      gsap.to('.hero-copy', {
        yPercent: -5,
        ease: 'none',
        scrollTrigger: { trigger: heroEl, start: 'top top', end: 'bottom top', scrub: true },
      });
    }
    if (heroEl && document.querySelector('.hero-instrument')) {
      gsap.to('.hero-instrument', {
        yPercent: 6,
        ease: 'none',
        scrollTrigger: { trigger: heroEl, start: 'top top', end: 'bottom top', scrub: true },
      });
    }
  }

  /* 更新公告筛选会改变条目显隐，等待布局稳定后重算触发位置。 */
  document.addEventListener('click', (event) => {
    if (event.target.closest && event.target.closest('.filter-button')) {
      window.setTimeout(() => ScrollTrigger.refresh(), 60);
      window.setTimeout(() => ScrollTrigger.refresh(), 320);
    }
  });

  /* 字体与完整资源加载后刷新位置，避免高度变化导致触发点偏移。 */
  window.addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh()).catch(() => {});
  }
})();
