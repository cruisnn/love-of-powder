/* Love of Powder. Plain JavaScript, no build step, no libraries. */
(function () {
"use strict";

/* ---------- Small helpers ---------- */
const $ = (id) => document.getElementById(id);
const all = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const calm = () => motionQuery.matches;

function el(tag, props, ...kids) {
  const node = document.createElement(tag);
  Object.entries(props || {}).forEach(([k, v]) => {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? "" : v);
  });
  node.append(...kids.filter(Boolean));
  return node;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Saved on this device only. Private browsing simply forgets it. */
const KEY = "love-of-powder.v1";
const saved = (() => {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { raw = {}; }
  const nb = raw.notebook || {};
  return {
    stamps: raw.stamps && typeof raw.stamps === "object" ? raw.stamps : {},
    custom: Array.isArray(raw.custom) ? raw.custom : [],
    notebook: { atmo: nb.atmo || "crisp", headline: nb.headline || "", ideas: Array.isArray(nb.ideas) ? nb.ideas : [], notes: nb.notes || "" }
  };
})();
function save() { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* storage is off */ } }

/* In-app browsers often block the clipboard, so the text is always shown as well. */
async function copyText(text, box) {
  if (box) { box.value = text; box.hidden = false; }
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* try the older way */ }
  const area = box || document.body.appendChild(el("textarea", { class: "sr" }));
  area.value = text;
  area.focus({ preventScroll: true });
  area.select();
  area.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
  if (!box) area.remove();
  return ok;
}

/* ---------- Palette and weather ---------- */
const C = { white: "#FFFFFF", snow: "#F3F7FB", frost: "#E2EEF7", obsidian: "#0B1017", night: "#0D1E31", bluebird: "#1496D4", cyan: "#5CC8F2", slate: "#475B70", green: "#1F8A57" };
function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return "#" + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, "0")).join("");
}
const WEATHER = {
  bluebird: {
    sky: [C.bluebird, C.cyan, C.frost], far: mix(C.cyan, C.white, 0.45), near: mix(C.cyan, C.frost, 0.75),
    rock: C.obsidian, cap: C.white, snow: [C.white, C.snow, C.frost], contour: mix(C.frost, C.bluebird, 0.14),
    lip: C.white, groove: mix(C.frost, C.slate, 0.32), core: mix(C.frost, C.slate, 0.7),
    spray: mix(C.frost, C.cyan, 0.28), flake: C.white, flakes: 34, fall: 22, wind: 8
  },
  storm: {
    sky: [mix(C.slate, C.frost, 0.42), mix(C.slate, C.frost, 0.62), mix(C.slate, C.snow, 0.88)], far: mix(C.slate, C.frost, 0.72), near: mix(C.slate, C.frost, 0.8),
    rock: mix(C.obsidian, C.slate, 0.42), cap: C.snow, snow: [C.snow, C.frost, mix(C.frost, C.slate, 0.13)], contour: mix(C.frost, C.slate, 0.14),
    lip: C.white, groove: mix(C.frost, C.slate, 0.4), core: mix(C.frost, C.slate, 0.78),
    spray: C.white, flake: C.white, flakes: 260, fall: 115, wind: 70
  },
  night: {
    sky: [C.obsidian, C.night, mix(C.night, C.bluebird, 0.42)], far: mix(C.night, C.bluebird, 0.28), near: mix(C.night, C.bluebird, 0.16),
    rock: C.obsidian, cap: C.frost, snow: [mix(C.night, C.frost, 0.5), mix(C.night, C.frost, 0.34), mix(C.night, C.frost, 0.2)], contour: mix(C.night, C.frost, 0.46),
    lip: mix(C.cyan, C.frost, 0.35), groove: mix(C.night, C.slate, 0.3), core: C.obsidian,
    spray: C.frost, flake: C.frost, flakes: 80, fall: 34, wind: 12
  }
};

/* The landscape is the logo: these points are traced from the official mark. */
const PEAKS = [[38, 285], [201, 62], [282, 168], [316, 127], [411, 245], [470, 330], [38, 330]];
const CAPS = [
  [[197, 100], [245, 178], [224, 170], [203, 201], [179, 171], [124, 199]],
  [[316, 155], [348, 207], [324, 197], [313, 210], [292, 182]]
];
const LOGO_TRACK = [[398, 262], [440, 275], [408, 303], [312, 328], [236, 362], [268, 402], [345, 440], [352, 492], [270, 540], [214, 598], [262, 664], [350, 730], [352, 800], [270, 880], [236, 980], [290, 1100]];

function polygon(ctx, pts, map) {
  ctx.beginPath();
  pts.forEach((p, i) => { const q = map(p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
  ctx.closePath();
}

function pine(ctx, x, y, h, look, seed) {
  const r = rng(seed), w = h * 0.42;
  ctx.fillStyle = look.rock;
  ctx.fillRect(x - h * 0.025, y - h * 0.14, h * 0.05, h * 0.16);
  for (let i = 0; i < 5; i++) {
    const t = i / 5, top = y - h + h * t * 0.78, half = w * (0.2 + t * 0.34), bot = top + h * 0.3;
    const jag = half * (0.1 + r() * 0.12);
    ctx.fillStyle = look.rock;
    ctx.beginPath();
    ctx.moveTo(x, top); ctx.lineTo(x + half, bot); ctx.lineTo(x + half * 0.42, bot - jag); ctx.lineTo(x, bot + jag * 0.5);
    ctx.lineTo(x - half * 0.45, bot - jag); ctx.lineTo(x - half, bot); ctx.closePath(); ctx.fill();
    ctx.fillStyle = look.cap;
    ctx.beginPath();
    ctx.moveTo(x, top - h * 0.012); ctx.lineTo(x + half * 0.62, bot - h * 0.105); ctx.lineTo(x + half * 0.2, bot - h * 0.135);
    ctx.lineTo(x - half * 0.12, bot - h * 0.06); ctx.lineTo(x - half * 0.42, bot - h * 0.11); ctx.lineTo(x - half * 0.78, bot - h * 0.035);
    ctx.closePath(); ctx.fill();
  }
}

/* geo: { base, amp, peak: {x, y, s}, pines: [[x, size]] } */
function edgeAt(geo, w, x) { return geo.base + geo.amp * Math.sin((x / w) * 3.4 + 0.5) - geo.amp * 0.5 * Math.sin((x / w) * 7.1); }

function paintScene(ctx, w, h, weather, geo) {
  const look = WEATHER[weather], r = rng(2018);
  const sky = ctx.createLinearGradient(0, 0, 0, geo.base + geo.amp);
  look.sky.forEach((c, i) => sky.addColorStop([0, 0.52, 1][i], c));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  if (weather === "night") {
    ctx.fillStyle = C.white;
    for (let i = 0; i < 130; i++) {
      ctx.globalAlpha = 0.25 + r() * 0.75;
      const s = 0.6 + r() * r() * 2.1;
      ctx.beginPath(); ctx.arc(r() * w, r() * geo.base * 0.96, s * Math.max(1, w / 1100), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const range = (color, height, step, seed) => {
    const q = rng(seed);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-10, h);
    for (let x = -10, i = 0; x <= w + step; x += step * (0.6 + q() * 0.7), i++) ctx.lineTo(x, geo.base - height * (i % 2 ? 0.45 + q() * 0.55 : 0.08 + q() * 0.25));
    ctx.lineTo(w + step * 2, h); ctx.closePath(); ctx.fill();
  };
  range(look.far, geo.base * 0.36, w / 13, 7);
  range(look.near, geo.base * 0.2, w / 19, 23);

  const map = (p) => [geo.peak.x + (p[0] - 230) * geo.peak.s, geo.peak.y + (p[1] - 285) * geo.peak.s];
  ctx.fillStyle = look.rock; polygon(ctx, PEAKS, map); ctx.fill();
  ctx.fillStyle = look.cap; CAPS.forEach((cap) => { polygon(ctx, cap, map); ctx.fill(); });
  if (weather === "storm") {
    const haze = ctx.createLinearGradient(0, geo.base * 0.45, 0, geo.base);
    haze.addColorStop(0, "rgba(243,247,251,0)"); haze.addColorStop(1, "rgba(243,247,251,.62)");
    ctx.fillStyle = haze; ctx.fillRect(0, 0, w, h);
  }

  geo.pines.forEach(([x, size], i) => pine(ctx, x * w, edgeAt(geo, w, x * w) + size * 0.06, size, look, i + 40));

  const slope = () => {
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, edgeAt(geo, w, x));
    ctx.lineTo(w, h); ctx.closePath();
  };
  const snow = ctx.createLinearGradient(0, geo.base, 0, h);
  look.snow.forEach((c, i) => snow.addColorStop(i / 2, c));
  slope(); ctx.fillStyle = snow; ctx.fill();

  ctx.save();
  slope(); ctx.clip();
  if (weather === "night") {
    [0.12, 0.5, 0.88].forEach((f) => {
      const x = f * w, y = edgeAt(geo, w, x) + (h - geo.base) * 0.3, rad = (h - geo.base) * 0.95;
      const pool = ctx.createRadialGradient(x, y, 0, x, y, rad);
      pool.addColorStop(0, "rgba(226,238,247,.5)"); pool.addColorStop(1, "rgba(226,238,247,0)");
      ctx.fillStyle = pool; ctx.fillRect(0, 0, w, h);
    });
  }
  ctx.strokeStyle = look.contour;
  for (let i = 1; i < 9; i++) {
    const t = (i / 9) ** 1.55, y0 = lerp(geo.base, h, t);
    ctx.lineWidth = 1 + t * 1.4;
    ctx.beginPath();
    for (let x = 0; x <= w + 16; x += 16) {
      const y = y0 + Math.sin((x / w) * 5.2 + i * 0.75) * (h - geo.base) * 0.05 * (0.4 + t) + Math.sin((x / w) * 11 + i * 2.1) * (h - geo.base) * 0.013;
      if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  if (weather === "night") {
    [0.12, 0.5, 0.88].forEach((f) => {
      const x = f * w, y = edgeAt(geo, w, x), k = (h - geo.base) * 0.2;
      ctx.strokeStyle = C.slate; ctx.lineWidth = Math.max(2, k * 0.05);
      ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x, y - k); ctx.stroke();
      const glow = ctx.createRadialGradient(x, y - k, 0, x, y - k, k * 0.7);
      glow.addColorStop(0, "rgba(255,255,255,.95)"); glow.addColorStop(0.18, "rgba(226,238,247,.55)"); glow.addColorStop(1, "rgba(92,200,242,0)");
      ctx.fillStyle = glow; ctx.fillRect(x - k, y - k * 2, k * 2, k * 2);
    });
  }
}

/* ---------- The slope: carve first tracks ---------- */
const slope = (() => {
  const hero = $("slope"), stage = $("stage");
  const layers = ["cv-back", "cv-tracks", "cv-front", "cv-fx"].map((id) => $(id));
  const [back, tracks, front, fx] = layers.map((c) => c.getContext("2d"));
  let W = 0, H = 0, geo = null, weather = "bluebird";
  let skiers = [], puffs = [], flakes = [], strokes = [], groomer = null;
  let turns = 0, visible = true, raf = 0, last = 0, fillClock = 0, rider = null;

  const depth = (x, y) => { const e = edgeAt(geo, W, x); return (y - e) / (H - e); };

  function layout(force) {
    const box = hero.getBoundingClientRect();
    const w = Math.round(box.width), h = Math.round(box.height);
    if (!w || !h) return;
    /* Phone browsers resize when their toolbar hides. Ignore those small changes. */
    if (!force && w === W && Math.abs(h - H) < 90) return;
    const oldW = W, oldH = H;
    W = w; H = h;
    const dpr = Math.min(window.devicePixelRatio || 1, W > 900 ? 1.5 : 2);
    layers.forEach((c) => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
    [back, tracks, front, fx].forEach((c) => c.setTransform(dpr, 0, 0, dpr, 0, 0));

    const wide = W >= 800, amp = H * 0.018, base = H * (wide ? 0.55 : 0.54);
    const copy = document.querySelector(".hero-copy").getBoundingClientRect();
    const room = wide ? base * 0.8 : base - (copy.bottom - box.top) - 6;
    let s = clamp(room / 223, 0.42, wide ? Math.min(1.7, W * 0.4 / 423) : 0.95), px = W * 0.5;
    if (wide) {
      /* Keep the big peak clear of the headline, however long the headline gets. */
      const words = document.createRange(); words.selectNodeContents($("hero-title"));
      const text = words.getBoundingClientRect(), right = text.right - box.left + 26, foot = text.bottom - box.top;
      const place = () => { px = Math.min(W - 235 * s - 24, W * 0.5 + 690 - 235 * s); };
      const flank = () => px + (38 - 230 + clamp((base - foot) / s, 0, 223) * 0.731) * s;
      for (place(); flank() < right && s > 0.8; place()) s *= 0.97;
    }
    geo = {
      base, amp, peak: { x: px, y: 0, s },
      pines: wide ? [[0.44, 36], [0.462, 54], [0.482, 32], [0.945, 44], [0.968, 60]] : [[0.05, 34], [0.11, 46], [0.17, 28], [0.9, 40], [0.96, 30]]
    };
    geo.peak.y = edgeAt(geo, W, px) + 5 * s;
    if (oldW) strokes.forEach((q) => { for (let i = 0; i < 6; i += 2) { q[i] *= W / oldW; q[i + 1] *= H / oldH; } });
    skiers = []; rider = null; puffs = [];
    seedFlakes();
    paint();
  }

  function paint() {
    paintScene(back, W, H, weather, geo);
    front.clearRect(0, 0, W, H);
    const look = WEATHER[weather];
    const trees = W >= 800 ? [[0.985, 0.86, 0.36, 3], [0.945, 0.93, 0.27, 5], [0.012, 0.8, 0.24, 9]] : [[0.99, 0.76, 0.24, 3], [0.9, 0.8, 0.15, 5]];
    trees.forEach(([x, y, s, seed]) => pine(front, x * W, y * H, s * H, look, seed));
    tracks.clearRect(0, 0, W, H);
    strokes.forEach(drawStroke);
    drawFx(0);
    wake();
  }

  function seedFlakes() {
    const n = Math.round(WEATHER[weather].flakes * clamp((W * H) / 900000, 0.45, 1.3));
    flakes = Array.from({ length: n }, () => { const z = Math.random(); return { x: Math.random() * W, y: Math.random() * H, z, p: Math.random() * 7 }; });
  }

  /* One short piece of ski track: a lit lip, a pressed groove, a shadowed core. */
  function drawStroke(q) {
    const look = WEATHER[weather], w = q[6];
    const line = (color, width, ox, oy, cap) => {
      tracks.strokeStyle = color; tracks.lineWidth = width; tracks.lineCap = cap;
      tracks.beginPath(); tracks.moveTo(q[0] + ox, q[1] + oy); tracks.quadraticCurveTo(q[2] + ox, q[3] + oy, q[4] + ox, q[5] + oy); tracks.stroke();
    };
    line(look.lip, w * 0.9, w * 0.2, w * 0.55, "butt");
    line(look.groove, w, 0, 0, "round");
    line(look.core, w * 0.5, 0, -w * 0.2, "round");
  }

  function rail(sk, side, x, y, w) {
    const r = sk.rails[side];
    if (!r) { sk.rails[side] = { mx: x, my: y, x, y }; return; }
    const mx = (r.x + x) / 2, my = (r.y + y) / 2;
    const q = [r.mx, r.my, r.x, r.y, mx, my, w];
    strokes.push(q);
    if (strokes.length > 9000) strokes.splice(0, 1500);
    drawStroke(q);
    r.mx = mx; r.my = my; r.x = x; r.y = y;
  }

  /* True once a skier has properly reversed along one axis, ignoring small wobbles. */
  function swings(sk, axis, move, least) {
    const s = sk[axis + "Swing"] || (sk[axis + "Swing"] = { dir: 0, run: 0, opp: 0 }), dir = Math.sign(move);
    if (!dir) return false;
    if (!s.dir) s.dir = dir;
    if (dir === s.dir) { s.run += Math.abs(move); s.opp = 0; return false; }
    s.opp += Math.abs(move);
    if (s.opp <= least) return false;
    const real = s.run > least;
    s.dir = dir; s.run = s.opp; s.opp = 0;
    return real;
  }

  function carve(sk, x, y) {
    const dx = x - sk.x, dy = y - sk.y, d = Math.hypot(dx, dy);
    if (d < 0.6) return;
    const dep = depth(x, y);
    if (dep <= 0.004) { sk.x = x; sk.y = y; sk.rails = [null, null]; return; }
    const k = lerp(0.3, 1.25, clamp(dep, 0, 1)) * (W < 600 ? 0.8 : 1);
    const ang = Math.atan2(dy, dx);
    let turn = ang - (sk.ang == null ? ang : sk.ang);
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    sk.ang = ang;
    sk.bend = lerp(sk.bend || 0, clamp(turn / Math.max(d, 1) * 46 * k, -1, 1), 0.22);
    const press = Math.abs(sk.bend), gap = 8.5 * k, w = (3.4 + 5.6 * press) * k;
    const nx = -dy / d, ny = dx / d;
    rail(sk, 0, x + nx * gap, y + ny * gap * 0.62, w);
    rail(sk, 1, x - nx * gap, y - ny * gap * 0.62, w);
    sk.vx = lerp(sk.vx || 0, dx / d, 0.3); sk.vy = lerp(sk.vy || 0, dy / d, 0.3);
    sk.x = x; sk.y = y; sk.k = k;

    /* A turn counts when the skier swings back the other way, whether they are
       weaving down the hill or traversing across it. */
    sk.since = (sk.since || 0) + d;
    const swung = swings(sk, "x", dx, 9 * k), dipped = swings(sk, "y", dy, 9 * k);
    if (!sk.demo && (swung || dipped) && sk.since > 18 * k) { sk.since = 0; addTurn(); }
    if (!calm() && puffs.length < 420) {
      const n = Math.random() < 0.35 + press ? 1 + Math.round(press * 2.4) : 0;
      const out = sk.bend > 0 ? -1 : 1;
      for (let i = 0; i < n; i++) {
        const force = (24 + Math.random() * 100 * (0.35 + press)) * k;
        puffs.push({ x: x + nx * out * gap, y: y + ny * out * gap * 0.6, vx: nx * out * force + (Math.random() - 0.5) * 40, vy: ny * out * force * 0.4 - (30 + Math.random() * 90 * (0.4 + press)) * k, r: (2 + Math.random() * 6 * (0.5 + press)) * k, t: 0, life: 0.45 + Math.random() * 0.6 });
      }
    }
  }

  const CALLS = { 1: "First tracks. They're all yours.", 10: "Legs are warming up.", 25: "Now you're flowing.", 50: "Fifty! Snow in the goggles.", 100: "One hundred turns. Hot chocolate time.", 200: "Last chair left an hour ago." };
  function addTurn() {
    turns += 1;
    $("turns").textContent = turns;
    $("turns-label").textContent = turns === 1 ? "fresh turn carved" : "fresh turns carved";
    $("hero-lead").textContent = "Look at that. Your lines are the only ones up here.";
    $("hero-sub").classList.add("is-done");
    if (CALLS[turns]) $("turn-call").textContent = CALLS[turns];
  }

  function newSkier(x, y, more) { return Object.assign({ x, y, rails: [null, null], k: 0.4, vx: 0, vy: 1, age: 0 }, more); }

  function dropIn(x, y) {
    if (skiers.length > 6) return;
    const sk = newSkier(x, y, { cx: x, side: x > W / 2 ? -1 : 1, phase: 0 });
    skiers.push(sk);
    calm() ? finish(sk) : wake();
  }

  /* The opening run finishes the logo: it carves the S from the foot of the peaks. */
  function openingRun() {
    const map = (p) => [geo.peak.x + (p[0] - 230) * geo.peak.s, geo.peak.y + (p[1] - 285) * geo.peak.s + 6];
    const pts = LOGO_TRACK.map(map);
    pts.unshift(pts[0]); pts.push(pts[pts.length - 1]);
    const path = [];
    for (let i = 1; i < pts.length - 2; i++) {
      const [a, b, c, d] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
      for (let t = 0; t < 1; t += 0.03) {
        const at = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
        path.push([at(0), at(1)]);
      }
    }
    const sk = newSkier(path[0][0], path[0][1], { path, demo: true, side: 1, phase: 0 });
    skiers.push(sk);
    calm() ? finish(sk) : wake();
  }

  function finish(sk) { for (let i = 0; i < 2400 && !sk.done; i++) step(sk, 1 / 60); skiers = skiers.filter((s) => !s.done); drawFx(0); }

  function step(sk, dt) {
    sk.age += dt;
    const dep = clamp(depth(sk.x, sk.y), 0.02, 1.2);
    if (sk.path) {
      let go = (90 + 260 * dep) * clamp(H / 700, 0.75, 1.2) * dt;
      while (go > 0 && sk.path.length) {
        const [px, py] = sk.path[0], d = Math.hypot(px - sk.x, py - sk.y);
        if (d <= go) { carve(sk, px, py); sk.x = px; sk.y = py; sk.path.shift(); go -= d; if (d === 0) continue; }
        else { carve(sk, sk.x + (px - sk.x) * go / d, sk.y + (py - sk.y) * go / d); go = 0; }
      }
      if (!sk.path.length || sk.y > H + 30) sk.done = true;
      return;
    }
    sk.phase += dt * lerp(5.2, 3.1, clamp(dep, 0, 1));
    const amp = (10 + 74 * dep) * clamp(W / 900, 0.55, 1.1) * clamp(sk.age / 0.7, 0, 1);
    sk.cx = clamp(sk.cx, amp + 14, W - amp - 14);
    const x = sk.cx + sk.side * amp * Math.sin(sk.phase);
    const y = sk.y + (46 + 175 * dep) * clamp(H / 700, 0.75, 1.2) * (1 - 0.5 * Math.abs(Math.cos(sk.phase)) * clamp(sk.age, 0, 1)) * dt;
    carve(sk, x, y);
    sk.x = x; sk.y = y;
    if (y > H + 30) sk.done = true;
  }

  function drawSkier(sk) {
    const k = lerp(0.62, 1.7, clamp((sk.k - 0.24) / 1.01, 0, 1)), lean = clamp(sk.vx, -1, 1);
    fx.save();
    fx.globalAlpha = sk.fade == null ? 1 : sk.fade;
    fx.translate(sk.x, sk.y); fx.scale(k, k);
    fx.lineCap = "round"; fx.lineJoin = "round";
    const night = weather === "night", ink = C.obsidian;
    const a = Math.atan2((sk.vy || 0) * 0.7 + 0.12, sk.vx || 0.01), ux = Math.cos(a) * 13, uy = Math.sin(a) * 13;
    fx.strokeStyle = night ? C.cyan : ink; fx.lineWidth = 2.6;
    [-1, 1].forEach((s) => { const ox = -Math.sin(a) * 3.4 * s, oy = Math.cos(a) * 2.6 * s; fx.beginPath(); fx.moveTo(ox - ux, oy - uy); fx.lineTo(ox + ux, oy + uy); fx.stroke(); });
    fx.rotate(-lean * 0.34);
    fx.strokeStyle = ink; fx.lineWidth = 4.4;
    fx.beginPath(); fx.moveTo(-3, -1); fx.lineTo(-4 + lean * 2, -7); fx.lineTo(-1, -12); fx.moveTo(3, -1); fx.lineTo(4 + lean * 2, -7); fx.lineTo(1, -12); fx.stroke();
    fx.lineWidth = 1.4;
    fx.beginPath(); fx.moveTo(-10, -13); fx.lineTo(-14, 0); fx.moveTo(10, -13); fx.lineTo(14, 0); fx.stroke();
    fx.strokeStyle = night ? C.white : C.bluebird; fx.lineWidth = 3.6;
    fx.beginPath(); fx.moveTo(-10, -13); fx.lineTo(0, -20); fx.lineTo(10, -13); fx.stroke();
    fx.lineWidth = 8.6;
    fx.beginPath(); fx.moveTo(0, -13); fx.lineTo(lean, -20); fx.stroke();
    fx.fillStyle = ink; fx.beginPath(); fx.arc(lean * 1.6, -28, 4.6, 0, 7); fx.fill();
    fx.fillStyle = C.cyan; fx.fillRect(lean * 3.4 - 3, -29.4, 6, 2.6);
    fx.restore();
  }

  function drawGroomer(x) {
    const s = H * 0.0021 * (W < 600 ? 0.8 : 1), y = H * 0.74;
    fx.save(); fx.translate(x, y); fx.scale(s, s);
    fx.fillStyle = C.obsidian; fx.beginPath(); fx.roundRect ? fx.roundRect(-70, -24, 104, 26, 13) : fx.rect(-70, -24, 104, 26); fx.fill();
    fx.fillStyle = C.bluebird; fx.fillRect(-62, -48, 84, 24);
    fx.fillStyle = C.bluebird; fx.beginPath(); fx.moveTo(-26, -48); fx.lineTo(-20, -82); fx.lineTo(12, -82); fx.lineTo(24, -48); fx.fill();
    fx.fillStyle = C.white; fx.beginPath(); fx.moveTo(-16, -52); fx.lineTo(-12, -75); fx.lineTo(8, -75); fx.lineTo(16, -52); fx.fill();
    fx.fillStyle = C.slate; for (let i = 0; i < 5; i++) { fx.beginPath(); fx.arc(-58 + i * 20, -11, 6.5, 0, 7); fx.fill(); }
    fx.fillStyle = C.obsidian; fx.beginPath(); fx.moveTo(38, -34); fx.lineTo(52, -34); fx.lineTo(46, -14); fx.lineTo(56, 4); fx.lineTo(40, 4); fx.closePath(); fx.fill();
    fx.restore();
  }

  function groom() {
    strokes = []; skiers = []; rider = null; turns = 0;
    $("turns").textContent = "0";
    $("turns-label").textContent = "fresh turns carved";
    $("hero-lead").textContent = "Nobody has skied this slope yet.";
    $("hero-sub").classList.remove("is-done");
    $("turn-call").textContent = "Fresh corduroy. Have at it.";
    if (calm()) { tracks.clearRect(0, 0, W, H); drawFx(0); return; }
    groomer = { x: -80 };
    wake();
  }

  function runGroomer(dt) {
    const from = groomer.x;
    groomer.x += dt * Math.max(620, W * 0.95);
    const cut = groomer.x - 60;
    tracks.clearRect(0, 0, Math.max(0, cut), H);
    tracks.save();
    tracks.globalAlpha = 0.8; tracks.strokeStyle = WEATHER[weather].contour; tracks.lineWidth = 1.2;
    const tail = 260;
    for (let y = H * 0.42; y < H; y += 7) {
      const x0 = Math.max(0, cut - tail), x1 = Math.max(0, cut);
      if (y > edgeAt(geo, W, x0) + 4) { tracks.beginPath(); tracks.moveTo(x0, y); tracks.lineTo(x1, y); tracks.stroke(); }
    }
    tracks.restore();
    if (from - 60 - tail > W) { tracks.clearRect(0, 0, W, H); groomer = null; strokes.forEach(drawStroke); }
  }

  function drawFx(dt) {
    const look = WEATHER[weather];
    fx.clearRect(0, 0, W, H);
    puffs = puffs.filter((p) => (p.t += dt) < p.life);
    puffs.forEach((p) => {
      p.vy += 190 * dt; p.vx *= 1 - 1.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const t = p.t / p.life, r = p.r * (1 + t * 1.7);
      fx.globalAlpha = (1 - t) * 0.85;
      fx.fillStyle = look.spray; fx.beginPath(); fx.arc(p.x, p.y, r, 0, 7); fx.fill();
      fx.fillStyle = C.white; fx.beginPath(); fx.arc(p.x - r * 0.2, p.y - r * 0.25, r * 0.62, 0, 7); fx.fill();
    });
    fx.globalAlpha = 1;
    skiers.forEach(drawSkier);
    if (rider) drawSkier(rider);
    if (groomer) drawGroomer(groomer.x);
    fx.fillStyle = look.flake;
    flakes.forEach((f) => {
      const v = 0.35 + f.z * 0.9;
      f.y += look.fall * v * dt; f.x += (look.wind * v + Math.sin(f.p + f.y * 0.02) * 9) * dt;
      if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
      if (f.x > W + 6) f.x = -6;
      fx.globalAlpha = 0.35 + f.z * 0.6;
      fx.beginPath(); fx.arc(f.x, f.y, 0.9 + f.z * f.z * 2.9, 0, 7); fx.fill();
    });
    fx.globalAlpha = 1;
  }

  function frame(now) {
    raf = 0;
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    skiers.forEach((s) => step(s, dt));
    skiers = skiers.filter((s) => !s.done);
    if (rider) {
      if (rider.live) {
        const ty = Math.max(rider.ty, edgeAt(geo, W, rider.tx) + 5), t = 1 - Math.exp(-dt * 12);
        carve(rider, lerp(rider.x, rider.tx, t), lerp(rider.y, ty, t));
        rider.fade = 1;
      } else { rider.fade = (rider.fade == null ? 1 : rider.fade) - dt * 1.4; if (rider.fade <= 0) rider = null; }
    }
    if (groomer) runGroomer(dt);
    if (weather === "storm" && !groomer && (fillClock += dt) > 0.4) {
      /* Storm days fill your tracks back in. */
      fillClock = 0;
      tracks.save(); tracks.globalCompositeOperation = "destination-out"; tracks.globalAlpha = 0.022; tracks.fillRect(0, 0, W, H); tracks.restore();
    }
    drawFx(dt);
    wake();
  }
  function wake() {
    if (raf || !visible || document.hidden) return;
    if (calm() && !rider && !skiers.length && !puffs.length && !groomer) return;
    raf = requestAnimationFrame(frame);
  }

  /* Pointer input. A mouse carves as it moves. A finger taps to drop a skier or
     swipes sideways to carve, so scrolling the page up and down always works.
     Carve by hand locks the page so every direction draws. */
  let down = null, handMode = false;
  const at = (e) => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const lead = (x, y) => {
    if (depth(x, y) < -0.12) { release(); return; }
    if (!rider || !rider.live) rider = newSkier(x, Math.max(y, edgeAt(geo, W, x) + 5), { live: true });
    rider.tx = x; rider.ty = y;
    wake();
  };
  const release = () => { if (rider) rider.live = false; };
  stage.addEventListener("pointerdown", (e) => {
    const [x, y] = at(e);
    down = { x, y, t: performance.now(), id: e.pointerId };
    if (e.pointerType !== "mouse" && handMode) { try { stage.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ } lead(x, y); }
  });
  stage.addEventListener("pointermove", (e) => {
    const [x, y] = at(e);
    if (e.pointerType === "mouse") lead(x, y);
    else if (down && (handMode || Math.abs(x - down.x) > 8)) lead(x, y);
  });
  stage.addEventListener("pointerup", (e) => {
    const [x, y] = at(e);
    const tap = down && Math.hypot(x - down.x, y - down.y) < 10 && performance.now() - down.t < 450;
    down = null;
    if (e.pointerType !== "mouse") release();
    if (tap && depth(x, y) > 0) dropIn(x, y);
  });
  stage.addEventListener("pointercancel", () => { down = null; release(); });
  stage.addEventListener("pointerleave", release);

  const handBtn = $("carve-mode");
  handBtn.addEventListener("click", () => {
    handMode = !handMode;
    stage.classList.toggle("is-carving", handMode);
    handBtn.setAttribute("aria-pressed", String(handMode));
    handBtn.textContent = handMode ? "Done carving" : "Carve by hand";
    $("turn-call").textContent = handMode ? "The slope is yours. Tap Done carving to scroll." : "";
  });
  $("drop-in").addEventListener("click", () => {
    const x = W * (0.2 + Math.random() * 0.55);
    dropIn(x, edgeAt(geo, W, x) + 8);
  });
  $("groom").addEventListener("click", groom);

  function setWeather(next) {
    weather = WEATHER[next] ? next : "bluebird";
    hero.dataset.weather = weather;
    all('input[name="weather"]').forEach((i) => { i.checked = i.value === weather; });
    if (!geo) return;
    seedFlakes(); paint();
  }
  $("weather").addEventListener("change", (e) => setWeather(e.target.value));

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) { last = performance.now(); wake(); }
  }, { rootMargin: "-64px 0px 0px 0px" }).observe(hero);
  document.addEventListener("visibilitychange", () => { last = performance.now(); wake(); });
  let resizeTimer = 0;
  window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { fitHeadline(); layout(false); }, 140); });

  return { layout, openingRun, setWeather };
})();

/* ---------- Headline ---------- */
const DEFAULT_HEADLINE = "Powder to the people.";
function fitHeadline() {
  const h1 = $("hero-title"), hero = $("slope");
  h1.style.fontSize = "";
  const limit = hero.clientHeight * (hero.clientWidth >= 800 ? 0.46 : 0.25);
  let size = parseFloat(getComputedStyle(h1).fontSize);
  while (size > 26 && (h1.offsetHeight > limit || h1.scrollWidth > h1.clientWidth + 1)) { size *= 0.94; h1.style.fontSize = size + "px"; }
}
function setHeadline(text) { $("hero-title").textContent = text.trim() || DEFAULT_HEADLINE; fitHeadline(); }

/* ---------- Our story: the gondola ride ---------- */
(() => {
  const STOPS = [["2018", "Base, 2018"], ["50+", "50+ resorts"], ["21K+", "21K+ snow people"], ["8 films", "Hokkaido on film"], ["Next", "The summit"]];
  const cable = $("ridge-cable"), lit = $("ridge-lit"), gondola = $("gondola"), slider = $("ridge-slider");
  const chapters = all(".chapter"), ridge = $("ridge"), section = $("story");
  const len = cable.getTotalLength();
  const lastStop = STOPS.length - 1;
  let now = 0, goal = 0, raf = 0, heldUntil = 0, active = -1, held = false;

  lit.style.strokeDasharray = len;
  const svgNS = "http://www.w3.org/2000/svg";
  const buttons = STOPS.map(([short, long], i) => {
    const p = cable.getPointAtLength(len * i / lastStop);
    if (i) {
      const tower = document.createElementNS(svgNS, "path");
      tower.setAttribute("d", `M${p.x} ${p.y}V${p.y + 62}M${p.x - 11} ${p.y + 1}H${p.x + 11}`);
      $("ridge-towers").append(tower);
    }
    const b = el("button", { type: "button", "aria-label": "Go to " + long, onclick: () => ride(i) }, el("span", { text: short }));
    b.style.left = (p.x / 600) * 100 + "%";
    b.style.top = ((p.y + 12 - 21) / 342) * 100 + "%";
    $("ridge-stops").append(b);
    return b;
  });

  function draw() {
    const p = cable.getPointAtLength(len * now);
    const sway = calm() ? 0 : clamp((goal - now) * 60, -11, 11);
    gondola.setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${sway.toFixed(2)})`);
    lit.style.strokeDashoffset = len * (1 - now);
    $("alti").textContent = Math.round(lerp(300, 1898, now)).toLocaleString("en-AU") + " m";
    if (!held) slider.value = now * 100;
    const i = Math.round(now * lastStop);
    buttons.forEach((b, n) => b.classList.toggle("is-past", now * lastStop >= n - 0.02));
    if (i !== active) {
      active = i;
      chapters.forEach((c, n) => c.classList.toggle("is-lit", n === i));
      buttons.forEach((b, n) => (n === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
      slider.setAttribute("aria-valuetext", STOPS[i][1]);
    }
  }
  function tick() {
    raf = 0;
    now = calm() || Math.abs(goal - now) < 0.0008 ? goal : lerp(now, goal, 0.085);
    draw();
    if (now !== goal) raf = requestAnimationFrame(tick);
  }
  function setGoal(t) { goal = clamp(t, 0, 1); if (!raf) raf = requestAnimationFrame(tick); }

  const narrow = () => window.innerWidth < 900;
  const readLine = () => { const top = narrow() ? ridge.getBoundingClientRect().bottom : 64; return top + (window.innerHeight - top) * 0.42; };
  function show(i) {
    const box = chapters[i].getBoundingClientRect();
    window.scrollBy({ top: box.top + box.height / 2 - readLine(), behavior: calm() ? "auto" : "smooth" });
  }
  function ride(i) { heldUntil = performance.now() + 1300; setGoal(i / lastStop); show(i); }

  slider.addEventListener("input", () => { held = true; heldUntil = performance.now() + 1300; setGoal(slider.value / 100); });
  slider.addEventListener("change", () => { held = false; heldUntil = performance.now() + 1300; show(Math.round(slider.value / 100 * lastStop)); });

  let scrollRaf = 0;
  function onScroll() {
    scrollRaf = 0;
    const box = section.getBoundingClientRect();
    if (performance.now() < heldUntil || box.bottom < 0 || box.top > window.innerHeight) return;
    const line = readLine(), mids = chapters.map((c) => { const b = c.getBoundingClientRect(); return b.top + b.height / 2; });
    let t = 0;
    if (line >= mids[lastStop]) t = 1;
    else for (let i = 0; i < lastStop; i++) if (line >= mids[i] && line < mids[i + 1]) t = (i + (line - mids[i]) / (mids[i + 1] - mids[i])) / lastStop;
    setGoal(t);
  }
  window.addEventListener("scroll", () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(onScroll); }, { passive: true });
  draw();
})();

/* ---------- Resorts, passport stamps and the compass ---------- */
const REGIONS = { japan: "Japan", namerica: "North America", europe: "Europe", ausnz: "Australia & NZ", other: "Somewhere else" };
const RESORTS = [
  ["niseko", "Niseko United", "Hokkaido, Japan", "japan", 1308, "Four resorts around one mountain, night skiing under the lights, and a noodle stop halfway."],
  ["rusutsu", "Rusutsu", "Hokkaido, Japan", "japan", 994, "Three mountains of well-spaced birch and some of the friendliest tree skiing anywhere."],
  ["kiroro", "Kiroro", "Hokkaido, Japan", "japan", 1180, "First in line when the storms roll in off the Sea of Japan."],
  ["furano", "Furano", "Hokkaido, Japan", "japan", 1074, "Colder, drier inland snow, with a proper town at the bottom."],
  ["asahidake", "Asahidake", "Hokkaido, Japan", "japan", 2291, "One ropeway up Hokkaido's highest mountain, steaming vents and no grooming to speak of."],
  ["hakuba", "Hakuba Happo-One", "Nagano, Japan", "japan", 1831, "Big alpine terrain and the 1998 Olympic downhill course."],
  ["nozawa", "Nozawa Onsen", "Nagano, Japan", "japan", 1650, "Ski all day, then walk the village between free public hot springs."],
  ["whistler", "Whistler Blackcomb", "British Columbia, Canada", "namerica", 2284, "Two mountains, one very long gondola between them, and bowls for days."],
  ["revelstoke", "Revelstoke", "British Columbia, Canada", "namerica", 2225, "1,713 metres top to bottom. Your legs will write to you about it."],
  ["sunshine", "Banff Sunshine", "Alberta, Canada", "namerica", 2730, "Skiing along the Continental Divide, with a season that runs into May."],
  ["alta", "Alta", "Utah, USA", "namerica", 3216, "Skiers only, famously light snow, and people who have been coming for forty years."],
  ["jackson", "Jackson Hole", "Wyoming, USA", "namerica", 3185, "The red tram, Corbet's Couloir, and a waffle at the top while you decide."],
  ["palisades", "Palisades Tahoe", "California, USA", "namerica", 2758, "Home of the 1960 Winter Olympics and plenty of steep Sierra character."],
  ["vail", "Vail", "Colorado, USA", "namerica", 3527, "The Back Bowls on a powder morning. Follow the whooping."],
  ["chamonix", "Chamonix", "Haute-Savoie, France", "europe", 3842, "The Aiguille du Midi cable car, then the Vallée Blanche with a guide."],
  ["valdisere", "Val d'Isère and Tignes", "Savoie, France", "europe", 3456, "Miles of high terrain, and lunch that starts earlier than planned."],
  ["zermatt", "Zermatt", "Valais, Switzerland", "europe", 3883, "The Matterhorn in every photo, whether you aimed at it or not."],
  ["verbier", "Verbier", "Valais, Switzerland", "europe", 3330, "Mont Fort from the top, itineraries off the sides."],
  ["engelberg", "Engelberg", "Obwalden, Switzerland", "europe", 3238, "Titlis overhead and the Laub, one enormous open face."],
  ["stanton", "St. Anton am Arlberg", "Tyrol, Austria", "europe", 2811, "A cradle of alpine skiing with a lively walk home."],
  ["are", "Åre", "Jämtland, Sweden", "europe", 1420, "Nordic light, a proper mountain town and waffles in the wind."],
  ["thredbo", "Thredbo", "New South Wales, Australia", "ausnz", 2037, "Australia's highest lifted point and long runs down to the village."],
  ["perisher", "Perisher", "New South Wales, Australia", "ausnz", 2054, "Four resorts joined together, and a train through the mountain to get there."],
  ["fallscreek", "Falls Creek", "Victoria, Australia", "ausnz", 1842, "Snow gums, ski-in lodges and the walk to supper on skis."],
  ["hotham", "Mt Hotham", "Victoria, Australia", "ausnz", 1861, "The village sits on top, so the day starts by skiing down."],
  ["buller", "Mt Buller", "Victoria, Australia", "ausnz", 1805, "Close enough to Melbourne to go because you woke up early."],
  ["treblecone", "Treble Cone", "Wānaka, New Zealand", "ausnz", 2088, "Long, steep and open, with a lake view that ruins concentration."],
  ["mthutt", "Mt Hutt", "Canterbury, New Zealand", "ausnz", 2086, "When the storm lets you up the road, it is worth every bend."]
].map(([id, name, where, region, high, note]) => ({ id, name, where, region, high, note }));

const passport = (() => {
  let region = "japan", freshId = null;
  const everything = () => RESORTS.concat(saved.custom.map((c) => ({ id: c.id, name: c.name, where: REGIONS[c.region] || REGIONS.other, region: c.region, high: null, note: c.memory || "One of Marlene's own.", mine: true })));
  const isStamped = (id) => Boolean(saved.stamps[id]);

  function seal(id, fresh) {
    const tilt = -22 + (id.length * 37 + id.charCodeAt(0) * 13) % 34;
    const s = el("div", { class: "seal" + (fresh ? " is-fresh" : ""), "aria-hidden": "true", style: `--tilt:${tilt}deg` });
    s.innerHTML = `<svg viewBox="0 0 120 120"><defs><path id="arc-${id}" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0"/></defs><circle cx="60" cy="60" r="57"/><circle cx="60" cy="60" r="35" style="stroke-width:1.5"/><text textLength="264"><textPath href="#arc-${id}">LOVE OF POWDER / FIRST TRACKS /</textPath></text><path d="M37 60L54 37 63 49 69 42 83 60Z"/><text class="seal-mid" x="60" y="79" text-anchor="middle">SKIED</text></svg>`;
    return s;
  }

  function card(r) {
    const on = isStamped(r.id), fresh = freshId === r.id;
    return el("li", { class: "page" + (fresh ? " is-thud" : ""), "data-id": r.id },
      el("div", { class: "page-top" }, el("h3", { text: r.name }), r.high ? el("span", { class: "page-high", text: r.high.toLocaleString("en-AU") + " m" }) : null),
      el("p", { class: "page-where", text: r.where }),
      el("p", { class: "page-note", text: r.note }),
      el("div", { class: "page-actions" },
        el("button", { type: "button", class: "btn btn-line", "aria-pressed": String(on), "aria-label": (on ? "Skied. Remove stamp from " : "Stamp as skied: ") + r.name, onclick: () => toggle(r.id, true), text: on ? "Skied" : "Stamp as skied" }),
        r.mine ? el("button", { type: "button", class: "link-btn", "aria-label": "Remove " + r.name, onclick: () => remove(r.id), text: "Remove" }) : null),
      on ? seal(r.id, fresh) : null);
  }

  function render() {
    const list = everything(), here = region === "all" ? list : list.filter((r) => r.region === region);
    $("resort-list").replaceChildren(...here.map(card));
    const pills = [["all", "All"]].concat(Object.entries(REGIONS).filter(([k]) => k !== "other" || list.some((r) => r.region === "other")));
    $("region-pills").replaceChildren(...pills.map(([k, label]) => el("button", { type: "button", "aria-pressed": String(k === region), "data-region": k, onclick: () => { setRegion(k); $("region-pills").querySelector(`[data-region="${k}"]`).focus(); } }, label, el("small", { text: String(k === "all" ? list.length : list.filter((r) => r.region === k).length) }))));
    const n = list.filter((r) => isStamped(r.id)).length;
    $("stamp-count").textContent = n;
    $("stake").setAttribute("aria-valuenow", Math.min(50, n));
    $("stake-fill").style.width = Math.min(100, n * 2) + "%";
    $("stamp-note").textContent = n >= 50 ? "Fifty. That's a full passport. Better order a second one."
      : n >= 25 ? "Halfway up the snow stake, and still climbing."
      : n ? `${50 - n} to go. Your stamps are kept on this device.` : "Your stamps are kept on this device.";
    freshId = null;
  }
  function setRegion(k) { region = k; render(); }
  function toggle(id, keepFocus) {
    if (isStamped(id)) delete saved.stamps[id];
    else { saved.stamps[id] = new Date().toISOString().slice(0, 10); freshId = id; }
    save(); render();
    if (keepFocus) { const b = document.querySelector(`.page[data-id="${id}"] button`); if (b) b.focus({ preventScroll: true }); }
  }
  function remove(id) { saved.custom = saved.custom.filter((c) => c.id !== id); delete saved.stamps[id]; if (region === "other" && !saved.custom.some((c) => c.region === "other")) region = "all"; save(); render(); }

  $("add-region").replaceChildren(...Object.entries(REGIONS).map(([k, v]) => el("option", { value: k, text: v })));
  $("add-resort").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("add-name").value.trim(), note = $("add-note");
    if (!name) { note.textContent = "Give it a name first."; $("add-name").focus(); return; }
    const twin = everything().find((r) => r.name.toLowerCase() === name.toLowerCase());
    if (twin) {
      if (!isStamped(twin.id)) { saved.stamps[twin.id] = new Date().toISOString().slice(0, 10); freshId = twin.id; save(); }
      region = twin.region; render();
      note.textContent = `${twin.name} is already in the passport, and it's stamped.`;
    } else {
      const id = "mine-" + Date.now().toString(36), reg = $("add-region").value;
      saved.custom.push({ id, name, region: reg, memory: $("add-memory").value.trim() });
      saved.stamps[id] = new Date().toISOString().slice(0, 10);
      freshId = id; region = reg; save(); render();
      note.textContent = `${name} is in the passport, stamped and all.`;
    }
    $("add-name").value = ""; $("add-memory").value = "";
  });

  /* Compass */
  const ticks = [];
  for (let i = 0; i < 48; i++) { const major = i % 12 === 0; ticks.push(`<line class="${major ? "major" : ""}" x1="160" x2="160" y1="${major ? 10 : 13}" y2="${major ? 26 : i % 4 ? 18 : 22}" transform="rotate(${i * 7.5} 160 160)"/>`); }
  $("compass-ticks").innerHTML = ticks.join("");
  const BEARING = { japan: 0, namerica: 90, ausnz: 180, europe: 270 };
  const SHOUTS = ["Ring in sick. We're going to", "Wax the skis. Next stop,", "Cancel Monday. It's", "Pack the good socks for", "Set the alarm for first chair at", "The skis have spoken:"];
  let angle = 0, lastPick = null, busy = false, shout = 0;
  $("spin").addEventListener("click", () => {
    if (busy) return;
    busy = true;
    let pick;
    do { pick = RESORTS[Math.floor(Math.random() * RESORTS.length)]; } while (pick === lastPick);
    lastPick = pick;
    const target = BEARING[pick.region] + (Math.random() * 44 - 22);
    angle += 360 * 4 + ((target - angle) % 360 + 360) % 360;
    $("needle").style.transform = `rotate(${angle}deg)`;
    $("spin").setAttribute("aria-busy", "true");
    $("spin").textContent = "Reading the mountains...";
    setTimeout(() => {
      busy = false;
      $("spin").removeAttribute("aria-busy");
      $("spin").textContent = "Spin it again";
      result(pick);
    }, calm() ? 60 : 3300);
  });
  function result(r) {
    const line = SHOUTS[shout++ % SHOUTS.length];
    const stampBtn = el("button", { type: "button", class: "btn btn-ink", onclick: () => { toggle(r.id); label(); } });
    const label = () => { stampBtn.textContent = isStamped(r.id) ? "Skied it. Undo" : "I've skied it"; };
    label();
    const box = $("spin-result");
    box.replaceChildren(el("div", { class: "is-landing" },
      el("p", { class: "spin-call", text: line }),
      el("p", { class: "spin-name", text: r.name }),
      el("p", { text: `${r.where}, ${r.high.toLocaleString("en-AU")} m. ${r.note}` }),
      el("div", { class: "spin-actions" }, stampBtn, el("button", { type: "button", class: "btn btn-line", text: "Put it on a trail sign", onclick: () => studio.use(r) }))));
  }

  render();
  return { summary: () => ({ stamped: everything().filter((r) => isStamped(r.id)).map((r) => r.name), mine: saved.custom }) };
})();

/* ---------- Trail sign studio ---------- */
const MARK_SRC = "data:image/png;base64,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";
const studio = (() => {
  const canvas = $("sign"), ctx = canvas.getContext("2d"), form = $("sign-form");
  const SW = canvas.width, SH = canvas.height;
  const mark = new Image();
  mark.onload = () => draw();
  mark.src = MARK_SRC;
  const GRADES = {
    green: { label: "Green Cruiser", board: C.white, ink: C.obsidian },
    blue: { label: "Blue Groomer", board: C.bluebird, ink: C.obsidian },
    black: { label: "Black Powder Bowl", board: C.obsidian, ink: C.white },
    double: { label: "Double-Black Hokkaido Trees", board: C.night, ink: C.white }
  };
  let touched = false;

  function read() {
    const f = new FormData(form), own = f.get("motto") === "own";
    return {
      grade: f.get("grade") || "black", sky: f.get("sky") || "bluebird",
      run: (f.get("run") || "").trim() || "Name your run", place: (f.get("place") || "").trim(),
      depth: Number(f.get("depth")) || 0, when: f.get("when"),
      motto: own ? (f.get("own") || "").trim() || "Your words here" : f.get("motto")
    };
  }
  const display = (size, weight, width) => `${weight} ${width || "condensed"} ${size}px Saira, "Arial Narrow", sans-serif`;
  function fit(text, maxW, lines, size, min, weight) {
    for (; ; size -= 4) {
      ctx.font = display(size, weight);
      const out = [""];
      text.split(/\s+/).forEach((word) => {
        const next = out[out.length - 1] ? out[out.length - 1] + " " + word : word;
        if (ctx.measureText(next).width <= maxW || !out[out.length - 1]) out[out.length - 1] = next; else out.push(word);
      });
      if ((out.length <= lines && out.every((l) => ctx.measureText(l).width <= maxW)) || size <= min) return { size, out: out.slice(0, lines) };
    }
  }
  function board(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  /* Snow piles up on every plank as the depth goes up. */
  function snowCap(x, y, w, thick, seed) {
    if (thick < 3) return;
    const r = rng(seed), n = 9, bumps = Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? 0.12 : 0.72 + r() * 0.4));
    const trace = () => {
      ctx.beginPath(); ctx.moveTo(x - 10, y + 7);
      ctx.quadraticCurveTo(x - 16, y - thick * 0.5, x + w / n * 0.7, y - thick * bumps[1]);
      for (let i = 1; i < n - 1; i++) { const x1 = x + (w / n) * (i + 0.5), x2 = x + (w / n) * (i + 1); ctx.quadraticCurveTo(x1, y - thick * bumps[i] * 1.08, x2, y - thick * bumps[i + 1]); }
      ctx.quadraticCurveTo(x + w + 16, y - thick * 0.5, x + w + 10, y + 7);
      for (let i = 6; i >= 0; i--) { const bx = x + (w / 6) * i; ctx.quadraticCurveTo(bx + w / 12, y + 8 + r() * thick * 0.24, bx, y + 5); }
      ctx.closePath();
    };
    ctx.fillStyle = C.white; trace(); ctx.fill();
    ctx.save(); trace(); ctx.clip(); ctx.fillStyle = C.frost; ctx.fillRect(x - 20, y - thick * 0.16, w + 40, thick * 0.5 + 12); ctx.restore();
  }
  function symbol(cx, cy, s, grade) {
    const diamond = (x, k) => { ctx.beginPath(); ctx.moveTo(x, cy - k); ctx.lineTo(x + k * 0.86, cy); ctx.lineTo(x, cy + k); ctx.lineTo(x - k * 0.86, cy); ctx.closePath(); ctx.fill(); };
    if (grade === "green") { ctx.fillStyle = C.green; ctx.beginPath(); ctx.arc(cx, cy, s * 0.86, 0, 7); ctx.fill(); }
    if (grade === "blue") { ctx.fillStyle = C.bluebird; ctx.fillRect(cx - s * 0.78, cy - s * 0.78, s * 1.56, s * 1.56); }
    ctx.fillStyle = C.obsidian;
    if (grade === "black") diamond(cx, s);
    if (grade === "double") { diamond(cx - s * 0.5, s * 0.8); diamond(cx + s * 0.92, s * 0.8); }
  }
  function drawMark(x, y, w, color) {
    if (!mark.naturalWidth) return;
    const h = w * mark.naturalHeight / mark.naturalWidth;
    const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h);
    const k = c.getContext("2d");
    k.drawImage(mark, 0, 0, c.width, c.height); k.globalCompositeOperation = "source-in"; k.fillStyle = color; k.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(c, x, y);
  }

  function draw() {
    const s = read(), g = GRADES[s.grade], look = WEATHER[s.sky], pile = s.depth / 150;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    const geo = { base: 660, amp: 16, peak: { x: 560, y: 668, s: 2.5 }, pines: [[0.03, 150], [0.09, 110], [0.93, 130], [0.985, 170]] };
    paintScene(ctx, SW, SH, s.sky, geo);

    ctx.fillStyle = s.sky === "night" ? C.slate : C.obsidian;
    ctx.fillRect(238, 212, 34, 1040); ctx.fillRect(808, 212, 34, 1040);

    /* Main plank */
    const bx = 96, by = 252, bw = 888, bh = 470;
    ctx.fillStyle = g.board; board(bx, by, bw, bh, 26); ctx.fill();
    ctx.strokeStyle = g.ink; ctx.lineWidth = 7; board(bx + 16, by + 16, bw - 32, bh - 32, 16); ctx.stroke();
    if (g.ink === C.white) { ctx.lineWidth = 5; board(bx, by, bw, bh, 26); ctx.stroke(); }
    const tile = s.grade === "double" ? 178 : 118;
    ctx.fillStyle = C.white; board(bx + 48, by + 46, tile, 108, 10); ctx.fill();
    symbol(bx + 48 + tile / 2 - (s.grade === "double" ? 9 : 0), by + 100, 44, s.grade);
    ctx.fillStyle = g.ink;
    const lab = fit(g.label, bw - tile - 130, 1, 50, 26, 700);
    ctx.fillText(lab.out[0], bx + 48 + tile + 26, by + 100 + lab.size * 0.35);
    /* Try the run name on one line and on two, and keep whichever comes out bigger. */
    const nameTop = by + 176, nameRoom = (s.place ? bh - 100 : bh - 44) - 176, run = s.run.toUpperCase();
    const one = fit(run, bw - 96, 1, 190, 44, 800), pair = fit(run, bw - 96, 2, Math.min(190, Math.floor(nameRoom / 1.58)), 44, 800);
    const name = pair.out.length > 1 && (pair.size > one.size || one.size <= 44) ? pair : one;
    const lead = name.size * 0.88, tall = name.size * 0.7 + lead * (name.out.length - 1);
    ctx.font = display(name.size, 800);
    name.out.forEach((l, i) => ctx.fillText(l, bx + 48, nameTop + (nameRoom - tall) / 2 + name.size * 0.7 + i * lead));
    if (s.place) { const pl = fit(s.place, bw - 96, 1, 46, 24, 600); ctx.fillText(pl.out[0], bx + 48, by + bh - 40); }

    /* Depth plank, then motto plank */
    ctx.fillStyle = C.white; board(146, 764, 788, 142, 18); ctx.fill();
    ctx.strokeStyle = C.obsidian; ctx.lineWidth = 6; board(146, 764, 788, 142, 18); ctx.stroke();
    ctx.fillStyle = C.obsidian; ctx.font = display(118, 800);
    const cm = s.depth + " cm"; ctx.fillText(cm, 184, 877);
    const cmW = ctx.measureText(cm).width, wh = fit(s.when, 788 - cmW - 110, 1, 56, 26, 700);
    ctx.fillText(wh.out[0], 184 + cmW + 28, 875);
    ctx.fillStyle = C.bluebird; board(146, 952, 788, 96, 16); ctx.fill();
    ctx.strokeStyle = C.obsidian; ctx.lineWidth = 6; board(146, 952, 788, 96, 16); ctx.stroke();
    ctx.fillStyle = C.obsidian; const mo = fit(s.motto, 712, 1, 54, 24, 700);
    ctx.textAlign = "center"; ctx.fillText(mo.out[0], 540, 1000 + mo.size * 0.35); ctx.textAlign = "left";

    const thick = pile * 96;
    snowCap(bx + 6, by, bw - 12, thick * 1.1, 11); snowCap(150, 764, 780, thick * 0.42, 12); snowCap(150, 952, 780, thick * 0.4, 13);

    /* Foreground drift climbs the posts, with two tracks running through it */
    const drift = 1168 - pile * 74;
    const snow = ctx.createLinearGradient(0, drift, 0, SH);
    snow.addColorStop(0, look.snow[0]); snow.addColorStop(1, s.sky === "night" ? look.snow[2] : look.snow[1]);
    ctx.fillStyle = snow; ctx.beginPath(); ctx.moveTo(0, drift + 24);
    ctx.bezierCurveTo(200, drift - 26, 330, drift + 18, 540, drift + 4); ctx.bezierCurveTo(760, drift - 14, 860, drift + 30, SW, drift - 12);
    ctx.lineTo(SW, SH); ctx.lineTo(0, SH); ctx.closePath(); ctx.fill();
    [0, 46].forEach((o) => {
      [[look.groove, 1], [look.core, 0.5]].forEach(([color, k]) => {
        ctx.strokeStyle = color; ctx.lineCap = "round";
        for (let i = 0; i < 46; i++) {
          const f = (t) => { const p = t / 46; return [860 + Math.sin(p * 5.4 + 0.6) * (30 + 92 * p) + o * (0.4 + p), drift + 26 + (SH + 30 - drift - 26) * Math.pow(p, 1.25)]; };
          const a = f(i), b = f(i + 1); ctx.lineWidth = (4 + (i / 46) * 15) * k;
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        }
      });
    });

    if (s.sky !== "bluebird") {
      const r = rng(88), n = s.sky === "storm" ? 230 : 70;
      ctx.fillStyle = C.white;
      for (let i = 0; i < n; i++) { ctx.globalAlpha = 0.45 + r() * 0.5; ctx.beginPath(); ctx.arc(r() * SW, r() * SH, 1.5 + r() * r() * 7, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    const sig = s.sky === "night" ? C.white : C.obsidian;
    drawMark(56, 1206, 118, sig);
    ctx.fillStyle = sig; ctx.font = display(58, 800); ctx.fillText("LOVE OF POWDER", 196, 1262);
    ctx.font = display(36, 600); ctx.fillText("@loveofpowder", 197, 1304);

    canvas.setAttribute("aria-label", `Trail sign: ${s.run}, ${s.place}. ${g.label}. ${s.depth} cm, ${s.when}. ${s.motto}.`);
    $("sign-depth-out").textContent = s.depth + " cm";
  }

  let raf = 0;
  const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
  form.addEventListener("input", () => { touched = true; $("own-motto-field").hidden = $("sign-motto").value !== "own"; redraw(); });
  $("sign-motto").addEventListener("change", () => { if ($("sign-motto").value === "own") $("sign-own").focus(); });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    draw();
    let url = "";
    try { url = canvas.toDataURL("image/png"); } catch (err) { $("sign-note").textContent = "This browser wouldn't make the picture. A screenshot will do the trick."; return; }
    /* In-app browsers usually ignore downloads, so the picture is always shown for press and hold. */
    $("saver-img").src = url;
    $("saver-download").href = url;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    $("saver-help").textContent = touch ? "Press and hold the picture to save it to your photos, or use a button below." : "Download it below, or right-click the picture to copy it.";
    $("saver-share").hidden = true;
    openDialog("saver");
    canvas.toBlob((blob) => {
      if (!blob || typeof File !== "function" || !navigator.canShare) return;
      const file = new File([blob], "love-of-powder-trail-sign.png", { type: "image/png" });
      if (!navigator.canShare({ files: [file] })) return;
      $("saver-share").hidden = false;
      $("saver-share").onclick = () => navigator.share({ files: [file], text: caption() }).catch(() => {});
    }, "image/png");
  });
  function caption() {
    const s = read();
    return `${s.run}${s.place ? ", " + s.place : ""}\n${s.depth} cm. ${s.when}.\n"${s.motto}"\n\nSign made at Love of Powder. @loveofpowder #loveofpowder`;
  }
  $("sign-copy").addEventListener("click", async () => {
    const ok = await copyText(caption(), $("sign-caption"));
    $("sign-note").textContent = ok ? "Caption copied. Paste it with your sign." : "Select the caption below and copy it.";
  });

  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('800 condensed 80px Saira'), document.fonts.load('700 condensed 40px Saira'), document.fonts.load('600 condensed 40px Saira')]).then(draw, draw);
  draw();
  return {
    use(r) {
      touched = true;
      $("sign-run").value = r.name.slice(0, 30); $("sign-place").value = r.where.slice(0, 34);
      draw();
      $("signs").scrollIntoView({ behavior: calm() ? "auto" : "smooth" });
    },
    summary() { return touched ? caption().split("\n").slice(0, 3).join(" ") : ""; }
  };
})();

/* ---------- Films ---------- */
(() => {
  const KINDS = { all: "All films", movies: "Full films", storm: "Storm days", trees: "Tree runs", backcountry: "Backcountry" };
  const FILMS = [
    ["2_Iuedf7pn8", "UTSUROI - A Hokkaido Winter (Full Ski Film)", "55:35", "Hokkaido, Japan", "movies"],
    ["2qT3k-gRvTk", "Japan Has THIS Much Snow Already?!", "16:55", "Asahidake, Hokkaido", "storm"],
    ["SuWZCNWakAk", "Are These Japan's Best Tree Runs? | Rusutsu", "35:41", "Rusutsu, Hokkaido", "trees"],
    ["QWxxZeUl7gc", "What Skiing in Niseko Looks Like Right Now", "10:10", "Niseko, Japan", "storm"],
    ["XFl0ioJY_EE", "Skiing Into a Complete Whiteout on Hokkaido's Highest Mountain", "17:11", "Asahidake, Hokkaido", "backcountry"],
    ["HngMKdx2_3g", "What Super El Nino? Skiing Deep Powder in Niseko, Japan", "16:06", "Niseko, Japan", "storm"],
    ["4ifS0euHgJA", "This Mt. Yotei Tour Was a Grind... But Worth It", "14:12", "Mt. Yotei, Hokkaido", "backcountry"],
    ["mZ8K7YCFDDw", "My Fifth Winter Begins in Niseko, Japan", "12:43", "Niseko, Japan", "movies"]
  ].map(([id, title, time, place, kind]) => ({ id, title, time, place, kind }));
  const watch = (f) => "https://www.youtube.com/watch?v=" + f.id;
  let kind = "all";

  function thumb(f, lead) {
    const src = (n) => `https://i.ytimg.com/vi/${f.id}/${n}.jpg`;
    const img = el("img", { src: src(lead ? "maxresdefault" : "hqdefault"), alt: "", loading: "lazy", width: 480, height: 270 });
    img.addEventListener("error", () => {
      if (img.src.includes("maxres")) img.src = src("hqdefault");
      else img.replaceWith(el("span", { class: "no-thumb" }, el("img", { src: "./assets/love-of-powder-mark-light.png", alt: "" })));
    });
    return img;
  }
  function render() {
    $("film-pills").replaceChildren(...Object.entries(KINDS).map(([k, label]) => el("button", { type: "button", "aria-pressed": String(k === kind), "data-kind": k, text: label, onclick: () => { kind = k; render(); $("film-pills").querySelector(`[data-kind="${k}"]`).focus(); } })));
    const list = FILMS.filter((f) => kind === "all" || f.kind === kind);
    $("reel").replaceChildren(...list.map((f, i) => el("article", { class: "film" + (i ? "" : " is-lead") },
      el("button", { type: "button", class: "film-play", "aria-label": `Play ${f.title}, ${f.time}`, onclick: () => play(f) }, thumb(f, !i), el("span", { class: "film-time", text: f.time })),
      el("h3", { text: f.title }), el("p", { text: f.place }),
      el("a", { href: watch(f), target: "_blank", rel: "noopener", "aria-label": "Watch on YouTube: " + f.title, text: "Watch on YouTube" }))));
  }
  function play(f) {
    $("cinema-title").textContent = f.title;
    $("cinema-meta").textContent = `${f.place}, ${f.time}. Filmed by Blaize Kelly.`;
    $("cinema-link").href = watch(f);
    $("screen").replaceChildren(el("iframe", { src: `https://www.youtube-nocookie.com/embed/${f.id}?autoplay=1&rel=0`, title: f.title, allow: "autoplay; encrypted-media; picture-in-picture", allowfullscreen: true, referrerpolicy: "strict-origin-when-cross-origin" }));
    openDialog("cinema");
  }
  /* Removing the player is what stops the sound. */
  $("cinema").addEventListener("close", () => $("screen").replaceChildren());
  $("cinema-link").addEventListener("click", () => $("cinema").close());
  render();
})();

/* ---------- Dialogs ---------- */
function openDialog(id) {
  const d = $(id);
  if (d.open) return;
  document.documentElement.style.overflow = "hidden";
  if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  d.scrollTop = 0;
}
all("dialog").forEach((d) => {
  if (!d.showModal) d.close = () => { d.removeAttribute("open"); d.dispatchEvent(new Event("close")); };
  d.addEventListener("close", () => { if (!document.querySelector("dialog[open]")) document.documentElement.style.overflow = ""; });
  d.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) { d.close(); return; }
    if (e.target !== d) return;
    const b = d.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) d.close();
  });
});
all("[data-open]").forEach((b) => b.addEventListener("click", () => openDialog(b.dataset.open)));

/* The floating notebook button tucks away while you read down the page and comes
   back when you scroll up, so it never sits on a slider or a play button for long. */
(() => {
  const btn = $("float-note"), hero = $("slope");
  let last = window.scrollY, run = 0;
  window.addEventListener("scroll", () => {
    const y = window.scrollY, d = y - last;
    last = y;
    run = Math.sign(d) === Math.sign(run) ? run + d : d;
    if (y < hero.offsetHeight * 0.8) btn.classList.remove("is-up");
    else if (run < -24) btn.classList.add("is-up");
    else if (run > 60) btn.classList.remove("is-up");
  }, { passive: true });
})();

/* ---------- Share your powder story ---------- */
(() => {
  const form = $("share-form"), get = (n) => form.elements[n].value.trim();
  function preview() {
    $("credit-names").textContent = get("skier") || "Your skier's name goes here, first and biggest";
    $("credit-camera").textContent = [get("camera") && "Camera: " + get("camera"), get("place")].filter(Boolean).join(". ");
    $("credit-story").textContent = get("story");
  }
  form.addEventListener("input", preview);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = ["Powder story for @loveofpowder", "", "Skier or rider: " + get("skier"), "Camera: " + (get("camera") || "to be confirmed"), Boolean(get("place")) && "Where: " + get("place"), "", get("story"), "", "Please credit the skier and the camera first."].filter((l) => l !== false).join("\n");
    const ok = await copyText(text, $("share-out"));
    $("share-note").textContent = ok ? "Copied. Send it to @loveofpowder with your clip or photo." : "Select the text below and copy it.";
  });
  preview();
})();

/* ---------- Marlene's notebook ---------- */
(() => {
  const nb = saved.notebook;
  const MOODS = { crisp: ["Bluebird Crisp", "bluebird"], mist: ["Glacier Mist", "storm"], midnight: ["Midnight Powder", "night"] };
  const IDEAS = ["Love the ski tracks!", "Love the trail sign maker", "Add more of my resorts", "Let's put a favourite family photo here", "The compass is a keeper", "The gondola is lovely", "More of Blaize's films", "Shine a light on more creators", "Let's change a few words"];

  function mood(key, withWeather) {
    if (!MOODS[key]) key = "crisp";
    nb.atmo = key;
    document.documentElement.dataset.atmo = key;
    if (withWeather) slope.setWeather(MOODS[key][1]);
    all('input[name="atmo"]').forEach((i) => { i.checked = i.value === key; });
  }
  $("moods").addEventListener("change", (e) => { mood(e.target.value, true); save(); });

  let fitTimer = 0;
  const headline = $("nb-headline");
  headline.value = nb.headline;
  headline.addEventListener("input", () => {
    nb.headline = headline.value; setHeadline(nb.headline); save();
    clearTimeout(fitTimer); fitTimer = setTimeout(() => slope.layout(true), 250);
  });
  $("nb-reset").addEventListener("click", () => { headline.value = nb.headline = ""; setHeadline(""); slope.layout(true); save(); });

  IDEAS.forEach((idea) => {
    const box = el("input", { type: "checkbox", value: idea });
    box.checked = nb.ideas.includes(idea);
    box.addEventListener("change", () => { nb.ideas = IDEAS.filter((i) => (i === idea ? box.checked : nb.ideas.includes(i))); save(); });
    $("ideas").append(el("label", {}, box, el("span", { text: idea })));
  });
  $("nb-notes").value = nb.notes;
  $("nb-notes").addEventListener("input", () => { nb.notes = $("nb-notes").value; save(); });

  function reply() {
    const p = passport.summary(), sign = studio.summary();
    const parts = ["Hi Cruise! Here's my Love of Powder notebook.", "Mood: " + MOODS[nb.atmo][0]];
    parts.push("Headline: " + (nb.headline.trim() || DEFAULT_HEADLINE + " (keep it)"));
    if (nb.ideas.length) parts.push("Yes to:\n" + nb.ideas.map((i) => "- " + i).join("\n"));
    if (p.stamped.length) parts.push(`Resorts I've stamped (${p.stamped.length}): ` + p.stamped.join(", "));
    if (p.mine.length) parts.push("Resorts I added:\n" + p.mine.map((c) => `- ${c.name} (${REGIONS[c.region] || REGIONS.other})${c.memory ? ": " + c.memory : ""}`).join("\n"));
    if (sign) parts.push("My trail sign: " + sign);
    if (nb.notes.trim()) parts.push("Notes: " + nb.notes.trim());
    return parts.join("\n\n");
  }
  $("nb-copy").addEventListener("click", async () => {
    const ok = await copyText(reply(), $("nb-out"));
    $("nb-note").textContent = ok ? "Copied. Paste it to Cruise in Messenger." : "Press and hold the text below, select all, then copy.";
  });

  mood(nb.atmo, true);
  setHeadline(nb.headline);
})();

/* ---------- First chair ---------- */
const ready = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('800 condensed 80px Saira'), new Promise((r) => setTimeout(r, 1800))]) : Promise.resolve();
slope.layout(true);
ready.catch(() => {}).then(() => { fitHeadline(); slope.layout(true); setTimeout(slope.openingRun, 350); });
})();
