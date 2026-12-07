(() => {
  'use strict';

  const themeKey = 'yaqeen-theme';
  const modeKey = 'yaqeen-mode';
  const labKey = 'yaqeen-lab-v1';
  const body = document.body;
  const themeButtons = [...document.querySelectorAll('[data-theme-choice]')];

  function setTheme(theme) {
    const selected = ['blue', 'red', 'green'].includes(theme) ? theme : 'blue';
    body.dataset.theme = selected;
    themeButtons.forEach((button) => {
      const active = button.dataset.themeChoice === selected;
      button.classList.toggle('is-selected', active);
      button.setAttribute('aria-pressed', String(active));
    });
    try { localStorage.setItem(themeKey, selected); } catch { /* local storage can be disabled */ }
  }

  try { setTheme(localStorage.getItem(themeKey) || 'blue'); } catch { setTheme('blue'); }
  themeButtons.forEach((button) => button.addEventListener('click', () => setTheme(button.dataset.themeChoice)));

  const modeToggle = document.getElementById('mode-toggle');
  const modeIcon = modeToggle?.querySelector('.mode-icon');
  const modeLabel = modeToggle?.querySelector('.mode-label');
  function setMode(mode) {
    const selected = mode === 'dark' ? 'dark' : 'light';
    body.dataset.mode = selected;
    const isDark = selected === 'dark';
    if (modeToggle) {
      modeToggle.setAttribute('aria-pressed', String(isDark));
      modeToggle.setAttribute('aria-label', isDark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن');
      modeToggle.title = isDark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن';
    }
    if (modeIcon) modeIcon.textContent = isDark ? '☼' : '☾';
    if (modeLabel) modeLabel.textContent = isDark ? 'فاتح' : 'داكن';
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) themeColorMeta.content = isDark ? '#0b1220' : '#f6f8fc';
    document.querySelectorAll('.brand > img,.footer-logo > img,.visual-core img,.team-center img,.opening-logo,.research-emblem').forEach((image) => {
      image.classList.toggle('is-dark-logo', isDark);
    });
    try { localStorage.setItem(modeKey, selected); } catch { /* local storage can be disabled */ }
  }
  try { setMode(localStorage.getItem(modeKey) || 'light'); } catch { setMode('light'); }
  modeToggle?.addEventListener('click', () => setMode(body.dataset.mode === 'dark' ? 'light' : 'dark'));

  const menuToggle = document.querySelector('.menu-toggle');
  const mainNav = document.querySelector('.main-nav');
  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
      const open = menuToggle.getAttribute('aria-expanded') !== 'true';
      menuToggle.setAttribute('aria-expanded', String(open));
      mainNav.classList.toggle('is-open', open);
    });
    mainNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
      menuToggle.setAttribute('aria-expanded', 'false');
      mainNav.classList.remove('is-open');
    }));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        menuToggle.setAttribute('aria-expanded', 'false');
        mainNav.classList.remove('is-open');
        menuToggle.focus();
      }
    });
  }

  const progressBar = document.getElementById('reading-progress-bar');
  const topButton = document.getElementById('to-top');
  function updateScrollUI() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? Math.min(100, (window.scrollY / scrollable) * 100) : 0;
    if (progressBar) progressBar.style.width = `${progress}%`;
    if (topButton) topButton.classList.toggle('is-visible', window.scrollY > 560);
  }
  window.addEventListener('scroll', updateScrollUI, { passive: true });
  window.addEventListener('resize', updateScrollUI);
  updateScrollUI();
  topButton?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  const navLinks = [...document.querySelectorAll('.main-nav a[href^="#"]')];
  const activeSectionRoute = {
    opening: null,
    introduction: '#research-question',
    'study-2': '#study-1',
    'study-3': '#study-1',
    'study-4': '#study-1',
    'study-5': '#study-1',
    conclusion: '#study-1'
  };
  const observedSections = [...new Set([
    ...navLinks.map((link) => document.querySelector(link.getAttribute('href'))),
    ...Object.keys(activeSectionRoute).map((id) => document.getElementById(id))
  ].filter(Boolean))];
  if ('IntersectionObserver' in window) {
    const activeObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => {
          const route = activeSectionRoute[entry.target.id] || `#${entry.target.id}`;
          const active = link.getAttribute('href') === route;
          link.classList.toggle('is-current', active);
          if (active) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-25% 0px -65% 0px' });
    observedSections.forEach((section) => activeObserver.observe(section));

    const revealTargets = document.querySelectorAll('.question-card,.intro-grid,.member-card,.team-logo-panel,.team-cards-heading,.study-inner,.steps-grid article,.calculator-card,.chart-card,.claim-card,.conclusion-panel,.reference-item,.references-note');
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    revealTargets.forEach((target) => {
      target.classList.add('reveal-on-scroll');
      revealObserver.observe(target);
    });
  }

  const beforeInput = document.getElementById('errors-before');
  const afterInput = document.getElementById('errors-after');
  const calculateButton = document.getElementById('calculate-errors');
  const calculationResult = document.getElementById('calculation-result');
  const emptyChart = document.getElementById('error-chart');
  const chartBars = document.getElementById('chart-bars');
  const beforeBar = document.getElementById('before-bar');
  const afterBar = document.getElementById('after-bar');
  const beforeLabel = document.getElementById('before-label');
  const afterLabel = document.getElementById('after-label');
  function setCalculationMessage(state, message) {
    if (!calculationResult) return;
    calculationResult.dataset.state = state;
    calculationResult.textContent = message;
  }

  function calculateErrors() {
    if (!beforeInput || !afterInput || !calculationResult) return;
    const before = beforeInput.value.trim() === '' ? NaN : Number(beforeInput.value);
    const after = afterInput.value.trim() === '' ? NaN : Number(afterInput.value);
    if (!Number.isInteger(before) || !Number.isInteger(after) || before < 0 || after < 0) {
      beforeInput.setAttribute('aria-invalid', String(!Number.isInteger(before) || before < 0));
      afterInput.setAttribute('aria-invalid', String(!Number.isInteger(after) || after < 0));
      setCalculationMessage('error', 'أدخلوا عددين صحيحين غير سالبين من سجل التجربة الفعلي.');
      if (emptyChart) emptyChart.hidden = false;
      if (chartBars) chartBars.hidden = true;
      return;
    }
    if (before === 0) {
      beforeInput.setAttribute('aria-invalid', 'true');
      afterInput.setAttribute('aria-invalid', 'false');
      setCalculationMessage('error', 'لا يمكن حساب نسبة الانخفاض لأن الأخطاء قبل المراجعة تساوي صفرًا (قسمة على صفر).');
      if (emptyChart) emptyChart.hidden = false;
      if (chartBars) chartBars.hidden = true;
      return;
    }
    const percentage = ((before - after) / before) * 100;
    const rounded = Math.round(percentage * 10) / 10;
    const message = `نسبة انخفاض الأخطاء: ${new Intl.NumberFormat('ar', { maximumFractionDigits: 1 }).format(rounded)}٪${percentage < 0 ? ' — زاد عدد الأخطاء المسجل بعد المراجعة.' : ''}`;
    beforeInput.setAttribute('aria-invalid', 'false');
    afterInput.setAttribute('aria-invalid', 'false');
    setCalculationMessage(percentage < 0 ? 'warning' : 'success', message);
    if (beforeLabel) beforeLabel.textContent = `قبل: ${before}`;
    if (afterLabel) afterLabel.textContent = `بعد: ${after}`;
    const largest = Math.max(before, after, 1);
    if (beforeBar) beforeBar.style.width = `${(before / largest) * 100}%`;
    if (afterBar) afterBar.style.width = `${(after / largest) * 100}%`;
    if (emptyChart) emptyChart.hidden = true;
    if (chartBars) chartBars.hidden = false;
  }
  calculateButton?.addEventListener('click', calculateErrors);
  [beforeInput, afterInput].forEach((input) => input?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') calculateErrors();
  }));

  const claimCards = [...document.querySelectorAll('.claim-card[data-claim]')];
  const resetLabButton = document.getElementById('reset-lab');
  function readLab() {
    try {
      const data = JSON.parse(localStorage.getItem(labKey) || '{}');
      return data && typeof data === 'object' ? data : {};
    } catch { return {}; }
  }
  function saveLab() {
    const data = {};
    claimCards.forEach((card) => {
      const id = card.dataset.claim;
      data[id] = {
        rating: card.querySelector('.claim-rating')?.value || '',
        note: card.querySelector('.claim-note')?.value || ''
      };
    });
    try { localStorage.setItem(labKey, JSON.stringify(data)); } catch { /* local storage can be disabled */ }
  }
  function updateClaim(card) {
    const rating = card.querySelector('.claim-rating')?.value || '';
    const note = card.querySelector('.claim-note')?.value.trim() || '';
    const result = card.querySelector('.claim-result');
    const ratingInput = card.querySelector('.claim-rating');
    const noteInput = card.querySelector('.claim-note');
    const complete = Boolean(rating && note);
    const started = Boolean(rating || note);
    card.classList.toggle('is-complete', complete);
    if (ratingInput) ratingInput.setAttribute('aria-invalid', String(started && !rating));
    if (noteInput) noteInput.setAttribute('aria-invalid', String(started && !note));
    if (result) result.dataset.state = complete ? 'complete' : 'incomplete';
    if (result) result.textContent = complete
      ? `سُجل تصنيفك «${rating}» مع ملاحظتك محليًا. راجع أن الملاحظة دليل مباشر من المصدر.`
      : 'أكمل الفحص ثم اكتب دليلك.';
  }
  const savedLab = readLab();
  claimCards.forEach((card) => {
    const saved = savedLab[card.dataset.claim];
    const rating = card.querySelector('.claim-rating');
    const note = card.querySelector('.claim-note');
    if (saved && rating) rating.value = saved.rating || '';
    if (saved && note) note.value = saved.note || '';
    updateClaim(card);
    card.querySelectorAll('.claim-rating,.claim-note').forEach((input) => {
      input.addEventListener('change', () => { updateClaim(card); saveLab(); });
      input.addEventListener('input', () => { updateClaim(card); saveLab(); });
    });
  });
  resetLabButton?.addEventListener('click', () => {
    claimCards.forEach((card) => {
      const rating = card.querySelector('.claim-rating');
      const note = card.querySelector('.claim-note');
      if (rating) rating.value = '';
      if (note) note.value = '';
      updateClaim(card);
    });
    try { localStorage.removeItem(labKey); } catch { /* local storage can be disabled */ }
  });
})();
