(() => {
  'use strict';

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  document.querySelectorAll('.site-footer img').forEach((image) => {
    image.loading = 'lazy';
    image.decoding = 'async';
  });
  const canvas = document.createElement('canvas');
  canvas.className = 'cosmic-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  const context = canvas.getContext('2d', { alpha: true, desynchronized: true });
  if (!context) return;

  const lowPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)
    || (navigator.deviceMemory && navigator.deviceMemory <= 4);
  function parseCssColor(value, fallback) {
    const hex = value.trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i);
    if (!hex) return fallback.slice();
    const digits = hex[1].length === 3 ? [...hex[1]].map((digit) => digit + digit).join('') : hex[1];
    return [0, 2, 4].map((index) => Number.parseInt(digits.slice(index, index + 2), 16));
  }

  function readCosmicColors() {
    const styles = getComputedStyle(document.body);
    return {
      palette: [
        parseCssColor(styles.getPropertyValue('--cosmic-blue'), [91, 159, 210]),
        parseCssColor(styles.getPropertyValue('--cosmic-cyan'), [145, 201, 232]),
        parseCssColor(styles.getPropertyValue('--cosmic-violet'), [141, 158, 215])
      ],
      softStar: parseCssColor(styles.getPropertyValue('--cosmic-soft-star'), [183, 217, 238]),
      link: parseCssColor(styles.getPropertyValue('--cosmic-link'), [117, 172, 214]),
      meteor: parseCssColor(styles.getPropertyValue('--cosmic-meteor'), [245, 251, 255])
    };
  }

  let cosmicColors = readCosmicColors();
  let accentPalette = cosmicColors.palette;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let stars = [];
  let geometry = [];
  let meteors = [];
  let frameId = 0;
  let meteorTimer = 0;
  let previousFrame = 0;
  let previousSection = '';
  let lastMeteorAt = 0;
  let scrollY = window.scrollY;
  let maxScroll = 0;
  let scrollProgress = 0;
  let scrollActivity = 0;
  let scrollDeltaFrame = 0;
  let sceneIndex = 0;
  let sceneOffset = 0;
  let sceneOffsetTarget = 0;
  let sectionPulse = 0;
  let accent = accentPalette[0].slice();
  let accentFrom = accent.slice();
  let accentTarget = accent.slice();
  let accentProgress = 1;
  let pointer = { x: -1000, y: -1000 };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const wrap = (value, range) => ((value % range) + range) % range;

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    pixelRatio = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    scrollProgress = maxScroll ? clamp(scrollY / maxScroll, 0, 1) : 0;

    const areaCount = Math.round((width * height) / (lowPower ? 22000 : 16500));
    const minimum = width < 600 ? 18 : 28;
    const maximum = lowPower ? 54 : 96;
    const count = Math.min(maximum, Math.max(minimum, areaCount));
    const parallaxDepths = [.012, .038, .074];
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: randomBetween(.45, 1.2),
      alpha: randomBetween(.11, .29),
      phase: Math.random() * Math.PI * 2,
      twinkle: randomBetween(.012, .045),
      ambientSpeed: randomBetween(.25, 2.2),
      parallax: parallaxDepths[Math.floor(Math.random() * parallaxDepths.length)],
      horizontalParallax: randomBetween(-.012, .012),
      direction: Math.random() > .5 ? 1 : -1,
      colorMix: Math.random(),
      cool: Math.random() > .24
    }));

    const geometryCount = lowPower ? 4 : width < 600 ? 5 : 8;
    geometry = Array.from({ length: geometryCount }, (_, index) => ({
      x: randomBetween(width * .06, width * .94),
      y: randomBetween(height * .05, height * .95),
      radius: randomBetween(8, 22),
      alpha: randomBetween(.055, .12),
      phase: Math.random() * Math.PI * 2,
      speed: randomBetween(.12, .5),
      parallax: parallaxDepths[index % parallaxDepths.length] * randomBetween(.75, 1.3),
      horizontalParallax: randomBetween(-.014, .014),
      rotation: Math.random() * Math.PI,
      type: ['ring', 'hexagon', 'molecule'][index % 3]
    }));
    paint(0, true);
  }

  function mixColor(from, to, amount) {
    return from.map((channel, index) => Math.round(channel + (to[index] - channel) * amount));
  }

  function rgba(rgb, alpha) {
    return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
  }

  function drawGeometry(item, time, scrollOffset, staticFrame) {
    const motion = staticFrame ? 0 : 1;
    const activity = staticFrame ? 0 : scrollActivity;
    const bob = Math.sin(time * .00018 * item.speed + item.phase) * (.5 + activity * 2.2) * motion;
    const x = wrap(item.x + scrollOffset * item.horizontalParallax + bob, width);
    const y = wrap(item.y - scrollOffset * item.parallax + sceneOffset * item.parallax + bob, height);
    const color = rgba(accent, item.alpha + sectionPulse * .018);

    context.save();
    context.translate(x, y);
    context.rotate(item.rotation + (staticFrame ? 0 : time * .000025 * item.speed * (1 + activity)));
    context.strokeStyle = color;
    context.lineWidth = 1;
    context.beginPath();
    if (item.type === 'ring') {
      context.arc(0, 0, item.radius, 0, Math.PI * 2);
      context.arc(0, 0, item.radius * .72, 0, Math.PI * 2);
    } else if (item.type === 'hexagon') {
      for (let point = 0; point <= 6; point += 1) {
        const angle = point * Math.PI / 3;
        const px = Math.cos(angle) * item.radius;
        const py = Math.sin(angle) * item.radius;
        if (point === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
    } else {
      context.moveTo(-item.radius, 0);
      context.lineTo(item.radius, 0);
      context.moveTo(0, -item.radius);
      context.lineTo(0, item.radius);
      context.moveTo(-item.radius * .7, -item.radius * .55);
      context.lineTo(item.radius * .7, item.radius * .55);
      context.moveTo(item.radius * .7, -item.radius * .55);
      context.lineTo(-item.radius * .7, item.radius * .55);
    }
    context.stroke();
    if (item.type === 'molecule') {
      context.fillStyle = rgba(accent, item.alpha * 1.5);
      [[-item.radius, 0], [item.radius, 0], [0, -item.radius], [0, item.radius]].forEach(([px, py]) => {
        context.beginPath();
        context.arc(px, py, 1.7, 0, Math.PI * 2);
        context.fill();
      });
      context.beginPath();
      context.arc(0, 0, 2, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    return { x, y };
  }

  function drawMeteor(meteor, elapsed) {
    meteor.age += elapsed;
    const progress = meteor.age / meteor.duration;
    if (progress >= 1) return false;
    const deltaSeconds = elapsed / 1000;
    meteor.x += meteor.vx * deltaSeconds;
    meteor.y += meteor.vy * deltaSeconds + scrollDeltaFrame * .12;
    const fade = Math.pow(Math.sin(Math.PI * progress), .8);
    const speed = Math.hypot(meteor.vx, meteor.vy) || 1;
    const tailLength = meteor.tailLength * (0.75 + .25 * fade);
    const tailX = meteor.x - (meteor.vx / speed) * tailLength;
    const tailY = meteor.y - (meteor.vy / speed) * tailLength;
    const trail = context.createLinearGradient(tailX, tailY, meteor.x, meteor.y);
    trail.addColorStop(0, rgba(cosmicColors.meteor, 0));
    trail.addColorStop(.72, rgba(accent, .24 * fade));
    trail.addColorStop(1, rgba(cosmicColors.meteor, .64 * fade));
    context.beginPath();
    context.moveTo(tailX, tailY);
    context.lineTo(meteor.x, meteor.y);
    context.strokeStyle = trail;
    context.lineWidth = 1.2;
    context.stroke();
    context.beginPath();
    context.arc(meteor.x, meteor.y, 1.7, 0, Math.PI * 2);
    context.fillStyle = rgba(cosmicColors.meteor, .72 * fade);
    context.fill();
    return true;
  }

  function paint(time, staticFrame = false, elapsed = 34) {
    context.clearRect(0, 0, width, height);
    if (staticFrame) {
      accent = accentPalette[0].slice();
      sectionPulse = 0;
    } else {
      accentProgress = Math.min(1, accentProgress + elapsed / 1250);
      accent = mixColor(accentFrom, accentTarget, accentProgress);
      sectionPulse = Math.max(0, sectionPulse - elapsed / 850);
    }

    const progress = staticFrame ? 0 : scrollProgress;
    const scrollOffset = progress * maxScroll;
    const ambientMotion = staticFrame ? 0 : .18 + scrollActivity * 1.1;
    const scenePositions = geometry.map((item) => drawGeometry(item, time, scrollOffset, staticFrame));

    // Fine, sparse links turn the floating shapes into a restrained scientific constellation.
    for (let first = 0; first < scenePositions.length; first += 1) {
      for (let second = first + 1; second < scenePositions.length; second += 1) {
        const a = scenePositions[first];
        const b = scenePositions[second];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance > Math.min(width * .28, 230)) continue;
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.strokeStyle = rgba(cosmicColors.link, .025 + sectionPulse * .012);
        context.lineWidth = .7;
        context.stroke();
      }
    }

    stars.forEach((star) => {
      const drift = staticFrame ? 0 : time * .001 * star.ambientSpeed * ambientMotion;
      const x = wrap(star.x + scrollOffset * star.horizontalParallax, width);
      const y = wrap(star.y - scrollOffset * star.parallax * star.direction + drift + sceneOffset * star.parallax, height);
      let pointerX = 0;
      let pointerY = 0;
      if (!staticFrame && finePointer) {
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0 && distance < 82) {
          const influence = (1 - distance / 82) * 3.2;
          pointerX = (dx / distance) * influence;
          pointerY = (dy / distance) * influence;
        }
      }
      const shimmer = staticFrame ? 0 : Math.sin(time * .00032 + star.phase) * star.twinkle;
      const alpha = clamp(star.alpha + shimmer + sectionPulse * .035, .06, .36);
      const starColor = star.cool
        ? mixColor(accent, cosmicColors.softStar, star.colorMix * .55)
        : cosmicColors.softStar;
      context.beginPath();
      context.fillStyle = rgba(starColor, alpha);
      context.arc(x + pointerX, y + pointerY, star.radius, 0, Math.PI * 2);
      context.fill();
    });

    if (!staticFrame) meteors = meteors.filter((meteor) => drawMeteor(meteor, elapsed));
  }

  function spawnMeteor() {
    if (motionPreference.matches || document.hidden || !width || meteors.length >= 1) return;
    const now = performance.now();
    if (now - lastMeteorAt < 8500) return;
    lastMeteorAt = now;
    const speed = randomBetween(260, 360);
    const direction = Math.random() > .5 ? 1 : -1;
    const fromLeft = Math.random() > .5;
    const angle = randomBetween(.43, .76);
    meteors.push({
      x: fromLeft ? randomBetween(-24, width * .25) : randomBetween(width * .75, width + 24),
      y: randomBetween(-height * .08, height * .32),
      vx: speed * Math.cos(angle) * (fromLeft ? 1 : -1),
      vy: speed * Math.sin(angle) * direction,
      age: 0,
      duration: randomBetween(950, 1450),
      tailLength: randomBetween(72, 112)
    });
  }

  function scheduleMeteor() {
    window.clearTimeout(meteorTimer);
    if (motionPreference.matches || document.hidden) return;
    meteorTimer = window.setTimeout(() => {
      const chance = .18 + scrollActivity * .48;
      if (Math.random() < chance) spawnMeteor();
      scheduleMeteor();
    }, randomBetween(lowPower ? 17500 : 12500, lowPower ? 29000 : 23500));
  }

  function animate(timestamp) {
    frameId = 0;
    if (document.hidden || motionPreference.matches) return;
    const interval = lowPower ? 48 : 34;
    if (!previousFrame || timestamp - previousFrame >= interval) {
      const elapsed = previousFrame ? Math.min(timestamp - previousFrame, 60) : interval;
      previousFrame = timestamp;
      scrollActivity *= Math.exp(-elapsed / 720);
      sceneOffset += (sceneOffsetTarget - sceneOffset) * Math.min(1, elapsed / 560);
      paint(timestamp, false, elapsed);
      scrollDeltaFrame = 0;
    }
    frameId = window.requestAnimationFrame(animate);
  }

  function startAnimation() {
    if (document.hidden || motionPreference.matches || frameId) return;
    previousFrame = 0;
    frameId = window.requestAnimationFrame(animate);
    scheduleMeteor();
  }

  function stopAnimation() {
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = 0;
    window.clearTimeout(meteorTimer);
    meteorTimer = 0;
    meteors = [];
  }

  function handleScroll() {
    const currentScroll = window.scrollY;
    const delta = currentScroll - scrollY;
    scrollDeltaFrame = clamp(scrollDeltaFrame + delta, -height * .45, height * .45);
    scrollActivity = Math.min(1, scrollActivity + Math.min(Math.abs(delta) / 95, .48));
    scrollY = currentScroll;
    maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    scrollProgress = maxScroll ? clamp(scrollY / maxScroll, 0, 1) : 0;
  }

  function refreshCosmicTheme() {
    cosmicColors = readCosmicColors();
    accentPalette = cosmicColors.palette;
    accentFrom = accent.slice();
    accentTarget = accentPalette[sceneIndex % accentPalette.length].slice();
    accentProgress = 0;
    if (motionPreference.matches) paint(performance.now(), true);
  }

  const themeObserver = new MutationObserver(refreshCosmicTheme);
  themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-mode', 'data-theme'] });

  window.addEventListener('resize', resizeCanvas, { passive: true });
  window.addEventListener('scroll', handleScroll, { passive: true });
  if (finePointer) {
    window.addEventListener('pointermove', (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { pointer.x = -1000; pointer.y = -1000; }, { passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAnimation();
    else {
      resizeCanvas();
      startAnimation();
    }
  });
  motionPreference.addEventListener?.('change', () => {
    stopAnimation();
    paint(performance.now(), true);
    if (!motionPreference.matches) startAnimation();
  });

  resizeCanvas();
  if (!motionPreference.matches) startAnimation();

  const readingSections = [...document.querySelectorAll('.study-section[id]')];
  if ('IntersectionObserver' in window) {
    const sceneSections = [...document.querySelectorAll('main > section[id]')];
    const sceneObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting || entry.target.id === previousSection) return;
        const sectionIndex = sceneSections.indexOf(entry.target);
        if (sectionIndex < 0) return;
        const nextAccent = accentPalette[sectionIndex % accentPalette.length];
        accentFrom = accent.slice();
        accentTarget = nextAccent.slice();
        accentProgress = 0;
        sceneIndex = sectionIndex;
        sceneOffsetTarget = (sectionIndex % 8) * 13;
        sectionPulse = .8;
        if (previousSection && scrollActivity > .24 && Math.random() < .24) spawnMeteor();
        previousSection = entry.target.id;
      });
    }, { rootMargin: '-20% 0px -54% 0px', threshold: .04 });
    sceneSections.forEach((section) => {
      sceneObserver.observe(section.querySelector('.study-heading') || section);
    });

    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const section = entry.target.closest('.study-section') || entry.target;
        readingSections.forEach((item) => item.classList.toggle('is-reading', item === section));
      });
    }, { rootMargin: '-36% 0px -44% 0px', threshold: .08 });
    readingSections.forEach((section) => sectionObserver.observe(section.querySelector('.study-heading') || section));

    const revealTargets = document.querySelectorAll([
      '.opening-content > .greeting', '.opening-content > .opening-logo',
      '.opening-content > .eyebrow', '.opening-content > h1', '.opening-content > .opening-lead',
      '.opening-content > .button', '#research-question > .section-kicker',
      '#research-question .question-card', '#introduction > .section-kicker',
      '#introduction .intro-grid', '.study-section .study-heading',
      '.study-section .study-copy > h3', '.study-section .study-copy > p',
      '.study-section .study-copy > .research-art', '.experiment-section > .section-kicker',
      '.experiment-section > .section-heading', '.experiment-section .table-scroll',
      '.experiment-section > .notice', '.lab-section > .section-kicker',
      '.lab-section > .section-heading', '.lab-section .lab-footnote',
      '.conclusion-section > .conclusion-panel', '.references-section > .section-kicker',
      '.references-section > .section-heading'
    ].join(','));

    if (motionPreference.matches) {
      revealTargets.forEach((target) => target.classList.add('is-visible'));
    } else {
      const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px -5% 0px', threshold: .08 });
      revealTargets.forEach((target) => {
        target.classList.add('scroll-reveal');
        revealObserver.observe(target);
      });
    }
  } else {
    document.querySelectorAll('.scroll-reveal').forEach((target) => target.classList.add('is-visible'));
  }
})();
