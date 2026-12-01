const btnEn = document.getElementById('btnEn');
const btnZh = document.getElementById('btnZh');

const langBox = document.querySelector('.language');
const langShortcut = document.querySelector('.language-shortcut');
const siteNav = document.querySelector('.site-nav');
const brand = siteNav.querySelector('.brand');
const navLinks = siteNav.querySelector('.nav-links');
const sections = Array.from(navLinks.querySelectorAll('a[href^="#"]'), link => ({
  link,
  section: document.getElementById(link.hash.slice(1)),
}));
let currentLink;
let navFrame = 0;

function updateNavScrollState() {
  navFrame = 0;
  const readingLine = siteNav.getBoundingClientRect().bottom + window.innerHeight * .18;
  let next = brand;
  for (const {link, section} of sections) {
    if (section.getBoundingClientRect().top <= readingLine) next = link;
  }
  if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
    // On tall screens two anchors can share the same final scroll position.
    const anchoredSection = sections.find(({link, section}) =>
      link.hash === location.hash && section.getBoundingClientRect().top >= parseFloat(getComputedStyle(section).scrollMarginTop) - 2
    );
    next = anchoredSection?.link ?? sections[sections.length - 1].link;
  }
  siteNav.classList.toggle('is-scrolled', window.scrollY > 24);
  if (currentLink !== next) {
    currentLink?.removeAttribute('aria-current');
    next.setAttribute('aria-current', 'location');
    currentLink = next;
  }
  navLinks.classList.toggle('has-current', next !== brand);
  if (next !== brand) {
    navLinks.style.setProperty('--current-x', `${next.offsetLeft}px`);
    navLinks.style.setProperty('--current-width', `${next.offsetWidth}px`);
  }
}

function scheduleNavUpdate() {
  if (!navFrame) navFrame = requestAnimationFrame(updateNavScrollState);
}

window.addEventListener('scroll', scheduleNavUpdate, { passive: true });
window.addEventListener('resize', scheduleNavUpdate);
window.addEventListener('hashchange', scheduleNavUpdate);
window.addEventListener('pageshow', scheduleNavUpdate);
const navLayoutObserver = new ResizeObserver(scheduleNavUpdate);
navLayoutObserver.observe(navLinks);
navLayoutObserver.observe(document.querySelector('main'));

function moveLangThumb() {
  const active = langBox.querySelector('.lang-btn.active');
  if (!active?.offsetWidth) return;
  langBox.style.setProperty('--thumb-x', `${active.offsetLeft}px`);
  langBox.style.setProperty('--thumb-w', `${active.offsetWidth}px`);
}

function applyLanguage(language) {
  language = language === 'en' ? 'en' : 'zh';
  document.documentElement.lang = language;
  btnEn.classList.toggle('active', language === 'en');
  btnZh.classList.toggle('active', language === 'zh');
  btnEn.setAttribute('aria-pressed', String(language === 'en'));
  btnZh.setAttribute('aria-pressed', String(language === 'zh'));
  moveLangThumb();

  document.querySelectorAll('[data-en][data-zh]').forEach((element) => {
    element.innerHTML = element.dataset[language];
  });
  siteNav.querySelectorAll('[data-label-en]').forEach(element => {
    element.setAttribute('aria-label', language === 'en' ? element.dataset.labelEn : element.dataset.labelZh);
  });
  const showEnglish = language === 'zh';
  langShortcut.lang = showEnglish ? 'en' : 'zh';
  langShortcut.textContent = showEnglish ? 'EN' : '中文';
  langShortcut.setAttribute('aria-label', showEnglish ? 'Switch to English' : '切换到中文');
  scheduleNavUpdate();

  try { localStorage.setItem('portfolio-language', language); } catch { /* Storage may be unavailable in private browsing. */ }
}

function switchLanguage(language) {
  const current = document.documentElement.lang === 'zh' ? 'zh' : 'en';
  if (language === current) return;
  // Move the toggle thumb immediately so its slide isn't frozen by the page transition
  btnEn.classList.toggle('active', language === 'en');
  btnZh.classList.toggle('active', language === 'zh');
  moveLangThumb();
  if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.startViewTransition(() => applyLanguage(language));
  } else {
    applyLanguage(language);
  }
}

btnEn.addEventListener('click', () => { if (!dragMoved) switchLanguage('en'); });
btnZh.addEventListener('click', () => { if (!dragMoved) switchLanguage('zh'); });
langShortcut.addEventListener('click', () => switchLanguage(langShortcut.lang));
let savedLanguage = document.documentElement.lang;
try { savedLanguage = localStorage.getItem('portfolio-language') || savedLanguage; } catch { /* Use the page language when storage is unavailable. */ }
applyLanguage(savedLanguage);

// --- Draggable thumb ---
let dragging = false;
let dragMoved = false;

const lerp = (a, b, t) => a + (b - a) * t;

function dragTo(clientX) {
  const rect = langBox.getBoundingClientRect();
  const x = clientX - rect.left;
  const cEn = btnEn.offsetLeft + btnEn.offsetWidth / 2;
  const cZh = btnZh.offsetLeft + btnZh.offsetWidth / 2;
  const t = Math.min(1, Math.max(0, (x - cEn) / (cZh - cEn)));
  const w = lerp(btnEn.offsetWidth, btnZh.offsetWidth, t);
  langBox.style.setProperty('--thumb-x', `${lerp(cEn, cZh, t) - w / 2}px`);
  langBox.style.setProperty('--thumb-w', `${w}px`);
  return t;
}

let dragStartX = 0;

langBox.addEventListener('pointerdown', (event) => {
  dragging = true;
  dragMoved = false;
  dragStartX = event.clientX;
});

langBox.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  // Ignore sub-pixel jitter so normal clicks aren't treated as drags
  if (!dragMoved && Math.abs(event.clientX - dragStartX) < 3) return;
  if (!dragMoved) {
    dragMoved = true;
    langBox.classList.add('dragging');
    langBox.setPointerCapture(event.pointerId);
  }
  dragTo(event.clientX);
});

langBox.addEventListener('pointerup', (event) => {
  if (!dragging) return;
  dragging = false;
  langBox.classList.remove('dragging');
  if (dragMoved) {
    const t = dragTo(event.clientX);
    switchLanguage(t < 0.5 ? 'en' : 'zh');
    moveLangThumb();
    // Let the click event (fired right after pointerup) see dragMoved, then reset
    setTimeout(() => { dragMoved = false; }, 0);
  }
});

langBox.addEventListener('pointercancel', () => {
  dragging = false;
  langBox.classList.remove('dragging');
  dragMoved = false;
  moveLangThumb();
});

// --- Interactive terminal ---
const term = document.getElementById('terminal');
if (term) {
  const body = document.getElementById('termBody');
  const hints = document.getElementById('termHints');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PROJECTS = [
    ['braeburn/', 'braeburn-project.html'],
    ['softsignal/', 'softsignal-project.html'],
    ['airport-kiosk/', 'sna-project.html'],
    ['mercari-nav/', 'mercari-mockup.html'],
    ['pocket-market/', 'pocket-market-mockup.html'],
    ['token-atm/', 'token-atm-mockup.html'],
    ['tmge/', 'tmge-mockup.html'],
  ];
  let inputEnabled = false;
  let buffer = '';
  let caret = null;
  let inputLine = null;

  const scrollDown = () => { body.scrollTop = body.scrollHeight; };
  const wait = (ms) => (reduced ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));

  function print(html) {
    const line = document.createElement('div');
    line.innerHTML = html;
    body.appendChild(line);
    scrollDown();
  }

  const projectsHTML = () => PROJECTS.map(([name, href]) => `<a href="${href}">${name}</a>`).join('  ');

  async function typeLine(text) {
    const line = document.createElement('div');
    line.className = 't-cmd';
    const c = document.createElement('span');
    c.className = 't-caret';
    c.textContent = '▊';
    line.appendChild(c);
    body.appendChild(line);
    for (const ch of text) {
      c.before(document.createTextNode(ch));
      scrollDown();
      await wait(42);
    }
    c.remove();
  }

  const COMMANDS = {
    help() { print(`<span class="t-dim">available commands:</span>\n<span class="t-out">help · ls · whoami · status · work · about · contact · resume · zh · en · clear · sudo hire-me</span>`); },
    ls() { print(`<span class="t-out">${projectsHTML()}</span>`); },
    whoami() { print('<span class="t-out">Xu Wang — designer × engineer</span>'); },
    status() { print('<span class="t-out"><span class="t-ok">●</span> available for product design opportunities</span>'); },
    work() { print('<span class="t-dim">navigating to selected work…</span>'); document.getElementById('work').scrollIntoView({ behavior: 'smooth' }); },
    about() { print('<span class="t-dim">navigating to about…</span>'); document.getElementById('about').scrollIntoView({ behavior: 'smooth' }); },
    contact() { print('<span class="t-out">→ <a href="mailto:xu.info@gmail.com">xu.info@gmail.com</a></span>'); },
    resume() { print('<span class="t-dim">opening résumé…</span>'); window.open('resume.html', '_blank'); },
    clear() { body.innerHTML = ''; },
    zh() { switchLanguage('zh'); print('<span class="t-ok">✓ 已切换到中文</span>'); },
    en() { switchLanguage('en'); print('<span class="t-ok">✓ switched to English</span>'); },
  };
  COMMANDS['sudo hire-me'] = () => { print('<span class="t-ok">✓ permission granted — opening résumé</span>'); window.open('resume.html', '_blank'); };
  COMMANDS['sudo hire me'] = COMMANDS['sudo hire-me'];
  COMMANDS['cd work'] = COMMANDS.work;
  COMMANDS['ls projects/'] = COMMANDS.ls;

  function newPrompt() {
    inputLine = document.createElement('div');
    inputLine.innerHTML = '<span class="t-dim">xu@portfolio</span> <span class="t-cmd">›</span> <span class="t-input t-out"></span>';
    caret = document.createElement('span');
    caret.className = 't-caret';
    caret.textContent = '▊';
    inputLine.appendChild(caret);
    body.appendChild(inputLine);
    scrollDown();
    buffer = '';
    inputEnabled = true;
  }

  const renderBuffer = () => { inputLine.querySelector('.t-input').textContent = buffer; scrollDown(); };

  function run(raw) {
    const cmd = raw.trim().toLowerCase();
    inputEnabled = false;
    caret.remove();
    if (cmd) {
      const fn = COMMANDS[cmd];
      if (fn) fn();
      else print(`<span class="t-dim">command not found: ${cmd.replace(/[<>&]/g, '')} — try 'help'</span>`);
    }
    newPrompt();
  }

  term.addEventListener('keydown', (event) => {
    if (event.target.closest('a, button, input, textarea, select')) return;
    if (!inputEnabled) return;
    if (event.key === 'Enter') { event.preventDefault(); run(buffer); }
    else if (event.key === 'Backspace') { event.preventDefault(); buffer = buffer.slice(0, -1); renderBuffer(); }
    else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey) { event.preventDefault(); buffer += event.key; renderBuffer(); }
  });
  term.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('a, button')) term.focus({ preventScroll: true });
  });

  ['help', 'work', 'sudo hire-me', '中文'].forEach((label) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.addEventListener('click', () => {
      if (!inputEnabled) return;
      buffer = label === '中文' ? 'zh' : label;
      renderBuffer();
      run(buffer);
    });
    hints.appendChild(btn);
  });

  (async function boot() {
    await wait(500);
    await typeLine('> whoami');
    await wait(160);
    COMMANDS.whoami();
    await wait(420);
    await typeLine('> ls projects/');
    await wait(160);
    COMMANDS.ls();
    await wait(420);
    await typeLine('> status');
    await wait(160);
    COMMANDS.status();
    await wait(480);
    print('<span class="t-dim">type \'help\' to explore — or just click around</span>');
    newPrompt();
  })();
}

// Enable thumb animation only after initial position is set (no slide-in on page load)
requestAnimationFrame(() => requestAnimationFrame(() => langBox.classList.add('ready')));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveLangThumb);
window.addEventListener('resize', moveLangThumb);

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('visible');
    revealObserver.unobserve(entry.target);
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));

function resizePreview(preview) {
  if (preview.closest('details:not([open])') || !preview.clientWidth) return;
  const scale = preview.clientWidth / 900;
  const height = `${560 * scale + 34}px`;
  if (preview.style.height !== height) preview.style.height = height;
  preview.querySelectorAll('iframe').forEach((iframe) => { iframe.style.transform = `scale(${scale})`; });
}

function resizePreviews() {
  document.querySelectorAll('.project-preview').forEach(resizePreview);
}

resizePreviews();
window.addEventListener('resize', resizePreviews);
document.querySelectorAll('.project-preview iframe').forEach((iframe) => iframe.addEventListener('load', () => {
  if (iframe.getAttribute('src')) iframe.classList.add('is-ready');
  resizePreview(iframe.closest('.project-preview'));
}));

function loadArchivePreviews(container) {
  container.querySelectorAll('iframe[data-src]').forEach((iframe) => {
    iframe.classList.remove('is-ready');
    iframe.src = iframe.dataset.src;
    delete iframe.dataset.src;
  });
}

// Prepare local mockups before hover so document loading does not compete with motion.
const archive = document.querySelector('.project-archive');
if (archive) {
  const archiveWarmup = new IntersectionObserver((entries) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    loadArchivePreviews(archive);
    archiveWarmup.disconnect();
  }, { rootMargin: '600px' });
  archiveWarmup.observe(archive);
}

// Animate the details shell as well as its contents, retaining native semantics.
const archiveReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('details.archive-item').forEach((item) => {
  const summary = item.querySelector('summary');
  const preview = item.querySelector('.archive-preview');
  let openTimer;
  let closeTimer;
  let mouseInside = false;
  let targetOpen = item.open;
  let expectedOpen = item.open;
  let heightAnimation = null;
  let contentAnimation = null;

  const clearTimers = () => {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
  };

  const preparePreview = () => {
    if (!item.open) return;
    loadArchivePreviews(item);
    // The iframe's scaled height must be known before measuring the open panel.
    resizePreview(item.querySelector('.project-preview'));
  };

  const setNativeOpen = (open) => {
    expectedOpen = open;
    item.open = open;
  };

  const cancelAnimations = () => {
    if (heightAnimation) {
      heightAnimation.onfinish = null;
      heightAnimation.cancel();
      heightAnimation = null;
    }
    if (contentAnimation) {
      contentAnimation.cancel();
      contentAnimation = null;
    }
  };

  const settle = () => {
    setNativeOpen(targetOpen);
    cancelAnimations();
    item.style.removeProperty('height');
    item.style.removeProperty('overflow');
    item.classList.remove('is-animating');
    if (targetOpen) preparePreview();
  };

  const setExpanded = (open) => {
    if (open === targetOpen && (heightAnimation || item.open === open)) return;
    targetOpen = open;

    if (archiveReducedMotion.matches || typeof item.animate !== 'function') {
      settle();
      return;
    }

    // Reverse the same timeline in place: no new easing start or layout measurement.
    const playTowardTarget = () => {
      [heightAnimation, contentAnimation].forEach((animation) => {
        animation.updatePlaybackRate(open ? 1 : -1.15);
        animation.play();
      });
    };
    if (heightAnimation) {
      playTowardTarget();
      return;
    }

    const wasOpen = item.open;
    setNativeOpen(true);
    item.style.removeProperty('height');
    preparePreview();

    const style = getComputedStyle(item);
    const closedHeight = summary.getBoundingClientRect().height
      + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)
      + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const fullHeight = item.getBoundingClientRect().height;
    item.style.height = `${fullHeight}px`;
    item.style.overflow = 'hidden';
    item.classList.add('is-animating');

    const timing = { duration: 520, easing: 'cubic-bezier(.32,0,.2,1)', fill: 'both' };
    const animation = item.animate([
      { height: `${closedHeight}px` },
      { height: `${fullHeight}px` },
    ], timing);
    heightAnimation = animation;
    contentAnimation = preview.animate([
      { opacity: 0, transform: 'translateY(6px)', offset: 0 },
      { opacity: 0, transform: 'translateY(6px)', offset: .12 },
      { opacity: 1, transform: 'translateY(0)', offset: .85 },
      { opacity: 1, transform: 'translateY(0)', offset: 1 },
    ], timing);
    [heightAnimation, contentAnimation].forEach((motion) => {
      motion.pause();
      motion.currentTime = wasOpen ? timing.duration : 0;
    });
    animation.onfinish = () => {
      if (heightAnimation === animation) settle();
    };
    playTowardTarget();
  };

  const closeIfOutside = () => {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      if (!mouseInside && !item.contains(document.activeElement)) setExpanded(false);
    }, 200);
  };

  item.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    mouseInside = true;
    clearTimers();
    openTimer = setTimeout(() => { setExpanded(true); }, heightAnimation ? 0 : 60);
  });
  item.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    mouseInside = false;
    clearTimeout(openTimer);
    closeIfOutside();
  });
  item.addEventListener('focusin', (event) => {
    clearTimeout(closeTimer);
    if (preview.contains(event.target) && !targetOpen) setExpanded(true);
  });
  item.addEventListener('focusout', closeIfOutside);
  item.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || (!item.open && !heightAnimation)) return;
    event.preventDefault();
    clearTimers();
    setExpanded(false);
    summary.focus({ preventScroll: true });
  });
  summary.addEventListener('click', (event) => {
    event.preventDefault();
    clearTimers();
    setExpanded(!targetOpen);
  });
  item.addEventListener('toggle', () => {
    // Internal open/close events are expected; external changes settle directly.
    if (item.open !== expectedOpen) {
      clearTimers();
      targetOpen = item.open;
      settle();
    }
  });
  window.addEventListener('resize', () => {
    clearTimers();
    if (heightAnimation) settle();
  });
  archiveReducedMotion.addEventListener('change', () => {
    if (archiveReducedMotion.matches) {
      clearTimers();
      settle();
    }
  });
  preparePreview();
});

const glassSurfaces = document.querySelectorAll(
  '.site-nav, .hero-playground, .project, .mini-project, .contact'
);

glassSurfaces.forEach((surface) => {
  surface.addEventListener('pointermove', (event) => {
    const bounds = surface.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * 100;
    const y = ((event.clientY - bounds.top) / bounds.height) * 100;
    surface.style.setProperty('--glass-x', `${x}%`);
    surface.style.setProperty('--glass-y', `${y}%`);
  });

  surface.addEventListener('pointerleave', () => {
    surface.style.setProperty('--glass-x', '50%');
    surface.style.setProperty('--glass-y', '20%');
  });
});
