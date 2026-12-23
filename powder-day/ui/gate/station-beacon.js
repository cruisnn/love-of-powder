// Find the beacon. A square of practice snow behind the hut, seen from above, with a transceiver buried in it.
// The steps, their names and their lines are safety.SEARCH_STEPS. Distances below that are not in that file
// (how far the prop picks up a signal, how close a probe has to be) are game settings and are never shown as facts.
import { h, mmss, spoken } from "./parts.js";
import { arrowUp } from "./art.js";

const SIDE = 30;            // metres across the patch
const RANGE = 11;           // where the prop first picks up the signal
const DEPTH = 0.6;          // so the lowest reading is never zero
const HIT = 0.55;           // how close a probe has to land
const DIGS = 6;
const WALK = 6.2, SLOW = 1.9;             // metres a second
const STEP = 0.6, SMALL = 0.22;           // the least one key press moves you
const TALK = 2600;                        // the readout is spoken no more often than this while walking
let best = 0;                             // best time this visit. The save store has no place for it.

const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
const WAY = ["up", "up and right", "right", "down and right", "down", "down and left", "left", "up and left"];

export function beacon(host, ctx) {
  const { station, safety, reduced } = ctx, STEPS = safety.SEARCH_STEPS, NEAR = STEPS.find((s) => s.id === "fine").from;
  const cv = h("canvas", { "aria-hidden": "true" }), g = cv.getContext("2d");
  const page = host.closest(".hut-station");

  let phase = "ready", you, beaconAt, prints, holes, digs, low, best0, t0 = 0, took = 0;
  let raf = 0, last = 0, held = new Map(), owed = 0, going = [0, -1], goal = null, dragging = null, face = 0, stride = 0, cam = 0, size = 0, lastTalk = 0, lastSaid = "", rest = 0, tickClock = 0;

  /* ---------- what is on the page ---------- */

  const arrow = h("span", { class: "hut-dev__arrow", html: arrowUp() });
  const num = h("span", { class: "hut-dev__num lop-num" }), under = h("span", { class: "hut-dev__under lop-fine lop-num" });
  const device = h("div", { class: "hut-dev", role: "group", "aria-label": "Transceiver readout" }, h("div", { class: "hut-dev__screen" }, arrow, num, under), h("i", { class: "hut-dev__knob" }));
  const ticks = h("span"), clock = h("p", { class: "hut-clock lop-num" }, h("span", { class: "lop-sr" }, "Your time "), ticks);
  const rail = h("ol", { class: "hut-steps" }, STEPS.map((s) => h("li", { "data-step": s.id }, h("span", { class: "lop-label" }, s.name))));
  const nowName = h("h3", { class: "hut-now__name lop-small-title" }), nowLine = h("p", { class: "lop-body" });
  const now = h("div", { class: "hut-now" }, nowName, nowLine);
  const act = h("button", { type: "button", class: "lop-btn hut-act", onclick: () => action() }, "Mark the spot");
  const pad = h("div", { class: "hut-pad", role: "group", "aria-label": "Walk" }, [["ArrowUp", "Up"], ["ArrowLeft", "Left"], ["ArrowDown", "Down"], ["ArrowRight", "Right"]].map(([key, name]) => {
    const b = h("button", { type: "button", class: `hut-pad__${name.toLowerCase()}`, "aria-label": name, html: arrowUp() });
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); hold(name, KEYS[key]); });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(t, () => held.delete(name));
    b.addEventListener("click", (e) => { if (!e.detail) { hold(name, KEYS[key]); held.delete(name); } }); // Enter, or a screen reader's press
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    return b;
  }));
  const patch = h("div", { class: "hut-patch", role: "application", tabindex: "0", "aria-label": "Practice patch. Arrow keys walk. Enter does the button below." }, cv);
  const deck = h("div", { class: "hut-deck" }, device, pad, act);
  const side = h("div", { class: "hut-side" }, clock, now, rail, deck);
  const start = h("button", { type: "button", class: "lop-btn", onclick: () => begin() }, "Switch to search");
  const first = h("div", { class: "hut-slip hut-first" }, h("p", { class: "lop-body hut-strong" }, safety.SEARCH_FIRST), h("p", { class: "lop-body" }, station.points[0]), h("p", { class: "lop-body" }, station.points[1]),
    h("p", { class: "lop-fine" }, "Walk with the arrow keys, W A S D, the four arrow buttons, or by pressing on the snow. The clock counts up from the moment you switch to search."), start);
  let slip = null;

  /* ---------- a round ---------- */

  function bury() {
    you = { x: 15, y: 27.6 };
    do beaconAt = { x: 4 + Math.random() * 22, y: 4 + Math.random() * 12 }; while (Math.hypot(beaconAt.x - you.x, beaconAt.y - you.y) < RANGE + 2.5);
    prints = []; holes = []; digs = 0; low = Infinity; face = 0; cam = 0; goal = null; owed = 0; stride = 0; held.clear(); lastSaid = "";
  }

  function begin() {
    best0 = best; bury(); patch.inert = false; slip?.remove(); slip = null; first.remove(); page.classList.add("is-playing");
    host.replaceChildren(patch, side); measure();
    t0 = performance.now(); clock.hidden = false; clearInterval(tickClock); tickClock = setInterval(showClock, 250); showClock();
    enter("signal"); patch.focus({ preventScroll: true }); page.closest(".hut").scrollTop = 0; wake();
  }

  function enter(id, extra = "") {
    phase = id; const i = STEPS.findIndex((s) => s.id === id), s = STEPS[i];
    nowName.textContent = `${i + 1}. ${s.name}`; nowLine.textContent = s.line;
    [...rail.children].forEach((li, n) => { li.dataset.state = n < i ? "done" : n === i ? "now" : "next"; n === i ? li.setAttribute("aria-current", "step") : li.removeAttribute("aria-current"); });
    act.disabled = i < 2; act.textContent = { probe: "Probe here", shovel: "Dig" }[id] || "Mark the spot";
    if (id === "shovel") { held.clear(); owed = 0; goal = null; pad.inert = true; pad.classList.add("is-off"); } else { pad.inert = false; pad.classList.remove("is-off"); }
    lastTalk = performance.now(); lastSaid = "";
    ctx.announce(`${s.name}. ${s.line}${extra ? " " + extra : ""}`);
    if (!reduced) now.animate([{ opacity: 0.2, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(.22,1,.36,1)" });
    readout(); wake();
  }

  function action() {
    if (phase === "fine") { enter("probe"); return; }
    if (phase === "probe") {
      const hit = Math.hypot(you.x - beaconAt.x, you.y - beaconAt.y) <= HIT; holes.push({ x: you.x, y: you.y, hit });
      if (hit) enter("shovel"); else { const line = `Nothing there. ${STEPS[3].line}`; nowLine.textContent = line; ctx.announce(line); }
      wake(); return;
    }
    if (phase === "shovel") {
      digs++; wake();
      if (digs < DIGS) { act.textContent = `Dig, ${digs} of ${DIGS}`; if (digs === DIGS / 2) ctx.announce("Halfway down."); return; }
      finish();
    }
  }

  function finish() {
    phase = "found"; took = performance.now() - t0; clearInterval(tickClock); clock.hidden = true; act.disabled = true;
    const beat = !best0 || took < best0; if (beat) best = took;
    [...rail.children].forEach((li) => { li.dataset.state = "done"; li.removeAttribute("aria-current"); });
    const time = h("div", { class: "hut-time" }, h("p", { class: "hut-time__now lop-small-title lop-num" }, `Found in ${mmss(took)}`), h("p", { class: "lop-fine lop-num" }, best0 ? (beat ? `Your last best was ${mmss(best0)}.` : `Your best this visit is ${mmss(best0)}.`) : "That's your time to beat this visit."));
    deck.remove(); now.remove();
    slip = ctx.finish(side, [station.points[2]], { extra: time });
    slip.append(h("button", { type: "button", class: "lop-btn lop-btn--quiet", onclick: () => { side.append(now, rail, deck); begin(); } }, "Bury it again"));
    ctx.announce(`You found it in ${spoken(took)}. ${station.points[2]}`);
  }

  const showClock = () => { ticks.textContent = mmss(performance.now() - t0); };

  /* ---------- the readout ---------- */

  function readout() {
    const dx = beaconAt.x - you.x, dy = beaconAt.y - you.y, d = Math.hypot(dx, dy), r = Math.hypot(d, DEPTH), on = phase === "coarse", close = phase === "fine" || phase === "probe" || phase === "shovel";
    device.dataset.mode = on ? "arrow" : close ? "number" : "none";
    if (on) { const turn = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360; arrow.style.transform = `rotate(${turn.toFixed(0)}deg)`; num.textContent = r.toFixed(r < 10 ? 1 : 0); under.textContent = "metres"; return { r, way: WAY[Math.round(turn / 45) % 8] }; }
    if (close) { low = Math.min(low, r); num.textContent = r.toFixed(1); under.textContent = `Lowest ${low.toFixed(1)}`; return { r }; }
    num.textContent = "- -"; under.textContent = "No signal"; return { r };
  }

  // Spoken at most every couple of seconds while walking, and once when you stop.
  let heard = null;
  function talk(stopped) {
    if (!["signal", "coarse", "fine", "probe"].includes(phase)) return;
    const t = performance.now(); if (!stopped && t - lastTalk < TALK) return;
    const { r, way } = readout(); let say;
    if (phase === "signal") say = "No signal yet.";
    else if (phase === "coarse") say = `${r.toFixed(r < 10 ? 1 : 0)} metres, ${way}.`;
    else say = `${r.toFixed(1)}${heard === null || Math.abs(heard - r) < 0.05 ? "" : r < heard ? ", lower" : ", higher"}. Lowest ${low.toFixed(1)}.`;
    heard = r; if (say === lastSaid) return; lastSaid = say; lastTalk = t; ctx.announce(say);
  }

  /* ---------- walking ---------- */

  const playing = () => ["signal", "coarse", "fine", "probe"].includes(phase);
  const slow = () => phase === "fine" || phase === "probe";
  function hold(id, dir) { if (!playing()) return; if (!held.has(id)) owed = slow() ? SMALL : STEP; held.set(id, dir); going = dir; goal = null; wake(); }
  function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

  function frame(t) {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60; last = t;
    let dir = null;
    if (playing()) {
      if (held.size) { let x = 0, y = 0; for (const v of held.values()) { x += v[0]; y += v[1]; } if (x || y) dir = [x, y]; if (dir) going = dir; }
      else if (owed > 0) dir = going;
      const to = dragging || goal;
      if (!dir && to) { const x = to.x - you.x, y = to.y - you.y; if (Math.hypot(x, y) > (slow() ? 0.05 : 0.2)) dir = [x, y]; else goal = null; }
    }
    if (dir) {
      const len = Math.hypot(...dir), go = (slow() ? SLOW : WALK) * dt, to = dragging || goal, step = to && !held.size && !(owed > 0) ? Math.min(go, len) : go;
      const nx = Math.min(SIDE - 0.9, Math.max(0.9, you.x + dir[0] / len * step)), ny = Math.min(SIDE - 1.6, Math.max(0.9, you.y + dir[1] / len * step)), moved = Math.hypot(nx - you.x, ny - you.y);
      you.x = nx; you.y = ny; owed -= step; stride += moved;
      const want = Math.atan2(dir[0], -dir[1]); let turn = want - face; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); face += reduced ? turn : turn * Math.min(1, dt * 14);
      const p = prints.at(-1); if (!p || Math.hypot(p.x - you.x, p.y - you.y) > (slow() ? 0.42 : 0.62)) { prints.push({ x: you.x, y: you.y, a: want, s: prints.length % 2 ? 1 : -1 }); if (prints.length > 420) prints.shift(); }
      check(); readout(); talk(false); clearTimeout(rest); rest = setTimeout(() => talk(true), 420);
    }
    const near = phase === "fine" || phase === "probe" || phase === "shovel" || phase === "found" ? 1 : 0, gap = near - cam;
    if (gap) cam = reduced || Math.abs(gap) < 0.004 ? near : cam + gap * Math.min(1, dt * 6);
    draw();
    raf = dir || cam !== near ? requestAnimationFrame(frame) : 0; // still when nothing moves
  }

  function check() {
    const d = Math.hypot(beaconAt.x - you.x, beaconAt.y - you.y), r = Math.hypot(d, DEPTH);
    if (phase === "signal" && d <= RANGE) { const s = `${r.toFixed(0)} metres.`; enter("coarse", s); }
    else if (phase === "coarse" && r <= NEAR) { heard = null; low = Infinity; goal = null; enter("fine"); }
  }

  /* ---------- the picture ---------- */

  const seeded = (() => { let s = 90210; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const ripples = Array.from({ length: 130 }, () => ({ x: seeded() * SIDE, y: seeded() * SIDE, w: 0.7 + seeded() * 1.9, d: 0.1 + seeded() * 0.16, o: 0.25 + seeded() * 0.55 }));
  const hollows = Array.from({ length: 9 }, () => ({ x: seeded() * SIDE, y: seeded() * SIDE, w: 3 + seeded() * 5, k: 0.35 + seeded() * 0.3 }));
  const shadows = [[-1.5, 5, 15, 0.42, 7], [-1.5, 13.4, 11, 0.3, 11], [-1.5, 21, 17, 0.5, 5], [18, -1.5, 13, 0.36, 9]].map(([x, y, len, w, seed]) => ({ x, y, len, w, twigs: Array.from({ length: seed }, () => [0.3 + seeded() * 0.65, seeded() < 0.5 ? -1 : 1, 0.8 + seeded() * 1.7]) }));

  function measure() { const w = Math.round(patch.clientWidth); if (!w) return; const dpr = Math.min(2, window.devicePixelRatio || 1); if (w === size && cv.width === Math.round(w * dpr)) return; size = w; cv.width = cv.height = Math.round(w * dpr); wake(); }

  function draw() {
    if (!size) return;
    const px = cv.width, ease = cam * cam * (3 - 2 * cam), view = SIDE + (8.5 - SIDE) * ease, k = px / view;
    const mid = (v) => { const c = 15 + (v - 15) * ease, half = view / 2; return Math.min(SIDE - half, Math.max(half, c)) - half; };
    const ox = mid(you.x), oy = mid(you.y);
    g.setTransform(k, 0, 0, k, -ox * k, -oy * k);
    g.fillStyle = "#F3F7FB"; g.fillRect(0, 0, SIDE, SIDE);
    for (const q of hollows) { const f = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.w); f.addColorStop(0, `rgba(201,220,234,${q.k})`); f.addColorStop(1, "rgba(201,220,234,0)"); g.fillStyle = f; g.fillRect(q.x - q.w, q.y - q.w, q.w * 2, q.w * 2); }
    g.lineCap = "round"; g.strokeStyle = "#A9C4D8";
    for (const q of ripples) { g.globalAlpha = q.o * 0.6; g.lineWidth = 0.06; g.beginPath(); g.moveTo(q.x, q.y); g.quadraticCurveTo(q.x + q.w / 2, q.y + q.d * 2, q.x + q.w, q.y); g.stroke(); }
    // long birch shadows across the snow
    g.globalAlpha = 0.34; g.fillStyle = g.strokeStyle = "#8FB3CC";
    for (const s of shadows) { const dx = 0.86, dy = 0.51; g.beginPath(); g.moveTo(s.x - dy * s.w, s.y + dx * s.w); g.lineTo(s.x + dx * s.len, s.y + dy * s.len); g.lineTo(s.x + dy * s.w, s.y - dx * s.w); g.fill(); g.lineWidth = 0.1; g.beginPath(); for (const [t, side, l] of s.twigs) { const bx = s.x + dx * s.len * t, by = s.y + dy * s.len * t; g.moveTo(bx, by); g.lineTo(bx + (dx * 0.75 - dy * side * 0.7) * l, by + (dy * 0.75 + dx * side * 0.7) * l); } g.stroke(); }
    g.globalAlpha = 1;
    fence();
    for (const p of prints) { g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.translate(p.s * 0.2, 0); g.fillStyle = "rgba(143,179,204,.85)"; blob(0, 0, 0.13, 0.25); g.fillStyle = "rgba(71,91,112,.35)"; blob(0.02, 0.03, 0.08, 0.18); g.restore(); }
    for (const q of holes) if (!q.hit) { g.fillStyle = "#C9DCEA"; blob(q.x, q.y, 0.17, 0.15); g.fillStyle = "#12365A"; blob(q.x, q.y, 0.075, 0.065); }
    if (phase === "shovel" || phase === "found") pit();
    if (phase !== "shovel" && phase !== "found") searcher(you.x, you.y, 1.7 - 0.75 * ease);
    else searcher(beaconAt.x + (beaconAt.x > 25 ? -1.9 : 1.9), beaconAt.y + 0.7, 0.95, beaconAt.x > 25 ? 1.2 : -1.2);
  }

  const blob = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };

  function fence() {
    const e = 0.45; g.strokeStyle = "#475B70"; g.lineWidth = 0.1; g.beginPath(); g.moveTo(12, SIDE - e); g.lineTo(e, SIDE - e); g.lineTo(e, e); g.lineTo(SIDE - e, e); g.lineTo(SIDE - e, SIDE - e); g.lineTo(18, SIDE - e); g.stroke();
    const post = (x, y) => { g.fillStyle = "rgba(143,179,204,.7)"; blob(x + 0.3, y + 0.2, 0.42, 0.24); g.fillStyle = "#22364B"; blob(x, y, 0.27, 0.27); g.fillStyle = "#fff"; blob(x - 0.03, y - 0.04, 0.17, 0.17); };
    g.fillStyle = "#1496D4"; for (let i = 1.5; i < SIDE - 1; i += 1.5) if (i % 5) { flag(i, e, 1); flag(e, i, 0); flag(SIDE - e, i, 0); if (i < 11.5 || i > 18.5) flag(i, SIDE - e, 1); }
    for (let i = 0; i <= 6; i++) { const v = e + i * (SIDE - 2 * e) / 6; post(v, e); post(e, v); post(SIDE - e, v); if (i < 3 || i > 3) post(v, SIDE - e); }
    // the hut's back step, swept clear
    g.fillStyle = "#22364B"; g.fillRect(12.2, 28.9, 5.6, 1.2); g.strokeStyle = "#0D1E31"; g.lineWidth = 0.07; g.beginPath(); for (let i = 1; i < 6; i++) { g.moveTo(12.2 + i * 0.934, 28.9); g.lineTo(12.2 + i * 0.934, 30); } g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(11.7, 30); g.quadraticCurveTo(11.9, 28.7, 12.5, 28.8); g.lineTo(12.4, 30); g.moveTo(18.3, 30); g.quadraticCurveTo(18.1, 28.7, 17.5, 28.8); g.lineTo(17.6, 30); g.fill();
  }
  function flag(x, y, across) { g.beginPath(); if (across) { g.moveTo(x - 0.22, y); g.lineTo(x + 0.22, y); g.lineTo(x, y + 0.5); } else { g.moveTo(x, y - 0.22); g.lineTo(x, y + 0.22); g.lineTo(x + (x < 15 ? 0.5 : -0.5), y); } g.fill(); }

  function pit() {
    const t = digs / DIGS, { x, y } = beaconAt, a = 0.35 + t * 1.05;
    if (digs) { g.fillStyle = "#fff"; g.strokeStyle = "#A9C4D8"; g.lineWidth = 0.05; for (let i = 0; i < digs * 3; i++) { const q = i * 2.4, d = a + 0.35 + (i % 3) * 0.22, s = 0.2 + (i % 4) * 0.06; g.save(); g.translate(x + Math.cos(q) * d, y + Math.sin(q) * d * 0.9); g.rotate(q * 3); g.beginPath(); g.rect(-s / 2, -s / 2, s, s * 0.8); g.fill(); g.stroke(); g.restore(); }
      g.fillStyle = "#A9C4D8"; blob(x, y, a, a * 0.9); g.fillStyle = "#8FB3CC"; blob(x + 0.04, y + 0.06, a * 0.82, a * 0.72); g.fillStyle = "#5F86A3"; blob(x + 0.06, y + 0.1, a * 0.6, a * 0.5); }
    if (phase === "found") { g.save(); g.translate(x, y); g.rotate(0.3); g.fillStyle = "#0B1017"; g.beginPath(); g.roundRect(-0.36, -0.5, 0.72, 1, 0.12); g.fill(); g.fillStyle = "#E2EEF7"; g.fillRect(-0.24, -0.38, 0.48, 0.36); g.fillStyle = "#1496D4"; blob(0, 0.22, 0.15, 0.15); g.restore(); }
    else { const p = holes.at(-1); if (p) { g.strokeStyle = "rgba(71,91,112,.35)"; g.lineWidth = 0.1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + 1.5, p.y + 0.55); g.stroke(); g.strokeStyle = "#1496D4"; g.lineWidth = 0.11; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - 0.35, p.y - 2.3); g.stroke(); g.fillStyle = "#0D1E31"; blob(p.x - 0.35, p.y - 2.3, 0.11, 0.11); } }
  }

  function searcher(x, y, k, a = face) {
    const sw = Math.sin(stride * 3.4) * 0.14;
    g.save(); g.translate(x, y); g.fillStyle = "rgba(71,91,112,.28)"; blob(0.22 * k, 0.2 * k, 0.55 * k, 0.42 * k); g.rotate(a); g.scale(k, k);
    g.fillStyle = "#0B1017"; blob(-0.19, -0.05 + sw, 0.12, 0.23); blob(0.19, -0.05 - sw, 0.12, 0.23);
    g.strokeStyle = "#0F74A8"; g.lineWidth = 0.2; g.lineCap = "round"; g.beginPath(); g.moveTo(-0.42, 0.02); g.quadraticCurveTo(-0.42, -0.42, -0.1, -0.56); g.moveTo(0.42, 0.02); g.quadraticCurveTo(0.42, -0.42, 0.1, -0.56); g.stroke();
    g.fillStyle = "#1496D4"; g.beginPath(); g.ellipse(0, 0.04, 0.55, 0.27, 0, 0, 7); g.fill();
    g.fillStyle = "#475B70"; g.beginPath(); g.roundRect(-0.28, 0.1, 0.56, 0.3, 0.08); g.fill();
    g.fillStyle = "#0D1E31"; g.beginPath(); g.roundRect(-0.13, -0.82, 0.26, 0.34, 0.05); g.fill(); g.fillStyle = "#5CC8F2"; g.fillRect(-0.08, -0.77, 0.16, 0.13);
    g.fillStyle = "#0B1017"; blob(0, -0.1, 0.27, 0.27); g.fillStyle = "#fff"; blob(0, -0.03, 0.27, 0.26); g.fillStyle = "#C9DCEA"; g.fillRect(-0.03, -0.2, 0.06, 0.38);
    g.restore();
  }

  /* ---------- hands ---------- */

  const spot = (e) => { const b = cv.getBoundingClientRect(), ease = cam * cam * (3 - 2 * cam), view = SIDE + (8.5 - SIDE) * ease, half = view / 2, mid = (v) => Math.min(SIDE - half, Math.max(half, 15 + (v - 15) * ease)) - half; return { x: mid(you.x) + (e.clientX - b.x) / b.width * view, y: mid(you.y) + (e.clientY - b.y) / b.height * view }; };
  let downAt = 0;
  patch.addEventListener("pointerdown", (e) => { if (!playing() || e.button) return; e.preventDefault(); patch.focus({ preventScroll: true }); patch.setPointerCapture(e.pointerId); held.clear(); owed = 0; goal = null; dragging = spot(e); downAt = e.timeStamp; wake(); });
  patch.addEventListener("pointermove", (e) => { if (dragging) dragging = spot(e); });
  const up = (e) => { if (!dragging) return; if (e.type === "pointerup" && e.timeStamp - downAt < 260) goal = dragging; dragging = null; }; // a tap: walk there
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) patch.addEventListener(t, up);

  const keydown = (e) => {
    if (phase === "ready" || phase === "found" || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (KEYS[k]) { e.preventDefault(); if (!e.repeat) hold(k, KEYS[k]); }
    else if ((k === "Enter" || k === " ") && e.target === patch) { e.preventDefault(); if (!e.repeat && !act.disabled) action(); }
  };
  const keyup = (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; held.delete(k); };
  const drop = () => { held.clear(); dragging = null; };
  page.addEventListener("keydown", keydown); page.addEventListener("keyup", keyup); window.addEventListener("blur", drop);
  const watch = new ResizeObserver(measure); watch.observe(patch);

  bury(); readout(); host.append(patch, first); measure(); patch.inert = true;
  return { destroy() { cancelAnimationFrame(raf); raf = 1; clearInterval(tickClock); clearTimeout(rest); watch.disconnect(); window.removeEventListener("blur", drop); page.removeEventListener("keydown", keydown); page.removeEventListener("keyup", keyup); } };
}
