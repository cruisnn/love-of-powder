// The fourteen parts of "A day on the mountain". day.js runs them, words.js holds every word.
//
// A part is { id, time, plate, run(ctx), skipped?(day), head?(day, W) }.
//   time and plate may be a value or a function of the day.
//   run(ctx) builds what you touch on ctx.stage and puts words and buttons on the slip with ctx.say, ctx.add, ctx.acts, ctx.done.
//   skipped(day) fills in what the part would have chosen, so later parts still have what they need.
// Parts 3, 7, 8 and 9 hand over to the hut's own stations, so there is one standard for the safety lessons.

import { h } from "../ui/gate/parts.js";
import { svg, item, pack } from "../ui/gate/art.js";

// The brand colours, as the hut's drawings use them.
const N = "#0D1E31", O = "#0B1017", S = "#475B70", B = "#1496D4", F = "#E2EEF7", Wh = "#FFFFFF", I = "#12365A", L = "#C9DCEA", S2 = "#2F4358", L2 = "#A9C4D8", B2 = "#0F74A8";

const icon = (d) => svg(48, 48, `<g fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round">${d}</g>`, "day-icon");
const IC = {
  stove: '<path d="M13 20h22v18H13zM17 38v4M31 38v4M27 20V6h7"/><path d="M19 26h10v7H19z"/>',
  skins: '<path d="M7 10h34M15 10v27l3.500 5 3.500-5V10M26 10v27l3.500 5 3.500-5V10"/>',
  sleeper: '<path d="M5 36h38M5 36V24M43 36v-6q0-5-6-5H19v11"/><circle cx="12" cy="29" r="3.500"/><path d="M30 8h8l-8 9h8"/>',
  message: '<path d="M7 9h34v23H23l-9 8v-8H7z"/><path d="M15 20.500h18"/>',
  bag: '<path d="M9 18h30v22H9zM17 18v-6h14v6M9 27h30"/><path d="M21 27v4h6v-4"/>'
};

// Three things for the bag that the hut's bench does not have. Each is drawn in a 120 by 120 box, like the hut's.
const EXTRA = {
  lens: `<path d="M34 34h52v58q0 8-8 8H42q-8 0-8-8z" fill="${N}"/><path d="M30 48h60v14H30z" fill="${S}"/><path d="M36 72h48M36 82h48" stroke="${S2}" stroke-width="3"/><ellipse cx="60" cy="34" rx="26" ry="9" fill="${I}"/><ellipse cx="60" cy="34" rx="18" ry="5.500" fill="${B}"/><path d="M50 32q5-3 11-3" stroke="${Wh}" stroke-width="2.500" fill="none" stroke-linecap="round"/>`,
  tripod: `<g stroke="${N}" stroke-width="7" stroke-linecap="round"><path d="M60 34L30 106M60 34L90 106M60 34v68"/></g><path d="M41 78h38" stroke="${S}" stroke-width="4"/><rect x="46" y="14" width="28" height="18" rx="3" fill="${S}"/><rect x="54" y="8" width="12" height="8" rx="2" fill="${B}"/>`,
  battery: `<rect x="34" y="28" width="52" height="76" rx="6" fill="${N}"/><rect x="48" y="18" width="24" height="12" rx="2" fill="${S}"/><rect x="42" y="60" width="36" height="36" rx="3" fill="${B}"/><path d="M65 38l-12 18h8l-5 16 13-20h-8z" fill="${Wh}"/>`
};
const ITEM = {
  lens: svg(120, 120, EXTRA.lens), tripod: svg(120, 120, EXTRA.tripod), battery: svg(120, 120, EXTRA.battery),
  flask: item("thermos"), gloves: item("gloves"), onigiri: item("snack")
};

// The road-edge arrow that hangs over a snow country road: red and white bands, pointing down at the shoulder.
const RED = "#C4303F", PALE = "#E9EFF7";
const ARROW = `<path d="M24 0v12M40 0v12" stroke="${S2}" stroke-width="3"/>
  <path d="M20 10h24v86H20z" fill="${PALE}"/><path d="M20 10h24v17H20zM20 44h24v17H20zM20 78h24v18H20z" fill="${RED}"/>
  <path d="M2 96h60L32 146z" fill="${RED}"/><path d="M11.600 112h40.800l-9.600 16H21.200z" fill="${PALE}"/>
  <path d="M32 10h12v86h18L32 146z" fill="${N}" opacity="0.16"/>`;

const pips = (n) => h("ol", { class: "day-pips", "aria-hidden": "true" }, Array.from({ length: n }, () => h("li", {})));
const fill = (ol, n) => [...ol.children].forEach((li, i) => li.classList.toggle("is-on", i < n));
const has = (ctx, id) => (ctx.picks.extras || []).includes(id);

// Round buttons for small jobs. Each one is pressed once, says its line and stays pressed.
function hots(ctx, items, after) {
  const left = new Set(items.map((x) => x.id));
  ctx.stage.append(h("div", { class: "day-hots" }, items.map((x) => {
    const b = h("button", {
      type: "button", class: "day-hot", onclick: () => {
        if (!left.has(x.id)) return;
        left.delete(x.id); b.classList.add("is-done"); b.setAttribute("aria-disabled", "true");
        x.fx?.(); ctx.add(x.line);
        if (!left.size) after();
      }
    }, h("span", { class: "day-hot__ring", html: icon(x.icon) }), h("span", { class: "day-hot__name lop-label" }, ctx.T(x.label)));
    return b;
  })));
}

export const BEATS = [
  /* 1. The kettle: three small jobs in the dark. */
  {
    id: 1, time: "04:30", plate: "night",
    run(ctx) {
      const w = ctx.W; let woke = 0;
      ctx.root.classList.add("day--dark");
      const glow = h("div", { class: "day-glow", "aria-hidden": "true" });
      ctx.root.append(glow); ctx.onLeave(() => glow.remove());
      const wake = () => ctx.root.style.setProperty("--wake", String(++woke / 3));
      ctx.say([...w.intro, w.ask]);
      hots(ctx, [
        { id: "stove", icon: IC.stove, label: w.hot.stove, line: w.stove, fx: () => { glow.classList.add("is-lit"); wake(); } },
        { id: "skins", icon: IC.skins, label: w.hot.skins, line: w.skins, fx: wake },
        { id: "partner", icon: IC.sleeper, label: w.hot.partner, line: w.partner, fx: wake }
      ], () => ctx.done(w.done, true));
    }
  },

  /* 2. Last night's news: read the bulletin, pencil in a turn-back time. */
  {
    id: 2, time: "04:45", plate: "night",
    run(ctx) {
      const w = ctx.W, T = ctx.T;
      const pencil = h("p", { class: "day-pencil" });
      ctx.stage.append(h("div", { class: "day-paper lop-paper lop-on-light" },
        h("p", { class: "day-paper__head lop-sign" }, T(w.head)), h("p", { class: "lop-body" }, T(w.wind[ctx.kind])), h("p", { class: "lop-fine" }, T(w.made)), pencil));
      ctx.say([...w.intro, w.today, w.ask]);
      const choose = (time) => { ctx.pick("time", time); pencil.textContent = time; pencil.classList.add("is-on"); ctx.say([w.planB]); ctx.done(w.done, true); };
      const offer = (vague) => ctx.acts([...w.times.map((t) => ({ text: t, run: () => choose(t) })), vague && { text: w.vague, quiet: true, run: () => { ctx.add(w.vagueSay); offer(false); } }]);
      offer(true);
    },
    skipped: (d) => { d.picks.time ??= "11:00"; }
  },

  /* 3. Pack the bag: the hut's own bench. */
  {
    id: 3, time: "05:00", plate: "blue",
    run(ctx) {
      const w = ctx.W;
      ctx.stage.append(h("div", { class: "day-draw", html: pack() }));
      ctx.say(w.intro);
      ctx.acts([{ text: w.open, run: () => ctx.hut("kit", (stamp) => ctx.done([stamp, ...w.done])) }]);
    }
  },

  /* 4. The camera's share: three more things, and each one changes something later. */
  {
    id: 4, time: "05:10", plate: "blue",
    run(ctx) {
      const w = ctx.W, T = ctx.T, chosen = new Set(ctx.picks.extras || []);
      const ask = () => { ctx.say([...w.intro, w.ask]); ctx.acts([]); };
      const settle = () => { ctx.pick("extras", [...chosen]); if (chosen.size === 3) ctx.done(w.done); else ask(); };
      ctx.stage.append(h("div", { class: "day-items" }, w.items.map((it) => {
        const b = h("button", {
          type: "button", class: "day-item", "aria-pressed": String(chosen.has(it.id)), onclick: () => {
            if (chosen.has(it.id)) chosen.delete(it.id);
            else if (chosen.size >= 3) { ctx.done([w.full]); return; }
            else chosen.add(it.id);
            b.setAttribute("aria-pressed", String(chosen.has(it.id)));
            settle();
          }
        }, h("span", { class: "day-item__art", html: ITEM[it.id] }), h("span", { class: "day-item__name lop-label" }, T(it.name)), h("span", { class: "day-item__why lop-fine" }, T(it.why)), h("span", { class: "day-item__in lop-fine" }, T(w.isIn)));
        return b;
      })));
      settle();
    },
    skipped: (d) => { d.picks.extras ??= []; }
  },

  /* 5. Dig out the car: eight scoops, three drifts. */
  {
    id: 5, time: "05:30", plate: "car",
    run(ctx) {
      const w = ctx.W, T = ctx.T, zones = ["exhaust", "doors", "roof"], left = { exhaust: 2, doors: 3, roof: 3 }, ALL = 8;
      let told = false;
      const dots = pips(ALL), count = h("p", { class: "day-see lop-label" });
      ctx.stage.append(h("div", { class: "day-under" }, count, dots));
      const togo = () => zones.reduce((n, z) => n + left[z], 0);
      // A fan of thrown snow for each scoop.
      const puff = () => {
        if (ctx.reduced) return;
        const p = h("div", { class: "day-puff", "aria-hidden": "true" }, Array.from({ length: 11 }, (_, i) => {
          const s = h("span", {}); s.style.setProperty("--a", `${-158 + i * 13.6 + Math.random() * 9}deg`); s.style.setProperty("--d", `${3.5 + Math.random() * 5.5}rem`); s.style.setProperty("--s", `${0.5 + Math.random() * 0.9}`); return s;
        }));
        ctx.stage.append(p); ctx.later(() => p.remove(), 760);
      };
      const paint = () => {
        fill(dots, ALL - togo()); count.textContent = `${togo()} ${T(w.left)}`;
        if (!togo()) { ctx.done(w.done, true); return; }
        ctx.acts(zones.map((z) => ({ text: `${T(w.hot[z])}: ${left[z] ? `${left[z]} ${T(w.left)}` : T(w.clear)}`, run: () => dig(z), fast: true, quiet: true, disabled: !left[z] })));
      };
      const dig = (z) => {
        if (!left[z]) return;
        if (!told && z !== "exhaust" && left.exhaust) { told = true; ctx.add(w.first); }
        left[z]--; puff();
        paint();
      };
      ctx.say([...w.intro, w.ask]);
      paint();
    }
  },

  /* 6. A window of dawn: scrape the frost off the glass. */
  {
    id: 6, time: "05:50", plate: "dawn",
    run(ctx) {
      const w = ctx.W, GX = 24, GY = 14, cells = new Uint8Array(GX * GY);
      let cleared = 0, over = false, cw = 0, ch = 0, down = null;
      ctx.root.classList.add("day--inside");
      const cv = h("canvas", { class: "day-frost", "aria-hidden": "true" });
      const glass = h("div", { class: "day-glass" }, cv, h("div", { class: "day-dash", "aria-hidden": "true" }));
      glass.style.backgroundImage = `url("${ctx.plateUrl("dawn")}")`;
      ctx.stage.append(glass);
      const g = cv.getContext("2d");

      const frost = () => {
        const r = glass.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
        cw = cv.width = Math.max(2, Math.round(r.width * k)); ch = cv.height = Math.max(2, Math.round(r.height * k));
        g.globalCompositeOperation = "source-over";
        g.fillStyle = "rgb(233 242 249 / 0.97)"; g.fillRect(0, 0, cw, ch);
        for (let i = 0; i < 520; i++) {           // ice crystals: short feathered strokes
          const x = Math.random() * cw, y = Math.random() * ch, a = Math.random() * Math.PI, len = (0.01 + Math.random() * 0.035) * cw;
          g.strokeStyle = i % 3 ? "rgb(255 255 255 / 0.85)" : "rgb(169 196 216 / 0.5)"; g.lineWidth = 1 + Math.random() * 2;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
        }
        cells.fill(0); cleared = 0; over = false; cv.classList.remove("is-clear");
      };
      const wipe = (x0, y0, x1, y1, r) => {
        g.globalCompositeOperation = "destination-out"; g.strokeStyle = "#000"; g.lineWidth = r * 2; g.lineCap = "round";
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + 0.01, y1); g.stroke();
        const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r / 2)));
        for (let i = 0; i <= n; i++) {
          const x = x0 + (x1 - x0) * (i / n), y = y0 + (y1 - y0) * (i / n);
          const ax = Math.max(0, Math.floor(((x - r) / cw) * GX)), bx = Math.min(GX - 1, Math.floor(((x + r) / cw) * GX));
          const ay = Math.max(0, Math.floor(((y - r) / ch) * GY)), by = Math.min(GY - 1, Math.floor(((y + r) / ch) * GY));
          for (let cy = ay; cy <= by; cy++) for (let cx = ax; cx <= bx; cx++) if (!cells[cy * GX + cx]) { cells[cy * GX + cx] = 1; cleared++; }
        }
        if (!over && cleared / cells.length >= 0.6) { over = true; cv.classList.add("is-clear"); ctx.done(w.done); }
      };
      const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (cw / r.width), (e.clientY - r.top) * (ch / r.height)]; };
      cv.addEventListener("pointerdown", (e) => { if (over) return; cv.setPointerCapture?.(e.pointerId); down = at(e); wipe(...down, ...down, ch * 0.09); });
      cv.addEventListener("pointermove", (e) => { if (!down || over) return; const p = at(e); wipe(...down, ...p, ch * 0.09); down = p; });
      ["pointerup", "pointercancel"].forEach((n) => cv.addEventListener(n, () => { down = null; }));

      const offer = () => ctx.acts([
        { text: w.scrape, fast: true, run: () => { if (over) return; const y = ch * (0.12 + Math.random() * 0.76); wipe(cw * 0.04, y, cw * 0.96, y + ch * (Math.random() * 0.16 - 0.08), ch * 0.1); } },
        has(ctx, "flask") && { text: w.pour, quiet: true, run: () => { frost(); ctx.say([w.poured, w.why, w.ask]); offer(); } }
      ]);
      frost();
      ctx.say([...w.intro, w.ask]);
      offer();
    }
  },

  /* 7. The drive: roll on when you can see the arrow, then today's bulletin and the rope rules in the hut. */
  {
    id: 7, time: "06:10", plate: "road",
    run(ctx) {
      const w = ctx.W, T = ctx.T, NEED = 6;
      let seen = true, n = 0, arrived = false;
      // The road is the real frame behind everything. The blown snow is a white sheet over it, and each roll moves you up the road.
      const scene = h("div", { class: "day-road", "aria-hidden": "true" }), dots = pips(NEED), see = h("p", { class: "day-see lop-label" }, T(w.see));
      const view = ctx.root.querySelector(".day-plates");
      // The next arrow hangs over the road's edge, clear of the clock, and sits under the white sheet so a gust takes it away.
      const sign = h("div", { class: "day-arrow__in" }, h("span", { class: "day-arrow__arm" }), h("span", { class: "day-arrow__sign", html: svg(64, 150, ARROW) }));
      const arrow = h("div", { class: "day-arrow", "aria-hidden": "true" }, sign);
      view.after(scene); view.after(arrow); ctx.root.classList.add("day--driving");
      const under = (last) => {
        sign.classList.remove("is-new"); sign.classList.add("is-pass");
        if (!last) ctx.later(() => { sign.classList.remove("is-pass"); void sign.offsetWidth; sign.classList.add("is-new"); }, ctx.reduced ? 0 : 560);
      };
      ctx.onLeave(() => { scene.remove(); arrow.remove(); view.style.removeProperty("--roll"); ctx.root.classList.remove("day--driving"); });
      ctx.stage.append(h("div", { class: "day-under" }, see, dots));
      const gust = () => {
        if (arrived) return;
        seen = !seen; scene.classList.toggle("is-white", !seen); arrow.classList.toggle("is-lost", !seen); see.textContent = T(seen ? w.see : w.white); ctx.tell(seen ? w.see : w.white);
        ctx.later(gust, seen ? 2400 + Math.random() * 1800 : 1500 + Math.random() * 1300);
      };
      const car = () => {
        arrived = true; scene.remove(); arrow.remove(); view.style.removeProperty("--roll"); ctx.root.classList.remove("day--driving");
        ctx.stage.replaceChildren(); ctx.plate("square");
        ctx.say([w.bulletin]);
        ctx.acts([{ text: w.read, run: () => ctx.hut("forecast", (stamp) => {
          ctx.say([stamp, w.rope]);
          ctx.acts([{ text: w.rules, run: () => ctx.hut("rules", (stamp2) => ctx.done([stamp2, ...w.done])) }]);
        }) }]);
      };
      ctx.say([...w.intro, w.ask]);
      ctx.acts([{ text: w.roll, fast: true, run: () => {
        if (arrived) return;
        if (!seen) { ctx.say([w.wait]); return; }
        n++; fill(dots, n); view.style.setProperty("--roll", String(n)); under(n >= NEED);
        if (n >= NEED) ctx.later(car, ctx.reduced ? 100 : 650);
      } }]);
      ctx.later(gust, 2600);
    }
  },

  /* 8. Say it out loud: ask the quiet partner, then the hut's partner talk. */
  {
    id: 8, time: "07:00", plate: "square",
    run(ctx) {
      const w = ctx.W, knee = ctx.kind === "knee";
      const talk = () => ctx.acts([{ text: w.open, run: () => ctx.hut("partner", (stamp) => ctx.done([stamp, ...w.done])) }]);
      ctx.say([...w.intro, w.quiet]);
      ctx.acts([
        { text: w.askJ, run: () => { ctx.pick("asked", true); ctx.say(knee ? [w.knee, w.veto] : [w.fine]); talk(); } },
        { text: w.move, quiet: true, run: () => { ctx.pick("asked", false); ctx.say(knee ? [w.moveSay, w.knee, w.veto] : [w.intro[0]]); talk(); } }
      ]);
    }
  },

  /* 9. The check: the hut's transceiver search, to the hut's standard. */
  {
    id: 9, time: "07:15", plate: "square",
    run(ctx) {
      const w = ctx.W;
      ctx.say(w.intro);
      ctx.acts([{ text: w.open, run: () => ctx.hut("beacon", (stamp) => ctx.done([stamp, ...w.done])) }]);
    }
  },

  /* 10. The long climb: a pace you could talk at, across three stretches. */
  {
    id: 10, time: "07:30", plate: "climb1",
    run(ctx) {
      const w = ctx.W, T = ctx.T, PER = 5, views = ["climb1", "climb2", "climb3"], times = ["07:30", "08:50", "10:10"];
      let leg = 0, steps = 0, last = 0, quick = 0, steady = false, auto = 0, over = false;
      const name = h("p", { class: "day-breath__name lop-sign" }), dots = pips(PER), ring = h("div", { class: "day-breath__ring" });
      const breath = h("div", { class: "day-breath" }, ring, name, dots);
      ctx.stage.append(breath);
      const show = () => {
        name.textContent = T(w.names[leg]); fill(dots, steps); ctx.plate(views[leg]); ctx.clock(times[leg]);
        ctx.say([...(leg === 0 ? [...w.intro, w.ask] : []), ...w.looks[leg], leg === 1 && w.gloves[has(ctx, "gloves") ? "yes" : "no"]]);
      };
      const step = (byHand) => {
        if (over) return;
        const now = performance.now();
        if (byHand && last && now - last < 1100) {
          if (++quick === 3 && !ctx.picks.damp) { ctx.pick("damp", true); ctx.add(w.fast); }
          breath.classList.remove("is-rush"); void breath.offsetWidth; breath.classList.add("is-rush");
          return;
        }
        last = now; steps++;
        ring.classList.remove("is-step"); void ring.offsetWidth; ring.classList.add("is-step");
        if (steps < PER) { fill(dots, steps); return; }
        steps = 0; leg++;
        if (leg >= views.length) { over = true; fill(dots, PER); ctx.clock("11:10"); ctx.done(w.done); return; }
        show();
      };
      const offer = () => ctx.acts([
        { text: w.step, fast: true, run: () => step(true) },
        { text: steady ? w.steadyOn : w.steady, fast: true, quiet: true, run: () => { steady = !steady; const mine = ++auto; const go = () => { if (!steady || mine !== auto || over) return; step(false); ctx.later(go, 2300); }; if (steady) ctx.later(go, 600); offer(); } }
      ]);
      show(); offer();
    }
  },

  /* 11. The powder line: up, or home. Three things decide what is on offer, and neither answer is the better day. */
  {
    id: 11, time: "11:20", plate: (d) => (d.kind === "closing" ? "cloud" : "line"),
    run(ctx) {
      const w = ctx.W, T = ctx.T, time = ctx.picks.time || "11:00";
      const late = w.now >= time, cloud = ctx.kind === "closing", knee = ctx.kind === "knee";
      const fact = (k, v, off) => h("div", { class: `day-fact${off ? " is-off" : ""}` }, h("p", { class: "day-fact__k lop-fine" }, T(k)), h("p", { class: "day-fact__v lop-label" }, v));
      ctx.stage.append(h("div", { class: "day-facts" },
        fact(w.clock, `${w.now}, ${T(late ? w.late : w.early)} (${time})`, late), fact(w.sky, T(cloud ? w.skyClosing : w.skyClear), cloud), fact(w.partner, T(knee ? w.jKnee : w.jFine), knee)));
      const home = () => { ctx.pick("route", "turn"); ctx.done(w.goHome); };
      ctx.say([...w.intro, w.ask]);
      ctx.acts([
        { text: w.up, run: () => {
          const no = cloud ? [w.noCloud] : knee ? w.noKnee : late ? [w.noLate] : null;
          if (no) { ctx.say(no); ctx.acts([{ text: w.home, run: home }]); } else { ctx.pick("route", "rim"); ctx.done(w.goUp); }
        } },
        { text: w.home, run: home }
      ]);
    },
    skipped: (d) => { d.picks.route ??= "turn"; }
  },

  /* 12. The rim or the turn: stop, drink something, look. */
  {
    id: 12, head: (d, W) => W[12][d.picks.route === "rim" ? "rim" : "turn"],
    time: (d) => (d.picks.route === "rim" ? "12:30" : "11:40"),
    plate: (d) => (d.picks.route === "rim" ? "rim" : d.kind === "closing" ? "cloud" : "line"),
    run(ctx) {
      const w = ctx.W, v = w[ctx.picks.route === "rim" ? "rim" : "turn"];
      const hint = h("p", { class: "day-back lop-fine", "aria-hidden": "true" }, ctx.T(w.back));
      ctx.root.append(hint); ctx.onLeave(() => hint.remove());
      ctx.say([...v.intro, w.tea[has(ctx, "flask") ? "yes" : "no"], ctx.picks.damp && w.damp]);
      ctx.acts([{ text: w.look, run: () => { ctx.tell(w.back); ctx.hideUI(8000, () => ctx.done(w.done)); } }]);
    }
  },

  /* 13. The way down: film your partner from the angle you choose, put both names on it, then ride it yourself. */
  {
    id: 13, time: (d) => (d.picks.route === "rim" ? "13:10" : "11:55"), plate: "wide",
    run(ctx) {
      const w = ctx.W, T = ctx.T, lens = has(ctx, "lens");
      let angle = "wide";
      const finder = h("div", { class: "day-finder", "aria-hidden": "true" }, [1, 2, 3, 4].map((i) => h("span", { class: `day-finder__c c${i}` })), h("span", { class: "day-finder__dot" }));
      const seg = h("div", { class: "day-seg", role: "group", "aria-label": T(w.ask) }, w.angles.map((a) => {
        const locked = a.needs && !lens;
        const b = h("button", {
          type: "button", class: "day-seg__b lop-label", "aria-pressed": String(a.id === angle), "aria-disabled": locked ? "true" : null, onclick: () => {
            if (locked) { ctx.tell(a.locked); return; }
            angle = a.id; ctx.plate(a.id);
            [...seg.children].forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
          }
        }, T(a.name), locked ? h("span", { class: "day-seg__why lop-fine" }, T(a.locked)) : null);
        return b;
      }));
      ctx.stage.append(finder, seg);
      ctx.say([...w.intro, w.ask]);
      ctx.acts([{ text: w.shutter, run: () => {
        ctx.flash(); ctx.pick("angle", angle);
        const who = [w.credit.rider, w.credit.filmed, w.credit.where];
        ctx.stage.replaceChildren(h("div", { class: "day-credit lop-paper lop-on-light" },
          h("p", { class: "day-credit__head lop-small-title" }, T(w.headline)),
          h("dl", {}, w.template.flatMap((line, i) => { const [k, rest] = T(line).split(": "); return rest ? [h("dt", { class: "lop-fine" }, k), h("dd", { class: "lop-label" }, T(who[i]))] : h("dd", { class: "day-credit__last lop-fine" }, k); }))));
        // Then it is your turn, on the real mountain. A full card opens the deep snow, the same rule as the gate.
        const full = ctx.unlocked(), run = full ? "gate" : "groomed";
        const on = ctx.rider();   // skis or a board, as set up in the town square
        ctx.say([`${T(w.got)} ${T(w.swap)}`, full ? w.rideFull : `${ctx.stamps()} of ${ctx.stampTotal} ${T(w.stamps)}. ${T(w.ridePart)}`, w.on[on]]);
        ctx.acts([
          { text: w.drop, run: () => ctx.ride(run, (r) => {
            if (r) ctx.pick("ride", { ...r, on });
            ctx.say(r ? [w.rode, `${T(w.runs[r.run] || w.runs.groomed)}. ${T(w.stats.time)} ${ctx.mmss(r.time)}, ${T(w.stats.top).toLowerCase()} ${r.top} km/h.`] : [w.rideCut]);
            ctx.done(w.done, true);
          }) },
          { text: w.noRide, quiet: true, run: () => ctx.done(w.done, true) }
        ]);
      } }]);
    }
  },

  /* 14. Home: three last jobs. */
  {
    id: 14, time: "16:30", plate: "dusk",
    run(ctx) {
      const w = ctx.W;
      ctx.say(w.intro);
      hots(ctx, [
        { id: "message", icon: IC.message, label: w.hot.message, line: w.message },
        { id: "skins", icon: IC.skins, label: w.hot.skins, line: w.skins },
        { id: "camera", icon: IC.bag, label: w.hot.camera, line: w.camera }
      ], () => ctx.done(w.done, true));
    }
  }
];
