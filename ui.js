/* Interactions for the guide, ported to plain CSS and JS from ui lab by Yash Bavadiya
   (https://github.com/xevrion/ui-lab, MIT, see LICENSES/ui-lab-MIT.txt).

   Everything here enhances markup that already works: index.html is the whole guide, and each
   feature below stands alone, so one failing never takes the page or another feature with it. */
(() => {
  'use strict';

  const SITE = 'https://elias-antoun.github.io/de25-nano-setup/';
  const STILL = matchMedia('(prefers-reduced-motion: reduce)');
  const FINE = matchMedia('(hover: hover) and (pointer: fine)');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;

  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'html') n.innerHTML = v; // only ever literal markup from this file
      else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids.filter((k) => k != null));
    return n;
  }
  const icon = (paths, box = 24) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${paths}</svg>`;
  const CHECK = icon('<path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/>');
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  const typing = (t) => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.type !== 'checkbox');

  // ---------- the page's own model: steps and progress ----------
  const PHASE = { setup: 'Setup', lab: 'Lab workflow', linux: 'Linux' };
  const steps = $$('.steps > .step').map((node) => {
    const phase = node.parentElement.dataset.phase;
    const n = [...node.parentElement.children].indexOf(node) + 1;
    node.id = `step-${phase}-${n}`;
    return { node, phase, n, title: $('h3', node).textContent, box: $('.done-toggle input', node) };
  });
  // The inline script rewrites the tally on every change, so watching it is watching progress.
  const progressFns = [];
  const onProgress = (fn) => { progressFns.push(fn); fn(); };
  new MutationObserver(() => progressFns.forEach((fn) => fn())).observe($('#tally'), { childList: true });
  const doneCount = () => steps.filter((s) => s.box.checked).length;

  let restoring = false;
  function restoreBoxes(saved) {
    restoring = true;
    saved.forEach(([box, was]) => { if (box.checked !== was) { box.checked = was; box.dispatchEvent(new Event('change')); } });
    restoring = false;
  }
  function goTo(node) {
    const d = node.closest('details');
    if (d) d.open = true;
    node.scrollIntoView({ block: 'start' });
    if (node.classList.contains('step')) {
      node.classList.remove('arrived'); void node.offsetWidth; node.classList.add('arrived');
    }
  }
  function copyText(text) {
    const old = () => {
      const t = el('textarea', { class: 'ui-sr' }); t.value = text; document.body.append(t); t.select();
      const ok = document.execCommand('copy'); t.remove(); return ok ? Promise.resolve() : Promise.reject(new Error('copy blocked'));
    };
    return navigator.clipboard?.writeText ? navigator.clipboard.writeText(text).catch(old) : old();
  }

  // The pill travels like an inchworm: the edge facing the move leaves and lands first.
  function movePill(pill, left, right, axis = ['left', 'right']) {
    const goingBack = left < (pill._a ?? left);
    const [lead, trail] = STILL.matches || pill._a === undefined ? ['0s', '0s'] : ['0.18s', '0.36s'];
    pill.style.transitionDuration = goingBack ? `${lead}, ${trail}` : `${trail}, ${lead}`;
    pill.style[axis[0]] = `${left}px`; pill.style[axis[1]] = `${right}px`;
    pill._a = left;
  }

  let toast, toastTimer;
  function showUndo(text, undo) {
    if (!toast) {
      toast = el('div', { class: 'toast', role: 'status' });
      document.body.append(toast);
    }
    const btn = el('button', { type: 'button', html: icon('<circle cx="10" cy="10" r="8" pathLength="1"/>', 20) }, 'Undo');
    toast.replaceChildren(el('span', {}, text), btn);
    toast.classList.remove('on'); void toast.offsetWidth; toast.classList.add('on');
    const close = () => { toast.classList.remove('on'); toast._undo = null; clearTimeout(toastTimer); };
    toast._undo = () => { undo(); close(); };
    btn.onclick = () => toast._undo?.();
    // The ring is the timer; hovering or focusing the toast pauses both.
    let left = 6000, since = Date.now();
    const run = () => { since = Date.now(); clearTimeout(toastTimer); toastTimer = setTimeout(close, left); };
    const hold = () => { clearTimeout(toastTimer); left -= Date.now() - since; };
    toast.onpointerenter = hold; toast.onpointerleave = run; toast.onfocusin = hold; toast.onfocusout = run;
    run();
  }

  // ---------- features ----------
  const features = {
    dotGrid() {
      const hero = $('.hero'), canvas = el('canvas', { class: 'dots', 'aria-hidden': 'true' }), ctx = canvas.getContext('2d');
      hero.prepend(canvas); hero.classList.add('has-dots');
      const GAP = 22, FIELD = 96, PUSH = 9, STIFF = 170, DAMP = 18;
      let dots = [], w = 0, h = 0, px = -1e4, py = -1e4, rings = [], raf = 0, last = 0, seen = true;
      const layout = () => {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        w = hero.clientWidth; h = hero.clientHeight;
        canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        dots = [];
        for (let y = (h % GAP) / 2; y < h; y += GAP) for (let x = (w % GAP) / 2; x < w; x += GAP) dots.push({ x, y, dx: 0, dy: 0, vx: 0, vy: 0 });
        draw();
      };
      const draw = () => {
        ctx.clearRect(0, 0, w, h);
        for (const d of dots) {
          const e = Math.min(Math.hypot(d.dx, d.dy) / PUSH, 1);
          ctx.fillStyle = e > 0.05 ? `rgba(134, 239, 172, ${0.16 + e * 0.6})` : 'rgba(237, 242, 249, 0.13)';
          const r = 1.1 + e * 0.9;
          ctx.fillRect(d.x + d.dx - r, d.y + d.dy - r, r * 2, r * 2);
        }
      };
      const tick = (t) => {
        const dt = Math.min((t - last) / 1000 || 0.016, 0.033); last = t;
        rings = rings.filter((r) => (r.r += 620 * dt) < w);
        let busy = rings.length > 0;
        for (const d of dots) {
          let tx = 0, ty = 0;
          const ax = d.x - px, ay = d.y - py, dist = Math.hypot(ax, ay);
          if (dist < FIELD && dist > 0) { const f = (1 - dist / FIELD) ** 2 * PUSH / dist; tx = ax * f; ty = ay * f; }
          for (const r of rings) {
            const bx = d.x - r.x, by = d.y - r.y, bd = Math.hypot(bx, by), off = Math.abs(bd - r.r);
            if (off < 24 && bd > 0) { const f = (1 - off / 24) * 11 * Math.max(0, 1 - r.r / 700) / bd; tx += bx * f; ty += by * f; }
          }
          d.vx += ((tx - d.dx) * STIFF - d.vx * DAMP) * dt; d.vy += ((ty - d.dy) * STIFF - d.vy * DAMP) * dt;
          d.dx += d.vx * dt; d.dy += d.vy * dt;
          if (Math.abs(d.vx) + Math.abs(d.vy) > 0.05) busy = true;
        }
        draw();
        raf = busy && seen ? requestAnimationFrame(tick) : 0;
      };
      const wake = () => { if (!raf && seen && !STILL.matches) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      layout();
      new ResizeObserver(layout).observe(hero);
      new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(hero);
      hero.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const r = hero.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; wake(); });
      hero.addEventListener('pointerleave', () => { px = py = -1e4; wake(); });
      hero.addEventListener('pointerdown', (e) => { if (e.target.closest('a')) return; const r = hero.getBoundingClientRect(); rings = [...rings.slice(-2), { x: e.clientX - r.left, y: e.clientY - r.top, r: 0 }]; wake(); });
    },

    downloadButton() {
      const a = $('.download'), label = el('span', {}, a.textContent);
      a.replaceChildren(el('span', { class: 'dl' }, el('span', { style: 'display:grid', html: icon('<path d="M4 17v2.5h16V17"/><path class="arrow" d="M12 3.5v11M7.5 10l4.5 4.5L16.5 10"/>') }), label));
      const was = label.textContent;
      a.addEventListener('click', () => {
        a.classList.remove('started'); void a.offsetWidth; a.classList.add('started');
        label.textContent = 'Download started';
        clearTimeout(a._t); a._t = setTimeout(() => { label.textContent = was; a.classList.remove('started'); }, 2600);
      });
    },

    magneticButton() {
      if (!FINE.matches || STILL.matches) return;
      const a = $('.download'), field = el('span', { class: 'magnet' });
      a.replaceWith(field); field.append(a);
      const inner = $('.dl', a);
      let tx = 0, ty = 0, x = 0, y = 0, vx = 0, vy = 0, raf = 0, last = 0;
      const tick = (t) => {
        const dt = Math.min((t - last) / 1000 || 0.016, 0.033); last = t;
        vx += ((tx - x) * 320 - vx * 19) * dt; vy += ((ty - y) * 320 - vy * 19) * dt; x += vx * dt; y += vy * dt;
        a.style.transform = `translate(${x}px, ${y}px)`; inner.style.transform = `translate(${x * 0.4}px, ${y * 0.4}px)`;
        if (Math.abs(vx) + Math.abs(vy) + Math.abs(tx - x) + Math.abs(ty - y) > 0.05) raf = requestAnimationFrame(tick);
        else { raf = 0; a.style.transform = tx || ty ? a.style.transform : ''; }
      };
      const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      field.addEventListener('pointermove', (e) => {
        const r = field.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
        const edge = Math.max(Math.abs(dx) / (r.width / 2), Math.abs(dy) / (r.height / 2));
        const pull = clamp((1 - edge) * 2.4, 0, 1) * 0.26;
        tx = dx * pull; ty = dy * pull; go();
      });
      field.addEventListener('pointerleave', () => { tx = ty = 0; go(); });
    },

    navPill() {
      const inner = $('.subnav-inner'), pill = el('span', { class: 'pill', 'aria-hidden': 'true' });
      inner.append(pill); inner.classList.add('has-pill');
      let now;
      const place = () => {
        const a = $('a[aria-current="true"]', inner);
        if (!a) return;
        pill.style.top = `${a.offsetTop}px`; pill.style.height = `${a.offsetHeight}px`;
        movePill(pill, a.offsetLeft, inner.scrollWidth - a.offsetLeft - a.offsetWidth - (inner.scrollWidth - inner.clientWidth));
        // On a phone the row scrolls, so keep the current section in view.
        if (a !== now && inner.scrollWidth > inner.clientWidth) inner.scrollTo({ left: a.offsetLeft - inner.clientWidth / 2 + a.offsetWidth / 2, behavior: STILL.matches ? 'auto' : 'smooth' });
        now = a;
      };
      new MutationObserver(place).observe(inner, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
      new ResizeObserver(place).observe(inner);
      document.fonts?.ready.then(place); place();
    },

    readingProgress() {
      const bar = el('span', { class: 'read-bar', 'aria-hidden': 'true' });
      $('.subnav').append(bar);
      if (CSS.supports('animation-timeline: scroll()') && !STILL.matches) return;
      const set = () => { bar.style.transform = `scaleX(${scrollY / Math.max(root.scrollHeight - innerHeight, 1)})`; };
      addEventListener('scroll', set, { passive: true }); set();
    },

    odometer() {
      const tally = $('#tally'), total = steps.length;
      const wheel = (first) => {
        const glyphs = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']; if (first) glyphs[0] = '\u2007';
        const strip = el('span', { class: 'odo-wheel' }, ...[...glyphs, ...glyphs, ...glyphs].map((g) => el('i', {}, g)));
        let pos = 10;
        const paint = () => { strip.style.transform = `translateY(${-pos * 1.2}em)`; };
        paint();
        return { strip, set(d) {
          // Back to the middle copy unseen, then roll the short way, so 9 goes forward onto 0.
          pos = 10 + pos % 10; strip.style.transition = 'none'; paint(); void strip.offsetWidth; strip.style.transition = '';
          pos += ((d - pos % 10 + 15) % 10) - 5; paint();
        } };
      };
      const tens = wheel(true), ones = wheel(false);
      const box = el('span', { class: 'tally has-odo', 'aria-hidden': 'true' }, el('span', { class: 'odo' }, tens.strip, ones.strip), ` / ${total}`);
      tally.classList.add('ui-sr'); tally.style.padding = '0'; tally.after(box);
      onProgress(() => { const n = doneCount(); tens.set(Math.floor(n / 10)); ones.set(n % 10); });
    },

    themeToggle() {
      const rays = Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return `<line class="ray" style="--i:${i}" x1="${12 + 7.5 * c}" y1="${12 + 7.5 * s}" x2="${12 + 10 * c}" y2="${12 + 10 * s}"/>`; }).join('');
      const btn = el('button', { class: 'tool', type: 'button', id: 'theme-toggle', html: icon(`<mask id="bite"><rect width="24" height="24" fill="#fff" stroke="none"/><circle class="bite" r="7.5" fill="#000" stroke="none"/></mask><g class="sun">${rays}<circle class="disc" cx="12" cy="12" mask="url(#bite)"/></g>`) });
      tools.append(btn);
      const dark = () => getComputedStyle(root).colorScheme === 'dark';
      const paint = () => { btn.classList.toggle('is-dark', dark()); const t = dark() ? 'Switch to light' : 'Switch to dark'; btn.setAttribute('aria-label', t); btn.dataset.tip = t; };
      ui.toggleTheme = () => {
        const next = dark() ? 'light' : 'dark', system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        window.guideTheme(next);
        try { if (next === system) localStorage.removeItem('de25nano-theme'); else localStorage.setItem('de25nano-theme', next); } catch {}
        paint();
      };
      btn.onclick = ui.toggleTheme;
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint); paint();
    },

    directionalUnderline() {
      $$('main a[href], footer a[href]').filter((a) => !a.closest('figure, .share') && !a.classList.contains('part') && a.textContent.trim()).forEach((a) => {
        a.classList.add('du');
        const side = (e) => { const r = a.getBoundingClientRect(); a.style.setProperty('--side', e.clientX > r.left + r.width / 2 ? '100%' : '0%'); };
        a.addEventListener('pointerenter', side); a.addEventListener('pointerleave', side);
      });
    },

    copyButtons() {
      $$('.copy').forEach((b) => {
        b.replaceChildren(el('span', { style: 'display:grid', html: icon('<rect class="back" x="4" y="4" width="11" height="11" rx="2.5"/><rect class="sheet" x="8.5" y="8.5" width="11" height="11" rx="2.5" fill="var(--code-bg)"/><path class="check" d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/>') }), el('span', { class: 'copy-label' }, 'Copy'));
      });
    },

    scribbleCheckbox() {
      const r = (mid, spread) => mid + (Math.random() - 0.5) * 2 * spread;
      // A short dip, then a long flick past the box: never the same twice.
      const draw = () => {
        const a = [r(4.8, 0.8), r(12.6, 1)], v = [r(9.8, 0.7), r(18, 0.7)], e = [r(20.6, 1.6), r(3.6, 1.6)];
        return `M${a} Q${[r((a[0] + v[0]) / 2, 0.8), r((a[1] + v[1]) / 2, 0.8)]} ${v} Q${[r((v[0] + e[0]) / 2 - 1, 1.2), r((v[1] + e[1]) / 2, 1)]} ${e}`;
      };
      steps.forEach(({ box }) => {
        box.insertAdjacentHTML('afterend', icon(`<path pathLength="1" d="${draw()}" stroke-width="${r(2.6, 0.3)}"/>`));
        box.addEventListener('change', () => { if (box.checked) box.nextElementSibling.firstChild.setAttribute('d', draw()); });
      });
    },

    progressStepper() {
      steps.forEach(({ node }) => {
        const led = $('.led', node);
        led.replaceChildren(el('span', { class: 'num' }, led.textContent));
        led.insertAdjacentHTML('beforeend', CHECK);
      });
    },

    autosave() {
      const box = el('span', { class: 'autosave', role: 'status', hidden: true, html: icon('<circle class="d1" cx="9" cy="9" r="2.2"/><circle class="d2" cx="9" cy="9" r="2.2"/><circle class="d3" cx="9" cy="9" r="2.2"/><path class="check" d="M3.5 9.5l3.6 3.6L14.5 5.5" pathLength="1"/>', 18) }, el('span'));
      $('.config-actions').append(box);
      let t;
      const settle = () => {
        let kept = false;
        try { kept = JSON.parse(localStorage.getItem('de25nano-guide-v1')).typed.p === $('#pdir').value; } catch {}
        box.dataset.state = kept ? 'saved' : 'failed';
        box.lastChild.textContent = kept ? 'Saved in this browser' : 'Not saved: this browser blocks storage';
      };
      $('.config').addEventListener('input', () => {
        box.hidden = false; box.dataset.state = 'saving'; box.lastChild.textContent = 'Saving\u2026';
        clearTimeout(t); t = setTimeout(settle, 700);
      });
    },

    storageMeter() {
      // Sizes from the installer screenshot on the same step.
      const parts = [['Quartus Prime Pro', 22.4, '#3B6FC4'], ['Agilex common files', 5.0, '#7AA7E8'], ['Agilex 5 device support', 4.9, '#1C9A4B'], ['Downloaded files', 15.7, '#D08A2E']];
      const bar = el('div', { class: 'meter-bar', 'aria-hidden': 'true' }), key = el('ul', { class: 'meter-key' }), total = el('b');
      const box = el('div', { class: 'meter' }, el('div', { class: 'meter-head' }, el('span', {}, 'Disk space it takes'), total), bar, key);
      const drop = el('input', { type: 'checkbox' });
      const cells = parts.map(([name, gb, c]) => {
        const seg = el('span', { style: `--gb:${gb};--c:${c}` }), size = el('span', {}, `${gb.toFixed(1)} GB`), li = el('li', { style: `--c:${c}` }, name, size);
        bar.append(seg); key.append(li);
        [seg, li].forEach((n) => { n.addEventListener('pointerenter', () => { box.classList.add('hot'); seg.classList.add('on'); }); n.addEventListener('pointerleave', () => { box.classList.remove('hot'); seg.classList.remove('on'); }); });
        return { gb, seg, size };
      });
      const count = (to) => {
        const from = parseFloat(total.textContent) || to, t0 = performance.now();
        const step = (t) => { const k = STILL.matches ? 1 : clamp((t - t0) / 600, 0, 1); total.textContent = `${(from + (to - from) * (1 - (1 - k) ** 3)).toFixed(1)} GB`; if (k < 1) requestAnimationFrame(step); };
        step(t0);
      };
      const paint = () => {
        const last = cells[3]; last.seg.style.setProperty('--gb', drop.checked ? 0 : last.gb); last.size.textContent = drop.checked ? 'deleted' : `${last.gb.toFixed(1)} GB`;
        count(parts.reduce((n, p) => n + p[1], 0) - (drop.checked ? last.gb : 0));
      };
      drop.onchange = paint; paint();
      box.append(el('label', {}, drop, 'Delete downloaded files after install'));
      $('.why', steps[0].node).after(box);
    },

    boardHotspots() {
      const img = $('.board img'), frame = el('div', { class: 'frame' }), stage = el('div', { class: 'stage' }, frame);
      img.replaceWith(stage); frame.append(img);
      const card = el('div', { class: 'spot-card', role: 'status' }), line = el('span', { class: 'leader', 'aria-hidden': 'true' });
      let open = null;
      const spots = Object.entries(PARTS).map(([key, p]) => {
        const b = el('button', { class: 'spot', type: 'button', 'aria-label': p.name, 'aria-expanded': 'false', style: `left:${p.x * 100}%;top:${p.y * 100}%` });
        b.onclick = () => show(open === key ? null : key);
        frame.append(b); return [key, b];
      });
      frame.append(line); stage.append(card);
      function show(key) {
        open = key;
        spots.forEach(([k, b]) => b.setAttribute('aria-expanded', String(k === key)));
        if (!key) { card.classList.remove('on'); line.style.opacity = 0; return; }
        const p = PARTS[key], W = stage.clientWidth, H = img.clientHeight;
        card.replaceChildren(el('b', {}, p.name), el('p', {}, p.text));
        const fresh = !card.classList.contains('on'); card.classList.add('on');
        if (W < 560) return;
        const w = card.offsetWidth, h = card.offsetHeight, x = p.x * W, y = p.y * H, G = 46;
        // The side that hides the fewest other parts wins, then the one needing the least nudging.
        const best = [[x + G, y - h / 2], [x - G - w, y - h / 2], [x - w / 2, y - G - h], [x - w / 2, y + G]].map(([l, t]) => {
          const cl = clamp(l, 10, W - w - 10), ct = clamp(t, 10, H - h - 10);
          const hides = spots.filter(([k]) => { const q = PARTS[k]; return q.x * W > cl - 14 && q.x * W < cl + w + 14 && q.y * H > ct - 14 && q.y * H < ct + h + 14; });
          return { cl, ct, cost: hides.length * 400 + (hides.some(([k]) => k === key) ? 5000 : 0) + Math.hypot(cl - l, ct - t) };
        }).sort((a, b) => a.cost - b.cost)[0];
        if (fresh || STILL.matches) { card.style.transition = 'opacity 0.15s'; }
        card.style.transform = `translate(${best.cl}px, ${best.ct}px)`; void card.offsetWidth; card.style.transition = '';
        const ex = clamp(x, best.cl, best.cl + w), ey = clamp(y, best.ct, best.ct + h), len = Math.hypot(ex - x, ey - y), ang = Math.atan2(ey - y, ex - x);
        line.style.cssText = `left:${x}px;top:${y - 1}px;width:${Math.max(len - 11, 0)}px;transform:rotate(${ang}rad) translateX(11px);opacity:1`;
        if (!STILL.matches) line.animate([{ width: 0 }, { width: line.style.width }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
      }
      ui.showPart = (key) => { goTo($('#board')); show(key); };
      stage.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { const k = open; show(null); spots.find(([s]) => s === k)[1].focus(); } });
      document.addEventListener('pointerdown', (e) => { if (open && !e.target.closest('.stage, .part')) show(null); });
      new ResizeObserver(() => { if (open) show(open); }).observe(img);
      if (!img.complete) { stage.classList.add('loading'); img.addEventListener('load', () => stage.classList.remove('loading'), { once: true }); }
      $('.board figcaption').append(' Pick a dot to see what a part is for.');
    },

    partPreviews() {
      const names = { J2: 'usb', J11: 'power', SW5: 'msel', LED10: 'conf', LED11: 'v33', KEY0: 'keys', KEY1: 'keys' };
      const inBoard = { SW: 'sw', KEY: 'keys', LED: 'leds' };
      const peek = el('div', { class: 'peek', 'aria-hidden': 'true' }); document.body.append(peek);
      const W = 232, H = 150, IW = 1090, IH = IW * 927 / 1363;
      let raf = 0, x = 0, y = 0, tx = 0, ty = 0, tilt = 0;
      const tick = () => {
        const dx = (tx - x) * 0.2; x += dx; y += (ty - y) * 0.2; tilt += (clamp(dx * 0.9, -7, 7) - tilt) * 0.2;
        peek.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}deg)`;
        raf = peek.classList.contains('on') ? requestAnimationFrame(tick) : 0;
      };
      const aim = (e, a) => { const r = a.getBoundingClientRect(); tx = clamp(e.clientX - W / 2, 8, innerWidth - W - 8); ty = r.top > H + 70 ? r.top - H - 10 : r.bottom + 10; };
      $$('#board .facts :is(code, strong), :is(#setup, #lab, #linux, #help) :is(code.inline, strong)').forEach((n) => {
        const key = names[n.textContent] || (n.closest('.facts') && inBoard[n.textContent]);
        if (!key || n.closest('a, button, label, pre, .sim')) return;
        const p = PARTS[key], a = el('a', { class: 'part', href: '#board', 'aria-label': `${n.textContent}: show it on the board photo` });
        n.replaceWith(a); a.append(n);
        a.addEventListener('click', (e) => { e.preventDefault(); peek.classList.remove('on'); ui.showPart(key); });
        a.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'touch') return;
          const bx = clamp(p.x * IW - W / 2, 0, IW - W), by = clamp(p.y * IH - H / 2, 0, IH - H);
          peek.style.backgroundPosition = `${-bx}px ${-by}px`; peek.style.setProperty('--mx', `${p.x * IW - bx}px`); peek.style.setProperty('--my', `${p.y * IH - by}px`);
          aim(e, a); x = tx; y = ty; tilt = 0; peek.classList.add('on');
          peek.style.transform = `translate(${x}px, ${y}px)`;
          if (!raf && !STILL.matches) raf = requestAnimationFrame(tick);
        });
        a.addEventListener('pointermove', (e) => aim(e, a));
        a.addEventListener('pointerleave', () => peek.classList.remove('on'));
      });
    },

    compareSlider() {
      const fig = $('#lab img[src="img/system-builder.png"]').closest('figure'), img = $('img', fig);
      const after = el('div', { class: 'after', style: 'background-image:url(img/system-builder-done.png)' }), bar = el('span', { class: 'bar' });
      const grip = el('span', { class: 'grip', role: 'slider', tabindex: '0', 'aria-label': 'Compare: as it opens, and with the red boxes unticked', 'aria-valuemin': '0', 'aria-valuemax': '100', html: icon('<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>') });
      const l = el('span', { class: 'tag l' }, 'As it opens'), r = el('span', { class: 'tag r' }, 'Ready to generate');
      const box = el('div', { class: 'compare' }, img, after, bar, l, r, grip);
      $('a', fig).replaceWith(box);
      $('figcaption', fig).append(' Drag the divider to see the red ones unticked (an edited copy of the same picture).');
      let at = 0.93, raf = 0, touched = false;
      const set = (v) => { at = clamp(v, 0, 1); box.style.setProperty('--at', `${at * 100}%`); grip.setAttribute('aria-valuenow', Math.round(at * 100)); l.style.opacity = clamp((at - 0.2) / 0.15, 0, 1); r.style.opacity = clamp((0.8 - at) / 0.15, 0, 1); };
      const glide = (to, ms = 200, then) => { cancelAnimationFrame(raf); if (STILL.matches) return set(to); const from = at, t0 = performance.now(); const f = (t) => { const k = clamp((t - t0) / ms, 0, 1); set(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) raf = requestAnimationFrame(f); else then?.(); }; raf = requestAnimationFrame(f); };
      const where = (e) => { const b = box.getBoundingClientRect(); return (e.clientX - b.left) / b.width; };
      box.addEventListener('pointerdown', (e) => { if (e.button) return; touched = true; box.setPointerCapture(e.pointerId); if (e.pointerType !== 'touch') glide(where(e)); grip.focus({ preventScroll: true }); });
      box.addEventListener('pointermove', (e) => { if (box.hasPointerCapture(e.pointerId)) { cancelAnimationFrame(raf); set(where(e)); } });
      box.addEventListener('dragstart', (e) => e.preventDefault());
      grip.addEventListener('keydown', (e) => { const d = { ArrowLeft: -0.05, ArrowRight: 0.05, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); touched = true; cancelAnimationFrame(raf); set(at + d); } });
      set(at);
      const nudge = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; nudge.disconnect(); if (!STILL.matches && !touched) glide(0.52, 700, () => setTimeout(() => { if (!touched) glide(0.93, 700); }, 500)); }, { threshold: 0.7 });
      nudge.observe(box);
    },

    lightbox() {
      const big = new Image(), cap = el('p'), box = el('dialog', { class: 'modal lightbox', 'aria-label': 'Screenshot, enlarged' }, cap);
      document.body.append(box);
      let from;
      const fly = (open) => {
        if (STILL.matches || !from) return null;
        const a = from.getBoundingClientRect(), b = big.getBoundingClientRect(), k = a.width / b.width;
        const small = { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${k})`, transformOrigin: '0 0' }, full = { transform: 'none', transformOrigin: '0 0' };
        return big.animate(open ? [small, full] : [full, small], { duration: open ? 350 : 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
      };
      const close = () => { if (!box.open) return; const f = fly(false); if (f) f.onfinish = () => box.close(); else box.close(); };
      box.addEventListener('click', close);
      box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
      $$('figure.shot > a').forEach((a) => a.addEventListener('click', (e) => {
        if (e.button || e.ctrlKey || e.metaKey || e.shiftKey) return; // still opens in a new tab when asked to
        e.preventDefault();
        from = $('img', a); big.src = a.href; big.alt = from.alt; big.width = from.naturalWidth; big.height = from.naturalHeight;
        cap.textContent = $('figcaption', a.parentElement)?.textContent || '';
        box.prepend(big); box.showModal(); fly(true);
      }));
    },

    screenshotLens() {
      if (!FINE.matches) return;
      $$('figure.shot > a').forEach((a) => {
        const img = $('img', a), lens = el('span', { class: 'lens', 'aria-hidden': 'true' });
        a.append(lens);
        a.addEventListener('pointermove', (e) => {
          const r = img.getBoundingClientRect(), k = img.naturalWidth / r.width;
          if (k < 1.45) return; // nothing more to see: the page already shows it near full size
          const x = e.clientX - r.left, y = e.clientY - r.top;
          lens.style.backgroundImage = `url("${img.src}")`; lens.style.backgroundSize = `${img.naturalWidth}px auto`;
          lens.style.backgroundPosition = `${88 - x * k}px ${88 - y * k}px`; lens.style.transform = `translate(${x - 88}px, ${y - 88}px)`;
          lens.classList.add('on');
        });
        a.addEventListener('pointerleave', () => lens.classList.remove('on'));
      });
    },

    skeletons() {
      $$('figure.shot > a').forEach((a) => {
        const img = $('img', a);
        if (img.complete && img.naturalWidth) return;
        a.classList.add('loading');
        ['load', 'error'].forEach((t) => img.addEventListener(t, () => a.classList.remove('loading'), { once: true }));
      });
    },

    codeColours() {
      const code = $('#counter-code'), kinds = /(\/\/[^\n]*)|\b(reg|always|posedge|if|else|assign)\b|(\b\d+'d\d+\b|\b\d+\b)|\b(CLOCK0_50|KEY|LED)\b/g;
      const text = code.textContent, out = []; let at = 0;
      for (const m of text.matchAll(kinds)) {
        out.push(text.slice(at, m.index), el('span', { class: m[1] ? 'tk-c' : m[2] ? 'tk-k' : m[3] ? 'tk-n' : 'tk-p' }, m[0]));
        at = m.index + m[0].length;
      }
      code.replaceChildren(...out, text.slice(at));
    },

    simulator() {
      // The lab's own logic: count 50 MHz edges, show bits 29:22, or 27:20 while KEY0 is held;
      // KEY1 clears. An LED is lit when its pin is 0, which is where the count bit is 1.
      const leds = Array.from({ length: 8 }, () => el('i')), key = {};
      const power = el('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': 'false', 'aria-label': 'Run the simulated counter' });
      const mk = (id, does) => { key[id] = el('button', { class: 'sim-key', type: 'button', 'aria-pressed': 'false', disabled: true }, id, el('small', {}, does)); return key[id]; };
      const box = el('div', { class: 'sim', role: 'group', 'aria-label': 'Simulation of the counter on the eight LEDs' },
        el('div', { class: 'sim-head' }, el('b', {}, 'What you should see'), power),
        el('div', { class: 'sim-leds', role: 'img', 'aria-label': 'Eight LEDs counting up in binary, LED0 fastest' }, ...leds.map((n, i) => el('span', {}, n, String(7 - i)))),
        el('div', { class: 'sim-keys' }, mk('KEY1', 'hold to clear'), mk('KEY0', 'hold for 4\u00d7 speed')));
      let count = 0, last = 0, raf = 0, seen = false;
      const held = { KEY0: false, KEY1: false }, on = () => power.getAttribute('aria-checked') === 'true';
      const paint = () => leds.forEach((n, i) => n.classList.toggle('on', on() && Math.floor(count / 2 ** ((held.KEY0 ? 20 : 22) + 7 - i)) % 2 === 1));
      const tick = (t) => { const dt = Math.min((t - last) / 1000, 0.1); last = t; count = held.KEY1 ? 0 : (count + dt * 50e6) % 2 ** 32; paint(); raf = on() && seen ? requestAnimationFrame(tick) : 0; };
      const wake = () => { if (!raf && on() && seen) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      power.onclick = () => { const now = !on(); power.setAttribute('aria-checked', String(now)); Object.values(key).forEach((b) => { b.disabled = !now; }); count = 0; paint(); wake(); };
      for (const [id, b] of Object.entries(key)) {
        const press = (v) => { held[id] = v; b.setAttribute('aria-pressed', String(v)); };
        b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); press(true); });
        ['pointerup', 'pointercancel', 'blur'].forEach((t) => b.addEventListener(t, () => press(false)));
        b.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(true); } });
        b.addEventListener('keyup', () => press(false));
        b.addEventListener('contextmenu', (e) => e.preventDefault());
      }
      new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(box);
      $$('p', $('#step-lab-4')).find((p) => p.textContent.includes('count up in binary')).after(box);
    },

    spotlightCards() {
      const dl = $('.callout dl');
      $$('dt', dl).forEach((dt) => { const dd = dt.nextElementSibling, wrap = el('div'); dt.before(wrap); wrap.append(dt, dd); });
      dl.classList.add('lit');
      if (!FINE.matches) return;
      dl.addEventListener('pointermove', (e) => [...dl.children].forEach((c) => { const r = c.getBoundingClientRect(); c.style.setProperty('--x', `${e.clientX - r.left}px`); c.style.setProperty('--y', `${e.clientY - r.top}px`); c.style.setProperty('--lit', 1); }));
      dl.addEventListener('pointerleave', () => [...dl.children].forEach((c) => c.style.setProperty('--lit', 0)));
    },

    pinFilter() {
      const table = $('#signals table.bits'), rows = $$('tbody tr', table);
      const pill = el('span', { class: 'pill', 'aria-hidden': 'true' }), box = el('div', { class: 'seg-ctl', role: 'group', 'aria-label': 'Show pins for' }, pill);
      const pick = (btn, prefix) => {
        $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        movePill(pill, btn.offsetLeft, box.clientWidth - btn.offsetLeft - btn.offsetWidth);
        const was = new Map(rows.filter((r) => !r.hidden).map((r) => [r, r.getBoundingClientRect().top]));
        rows.forEach((r) => { r.hidden = !r.cells[0].textContent.startsWith(prefix); });
        if (STILL.matches) return;
        rows.filter((r) => !r.hidden).forEach((r) => {
          const dy = was.has(r) ? was.get(r) - r.getBoundingClientRect().top : null;
          r.animate(dy === null ? [{ opacity: 0, filter: 'blur(4px)' }, { opacity: 1, filter: 'none' }] : [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: dy === null ? 200 : 250, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        });
      };
      [['All', ''], ['LEDs', 'LED'], ['Buttons', 'KEY'], ['Switches', 'SW']].forEach(([name, prefix], i) => {
        const b = el('button', { type: 'button', 'aria-pressed': String(!i) }, name); b.onclick = () => pick(b, prefix); box.append(b);
      });
      table.before(box);
      const first = () => { const b = $('[aria-pressed="true"]', box); pill._a = undefined; movePill(pill, b.offsetLeft, box.clientWidth - b.offsetLeft - b.offsetWidth); };
      first(); document.fonts?.ready.then(first); new ResizeObserver(first).observe(box);
    },

    undoResets() {
      $$('[data-reset]').forEach((b) => b.addEventListener('click', () => {
        const mine = steps.filter((s) => s.phase === b.dataset.reset), saved = mine.map((s) => [s.box, s.box.checked]);
        if (!saved.some((x) => x[1])) return;
        setTimeout(() => showUndo(`${PHASE[b.dataset.reset]} steps cleared`, () => restoreBoxes(saved)));
      }, true));
      const fields = ['#qdir', '#pdir', '#pname'].map((s) => $(s));
      $('#cfgreset').addEventListener('click', () => {
        const saved = fields.map((f) => f.value);
        setTimeout(() => { if (fields.some((f, i) => f.value !== saved[i])) showUndo('Folders back to the defaults', () => fields.forEach((f, i) => { f.value = saved[i]; f.dispatchEvent(new Event('input', { bubbles: true })); })); });
      }, true);
      document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && toast?._undo && !typing(e.target)) { e.preventDefault(); toast._undo(); } });
    },

    holdToReset() {
      const b = $('#resetall'); let armed = false, timer = 0;
      b.classList.add('hold'); b.replaceChildren(el('span', {}, 'Hold to reset all progress'));
      const start = () => { if (timer) return; b.classList.add('holding'); timer = setTimeout(() => { stop(); armed = true; b.click(); armed = false; }, 1200); };
      const stop = () => { clearTimeout(timer); timer = 0; b.classList.remove('holding'); };
      b.addEventListener('pointerdown', (e) => { if (!e.button) start(); });
      ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach((t) => b.addEventListener(t, stop));
      b.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); start(); } });
      b.addEventListener('keyup', stop);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      b.addEventListener('click', (e) => {
        // A quick click does nothing. A click with no pointer behind it is assistive tech, which cannot hold.
        if (!armed && e.detail > 0) { e.stopImmediatePropagation(); return; }
        const saved = steps.map((s) => [s.box, s.box.checked]);
        if (saved.some((x) => x[1])) setTimeout(() => showUndo('All progress reset', () => restoreBoxes(saved)));
      }, true);
    },

    checklist() {
      const inner = $('.stepbar-inner'), bar = $('.stepbar');
      const btn = el('button', { class: 'sb-list', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'checklist', 'aria-label': 'All steps', 'data-tip': 'All steps', html: icon('<path d="M6 15l6-6 6 6"/>') });
      $('.sb-where', inner).after(btn);
      const val = '<circle cx="24" cy="24" r="20"/><circle class="val" cx="24" cy="24" r="20" pathLength="1"/><text x="24" y="24"></text>';
      const head = el('div', { class: 'ck-head', html: icon(val, 48) }, el('span')), panel = el('div', { class: 'checklist', id: 'checklist', hidden: true }, head);
      const links = [];
      Object.keys(PHASE).forEach((ph) => {
        panel.append(el('h4', {}, PHASE[ph]));
        steps.filter((s) => s.phase === ph).forEach((s) => {
          const a = el('a', { href: `#${s.node.id}` }, el('i', { html: CHECK }), s.title);
          a.onclick = (e) => { e.preventDefault(); toggle(false); goTo(s.node); };
          links.push([s, a]); panel.append(a);
        });
      });
      bar.append(panel);
      const toggle = (v) => {
        panel.hidden = !v; btn.setAttribute('aria-expanded', String(v));
        if (v) { const t = $('#sbtitle').textContent.toLowerCase(); links.forEach(([s, a]) => (s.title.toLowerCase() === t ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'))); }
      };
      btn.onclick = () => toggle(panel.hidden);
      document.addEventListener('pointerdown', (e) => { if (!panel.hidden && !e.target.closest('.checklist, .sb-list')) toggle(false); });
      bar.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { toggle(false); btn.focus(); } });
      new MutationObserver(() => { if (bar.hidden) toggle(false); }).observe(bar, { attributes: true, attributeFilter: ['hidden'] });
      onProgress(() => {
        const n = doneCount(), k = n / steps.length;
        links.forEach(([s, a]) => a.classList.toggle('done', s.box.checked));
        $('.val', head).style.strokeDashoffset = 1.02 - k; $('text', head).textContent = `${Math.round(k * 100)}%`;
        head.lastChild.textContent = n === steps.length ? 'All done' : `${steps.length - n} step${steps.length - n === 1 ? '' : 's'} to go`;
      });
    },

    confetti() {
      let before = doneCount();
      onProgress(() => {
        const n = doneCount(), finished = n === steps.length && before < n; before = n;
        if (!finished || restoring || STILL.matches) return;
        const c = el('canvas', { class: 'confetti', 'aria-hidden': 'true' }), ctx = c.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2);
        c.width = innerWidth * dpr; c.height = innerHeight * dpr; ctx.scale(dpr, dpr); document.body.append(c);
        const from = $('#sbbtn').getBoundingClientRect(), ox = from.width ? from.left + from.width / 2 : innerWidth / 2, oy = from.width ? from.top : innerHeight - 40;
        const colours = ['#22C55E', '#4ADE80', '#15803D', '#16305C', '#A9B9D2', '#C98418'];
        const bits = Array.from({ length: 150 }, () => { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 900 + Math.random() * 1500; return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, f: Math.random() * 6, w: 5 + Math.random() * 6, h: 3 + Math.random() * 5, c: colours[Math.floor(Math.random() * colours.length)], life: 2.2 + Math.random() * 1.6, t: 0 }; });
        let last = performance.now();
        const tick = (t) => {
          const dt = Math.min((t - last) / 1000, 1 / 30); last = t; ctx.clearRect(0, 0, innerWidth, innerHeight);
          let live = 0;
          for (const b of bits) {
            b.t += dt; if (b.t > b.life) continue; live++;
            b.vx -= b.vx * 2.6 * dt; b.vy += (900 - b.vy * 2.6) * dt; b.x += (b.vx + Math.sin(b.t * 5 + b.f) * 40) * dt; b.y += b.vy * dt; b.r += b.vr * dt;
            ctx.save(); ctx.globalAlpha = clamp((b.life - b.t) / (b.life * 0.3), 0, 1); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.scale(1, Math.cos(b.t * 9 + b.f)); ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
          }
          if (live) requestAnimationFrame(tick); else c.remove();
        };
        requestAnimationFrame(tick);
      });
    },

    scrollSpine() {
      const items = [[$('#board'), 'The board'], [$('.config'), 'Your folders'], ...steps.map((s) => [s.node, s.title, s]), [$('#signals'), 'Signals'], [$('#help'), 'Help']];
      items[1][0].id = 'folders';
      const nav = el('nav', { class: 'spine', 'aria-label': 'Every step' }), mark = el('span', { class: 'mark', 'aria-hidden': 'true' });
      const bands = items.map(([node, title, s]) => { const a = el('a', { href: `#${node.id}` }, el('span', {}, title)); a.onclick = (e) => { e.preventDefault(); goTo(node); }; nav.append(a); return { node, a, s }; });
      nav.append(mark); document.body.append(nav);
      const measure = () => { bands.forEach((b) => b.a.style.setProperty('--len', b.node.offsetHeight)); follow(); };
      let queued = false;
      const follow = () => {
        queued = false;
        if (!nav.offsetHeight) return;
        nav.classList.toggle('on', $('main').getBoundingClientRect().top < innerHeight * 0.4);
        const line = innerHeight * 0.3, end = innerHeight + scrollY >= root.scrollHeight - 4;
        const cur = end ? bands[bands.length - 1] : bands.filter((b) => b.node.getBoundingClientRect().top <= line).pop();
        mark.style.opacity = cur ? 1 : 0;
        if (cur) { const top = cur.a.offsetTop; if (mark._a !== top) movePill(mark, top, nav.clientHeight - top - cur.a.offsetHeight, ['top', 'bottom']); }
        bands.forEach((b) => (b === cur ? b.a.setAttribute('aria-current', 'location') : b.a.removeAttribute('aria-current')));
      };
      addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(follow); } }, { passive: true });
      new ResizeObserver(measure).observe($('main')); addEventListener('resize', measure); measure();
      onProgress(() => bands.forEach((b) => b.s && b.a.classList.toggle('done', b.s.box.checked)));
    },

    backToTop() {
      const btn = el('button', { class: 'totop', type: 'button', 'aria-label': 'Back to top', html: icon('<circle class="ring" cx="23" cy="23" r="20.5" pathLength="1"/><path class="arr" d="M23 30V17M17 22.5l6-6 6 6"/>', 46) });
      document.body.append(btn);
      const ring = $('.ring', btn);
      const set = () => { const k = scrollY / Math.max(root.scrollHeight - innerHeight, 1); ring.style.strokeDashoffset = 1 - k; btn.classList.toggle('on', k > 0.12); };
      btn.onclick = () => scrollTo({ top: 0, behavior: STILL.matches ? 'auto' : 'smooth' });
      addEventListener('scroll', set, { passive: true }); set();
    },

    share() {
      const box = el('span', { class: 'share' }), btn = el('button', { type: 'button', 'aria-expanded': 'false' }, 'Share this guide');
      const copy = el('button', { type: 'button' }, 'Copy link'), qr = el('button', { type: 'button' }, 'QR code');
      const mail = el('a', { href: `mailto:?subject=${encodeURIComponent('DE25-Nano guide')}&body=${encodeURIComponent(SITE)}` }, 'Email');
      box.append(btn, el('span', { class: 'share-panel' }, el('div', {}, copy, mail, qr)));
      btn.onclick = () => { const v = box.classList.toggle('open'); btn.setAttribute('aria-expanded', String(v)); };
      ui.copyLink = () => copyText(SITE).then(() => { copy.textContent = 'Link copied'; }, () => { copy.textContent = 'Copy failed'; }).then(() => setTimeout(() => { copy.textContent = 'Copy link'; }, 1600));
      copy.onclick = ui.copyLink; qr.onclick = () => ui.showQr();
      const row = $('#resetall').parentElement; row.className = 'foot-row'; row.prepend(box);
    },

    qrReveal() {
      const size = QR.n + 4, box = el('dialog', { class: 'modal qr', 'aria-label': 'QR code for this guide' });
      ui.showQr = () => {
        box.innerHTML = `<svg viewBox="-2 -2 ${size} ${size}" role="img" aria-label="QR code that opens this guide" shape-rendering="crispEdges">${QR.rows.map((d, i) => `<path style="--i:${i}" d="${d}"/>`).join('')}</svg><p>Scan to open the guide on your phone and keep it beside the board.</p>`;
        box.showModal();
      };
      box.addEventListener('click', () => box.close()); document.body.append(box);
    },

    commandPalette() {
      const input = el('input', { type: 'text', placeholder: 'Find a step, a pin, a problem\u2026', 'aria-label': 'Search the guide', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'palette-list', autocomplete: 'off', spellcheck: 'false' });
      const list = el('ul', { id: 'palette-list', role: 'listbox', 'aria-label': 'Results' }), box = el('dialog', { class: 'modal palette', 'aria-label': 'Search the guide' }, input, list);
      document.body.append(box);
      const jump = (n) => () => goTo(n);
      const base = () => [
        ...steps.map((s) => ({ g: PHASE[s.phase], t: s.title, note: s.box.checked ? 'done' : `step ${s.n}`, run: jump(s.node) })),
        { g: 'Reference', t: 'The board', run: jump($('#board')) }, { g: 'Reference', t: 'Your folders', run: jump($('.config')) },
        ...$$('#signals h3.sig').map((h) => ({ g: 'Reference', t: h.textContent, run: jump(h) })),
        ...Object.entries(PARTS).map(([k, p]) => ({ g: 'On the board', t: p.name, deep: true, run: () => ui.showPart(k) })),
        ...$$('#signals table.bits tbody tr').map((r) => ({ g: 'Pins', t: `${r.cells[0].textContent} ${r.cells[1].textContent}`, note: r.cells[2].textContent, deep: true, run: () => { $('.seg-ctl button')?.click(); goTo(r); } })),
        ...$$('#help details').map((d) => ({ g: 'Help', t: $('summary', d).textContent, run: () => { d.open = true; goTo(d); } })),
        ...$$('.path code').map((c) => ({ g: 'Copy a path', t: c.textContent, deep: true, note: 'copy', run: () => copyText(c.textContent) })).filter((x, i, all) => all.findIndex((y) => y.t === x.t) === i),
        { g: 'Actions', t: 'Switch between light and dark', run: ui.toggleTheme }, { g: 'Actions', t: 'Copy the link to this guide', run: ui.copyLink },
        { g: 'Actions', t: 'Show the QR code', run: () => ui.showQr() }, { g: 'Actions', t: 'Keyboard shortcuts', run: () => ui.showKeys() },
      ];
      // A run of letters first, then the letters in order: "sysb" still finds System Builder.
      const match = (t, q) => {
        const low = t.toLowerCase(), i = low.indexOf(q);
        if (i >= 0) return { hits: [...q].map((_, k) => i + k), rank: i === 0 ? 0 : 1 };
        if (q.length < 3) return null;
        const hits = []; let at = -1;
        for (const ch of q.replace(/\s/g, '')) { at = low.indexOf(ch, at + 1); if (at < 0) return null; hits.push(at); }
        return hits[hits.length - 1] - hits[0] < q.length * 3 ? { hits, rank: 2 } : null;
      };
      let all = [], shown = [], cur = 0;
      const select = (i) => { cur = (i + shown.length) % shown.length || 0; $$('[role="option"]', list).forEach((n, k) => { n.setAttribute('aria-selected', String(k === cur)); if (k === cur) { n.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', n.id); } }); };
      const run = (i) => { const x = shown[i]; if (!x) return; box.close(); x.run(); };
      const render = () => {
        const q = input.value.trim().toLowerCase();
        shown = q ? all.map((x) => ({ x, m: match(x.t, q) })).filter((r) => r.m && (!r.x.deep || r.m.rank < 2)).sort((a, b) => a.m.rank - b.m.rank).slice(0, 14).map((r) => ({ ...r.x, hits: r.m.hits })) : all.filter((x) => !x.deep);
        const groups = [...new Set(shown.map((x) => x.g))]; shown = groups.flatMap((g) => shown.filter((x) => x.g === g));
        list.replaceChildren(); let g = '';
        shown.forEach((x, i) => {
          if (x.g !== g) { g = x.g; list.append(el('li', { class: 'grp', role: 'presentation' }, g)); }
          const hits = new Set(x.hits), text = el('span', {}, ...[...x.t].map((ch, k) => (hits.has(k) ? el('mark', {}, ch) : ch)));
          const li = el('li', { role: 'option', id: `pal-${i}`, 'aria-selected': 'false' }, text, x.note ? el('small', {}, x.note) : null);
          li.onpointermove = () => { if (cur !== i) select(i); }; li.onclick = () => run(i); list.append(li);
        });
        if (shown.length) select(0); else list.append(el('li', { class: 'none' }, `Nothing matches \u201c${input.value.trim()}\u201d. Try a pin, a step or an error.`));
      };
      ui.openPalette = () => { if ($('dialog[open]')) return; all = base(); input.value = ''; render(); box.showModal(); input.focus(); };
      input.oninput = render;
      input.onkeydown = (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (shown.length) select(cur + (e.key === 'ArrowDown' ? 1 : -1)); } else if (e.key === 'Enter') { e.preventDefault(); run(cur); } };
      box.addEventListener('pointerdown', (e) => { if (e.target === box) box.close(); });
      const btn = el('button', { class: 'tool', type: 'button', id: 'open-palette', 'aria-label': 'Search the guide', 'data-tip': 'Search', 'data-keys': `${MOD} K`, html: icon('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>') });
      btn.onclick = ui.openPalette; tools.prepend(btn);
    },

    shortcuts() {
      const rows = [[[MOD, 'K'], 'Search the guide'], [['N'], 'Next step'], [['P'], 'Previous step'], [['M'], 'Mark this step done'], [['T'], 'Light or dark'], [[MOD, 'Z'], 'Undo a reset'], [['?'], 'This list']];
      const lines = rows.map(([keys, what]) => { const d = el('div', {}, what, el('span', {}, ...keys.flatMap((k) => [el('kbd', { class: 'kbd' }, k), ' ']))); d._keys = keys; return d; });
      const box = el('dialog', { class: 'modal sheet', 'aria-label': 'Keyboard shortcuts' }, el('h2', {}, 'Keyboard shortcuts'), ...lines);
      document.body.append(box);
      box.addEventListener('pointerdown', (e) => { if (e.target === box) box.close(); });
      ui.showKeys = () => { if (!$('dialog[open]')) box.showModal(); };
      const near = () => { const line = innerHeight * 0.45; return steps.findIndex((s) => s.node.getBoundingClientRect().bottom > line); };
      document.addEventListener('keydown', (e) => {
        const mod = e.ctrlKey || e.metaKey, k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
        if (box.open) { // Each key lights its row, so the list can be tried out.
          const d = lines.find((l) => l._keys[l._keys.length - 1] === k && (l._keys.length > 1) === mod);
          if (d) { e.preventDefault(); d.classList.add('flash'); $$('.kbd', d).forEach((n) => n.classList.add('down')); setTimeout(() => { d.classList.remove('flash'); $$('.kbd', d).forEach((n) => n.classList.remove('down')); }, 140); }
          return;
        }
        if (mod && !e.shiftKey && !e.altKey && k === 'K') { e.preventDefault(); ui.openPalette(); return; }
        if (mod || e.altKey || e.repeat || typing(e.target) || $('dialog[open]')) return;
        if (k === '?') { e.preventDefault(); ui.showKeys(); }
        else if (k === 'T') ui.toggleTheme();
        else if (k === 'N' || k === 'P') { const i = near(), at = i < 0 ? steps.length : i, onIt = i >= 0 && steps[i].node.getBoundingClientRect().top < innerHeight * 0.45; goTo(steps[clamp(k === 'N' ? (onIt ? at + 1 : at) : at - 1, 0, steps.length - 1)].node); }
        else if (k === 'M' && !$('.stepbar').hidden && $('#sbbtn').textContent === 'Mark done') $('#sbbtn').click();
      });
    },

    tooltips() {
      const tip = el('div', { class: 'tip-pop', role: 'presentation' }); document.body.append(tip);
      let timer;
      const show = (n) => {
        tip.replaceChildren(n.dataset.tip, n.dataset.keys ? el('kbd', { class: 'kbd' }, n.dataset.keys) : '');
        const r = n.getBoundingClientRect(), up = r.top > innerHeight / 2;
        tip.style.transform = `translate(${clamp(r.left + r.width / 2 - tip.offsetWidth / 2, 8, innerWidth - tip.offsetWidth - 8)}px, ${up ? r.top - tip.offsetHeight - 8 : r.bottom + 8}px)`;
        void tip.offsetWidth; tip.classList.add('on');
      };
      const hide = () => { clearTimeout(timer); tip.classList.remove('on'); };
      $$('[data-tip]').forEach((n) => {
        // One tooltip for them all: warm, it glides to the next control instead of blinking.
        n.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { clearTimeout(timer); timer = setTimeout(() => show(n), tip.classList.contains('on') ? 0 : 350); } });
        n.addEventListener('pointerleave', () => { clearTimeout(timer); timer = setTimeout(hide, 90); });
        n.addEventListener('focus', () => { if (n.matches(':focus-visible')) show(n); });
        n.addEventListener('blur', hide); n.addEventListener('click', hide);
      });
    },
  };

  // Where each part sits on img/board.jpg (fractions of its 1363 x 927), and what it is for.
  const at = (x, y) => ({ x: x / 1363, y: y / 927 });
  const PARTS = {
    power: { ...at(175, 262), name: 'DC jack, J11', text: 'The 5 V adapter goes here. The USB cable does not power the board.' },
    usb: { ...at(1135, 390), name: 'USB-Blaster III, J2', text: 'Programs the FPGA and carries the serial console. Use this one, the lower of the two.' },
    hps: { ...at(1135, 268), name: 'HPS USB', text: 'The Arm processors\u2019 own USB port. It cannot program the FPGA.' },
    fpga: { ...at(648, 487), name: 'Agilex 5 SoC', text: 'The FPGA, with four Arm cores beside it on the same chip.' },
    v33: { ...at(307, 530), name: '3.3 V power, LED11', text: 'Lights as soon as the adapter is in.' },
    conf: { ...at(735, 630), name: 'CONF_DONE, LED10', text: 'Lights once a design is loaded into the FPGA.' },
    msel: { ...at(345, 712), name: 'Configuration switch, SW5', text: 'Factory-set to load the FPGA from flash at power-up. Leave it as it is.' },
    leds: { ...at(925, 783), name: 'User LEDs, LED[7:0]', text: 'Eight green LEDs. Active low: a 0 lights one.' },
    sw: { ...at(1025, 707), name: 'Slide switches, SW[3:0]', text: 'Up is 1, down is 0. Not debounced.' },
    keys: { ...at(1055, 782), name: 'Push-buttons, KEY[1:0]', text: 'Active low: 0 while held. Debounced in hardware.' },
  };
  const QR = {n:33,rows:['M0 0h7v1h-7zM8 0h1v1h-1zM12 0h3v1h-3zM17 0h2v1h-2zM21 0h2v1h-2zM24 0h1v1h-1zM26 0h7v1h-7z','M0 1h1v1h-1zM6 1h1v1h-1zM8 1h3v1h-3zM12 1h3v1h-3zM16 1h1v1h-1zM18 1h3v1h-3zM22 1h1v1h-1zM26 1h1v1h-1zM32 1h1v1h-1z','M0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM8 2h1v1h-1zM10 2h2v1h-2zM13 2h4v1h-4zM20 2h2v1h-2zM23 2h2v1h-2zM26 2h1v1h-1zM28 2h3v1h-3zM32 2h1v1h-1z','M0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM9 3h1v1h-1zM12 3h1v1h-1zM14 3h4v1h-4zM19 3h1v1h-1zM21 3h1v1h-1zM26 3h1v1h-1zM28 3h3v1h-3zM32 3h1v1h-1z','M0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM8 4h2v1h-2zM13 4h1v1h-1zM15 4h3v1h-3zM19 4h1v1h-1zM22 4h1v1h-1zM26 4h1v1h-1zM28 4h3v1h-3zM32 4h1v1h-1z','M0 5h1v1h-1zM6 5h1v1h-1zM9 5h3v1h-3zM13 5h4v1h-4zM20 5h1v1h-1zM23 5h2v1h-2zM26 5h1v1h-1zM32 5h1v1h-1z','M0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM24 6h1v1h-1zM26 6h7v1h-7z','M11 7h1v1h-1zM13 7h1v1h-1zM15 7h2v1h-2zM19 7h1v1h-1zM22 7h1v1h-1z','M0 8h1v1h-1zM3 8h8v1h-8zM16 8h2v1h-2zM25 8h1v1h-1zM28 8h1v1h-1zM30 8h3v1h-3z','M1 9h1v1h-1zM3 9h2v1h-2zM7 9h2v1h-2zM13 9h3v1h-3zM18 9h3v1h-3zM22 9h2v1h-2zM28 9h4v1h-4z','M5 10h2v1h-2zM8 10h2v1h-2zM11 10h3v1h-3zM15 10h1v1h-1zM18 10h1v1h-1zM20 10h2v1h-2zM23 10h1v1h-1zM25 10h1v1h-1zM28 10h3v1h-3zM32 10h1v1h-1z','M0 11h1v1h-1zM4 11h1v1h-1zM8 11h3v1h-3zM13 11h1v1h-1zM15 11h1v1h-1zM17 11h4v1h-4zM22 11h3v1h-3zM26 11h2v1h-2zM30 11h2v1h-2z','M0 12h1v1h-1zM2 12h3v1h-3zM6 12h1v1h-1zM8 12h6v1h-6zM17 12h2v1h-2zM22 12h2v1h-2zM26 12h2v1h-2zM32 12h1v1h-1z','M0 13h1v1h-1zM2 13h1v1h-1zM11 13h2v1h-2zM14 13h1v1h-1zM17 13h2v1h-2zM20 13h1v1h-1zM23 13h1v1h-1zM25 13h1v1h-1zM27 13h1v1h-1zM30 13h1v1h-1z','M1 14h1v1h-1zM5 14h4v1h-4zM12 14h2v1h-2zM15 14h1v1h-1zM18 14h5v1h-5zM26 14h1v1h-1zM28 14h1v1h-1z','M1 15h2v1h-2zM4 15h1v1h-1zM7 15h1v1h-1zM9 15h1v1h-1zM11 15h1v1h-1zM13 15h2v1h-2zM16 15h1v1h-1zM19 15h2v1h-2zM25 15h1v1h-1zM28 15h1v1h-1zM30 15h1v1h-1zM32 15h1v1h-1z','M0 16h1v1h-1zM3 16h6v1h-6zM12 16h4v1h-4zM20 16h1v1h-1zM22 16h7v1h-7z','M1 17h1v1h-1zM7 17h1v1h-1zM12 17h1v1h-1zM15 17h3v1h-3zM19 17h4v1h-4zM26 17h1v1h-1zM28 17h1v1h-1zM30 17h1v1h-1zM32 17h1v1h-1z','M0 18h1v1h-1zM2 18h3v1h-3zM6 18h2v1h-2zM11 18h1v1h-1zM15 18h5v1h-5zM23 18h1v1h-1zM27 18h1v1h-1zM29 18h2v1h-2zM32 18h1v1h-1z','M1 19h4v1h-4zM7 19h2v1h-2zM12 19h2v1h-2zM15 19h1v1h-1zM18 19h2v1h-2zM22 19h1v1h-1zM24 19h1v1h-1zM28 19h5v1h-5z','M0 20h1v1h-1zM2 20h1v1h-1zM4 20h10v1h-10zM15 20h2v1h-2zM18 20h2v1h-2zM22 20h4v1h-4zM27 20h1v1h-1zM29 20h1v1h-1z','M0 21h1v1h-1zM3 21h1v1h-1zM7 21h2v1h-2zM10 21h2v1h-2zM18 21h2v1h-2zM21 21h1v1h-1zM23 21h1v1h-1zM27 21h4v1h-4z','M0 22h1v1h-1zM3 22h5v1h-5zM9 22h1v1h-1zM11 22h2v1h-2zM17 22h1v1h-1zM20 22h1v1h-1zM22 22h2v1h-2zM25 22h4v1h-4zM30 22h3v1h-3z','M0 23h1v1h-1zM2 23h4v1h-4zM8 23h3v1h-3zM12 23h2v1h-2zM15 23h1v1h-1zM17 23h3v1h-3zM22 23h1v1h-1zM24 23h2v1h-2zM27 23h1v1h-1zM29 23h2v1h-2zM32 23h1v1h-1z','M0 24h4v1h-4zM6 24h4v1h-4zM14 24h1v1h-1zM16 24h1v1h-1zM19 24h1v1h-1zM23 24h7v1h-7zM32 24h1v1h-1z','M8 25h3v1h-3zM13 25h1v1h-1zM15 25h4v1h-4zM21 25h2v1h-2zM24 25h1v1h-1zM28 25h1v1h-1zM30 25h2v1h-2z','M0 26h7v1h-7zM8 26h3v1h-3zM12 26h2v1h-2zM15 26h1v1h-1zM17 26h1v1h-1zM19 26h2v1h-2zM23 26h2v1h-2zM26 26h1v1h-1zM28 26h1v1h-1zM30 26h1v1h-1z','M0 27h1v1h-1zM6 27h1v1h-1zM8 27h1v1h-1zM10 27h1v1h-1zM12 27h1v1h-1zM14 27h1v1h-1zM17 27h3v1h-3zM23 27h2v1h-2zM28 27h4v1h-4z','M0 28h1v1h-1zM2 28h3v1h-3zM6 28h1v1h-1zM8 28h1v1h-1zM11 28h1v1h-1zM13 28h1v1h-1zM15 28h3v1h-3zM19 28h1v1h-1zM22 28h7v1h-7zM31 28h1v1h-1z','M0 29h1v1h-1zM2 29h3v1h-3zM6 29h1v1h-1zM8 29h1v1h-1zM11 29h4v1h-4zM16 29h1v1h-1zM18 29h3v1h-3zM23 29h3v1h-3zM27 29h1v1h-1zM31 29h2v1h-2z','M0 30h1v1h-1zM2 30h3v1h-3zM6 30h1v1h-1zM9 30h3v1h-3zM15 30h1v1h-1zM17 30h3v1h-3zM21 30h1v1h-1zM25 30h1v1h-1zM27 30h2v1h-2zM30 30h3v1h-3z','M0 31h1v1h-1zM6 31h1v1h-1zM9 31h1v1h-1zM11 31h1v1h-1zM18 31h1v1h-1zM20 31h1v1h-1zM23 31h1v1h-1zM27 31h6v1h-6z','M0 32h7v1h-7zM8 32h3v1h-3zM13 32h3v1h-3zM17 32h1v1h-1zM19 32h1v1h-1zM23 32h2v1h-2zM27 32h2v1h-2z']};
  const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? '\u2318' : 'Ctrl';
  const ui = {}; // what features offer one another
  const tools = el('div', { class: 'nav-tools' });
  $('.subnav').append(tools);

  for (const [name, start] of Object.entries(features)) {
    try { start(); } catch (e) { console.error(`ui: ${name} did not start`, e); }
  }
  root.classList.add('ui-ready');
})();
