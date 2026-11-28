// Homepage scene: the War Memorial Pylons, built from a particle system.
// Timeline: a night sea under stars -> snow begins -> the falling snow settles,
// point by point, into the pylons, their relief figures and the memorial stone,
// while the sky recedes and the sea moves into the foreground.
(() => {
  const canvas = document.querySelector('#home-scene');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (v) => { v = clamp(v); return v < .5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2; };
  const lerp = (a, b, k) => a + (b - a) * k;
  // Deterministic randomness so the scene is the same on every visit.
  let seed = 1;
  const rand = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // Layout as fractions of the frame: pylons [left, right, top] standing on the plaza.
  const PYLONS = [[.02, .155, .02], [.158, .212, .075], [.214, .256, .12], [.258, .29, .16], [.664, .708, .16], [.71, .768, .12], [.771, .838, .075], [.842, .978, .02]];
  // Relief figures on each pylon: [position across the pylon, pose].
  const FIGURES = [[[.37, 'right'], [.63, 'left']], [[.5, 'stand']], [[.5, 'raise']], [[.5, 'stand']], [[.5, 'stand']], [[.5, 'stand']], [[.5, 'stand']], [[.37, 'right'], [.63, 'left']]];
  const BASE = .645, PLAZA = .615, SEA_START = .5, SEA_END = .7;
  const STAR = [230, 233, 238];

  let W = 0, H = 0, start = performance.now(), visible = true, raf = 0;
  let stars = [], flakes = [], points = [], seaRows = [];

  // ---------- the target picture the snow settles into ----------
  function bodyPath(c, cx, top, h, pose) {
    const lean = pose === 'right' ? .012 : pose === 'left' ? -.012 : 0;
    const X = (u) => cx + (u + lean) * h, Y = (v) => top + v * h;
    c.beginPath();
    c.ellipse(X((pose === 'raise' ? 0 : .008) + lean * 1.5), Y(.065), h * .043, h * .058, 0, 0, 6.28);
    c.moveTo(X(-.03), Y(.12));
    c.bezierCurveTo(X(-.07), Y(.13), X(-.105), Y(.15), X(-.1), Y(.2));
    c.bezierCurveTo(X(-.1), Y(.35), X(-.095), Y(.48), X(-.088), Y(.55));
    c.bezierCurveTo(X(-.092), Y(.72), X(-.08), Y(.88), X(-.065), Y(.985));
    c.lineTo(X(.065), Y(.985));
    c.bezierCurveTo(X(.08), Y(.88), X(.092), Y(.72), X(.088), Y(.55));
    if (pose === 'raise') {
      c.bezierCurveTo(X(.09), Y(.4), X(.085), Y(.3), X(.08), Y(.22));
      c.lineTo(X(.17), Y(-.04)); c.lineTo(X(.2), Y(-.02)); c.lineTo(X(.105), Y(.18));
    } else {
      c.bezierCurveTo(X(.095), Y(.48), X(.1), Y(.35), X(.1), Y(.2));
      c.bezierCurveTo(X(.105), Y(.15), X(.07), Y(.13), X(.03), Y(.12));
    }
    c.closePath();
  }

  // Colour sets the points' colour; alpha sets how densely points gather there.
  function drawTarget(c) {
    c.fillStyle = 'rgba(52,60,72,.16)'; // distant trees in the gap
    c.beginPath(); c.moveTo(W * .28, H * PLAZA);
    for (let i = 0; i <= 40; i++) c.lineTo(W * lerp(.28, .68, i / 40), H * (PLAZA - .04 - .022 * Math.sin(i * 1.7) * Math.sin(i * .63) - (i % 7 === 3 ? .03 : 0)));
    c.lineTo(W * .68, H * PLAZA); c.fill();
    c.fillStyle = 'rgba(132,139,149,.1)'; c.fillRect(0, H * PLAZA, W, H * (SEA_END - PLAZA)); // snowy plaza
    c.fillStyle = 'rgba(160,166,176,.95)'; c.fillRect(0, H * (BASE + .012), W, Math.max(2, H * .006)); // step edge
    PYLONS.forEach(([l, r, top], i) => {
      const x0 = l * W, w = (r - l) * W, y0 = top * H, bottom = BASE * H;
      c.fillStyle = 'rgba(112,105,96,.24)'; c.fillRect(x0, y0, w, bottom - y0);
      c.strokeStyle = 'rgba(150,142,130,1)'; c.lineWidth = 1.6; c.strokeRect(x0 + .8, y0 + .8, w - 1.6, bottom - y0 - 1.6); // crisp edges
      c.save(); c.globalCompositeOperation = 'destination-out'; // masonry joints thin the points
      c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1.2;
      const course = H * .034, step = Math.max(w / 3, 14);
      for (let y = y0 + course, row = 0; y < bottom; y += course, row++) {
        c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + w, y); c.stroke();
        for (let x = x0 + (row % 2 ? step / 2 : step); x < x0 + w - 2; x += step) { c.beginPath(); c.moveTo(x, y - course); c.lineTo(x, y); c.stroke(); }
      }
      c.restore();
      const fh = Math.min(H * .19, w * (FIGURES[i].length > 1 ? 2.2 : 4.2));
      for (const [u, pose] of FIGURES[i]) {
        const cx = x0 + w * u, ft = H * .6 - fh;
        c.save(); c.globalCompositeOperation = 'destination-out'; c.translate(1.2, 1.2); bodyPath(c, cx, ft, fh, pose); c.fillStyle = '#000'; c.fill(); c.restore(); // carved shadow
        bodyPath(c, cx, ft, fh, pose); c.fillStyle = 'rgba(176,168,155,1)'; c.fill();
        c.fillStyle = 'rgba(222,226,232,1)'; c.beginPath(); c.ellipse(cx + fh * .006, ft + fh * .018, fh * .036, fh * .014, 0, 0, 6.28); c.fill();
      }
      c.fillStyle = 'rgba(214,219,226,1)'; c.fillRect(x0, y0 - 1, w, 2.5); // snow on top
    });
    c.fillStyle = 'rgba(120,126,136,1)'; c.fillRect(W * .452, H * .575, W * .054, H * .042); // memorial stone
    c.fillStyle = 'rgba(200,205,212,1)'; c.fillRect(W * .452, H * .572, W * .054, 2);
  }

  function build() {
    seed = 20261128;
    stars = Array.from({ length: 120 }, () => ({ x: rand(), y: rand() * .6, r: .3 + rand() * rand() * 1.1, p: rand() * 6.28, s: .3 + rand() * .6 }));
    flakes = Array.from({ length: 60 }, () => ({ x: rand(), y: rand(), r: .5 + rand() * 1, v: .012 + rand() * .016, sway: rand() * 6.28 }));

    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(W)); off.height = Math.max(1, Math.round(H));
    const oc = off.getContext('2d', { willReadFrequently: true });
    drawTarget(oc);
    const data = oc.getImageData(0, 0, off.width, off.height).data;
    // Jittered-grid sampling: each cell holds a point with probability = the target's alpha.
    const cell = W > 480 ? 2.1 : 1.9;
    points = [];
    for (let gy = 0; gy < off.height; gy += cell) for (let gx = 0; gx < off.width; gx += cell) {
      const x = Math.min(off.width - 1, Math.floor(gx + rand() * cell)), y = Math.min(off.height - 1, Math.floor(gy + rand() * cell));
      const i = (y * off.width + x) * 4;
      if (rand() * 255 >= data[i + 3]) continue;
      points.push({ tx: x + rand() * .6, ty: y + rand() * .6, c: [data[i], data[i + 1], data[i + 2]], p: rand() * 6.28 });
    }
    // Snow settles from the ground up: lower points fall first, the tops of the pylons last.
    points.sort((a, b) => b.ty - a.ty);
    points.forEach((pt, n) => {
      pt.spawn = 1.6 + (n / points.length) * 5.6 + rand() * .9;
      pt.sx = pt.tx + (rand() - .5) * W * .25;
      pt.sy = -H * (.02 + rand() * .1);
      pt.dur = (pt.ty - pt.sy) / (H * .17) + .5;
      pt.sway = rand() * 6.28;
      pt.size = .8 + rand() * .5;
      pt.steps = Array.from({ length: 9 }, (_, s) => { // colour from falling snow to settled stone
        const m = s / 8;
        return `rgba(${Math.round(lerp(STAR[0], pt.c[0], m))},${Math.round(lerp(STAR[1], pt.c[1], m))},${Math.round(lerp(STAR[2], pt.c[2], m))},${lerp(.55, .95, m).toFixed(2)})`;
      });
    });

    seaRows = [];
    for (let j = 0; j < 16; j++) {
      const d = Math.pow((j + .5) / 16, 1.6);
      seaRows.push({ d, gap: 3 + d * 7, color: `rgba(205,212,222,${(.14 + .5 * d).toFixed(2)})`, size: .7 + d * 1.1, j });
    }
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
    if (reduceMotion) draw(30);
  }

  // ---------- drawing ----------
  function sky() {
    const g = ctx.createLinearGradient(0, 0, 0, H * .7);
    g.addColorStop(0, '#0a0d12'); g.addColorStop(1, '#1c222b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  function drawStars(t, k) {
    ctx.fillStyle = '#e6e9ee';
    for (const s of stars) {
      ctx.globalAlpha = (.55 + .3 * Math.sin(t * s.s + s.p)) * (1 - .35 * k);
      const r = s.r * (1 - .3 * k) * 1.6;
      ctx.fillRect(s.x * W - r / 2, s.y * H * (1 - .14 * k) - r / 2, r, r);
    }
    ctx.globalAlpha = 1;
  }

  function sea(t, k) {
    const top = H * lerp(SEA_START, SEA_END, k);
    const g = ctx.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, '#161c24'); g.addColorStop(1, '#06080b');
    ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top + 1);
    for (const row of seaRows) {
      const y = top + (H - top) * row.d, amp = .6 + row.d * (1.4 + 2.2 * k), len = W * (.08 + row.d * .22);
      const shift = (t * (4 + row.d * 10)) % row.gap;
      ctx.fillStyle = row.color;
      for (let x = -row.gap + shift; x < W + row.gap; x += row.gap) {
        const yy = y + Math.sin(x / len * 6.28 + t * (.3 + .3 * row.d) + row.j * 1.3) * amp;
        ctx.fillRect(x, yy, row.size, row.size);
      }
    }
    return top;
  }

  function structure(t, seaTop) {
    for (const pt of points) {
      const u = (t - pt.spawn) / pt.dur;
      if (u <= 0) continue;
      let x, y, step;
      if (u >= 1) {
        if (pt.ty > seaTop) continue; // still under the sea
        x = pt.tx + Math.sin(t * .5 + pt.p) * .25; y = pt.ty; step = 8;
      } else {
        const fall = 1 - (1 - u) * (1 - u);
        x = lerp(pt.sx, pt.tx, ease(u)) + Math.sin(t * .9 + pt.sway) * 5 * (1 - u);
        y = lerp(pt.sy, pt.ty, fall);
        step = Math.round(Math.pow(u, 3) * 8);
      }
      ctx.fillStyle = pt.steps[step];
      ctx.fillRect(x - pt.size / 2, y - pt.size / 2, pt.size, pt.size);
    }
  }

  function visitor(t) {
    // One person standing still before the memorial stone, head bowed, under a maroon umbrella.
    const a = ease((t - 10) / 2.5);
    if (a <= 0) return;
    const x = W * .535, base = H * (BASE + .04), h = H * .08;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#101216';
    ctx.beginPath(); ctx.ellipse(x, base - h * .84, h * .075, h * .085, 0, 0, 6.28); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - h * .07, base - h * .76); ctx.quadraticCurveTo(x - h * .15, base - h * .74, x - h * .15, base - h * .6);
    ctx.lineTo(x - h * .12, base - h * .06); ctx.lineTo(x - h * .1, base); ctx.lineTo(x + h * .1, base); ctx.lineTo(x + h * .12, base - h * .06);
    ctx.lineTo(x + h * .15, base - h * .6); ctx.quadraticCurveTo(x + h * .15, base - h * .74, x + h * .07, base - h * .76);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#26282c'; ctx.lineWidth = Math.max(.8, h * .025);
    ctx.beginPath(); ctx.moveTo(x + h * .1, base - h * .5); ctx.lineTo(x + h * .04, base - h * 1.2); ctx.stroke();
    ctx.fillStyle = '#5a2232';
    ctx.beginPath(); ctx.moveTo(x - h * .36, base - h * .98);
    ctx.quadraticCurveTo(x + h * .04, base - h * 1.48, x + h * .44, base - h * .98);
    ctx.quadraticCurveTo(x + h * .04, base - h * 1.06, x - h * .36, base - h * .98); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function snow(t) {
    // Light snow that keeps falling once the memorial has formed.
    const density = clamp((t - 6) / 4);
    ctx.fillStyle = '#eef0f3';
    flakes.forEach((f, n) => {
      if (n / flakes.length > density) return;
      const y = ((f.y + (reduceMotion ? 0 : t * f.v)) % 1.06) - .03;
      ctx.globalAlpha = .35 + .3 * f.r;
      ctx.beginPath(); ctx.arc(f.x * W + Math.sin(t * .45 + f.sway) * 4 * f.r, y * H, f.r, 0, 6.28); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function draw(t) {
    if (!W) return;
    const k = ease((t - 3.5) / 5); // sky recedes, sea moves into the foreground
    ctx.clearRect(0, 0, W, H);
    sky();
    drawStars(t, k);
    const seaTop = sea(t, k);
    structure(t, seaTop);
    visitor(t);
    snow(t);
  }

  function frame(now) {
    draw((now - start) / 1000);
    raf = visible ? requestAnimationFrame(frame) : 0;
  }

  new ResizeObserver(resize).observe(canvas);
  resize();
  if (reduceMotion) return;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(frame);
  }).observe(canvas);
})();
