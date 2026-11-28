// Homepage scene: a quiet, symbolic rendering of the War Memorial Pylons in snow.
// Timeline: a night sea under stars -> snow begins -> the sky recedes, the sea
// settles into the foreground, and the pylons appear between them.
(() => {
  const canvas = document.querySelector('#home-scene');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Deterministic randomness so the scene is the same on every visit.
  let seed = 20261128;
  const rand = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (v) => { v = clamp(v); return v < .5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2; };
  const lerp = (a, b, k) => a + (b - a) * k;

  const stars = Array.from({ length: 110 }, () => ({ x: rand(), y: rand() * .6, r: .3 + rand() * rand() * 1.1, p: rand() * 6.28, s: .3 + rand() * .6 }));
  const flakes = Array.from({ length: 90 }, (_, i) => ({ x: rand(), y: rand(), r: .5 + rand() * 1.1, v: .012 + rand() * .018, sway: rand() * 6.28, on: i / 90 }));

  // Pylons as fractions of the frame: [left, right, top]; all stand on the plaza.
  const PYLONS = [[.02, .155, .02], [.158, .212, .075], [.214, .256, .12], [.258, .29, .16], [.664, .708, .16], [.71, .768, .12], [.771, .838, .075], [.842, .978, .02]];
  // Relief figures carved on each pylon, as on the memorial: [position across the pylon, pose].
  // Poses: 'stand' (head bowed), 'raise' (one arm lifted), 'left'/'right' (a pair turned toward each other).
  const FIGURES = [[[.37, 'right'], [.63, 'left']], [[.5, 'stand']], [[.5, 'raise']], [[.5, 'stand']], [[.5, 'stand']], [[.5, 'stand']], [[.5, 'stand']], [[.37, 'right'], [.63, 'left']]];
  const BASE = .645, PLAZA = .615, SEA_START = .5, SEA_END = .7;

  let W = 0, H = 0, start = performance.now(), visible = true, raf = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduceMotion) draw(30);
  }

  function sky() {
    const g = ctx.createLinearGradient(0, 0, 0, H * .7);
    g.addColorStop(0, '#0a0d12'); g.addColorStop(1, '#1c222b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  function drawStars(t, k) {
    // As k grows the sky recedes: stars grow smaller, dimmer and drift upward.
    ctx.fillStyle = '#e6e9ee';
    for (const s of stars) {
      ctx.globalAlpha = (.55 + .3 * Math.sin(t * s.s + s.p)) * (1 - .35 * k);
      ctx.beginPath(); ctx.arc(s.x * W, s.y * H * (1 - .14 * k), s.r * (1 - .3 * k), 0, 6.28); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function treeline(k) {
    if (k <= 0) return;
    ctx.globalAlpha = k;
    ctx.fillStyle = '#262c35';
    ctx.beginPath(); ctx.moveTo(W * .28, H * PLAZA);
    for (let i = 0; i <= 40; i++) {
      const h = .04 + .022 * Math.sin(i * 1.7) * Math.sin(i * .63) + (i % 7 === 3 ? .03 : 0);
      ctx.lineTo(W * lerp(.28, .68, i / 40), H * (PLAZA - h));
    }
    ctx.lineTo(W * .68, H * PLAZA); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function plaza(k) {
    if (k <= 0) return;
    ctx.globalAlpha = k;
    ctx.fillStyle = '#7f8690'; ctx.fillRect(0, H * PLAZA, W, H * (SEA_END - PLAZA) + 2);
    ctx.fillStyle = '#5f656e'; ctx.fillRect(0, H * (BASE + .012), W, H * .005); // step edge
    ctx.fillStyle = '#6f767f'; // path to the memorial stone
    ctx.beginPath(); ctx.moveTo(W * .462, H * PLAZA); ctx.lineTo(W * .494, H * PLAZA); ctx.lineTo(W * .55, H * (BASE + .012)); ctx.lineTo(W * .455, H * (BASE + .012)); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function bodyPath(cx, top, h, pose) {
    // A robed standing figure, about eight heads tall, as one silhouette.
    const lean = pose === 'right' ? .012 : pose === 'left' ? -.012 : 0;
    const X = (u) => cx + (u + lean) * h, Y = (v) => top + v * h;
    const p = new Path2D();
    const bow = pose === 'raise' ? 0 : .008;
    p.ellipse(X(bow + lean * 1.5), Y(.065), h * .043, h * .058, 0, 0, 6.28);
    p.moveTo(X(-.03), Y(.12));
    p.bezierCurveTo(X(-.07), Y(.13), X(-.105), Y(.15), X(-.1), Y(.2));       // shoulder
    p.bezierCurveTo(X(-.1), Y(.35), X(-.095), Y(.48), X(-.088), Y(.55));     // arm at side
    p.bezierCurveTo(X(-.092), Y(.72), X(-.08), Y(.88), X(-.065), Y(.985));   // robe
    p.lineTo(X(.065), Y(.985));
    p.bezierCurveTo(X(.08), Y(.88), X(.092), Y(.72), X(.088), Y(.55));
    if (pose === 'raise') {
      p.bezierCurveTo(X(.09), Y(.4), X(.085), Y(.3), X(.08), Y(.22));
      p.lineTo(X(.17), Y(-.04)); p.lineTo(X(.2), Y(-.02)); p.lineTo(X(.105), Y(.18)); // lifted arm
    } else {
      p.bezierCurveTo(X(.095), Y(.48), X(.1), Y(.35), X(.1), Y(.2));
      p.bezierCurveTo(X(.105), Y(.15), X(.07), Y(.13), X(.03), Y(.12));
    }
    p.closePath();
    return p;
  }

  function figure(cx, top, h, pose) {
    // Carved in low relief: a cast shadow, the raised stone, a soft upper-left light.
    const body = bodyPath(cx, top, h, pose);
    ctx.save(); ctx.translate(1, 1.2); ctx.fillStyle = 'rgba(18,16,13,.45)'; ctx.fill(body); ctx.restore();
    ctx.fillStyle = '#7e776e'; ctx.fill(body);
    ctx.save(); ctx.translate(-.6, -.6); ctx.strokeStyle = 'rgba(232,224,210,.18)'; ctx.lineWidth = .7; ctx.stroke(body); ctx.restore();
    // folds of the robe and the line of the arms
    ctx.strokeStyle = 'rgba(30,27,22,.32)'; ctx.lineWidth = .6;
    ctx.beginPath();
    ctx.moveTo(cx - h * .055, top + h * .22); ctx.lineTo(cx - h * .06, top + h * .53);
    if (pose !== 'raise') { ctx.moveTo(cx + h * .055, top + h * .22); ctx.lineTo(cx + h * .06, top + h * .53); }
    ctx.moveTo(cx - h * .015, top + h * .6); ctx.lineTo(cx - h * .025, top + h * .97);
    ctx.moveTo(cx + h * .025, top + h * .62); ctx.lineTo(cx + h * .03, top + h * .97);
    ctx.stroke();
    // snow settled on head and shoulders
    ctx.fillStyle = 'rgba(214,219,226,.75)';
    ctx.beginPath(); ctx.ellipse(cx + h * .006, top + h * .018, h * .036, h * .014, 0, 0, 6.28); ctx.fill();
  }

  function pylons(k) {
    PYLONS.forEach(([l, r, top], i) => {
      const order = i < 4 ? i : 7 - i; // outer pylons appear first
      const e = ease((k - order * .12) / .6);
      if (e <= 0) return;
      const x0 = l * W, x1 = r * W, w = x1 - x0, yTop = top * H, bottom = BASE * H;
      ctx.globalAlpha = e;
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, '#5f5a53'); g.addColorStop(.5, '#77716a'); g.addColorStop(1, '#615c55');
      ctx.fillStyle = g; ctx.fillRect(x0, yTop, w, bottom - yTop);
      // masonry joints
      ctx.strokeStyle = 'rgba(20,18,15,.18)'; ctx.lineWidth = .6;
      const course = H * .034, step = Math.max(w / 3, 14);
      for (let y = yTop + course, row = 0; y < bottom; y += course, row++) {
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
        for (let x = x0 + (row % 2 ? step / 2 : step); x < x1 - 2; x += step) { ctx.beginPath(); ctx.moveTo(x, y - course); ctx.lineTo(x, y); ctx.stroke(); }
      }
      // relief figures
      const fh = Math.min(H * .19, w * (FIGURES[i].length > 1 ? 2.2 : 4.2));
      for (const [u, pose] of FIGURES[i]) figure(x0 + w * u, H * .6 - fh, fh, pose);
      // snow resting on top
      ctx.fillStyle = '#c9ced5'; ctx.fillRect(x0, yTop - 1, w, 2);
    });
    ctx.globalAlpha = 1;
  }

  function memorialStone(k) {
    const e = ease((k - .6) / .4);
    if (e <= 0) return;
    ctx.globalAlpha = e;
    ctx.fillStyle = '#121418'; ctx.fillRect(W * .452, H * .575, W * .054, H * .042);
    ctx.fillStyle = '#b9bec6'; ctx.fillRect(W * .452, H * .573, W * .054, H * .004);
    ctx.globalAlpha = 1;
  }

  function visitor(t, k) {
    // One person standing still before the memorial stone, head bowed, under a maroon umbrella.
    const a = k < 1 ? 0 : ease((t - 9.2) / 2.5);
    if (a <= 0) return;
    const x = W * .5, base = H * (BASE + .04), h = H * .08;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#101216';
    ctx.beginPath(); ctx.ellipse(x, base - h * .84, h * .075, h * .085, 0, 0, 6.28); ctx.fill();          // head, bowed
    ctx.beginPath();
    ctx.moveTo(x - h * .07, base - h * .76); ctx.quadraticCurveTo(x - h * .15, base - h * .74, x - h * .15, base - h * .6);
    ctx.lineTo(x - h * .12, base - h * .06); ctx.lineTo(x - h * .1, base); ctx.lineTo(x + h * .1, base); ctx.lineTo(x + h * .12, base - h * .06);
    ctx.lineTo(x + h * .15, base - h * .6); ctx.quadraticCurveTo(x + h * .15, base - h * .74, x + h * .07, base - h * .76);
    ctx.closePath(); ctx.fill();                                                                         // coat, seen from behind
    ctx.strokeStyle = '#26282c'; ctx.lineWidth = Math.max(.8, h * .025);
    ctx.beginPath(); ctx.moveTo(x + h * .1, base - h * .5); ctx.lineTo(x + h * .04, base - h * 1.2); ctx.stroke(); // shaft
    ctx.fillStyle = '#5a2232';
    ctx.beginPath(); ctx.moveTo(x - h * .36, base - h * .98);
    ctx.quadraticCurveTo(x + h * .04, base - h * 1.48, x + h * .44, base - h * .98);
    ctx.quadraticCurveTo(x + h * .04, base - h * 1.06, x - h * .36, base - h * .98); ctx.fill();       // maroon umbrella
    ctx.globalAlpha = 1;
  }

  function sea(t, k) {
    const top = H * lerp(SEA_START, SEA_END, k);
    const g = ctx.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, '#1b222c'); g.addColorStop(1, '#07090c');
    ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top + 1);
    // slow wave lines: closer together near the horizon, broader in front
    const lines = 12;
    for (let j = 0; j < lines; j++) {
      const d = Math.pow((j + .5) / lines, 1.7);
      const y = top + (H - top) * d, amp = .6 + d * (1.4 + 2.2 * k), len = W * (.08 + d * .22);
      ctx.strokeStyle = `rgba(205,212,222,${.07 + .2 * d})`; ctx.lineWidth = .5 + d * .8;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 4) {
        const yy = y + Math.sin(x / len * 6.28 + t * (.3 + .3 * d) + j * 1.3) * amp;
        x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(205,212,222,.22)'; ctx.fillRect(0, top - .5, W, 1);
  }

  function snow(t, density) {
    ctx.fillStyle = '#eef0f3';
    for (const f of flakes) {
      if (f.on > density) continue;
      const y = ((f.y + (reduceMotion ? 0 : t * f.v)) % 1.06) - .03;
      const x = f.x * W + Math.sin(t * .45 + f.sway) * 4 * f.r;
      ctx.globalAlpha = .35 + .3 * (f.r / 1.6);
      ctx.beginPath(); ctx.arc(x, y * H, f.r, 0, 6.28); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw(t) {
    const k = ease((t - 4) / 5);           // sky recedes, sea comes forward, pylons appear
    const density = clamp((t - 1.5) / 3);  // snow begins after the opening
    ctx.clearRect(0, 0, W, H);
    sky();
    drawStars(t, k);
    treeline(k);
    plaza(k);
    pylons(k);
    memorialStone(k);
    visitor(t, k);
    sea(t, k);
    snow(t, density);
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
