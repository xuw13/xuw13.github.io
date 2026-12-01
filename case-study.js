(() => {
  const nav = document.getElementById('nav');
  const contents = nav.querySelector('.case-contents');
  const list = nav.querySelector('.nav-links');
  const buttons = nav.querySelectorAll('.lang-btn');
  const compact = matchMedia('(max-width: 860px)');
  const entries = Array.from(list.querySelectorAll('a[href^="#"]'), link => ({
    link, section: document.querySelector(link.hash),
  }));
  const chapters = Array.from(document.querySelectorAll('section[id]')).filter(section =>
    entries.some(entry => entry.section === section)
  );
  let current;
  let frame = 0;

  function updatePosition() {
    frame = 0;
    const line = nav.getBoundingClientRect().bottom + innerHeight * .16;
    let chapter;
    for (const section of chapters) {
      if (section.getBoundingClientRect().top > line) break;
      chapter = section;
    }
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      chapter = chapters[chapters.length - 1];
    }
    nav.classList.toggle('scrolled', scrollY > 24);
    if (current === chapter) return;
    current = chapter;
    list.querySelectorAll('[aria-current]').forEach(link => link.removeAttribute('aria-current'));
    list.querySelectorAll('.is-current').forEach(item => item.classList.remove('is-current'));
    // A chapter may have both a group heading and a more specific menu entry.
    const selected = entries.filter(entry => entry.section === chapter).pop();
    if (selected) {
      selected.link.setAttribute('aria-current', 'location');
      selected.link.closest('.nav-links > li').classList.add('is-current');
    }
  }
  function schedulePosition() {
    if (!frame) frame = requestAnimationFrame(updatePosition);
  }

  function closeContents() { contents.setAttribute('aria-expanded', 'false'); }
  contents.addEventListener('click', () => {
    contents.setAttribute('aria-expanded', String(contents.getAttribute('aria-expanded') !== 'true'));
  });
  list.addEventListener('click', event => {
    if (event.target.closest('a')) closeContents();
  });
  document.addEventListener('pointerdown', event => {
    if (!nav.contains(event.target)) closeContents();
  });
  nav.addEventListener('focusout', event => {
    if (!nav.contains(event.relatedTarget)) closeContents();
  });
  nav.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (compact.matches && contents.getAttribute('aria-expanded') === 'true') {
      closeContents();
      contents.focus();
    } else if (!compact.matches && event.target.closest('.nav-drop')) {
      const group = event.target.closest('.nav-drop');
      group.querySelector('.nav-top').focus();
      group.classList.add('dismissed');
    }
  });
  list.querySelectorAll('.nav-drop').forEach(group => {
    group.addEventListener('pointerenter', () => group.classList.remove('dismissed'));
    group.addEventListener('focusout', event => {
      if (!group.contains(event.relatedTarget)) group.classList.remove('dismissed');
    });
    group.querySelector('.nav-top').addEventListener('keydown', event => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        group.classList.remove('dismissed');
        group.querySelector('.nav-menu a').focus();
      }
    });
  });
  compact.addEventListener('change', closeContents);
  addEventListener('scroll', schedulePosition, {passive: true});
  addEventListener('resize', schedulePosition);
  addEventListener('pageshow', schedulePosition);
  new ResizeObserver(schedulePosition).observe(document.body);

  const translations = document.querySelectorAll('[data-zh]');
  translations.forEach(node => {
    if (!node.hasAttribute('data-en')) node.dataset.en = node.innerHTML.trim();
  });
  function applyLanguage(language) {
    const lang = language === 'zh' ? 'zh' : 'en';
    document.documentElement.lang = lang;
    translations.forEach(node => {
      const value = node.dataset[lang];
      if (value !== node.innerHTML) node.innerHTML = value;
    });
    nav.setAttribute('aria-label', lang === 'zh' ? '案例导航' : 'Case study navigation');
    nav.querySelector('.lang-toggle').setAttribute('aria-label', lang === 'zh' ? '选择语言' : 'Choose language');
    buttons.forEach(button => {
      const active = button.lang === lang;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    try { localStorage.setItem('portfolio-language', lang); } catch { /* Keep the choice for this page. */ }
    schedulePosition();
  }
  let initialLanguage = 'en';
  try { initialLanguage = localStorage.getItem('portfolio-language'); } catch { /* Storage is optional. */ }
  applyLanguage(initialLanguage);
  buttons.forEach(button => button.addEventListener('click', () => applyLanguage(button.lang)));

  const reveals = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        reveals.unobserve(entry.target);
      }
    });
  });
  document.querySelectorAll('.reveal').forEach(node => reveals.observe(node));
})();
