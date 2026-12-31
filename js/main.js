(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  gsap.registerPlugin(ScrollTrigger, SplitText);

  /* Smooth scroll */
  let lenis = null;
  if (!calm) {
    lenis = new Lenis({ lerp: 0.11, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* Header */
  const head = $('.site-head'), menu = $('.menu-btn');
  const setMenu = open => {
    head.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
    menu.textContent = open ? 'Close' : 'Menu';
  };
  menu.onclick = () => setMenu(!head.classList.contains('open'));
  $$('nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  let last = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    head.classList.toggle('solid', y > innerHeight * 0.5);
    if (Math.abs(y - last) > 6) {
      head.classList.toggle('away', (innerWidth <= 900 || innerHeight <= 500) && y > last && y > 120 && !head.classList.contains('open'));
      last = y;
    }
  }, { passive: true });

  /* An underline that slides to whichever tab is current */
  function slide(bar, tab, instant) {
    const width = tab ? tab.offsetWidth : 0;
    gsap.to(bar, { x: tab ? tab.offsetLeft : undefined, scaleX: width / 100, duration: calm || instant ? 0 : 0.55, ease: 'power3.inOut', overwrite: true });
  }
  const navBar = $('nav .slider'), links = $$('nav a');
  let current = null;
  function markNav() {
    const line = innerHeight * 0.45;
    const now = links.findLast(a => $(a.hash).getBoundingClientRect().top <= line) || null;
    if (now === current) return;
    current = now;
    links.forEach(a => (a === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    slide(navBar, now);
  }
  addEventListener('scroll', markNav, { passive: true });

  /* Papers and patents share one list, one search and one row layout */
  const THEMES = { all: 'All themes', health: 'Health', earth: 'Crops and environment', lang: 'Language and chatbots', sign: 'Sign language', data: 'Data, software and finance' };
  const FIRST = 5;
  const state = { kind: 'papers', theme: 'all', year: 0, sort: 'cited', q: '', all: false };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const href = l => (l && !l.startsWith('http') ? 'https://doi.org/' + l : l);
  const inTheme = k => PUBLICATIONS.filter(p => k === 'all' || p[1] === k);

  $('#theme').innerHTML = Object.entries(THEMES).map(([k, v]) => `<option value="${k}">${v} (${inTheme(k).length})</option>`).join('');
  $('[data-kind=papers]').textContent = `Papers (${PUBLICATIONS.length})`;
  $('[data-kind=patents]').textContent = `Patents (${PATENTS.length})`;

  const NOTES = { papers: $('#index-note').textContent, patents: 'Twenty Indian patent applications and one registered design, all with co-inventors.' };

  function drawYears() {
    const list = inTheme(state.theme), last = Math.max(...PUBLICATIONS.map(p => p[0]));
    let html = '';
    for (let y = Math.min(...PUBLICATIONS.map(p => p[0])); y <= last; y++) {
      const n = list.filter(p => p[0] === y).length;
      html += `<button data-year="${y}" aria-pressed="${state.year === y}" aria-label="${y}, ${n} papers" ${n ? '' : 'disabled'}>${n || ''}<i style="--n:${n}"></i>${innerWidth > 900 ? y : `’${String(y).slice(2)}`}</button>`;
    }
    $('#years').innerHTML = html;
  }

  const paperRow = p => {
    const [year, , title, authors, venue, link, cites] = p;
    return `<li><span class="yr">${year}</span>
      <div class="txt"><h3>${link ? `<a href="${esc(href(link))}" target="_blank" rel="noopener">${esc(title)}</a>` : esc(title)}</h3><p>${esc(authors)}. ${esc(venue)}</p></div>
      <div class="end">${cites ? `<b>${cites} citation${cites > 1 ? 's' : ''}</b>` : ''}<button class="text-btn" data-cite="${PUBLICATIONS.indexOf(p)}" aria-label="Copy citation for ${esc(title).replace(/"/g, '&quot;')}">Copy citation</button></div></li>`;
  };
  const patentRow = ([title, no, status]) => `<li><span class="yr">${status.match(/\d{4}/)[0]}</span><div class="txt"><h3>${esc(title)}</h3></div><div class="end">${status.includes('design') ? 'Indian design' : status.split(' ')[0]}, no. ${no}</div></li>`;

  function render() {
    const papers = state.kind === 'papers', q = state.q.trim().toLowerCase();
    const has = (...f) => !q || f.join(' ').toLowerCase().includes(q);
    const hits = papers
      ? inTheme(state.theme).filter(p => (!state.year || p[0] === state.year) && has(p[0], p[2], p[3], p[4]))
        .sort((a, b) => (state.sort === 'cited' ? b[6] - a[6] || b[0] - a[0] : b[0] - a[0] || b[6] - a[6]))
      : PATENTS.filter(p => has(...p));
    const shown = state.all ? hits : hits.slice(0, FIRST);
    $('#rows').innerHTML = shown.map(papers ? paperRow : patentRow).join('');
    $('#count').textContent = hits.length ? `Showing ${shown.length} of ${hits.length}${papers && state.year ? ` from ${state.year}` : ''}` : 'Nothing matches. Try a shorter word.';
    $('#more').hidden = shown.length === hits.length;
    $('#more').textContent = `Show all ${hits.length}`;
    $('#clear').hidden = !(q || (papers && (state.year || state.theme !== 'all')));
    $('#q-label').textContent = papers ? 'Search title, author or venue' : 'Search title or number';
    if ($('#q').value !== state.q) $('#q').value = state.q;
    $('#index-note').textContent = NOTES[state.kind];
    $('#theme').value = state.theme;
    $$('.paper-only').forEach(el => (el.hidden = !papers));
    $$('.kinds button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === state.kind));
    $$('#years button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.year === state.year));
    ScrollTrigger.refresh();
  }
  const set = change => { Object.assign(state, { all: false }, change); if ('theme' in change) drawYears(); render(); };

  const kindBar = $('.kinds .slider');
  const kindTab = () => $('.kinds [aria-pressed=true]');
  $$('.kinds button').forEach(b => (b.onclick = () => {
    if (b.dataset.kind === state.kind) return;
    const from = b.dataset.kind === 'patents' ? 1 : -1;
    set({ kind: b.dataset.kind, q: '' });
    slide(kindBar, b);
    if (calm) return;
    gsap.fromTo('#rows li', { x: 120 * from, opacity: 0 }, { x: 0, opacity: 1, duration: 0.6, stagger: 0.05, ease: 'power3.out', clearProps: 'all' });
    if (b.dataset.kind === 'papers') growYears();
  }));
  const growYears = () => gsap.fromTo('#years i', { scaleY: 0 }, { scaleY: 1, duration: 0.8, stagger: 0.04, ease: 'power3.out', clearProps: 'transform' });
  $('#years').onclick = e => { const b = e.target.closest('button'); if (b) set({ year: state.year === +b.dataset.year ? 0 : +b.dataset.year }); };
  $('#q').oninput = e => set({ q: e.target.value });
  $('#theme').onchange = e => set({ theme: e.target.value, year: 0 });
  $('#sort').onchange = e => set({ sort: e.target.value });
  $('#clear').onclick = () => { set({ q: '', theme: 'all', year: 0 }); $('#q').focus({ preventScroll: true }); };
  $('#more').onclick = () => { set({ all: true }); $$('#rows a, #rows button')[FIRST]?.focus({ preventScroll: true }); };

  /* Copying, with feedback on the button itself */
  async function copy(button, text) {
    const label = button.dataset.label || (button.dataset.label = button.textContent);
    try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; }
    catch { button.textContent = 'Could not copy'; }
    setTimeout(() => (button.textContent = label), 2000);
  }
  $('#rows').addEventListener('click', e => {
    const b = e.target.closest('[data-cite]');
    if (!b) return;
    const [year, , title, authors, venue, link] = PUBLICATIONS[b.dataset.cite];
    copy(b, `${authors} (${year}). ${title}. ${venue}.${link ? ' ' + href(link) : ''}`);
  });
  $('#copy').onclick = e => copy(e.currentTarget, 'imamta.arora@gmail.com');

  /* Photo viewer */
  const PHOTOS = [
    ['convershine-award', 'Receiving the Teaching Excellence Award, ConverShine 2026'],
    ['convershine-trophy', 'The Teaching Excellence Award trophy, ConverShine 2026'],
    ['award-young-researcher', 'Young Researcher Award, Himachal Pradesh University, Shimla, 17 December 2022'],
    ['award-karmsu-kaushlam', 'Manav Rachna Karmsu Kaushlam Puraskar, 17 September 2022'],
    ['aiu-certificate', 'Receiving the certificate of appreciation, AIU North Zone Conference'],
    ['aiu-panel', 'The full panel on stage, AIU North Zone Conference'],
    ['aiu-speaking', 'Speaking on the panel, AIU North Zone Conference, 16 October 2026'],
    ['aiu-discussion', 'In discussion with fellow panellists, AIU North Zone Conference'],
    ['aiu-poster', 'Technical Session 3 panellists, AIU North Zone Conference']
  ];
  const viewer = $('#viewer');
  let at = 0;
  const showPhoto = i => {
    at = (i + PHOTOS.length) % PHOTOS.length;
    const [file, caption] = PHOTOS[at];
    $('img', viewer).src = `images/${file}.jpg`;
    $('img', viewer).alt = caption;
    $('p', viewer).textContent = `${caption} (${at + 1} of ${PHOTOS.length})`;
  };
  const openPhoto = i => { showPhoto(i); viewer.showModal(); lenis?.stop(); };
  $('#photos').onclick = () => openPhoto(6);
  viewer.addEventListener('close', () => lenis?.start());
  viewer.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b?.dataset.step) showPhoto(at + +b.dataset.step);
    if (b && 'close' in b.dataset) viewer.close();
  });
  viewer.addEventListener('keydown', e => { if (e.key === 'ArrowRight') showPhoto(at + 1); if (e.key === 'ArrowLeft') showPhoto(at - 1); });

  /* Photo reel: swipe, drag, arrow keys or the two buttons. The page itself never waits for it. */
  const reel = $('.reel'), reelNav = $$('[data-reel]'), reelLine = $('.reel-line i');
  const shots = $$('li', reel).map(li => ({ li, figure: $('figure', li), img: $('img', li) }));
  const reelEnd = () => Math.max(1, reel.scrollWidth - reel.clientWidth);
  const centred = ({ li }) => Math.max(0, Math.min(reelEnd(), li.getBoundingClientRect().left + reel.scrollLeft + li.offsetWidth / 2 - innerWidth / 2));
  function moveReel() {
    const at = reel.scrollLeft / reelEnd();
    reelLine.style.transform = `scaleX(${Math.max(0.04, Math.min(1, at)).toFixed(4)})`;
    reelNav[0].disabled = at < 0.004; reelNav[1].disabled = at > 0.996;
    if (calm) return;
    // The photo in the middle stands at full size; the others step back a little.
    const boxes = shots.map(({ li }) => li.getBoundingClientRect());
    shots.forEach(({ figure, img }, i) => {
      const { left, width } = boxes[i], off = (left + width / 2 - innerWidth / 2) / innerWidth;
      if (Math.abs(off) > 1.2) return;
      const reach = Math.max(0, Math.abs(off) - width / innerWidth / 2);
      figure.style.transform = `scale(${(1 - Math.min(1, reach / 0.5) * 0.14).toFixed(4)})`;
      img.style.transform = `translateX(${(-off * 2.4).toFixed(2)}%) scale(1.06)`;
    });
  }
  reel.addEventListener('scroll', () => requestAnimationFrame(moveReel), { passive: true });
  new ResizeObserver(moveReel).observe(reel);
  reelNav.forEach(b => {
    b.onclick = () => {
      const step = +b.dataset.reel, now = reel.scrollLeft, stops = shots.map(centred);
      const to = step > 0 ? stops.find(x => x > now + 8) ?? reelEnd() : stops.reverse().find(x => x < now - 8) ?? 0;
      reel.scrollTo({ left: to, behavior: calm ? 'auto' : 'smooth' });
    };
  });
  // A sideways trackpad swipe belongs to the reel, even when it drifts up or down a little.
  reel.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.stopPropagation(); }, { passive: true });
  let hold = null, dragged = false;
  reel.addEventListener('pointerdown', e => { dragged = false; if (e.pointerType === 'mouse' && e.button === 0) hold = { x: e.clientX, left: reel.scrollLeft }; });
  addEventListener('pointermove', e => {
    if (!hold) return;
    const dx = e.clientX - hold.x;
    if (Math.abs(dx) > 5) { dragged = true; reel.classList.add('held'); }
    if (dragged) reel.scrollLeft = hold.left - dx;
  });
  ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { hold = null; reel.classList.remove('held'); setTimeout(() => { dragged = false; }); }));
  reel.addEventListener('click', e => { const b = e.target.closest('[data-photo]'); if (b && !dragged) openPhoto(+b.dataset.photo); });

  /* Subject panels: scroll position decides which one is open */
  const see = $('.see'), panels = $$('.panel');
  const steps = panels.length - 1;
  const fields = [], grounds = [];
  const ease = t => t * t * (3 - 2 * t);
  function openPanels() {
    const r = see.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight))) * steps;
    const i = Math.min(steps - 1, Math.floor(p));
    // Each panel rests fully open for a while, then hands over to the next.
    let t = Math.max(0, Math.min(1, (p - i - 0.22) / 0.56));
    t = calm ? Math.round(t) : ease(t);
    panels.forEach((el, n) => {
      const o = n === i ? 1 - t : n === i + 1 ? t : 0;
      el.style.setProperty('--o', o.toFixed(4));
      el.classList.toggle('open', o > 0.6);
      fields[n]?.set(o);
      grounds[n]?.set(o);
    });
  }
  ScrollTrigger.create({ trigger: see, start: 'top bottom', end: 'bottom top', onUpdate: openPanels, onRefresh: openPanels });
  if (!calm) panels.forEach(async (el, n) => {
    try {
      grounds[n] = createGround(el, el.dataset.kind);
      grounds[n].set(+el.style.getPropertyValue('--o'));
      new IntersectionObserver(([e]) => grounds[n].show(e.isIntersecting)).observe(see);
    } catch { /* the panel stays plain */ }
    try {
      fields[n] = await createParticles($('.art', el), el.dataset.kind);
      fields[n].set(+el.style.getPropertyValue('--o'));
      new IntersectionObserver(([e]) => fields[n].show(e.isIntersecting)).observe(see);
    } catch { /* the SVG drawing stays in place */ }
  });
  panels.forEach((el, n) => $('.panel-tab', el).addEventListener('click', () => {
    const y = see.getBoundingClientRect().top + scrollY + (n / steps) * (see.offsetHeight - innerHeight);
    if (lenis) lenis.scrollTo(y); else scrollTo(0, y);
  }));

  drawYears();
  render();
  const settle = () => { slide(kindBar, kindTab(), true); slide(navBar, current, true); };
  document.fonts.ready.then(() => { settle(); markNav(); ScrollTrigger.refresh(); });
  addEventListener('resize', settle);

  if (calm) return;

  /* The disc behind the portrait grows until it is the ground of the research section */
  gsap.fromTo('.hero-disc', { scale: 1 }, {
    scale: () => (Math.hypot(innerWidth, innerHeight * 1.3) / $('.hero-disc').offsetWidth) * 1.15,
    ease: 'power1.in',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 35%', scrub: true, invalidateOnRefresh: true }
  });

  /* Hero depth: the disc, the portrait and the name shift by a few pixels with the mouse, each at its own distance.
     `translate` is used so the scroll and opening animations keep `transform` to themselves. */
  (() => {
    const hero = $('.hero'), layers = [['.hero-disc', -9], ['.hero-name', -5], ['.hero-portrait', 7]].map(([s, d]) => [$(s), d]);
    let x = 0, y = 0, tx = 0, ty = 0, running = false;
    const step = () => {
      x += (tx - x) * 0.055; y += (ty - y) * 0.055;
      layers.forEach(([el, d]) => { el.style.translate = `${(x * d).toFixed(2)}px ${(Math.max(0, y) * Math.abs(d) * 0.5).toFixed(2)}px`; });
      running = Math.abs(tx - x) + Math.abs(ty - y) > 0.002;
      if (running) requestAnimationFrame(step);
    };
    const go = (a, b) => { tx = a; ty = b; if (!running) { running = true; requestAnimationFrame(step); } };
    hero.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') go(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
    hero.addEventListener('pointerleave', () => go(0, 0));
  })();

  /* Hero: names step apart on scroll */
  gsap.matchMedia().add('(min-width: 1001px), (min-width: 901px) and (min-height: 501px)', () => {
    const [a, b] = $$('.hero-name span');
    const wide = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
    gsap.to(a, { xPercent: -45, ease: 'none', scrollTrigger: wide });
    gsap.to(b, { xPercent: 45, ease: 'none', scrollTrigger: wide });
    gsap.to('.hero-portrait', { scale: 1.12, ease: 'none', scrollTrigger: wide });

    /* Stage photo opens to full width */
    gsap.fromTo('.stage-clip', { clipPath: 'inset(12% 26% 12% 26% round 6px)' }, {
      clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
      scrollTrigger: { trigger: '.stage-clip', start: 'top 85%', end: 'top 8%', scrub: true }
    });
    gsap.fromTo('.stage-clip img', { scale: 1.18 }, {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: '.stage-clip', start: 'top 85%', end: 'top 8%', scrub: true }
    });
  });

  /* Opening: the disc opens, the portrait rises into it, the name is set letter by letter, then the text */
  const root = document.documentElement;
  async function opening() {
    if (!root.classList.contains('intro')) return;
    await Promise.all([document.fonts.ready, $('.hero-portrait').decode().catch(() => {})]);
    if (!root.classList.contains('intro')) return;
    const names = SplitText.create('.hero-name span', { type: 'chars', aria: 'none' });
    const lines = SplitText.create('.hero-what p', { type: 'lines', mask: 'lines', linesClass: 'word', aria: 'none' });
    const tl = gsap.timeline({ defaults: { ease: 'power4.out' }, onComplete: () => { names.revert(); lines.revert(); } });
    tl.fromTo('.hero-disc', { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(50% at 50% 50%)', duration: 1.2, ease: 'power3.inOut', clearProps: 'clipPath' }, 0)
      .fromTo('.hero-portrait', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'power3.inOut', clearProps: 'clipPath' }, 0.25)
      .fromTo(names.chars, { yPercent: 125 }, { yPercent: 0, duration: 1.1, stagger: 0.05 }, 0.85)
      .fromTo(lines.lines, { yPercent: 110 }, { yPercent: 0, duration: 0.9, stagger: 0.09 }, 1.35)
      .fromTo('.hero-role > *', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.1, clearProps: 'all' }, 1.5)
      .fromTo('.site-head', { opacity: 0 }, { opacity: 1, duration: 0.8, clearProps: 'opacity' }, 1.5);
    root.classList.remove('intro');
  }
  opening();

  /* Words and rows arriving on scroll. Each plays once. */
  document.fonts.ready.then(() => {
    $$('h2').forEach(el => {
      const { words } = SplitText.create(el, { type: 'words', mask: 'words', wordsClass: 'word' });
      gsap.from(words, { yPercent: 125, duration: 1, stagger: 0.07, ease: 'power4.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
    // Lead paragraphs darken word by word at the reader's own pace.
    $$('.lede').forEach(el => {
      const { words } = SplitText.create(el, { type: 'words', aria: 'none' });
      gsap.from(words, { opacity: 0.15, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 90%', end: 'bottom 62%', scrub: true } });
    });
    const arrive = (sel, from, extra = {}) => {
      gsap.set(sel, from);
      const to = Object.fromEntries(Object.keys(from).map(k => [k, k === 'opacity' ? 1 : k === 'clipPath' ? 'inset(0% 0% 0% 0%)' : 0]));
      ScrollTrigger.batch(sel, { start: 'top 92%', once: true, onEnter: els => gsap.to(els, { ...to, duration: 0.9, stagger: 0.09, ease: 'power3.out', clearProps: 'all', ...extra }) });
    };
    arrive('.guide li', { opacity: 0, y: 48 });
    arrive('.dated li', { opacity: 0, y: 28 });
    arrive('.reel button', { clipPath: 'inset(100% 0% 0% 0%)' }, { duration: 1.2, ease: 'power3.inOut' });
    arrive('.reel figcaption, .record h3', { opacity: 0, y: 20 });
    arrive('.asks li', { opacity: 0, y: 48 });
    ScrollTrigger.create({ trigger: '#years', start: 'top 88%', once: true, onEnter: growYears });
    ScrollTrigger.create({ trigger: '#rows', start: 'top 92%', once: true, onEnter: () => gsap.from('#rows li', { opacity: 0, y: 32, duration: 0.8, stagger: 0.08, ease: 'power3.out', clearProps: 'all' }) });
    ScrollTrigger.refresh();
  });
})();
