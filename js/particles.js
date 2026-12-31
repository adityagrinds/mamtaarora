/*
 * Turns a panel's SVG drawing into particles.
 * The SVG stays the single source of shape and colour: it is rasterised once and
 * sampled into two layers, the body of the drawing and the detail a model looks for.
 * If anything here fails, or motion is reduced, the plain SVG is what people see.
 */
window.createParticles = async function (holder, kind) {
  const svg = holder.querySelector('svg');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const MARGIN = 0.25;                       // room around the drawing for particles to move into
  const ORIGIN = { ml: [0.05, 0.7], vision: [0.51, 0.92], deep: [0.05, 0.5], pulse: [0, 0.6], code: [0.35, 0.5] }[kind];
  const DETAIL = '.draw,.spot,.mark';

  let size = 0, count = 0, groups = [], P = null, open = -1, running = false, visible = false, last = 0;
  let opened = 0;
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, on: false };

  const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  /* One layer of the drawing as pixels, with the stylesheet's colours written in. */
  async function raster(detail, px) {
    const copy = svg.cloneNode(true);
    const from = svg.querySelectorAll('*'), to = copy.querySelectorAll('*');
    from.forEach((el, i) => {
      if (el.matches('.draw,.mark')) to[i].setAttribute('stroke', getComputedStyle(el).stroke);
      if (el.matches('.mark')) to[i].setAttribute('stroke-width', 4);
      if (el.matches('.draw')) to[i].removeAttribute('pathLength');
      const shape = el.matches('path,circle,ellipse,rect') && !el.closest('clipPath');
      if (shape && el.matches(DETAIL) !== detail) to[i].setAttribute('display', 'none');
    });
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('width', px);
    copy.setAttribute('height', px);
    const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy)));
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, px, px);
    return x.getImageData(0, 0, px, px).data;
  }

  function palette() {
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const seen = new Set();
    svg.querySelectorAll('path,circle,ellipse,rect').forEach(el => {
      if (el.closest('clipPath')) return;
      const s = getComputedStyle(el);
      [s.fill, s.stroke].forEach(c => c && c !== 'none' && seen.add(c));
    });
    return [...seen].map(css => {
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = css;
      probe.fillRect(0, 0, 1, 1);
      return { css, rgb: probe.getImageData(0, 0, 1, 1).data };
    });
  }

  /* One particle per cell, placed on the drawing itself so thin lines stay unbroken. */
  function sample(data, px, step, skip) {
    const out = [], half = step / 2;
    for (let cy = 0, row = 0; cy < px; cy += step, row++) {
      for (let cx = row % 2 ? -half : 0; cx < px; cx += step) {
        let bx = Math.round(cx + half), by = Math.round(cy + half);
        const alpha = (x, y) => (x < 0 || y < 0 || x >= px || y >= px ? 0 : data[(y * px + x) * 4 + 3]);
        if (alpha(bx, by) < 200) {
          let best = 150, fx = -1, fy = -1;
          for (let y = Math.floor(cy); y < cy + step; y++) for (let x = Math.floor(cx); x < cx + step; x++) {
            const a = alpha(x, y);
            if (a > best) { best = a; fx = x; fy = y; }
          }
          if (fx < 0) continue;
          bx = fx; by = fy;
        }
        const i = (by * px + bx) * 4;
        if (skip && skip[i + 3] > 90) continue;
        out.push([bx, by, data[i], data[i + 1], data[i + 2]]);
      }
    }
    return out;
  }

  async function build() {
    const px = holder.offsetWidth;
    if (!px || px === size) return;
    size = px;
    const [body, detail] = await Promise.all([raster(false, px), raster(true, px)]);
    if (px !== size) return;
    const step = Math.max(3.4, px / 112);
    const colours = palette();
    const nearest = p => {
      let best = 0, d = Infinity;
      colours.forEach(({ rgb }, i) => { const e = (rgb[0] - p[2]) ** 2 + (rgb[1] - p[3]) ** 2 + (rgb[2] - p[4]) ** 2; if (e < d) { d = e; best = i; } });
      return best;
    };
    const all = [
      ...sample(body, px, kind === 'pulse' ? step * 0.8 : step, kind === 'pulse' ? null : detail).map(p => ({ p, detail: 0, c: nearest(p) })),
      ...sample(detail, px, step * 0.68).map(p => ({ p, detail: 1, c: nearest(p) }))
    ].sort((a, b) => a.detail - b.detail || a.c - b.c);
    count = all.length;
    const F = () => new Float32Array(count);
    P = { hx: F(), hy: F(), ox: F(), oy: F(), vx: F(), vy: F(), sx: F(), sy: F(), wait: F(), nx: F(), ny: F(), np: F(), detail: new Uint8Array(count) };
    // Data points and neurons move as whole dots, so each particle knows which one it belongs to.
    const dots = kind === 'ml' || kind === 'deep' ? [...holder.querySelectorAll('svg circle:not(.spot)')].map(c => [c.cx.baseVal.value / 400 * px, c.cy.baseVal.value / 400 * px, (c.r.baseVal.value + 2) / 400 * px]) : [];
    groups = [];
    all.forEach(({ p, detail: isDetail, c }, i) => {
      P.hx[i] = p[0]; P.hy[i] = p[1]; P.detail[i] = isDetail;
      const dot = dots.findIndex(d => Math.hypot(p[0] - d[0], p[1] - d[1]) < d[2]);
      P.np[i] = dot;
      if (dot >= 0) { P.nx[i] = dots[dot][0]; P.ny[i] = dots[dot][1]; }
      const a = Math.random() * Math.PI * 2, r = px * (0.08 + Math.random() * 0.34);
      P.sx[i] = Math.cos(a) * r; P.sy[i] = Math.sin(a) * r;
      // Detail grows outward from where the drawing starts: first input, wrist, first beat.
      P.wait[i] = Math.min(1, Math.hypot(p[0] / px - ORIGIN[0], p[1] / px - ORIGIN[1]) / 0.95) * 0.75 + Math.random() * 0.25;
      const g = groups[groups.length - 1];
      if (!g || g.c !== c || g.detail !== isDetail) groups.push({ c, css: colours[c].css, frame: kind === 'pulse' && colours[c].rgb[0] > colours[c].rgb[2] + 40, detail: isDetail, from: i, to: i + 1, dot: (isDetail ? 0.6 : kind === 'pulse' ? 0.42 : 0.54) * step });
      else g.to = i + 1;
    });
    const dpr = Math.min(devicePixelRatio || 1, 2), full = px * (1 + MARGIN * 2);
    canvas.width = canvas.height = Math.round(full * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, px * MARGIN * dpr, px * MARGIN * dpr);
    if (!canvas.isConnected) { holder.append(canvas); holder.classList.add('is-live'); }
    draw(performance.now());
  }

  const ease = t => 1 - (1 - t) ** 3;

  function draw(now) {
    if (!P) return;
    const { hx, hy, ox, oy, vx, vy, sx, sy, wait, nx, ny, np } = P;
    const dt = Math.min(2, (now - last) / 16.7 || 1), t = now / 1000, px = size;
    last = now;
    const o = Math.max(0, open), arrive = Math.max(0, Math.min(1, (o - 0.3) / 0.7));
    if (arrive < 1) opened = now;
    const loosen = Math.sin(Math.PI * o) * 0.09, live = arrive;
    const reach = Math.max(54, px * 0.17), reach2 = reach * reach;
    const damp = 0.86 ** dt, spring = 0.055 * dt;
    const head = ((t * 0.32) % 1.25) * px;
    const wave = Math.sin(t * 1.7) * 0.075 * live, cos = Math.cos(wave), sin = Math.sin(wave);
    const wx = px * ORIGIN[0], wy = px * ORIGIN[1];
    ctx.clearRect(-px * MARGIN, -px * MARGIN, px * (1 + MARGIN * 2), px * (1 + MARGIN * 2));

    for (const g of groups) {
      ctx.fillStyle = g.css;
      for (let i = g.from; i < g.to; i++) {
        let x = hx[i], y = hy[i], s = g.dot;

        // Each drawing has its own quiet motion.
        if (live > 0) {
          if (kind === 'ml') {
            // The points drift; the boundary keeps refitting itself to them.
            if (g.detail) y += (Math.sin(t * 1.3 + x / px * 7) + Math.sin(t * 0.7 - x / px * 4)) * px * 0.015 * live;
            else if (np[i] >= 0) {
              const n = np[i] * 2.4, grow = 1 + Math.sin(t * 1.8 + n) * 0.16 * live;
              x = nx[i] + (x - nx[i]) * grow + Math.sin(t * 0.9 + n) * px * 0.013 * live;
              y = ny[i] + (y - ny[i]) * grow + Math.cos(t * 0.75 + n) * px * 0.013 * live;
            }
          } else if (kind === 'deep') {
            // A signal runs through the layers.
            const near = Math.max(0, 1 - Math.abs(x - head) / (px * 0.16));
            s *= 1 + near * (g.detail ? 0.8 : 0.5) * live;
            if (np[i] >= 0) { const grow = 1 + near * 0.42 * live; x = nx[i] + (x - nx[i]) * grow; y = ny[i] + (y - ny[i]) * grow; }
          } else if (kind === 'code') {
            // The lines are typed one after another, stay a while, then are typed again.
            const u = x / px, line = Math.floor((y / px - 0.13) / 0.105);
            if (u > 0.2 && u < 0.8) {
              if (g.detail && u > 0.735) { if (live === 1 && (t % 1 > 0.55 || ((now - opened) / 1000) % 9 < 1.9)) continue; }
              else if (live === 1 && 0.27 + (((now - opened) / 1000) % 9 - line * 0.5) * 1.1 < u) continue;
            } else y += Math.sin(t * 1.2 + y / px * 5) * px * 0.006 * live, x += Math.sin(t * 1.2) * (u < 0.5 ? -1 : 1) * px * 0.01 * live;
          } else if (kind === 'pulse') {
            const near = Math.max(0, 1 - Math.abs(x - head) / (px * 0.11));
            if (g.detail && !g.frame) { y -= near * near * px * 0.07 * live; s *= 1 + near * 0.7 * live; }
          } else {
            // The hand waves while a scan passes down it.
            const scan = Math.max(0, 1 - Math.abs(y / px - (t * 0.3) % 1.3) / 0.07);
            s *= 1 + scan * 0.6 * live;
            const dx = x - wx, dy = y - wy, k = Math.max(0, Math.min(1, (0.8 - y / px) / 0.4));
            x += (dx * cos - dy * sin - dx) * k; y += (dx * sin + dy * cos - dy) * k;
          }
        }

        // Opening: detail flies in from a scatter, the body loosens and settles.
        if (g.detail) {
          const e = ease(Math.max(0, Math.min(1, arrive * 1.9 - wait[i] * 0.9)));
          if (e <= 0) continue;
          x += sx[i] * (1 - e); y += sy[i] * (1 - e); s *= 0.35 + 0.65 * e;
        } else if (loosen > 0.001) { x += sx[i] * loosen; y += sy[i] * loosen; }

        // Pointer: push away, drag along a little, spring home.
        if (pointer.on) {
          const dx = x + ox[i] - pointer.x, dy = y + oy[i] - pointer.y, d2 = dx * dx + dy * dy;
          if (d2 < reach2) {
            const d = Math.sqrt(d2) || 1, f = (1 - d / reach) ** 2;
            vx[i] += ((dx / d) * f * 5.2 + pointer.vx * f * 0.09) * dt;
            vy[i] += ((dy / d) * f * 5.2 + pointer.vy * f * 0.09) * dt;
          }
        }
        if (vx[i] || vy[i] || ox[i] || oy[i]) {
          vx[i] = (vx[i] - ox[i] * spring) * damp; vy[i] = (vy[i] - oy[i] * spring) * damp;
          ox[i] += vx[i] * dt; oy[i] += vy[i] * dt;
          if (Math.abs(ox[i]) + Math.abs(oy[i]) + Math.abs(vx[i]) + Math.abs(vy[i]) < 0.02) ox[i] = oy[i] = vx[i] = vy[i] = 0;
          x += ox[i]; y += oy[i];
        }
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    }
    pointer.vx *= 0.8; pointer.vy *= 0.8;
  }

  function loop(now) {
    if (!visible || open < 0.02) {
      // Closed or off screen: put everything home, draw once and rest.
      running = false;
      [P.ox, P.oy, P.vx, P.vy].forEach(a => a.fill(0));
      draw(now);
      return;
    }
    draw(now);
    requestAnimationFrame(loop);
  }
  function wake() { if (!running && P) { running = true; last = performance.now(); requestAnimationFrame(loop); } }

  function place(e) {
    const r = canvas.getBoundingClientRect(), k = (size * (1 + MARGIN * 2)) / r.width;
    const x = (e.clientX - r.left) * k - size * MARGIN, y = (e.clientY - r.top) * k - size * MARGIN;
    if (pointer.on) { pointer.vx = x - pointer.x; pointer.vy = y - pointer.y; }
    pointer.x = x; pointer.y = y; pointer.on = open > 0.6;
  }
  const panel = holder.closest('.panel');
  const leave = () => { pointer.on = false; };
  panel.addEventListener('pointermove', place);
  panel.addEventListener('pointerdown', e => {
    place(e);
    if (!pointer.on || e.target.closest('a,button')) return;
    const { hx, hy, ox, oy, vx, vy } = P, far = size * 0.5;
    for (let i = 0; i < count; i++) {
      const dx = hx[i] + ox[i] - pointer.x, dy = hy[i] + oy[i] - pointer.y, d = Math.hypot(dx, dy) || 1;
      if (d < far) { const f = (1 - d / far) * 15; vx[i] += (dx / d) * f; vy[i] += (dy / d) * f; }
    }
  });
  ['pointerleave', 'pointercancel'].forEach(n => panel.addEventListener(n, leave));
  panel.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });

  await build();
  let timer;
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => build().catch(() => {}), 120); }).observe(holder);

  return {
    set(o) { if (o === open) return; open = o; if (o < 0.6) leave(); wake(); },
    show(v) { visible = v; if (v) wake(); }
  };
};

/* The ground of an open panel: a grid of dots that keeps clear of the words and the drawing,
   and moves the way its subject does. */
window.createGround = function (panel, kind) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  canvas.className = 'field';
  canvas.setAttribute('aria-hidden', 'true');
  panel.prepend(canvas);
  const art = panel.querySelector('.art'), text = panel.querySelector('.panel-text'), tab = panel.querySelector('.panel-tab');
  const pointer = { x: 0, y: 0, on: false };
  const clamp = v => Math.max(0, Math.min(1, v));
  const noise = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  let open = 0, visible = false, running = false, w = 0, h = 0, step = 22, clear = [], ink = '';

  function measure() {
    const p = panel.getBoundingClientRect();
    if (Math.abs(p.width - w) > 1 || Math.abs(p.height - h) > 1) {
      w = p.width; h = p.height;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      step = w < 700 ? 17 : 22;
      ink = getComputedStyle(panel).color;
    }
    clear = [art, text, tab].map((el, i) => {
      const r = el.getBoundingClientRect(), pad = i ? 14 : 2;
      return [r.left - p.left - pad, r.top - p.top - pad, r.right - p.left + pad, r.bottom - p.top + pad];
    });
  }

  function frame(now) {
    const show = clamp((open - 0.75) / 0.25);
    if (!visible || show <= 0) { running = false; ctx.clearRect(0, 0, w, h); return; }
    measure();
    const t = now / 1000, cx = (clear[0][0] + clear[0][2]) / 2, cy = (clear[0][1] + clear[0][3]) / 2;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = ink;
    for (let r = 0, y0 = step / 2; y0 < h; r++, y0 += step) {
      for (let c = 0, x0 = step / 2; x0 < w; c++, x0 += step) {
        let near = 1;
        for (const [l, a, rr, b] of clear) near = Math.min(near, Math.hypot(Math.max(l - x0, 0, x0 - rr), Math.max(a - y0, 0, y0 - b)) / 44);
        if (near <= 0) continue;
        let x = x0, y = y0, v = 0, long = 1;
        if (kind === 'ml') {
          // Hills of density that wander over the plane.
          v = Math.sin(x0 * 0.011 + t * 0.7) * Math.cos(y0 * 0.013 - t * 0.5) * 0.5 + Math.sin((x0 + y0) * 0.007 - t * 0.9) * 0.5;
          v = clamp(v * 0.9 + 0.35);
        } else if (kind === 'vision') {
          // Pixels being read, one sweep at a time.
          const d = ((t * 0.22) % 1.25) * w - x0;
          v = 0.12 + noise(c, r) * 0.3 + (d > 0 ? clamp(1 - d / (w * 0.22)) * noise(r, c) : 0);
        } else if (kind === 'deep') {
          // Activation spreading out from the network.
          v = clamp(Math.sin(Math.hypot(x0 - cx, y0 - cy) * 0.022 - t * 2.2) * 0.6 + 0.35);
        } else if (kind === 'pulse') {
          // A heartbeat travelling along every row.
          const d = (((t * 0.26 - r * 0.018) % 1.2 + 1.2) % 1.2 - 0.1) * w - x0, beat = Math.exp(-((d / 34) ** 2)) - 0.4 * Math.exp(-(((d - 62) / 30) ** 2));
          y -= beat * step * 0.8; v = 0.22 + Math.abs(beat) * 0.75;
        } else {
          // Lines of code being typed, then cleared.
          const len = 0.35 + noise(r, 3) * 0.6, at = (t * 0.16 + noise(r, 9)) % 1.5, u = x0 / w;
          if (noise(c, r + 5) < 0.2 || u > len || u > at * 1.6 || u < (at - 1) * 2) continue;
          v = 0.3 + clamp(1 - (at * 1.6 - u) / 0.12) * 0.6; long = 3;
        }
        if (pointer.on) {
          const dx = x - pointer.x, dy = y - pointer.y, d = Math.hypot(dx, dy) || 1, f = clamp(1 - d / 130);
          x += (dx / d) * f * f * 34; y += (dy / d) * f * f * 34; v = Math.min(1, v + f * 0.5);
        }
        const s = 1.6 + v * 3.6;
        ctx.globalAlpha = (0.12 + v * 0.34) * Math.min(1, near) * show;
        ctx.fillRect(x - s * long / 2, y - s / 2, s * long, s);
      }
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  const wake = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
  panel.addEventListener('pointermove', e => { const r = panel.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.on = true; });
  ['pointerleave', 'pointercancel'].forEach(n => panel.addEventListener(n, () => { pointer.on = false; }));
  panel.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') pointer.on = false; });
  return {
    set(o) { open = o; if (o > 0.75) wake(); },
    show(v) { visible = v; if (v) wake(); }
  };
};
