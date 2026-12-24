// "A day on the mountain": the page that runs the fourteen parts in beats.js.
//
// This file owns the frame every part plays inside: the backdrop, the clock, the strip of fourteen pips,
// the paper slip of words and buttons, the save, the hand-off to the hut, and the ending.
// What each part does is in beats.js. Every word is in words.js. See docs/DAY-API.md.
//
// Address levers:
//   ?beat=1..14 | end   open one part directly        ?day=clear | closing | knee   pick the kind of day
//   ?time=11:00|12:00   the turn-back time            ?extras=lens,flask,gloves     what went in the bag
//   ?end=rim | turn     which way the day went        ?stamps=0..5                  throwaway store with that many stamps
//   ?motion=calm        reduced motion                ?fresh                        ignore a saved day
//   ?words              every line with its source tag and whether it still matches its file

import * as safety from "../../shared/safety.js";
import * as content from "../../shared/content.js";
import { createSave, STAMP_IDS } from "../../shared/save.js";
import { mountGateCheck } from "../ui/gate/gate.js";
import { h, single, link } from "../ui/gate/parts.js";
import { chevron } from "../ui/gate/art.js";
import { words, audit, HELD } from "./words.js";
import { BEATS } from "./beats.js";

const KEY = "lop.powder-day.day.v1";
const KINDS = ["clear", "closing", "knee"];
const q = new URLSearchParams(location.search);
const T = (l) => (l && typeof l === "object" ? l.t : l);
const list = (v) => (Array.isArray(v) ? v : [v]).filter(Boolean);

const W = words(safety, content), U = W.ui;
const root = document.getElementById("day"), hutRoot = document.getElementById("hut");
const reduced = q.get("motion") === "calm" || matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduced) root.dataset.motion = "calm";

/* ---------- the two stores: the day here, the stamps in shared/save.js ---------- */

const box = new Map(), throwaway = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
const real = (() => { try { const s = window.localStorage; s.getItem(KEY); return s; } catch { return null; } })();
const store = q.has("stamps") || !real ? throwaway : real;
// The ride down runs the game in a frame, and the game writes to the same card. After a ride this page reads the card again,
// so that a stamp earned here later cannot write an old copy over the run the visitor just made.
let save = createSave(q.has("stamps") ? throwaway : undefined);
const reread = () => { if (!q.has("stamps")) save = createSave(); };
STAMP_IDS.slice(0, Math.min(5, Math.max(0, Number(q.get("stamps")) || 0))).forEach((id) => save.stamp(id));

const blank = (days = 0) => ({ v: 1, at: 0, kind: KINDS.includes(q.get("day")) ? q.get("day") : KINDS[Math.floor(Math.random() * KINDS.length)], picks: {}, days });
const read = () => { try { const d = JSON.parse(store.getItem(KEY)); return d && d.v === 1 && KINDS.includes(d.kind) && d.picks ? d : null; } catch { return null; } };
const write = () => { try { store.setItem(KEY, JSON.stringify(day)); } catch { /* a browser that will not store still plays */ } };
let day = (!q.has("fresh") && read()) || blank();

/* ---------- the frame ---------- */

const plates = [h("div", { class: "day-plate" }), h("div", { class: "day-plate" })];
const strip = h("ol", { class: "day-strip", "aria-hidden": "true" }, BEATS.map(() => h("li", {})));
const skip = h("button", { type: "button", class: "day-skip lop-label", onclick: single(() => skipBeat()) }, T(U.skip));
const clock = h("p", { class: "day-clock lop-num", "aria-hidden": "true" });
const title = h("h1", { class: "day-title lop-title", tabindex: "-1" });
const stage = h("div", { class: "day-stage" });
const said = h("div", { class: "day-said", "aria-live": "polite" });
const acts = h("div", { class: "day-acts" });
const slip = h("section", { class: "day-slip lop-paper lop-on-light" }, said, acts);
const status = h("p", { class: "lop-sr", role: "status", "aria-live": "polite" });
const flash = h("div", { class: "day-flash", "aria-hidden": "true" });

root.append(
  h("div", { class: "day-plates", "aria-hidden": "true" }, plates, h("div", { class: "day-shade" })),
  h("header", { class: "day-top" },
    h("a", { class: "day-out lop-label", href: "../" }, h("span", { class: "day-out__mark", html: chevron() }), T(U.out)), strip, skip),
  h("div", { class: "day-head" }, clock, title),
  stage, slip, status, flash
);

// Plates with a portrait cut, so a phone held upright keeps the subject in the frame.
const TALL = new Set(["car"]);
const upright = matchMedia("(orientation: portrait)");
const plateFile = (name) => (TALL.has(name) && upright.matches ? `${name}-tall` : name);

let plateName = "", plateOn = 0;
function plate(name, again = false) {
  if (!name || (name === plateName && !again)) return;
  plateName = name;
  const url = new URL(`./plates/${plateFile(name)}.webp`, import.meta.url).href, img = new Image();
  const swap = () => {
    if (plateName !== name) return;
    plateOn ^= 1;
    plates[plateOn].style.backgroundImage = `url("${url}")`;
    plates[plateOn].classList.add("is-on"); plates[plateOn ^ 1].classList.remove("is-on");
  };
  img.onload = swap; img.onerror = swap; img.src = url;
}
upright.addEventListener("change", () => { if (TALL.has(plateName)) plate(plateName, true); });
const plateUrl = (name) => new URL(`./plates/${plateFile(name)}.webp`, import.meta.url).href;

// The clock rolls from the last time to the next one.
let minutes = null, clockRaf = 0;
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`;
function setClock(text) {
  cancelAnimationFrame(clockRaf);
  if (!text) { clock.textContent = ""; minutes = null; return; }
  const [hh, mm] = text.split(":").map(Number), to = hh * 60 + mm, from = minutes;
  minutes = to;
  if (reduced || from === null || from === to) { clock.textContent = text; return; }
  const t0 = performance.now(), run = (now) => {
    const k = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - k, 3);
    clock.textContent = hhmm(Math.floor(from + (to - from) * e));
    if (k < 1) clockRaf = requestAnimationFrame(run); else clock.textContent = text;
  };
  clockRaf = requestAnimationFrame(run);
}

const line = (l) => h("p", { class: "day-line lop-body", "data-from": l && l.from }, T(l));
const keepFocus = () => { if (!document.activeElement || document.activeElement === document.body) (acts.querySelector("button:not([disabled])") || title).focus({ preventScroll: true }); };
function say(lines) { said.replaceChildren(...list(lines).map(line)); slip.scrollTop = 0; }
function add(lines) { const made = list(lines).map(line); said.append(...made); made[0]?.scrollIntoView({ block: "nearest" }); }
function setActs(items) {
  const was = [...acts.children].indexOf(document.activeElement);   // a button that redraws itself keeps the focus
  acts.replaceChildren(...list(items).map((a) => h("button", {
    type: "button", class: `lop-btn${a.quiet ? " lop-btn--quiet" : ""}`, disabled: a.disabled,
    onclick: a.fast ? () => a.run() : single(() => a.run())
  }, T(a.text), a.hint ? h("span", { class: "day-hint lop-fine" }, T(a.hint)) : null)));
  const same = was >= 0 && acts.children[was];
  if (same && !same.disabled) same.focus({ preventScroll: true }); else keepFocus();
}

/* ---------- running a part ---------- */

let cleanups = [], token = 0;
function clear() {
  token++;
  cleanups.splice(0).forEach((f) => { try { f(); } catch { /* a part's tidy-up never stops the next part */ } });
  stage.replaceChildren(); stage.className = "day-stage";
  root.classList.remove("day--inside", "day--dark", "day--hide", "day--long");
  root.style.removeProperty("--wake");
}

const of = (v) => (typeof v === "function" ? v(day) : v);
const paintStrip = (i) => [...strip.children].forEach((li, n) => { li.className = n < i ? "is-done" : n === i ? "is-now" : ""; });

function ctxFor(beat) {
  const mine = token, alive = () => mine === token;
  const later = (fn, ms) => { const id = setTimeout(() => { if (alive()) fn(); }, ms); cleanups.push(() => clearTimeout(id)); };
  const frame = (fn) => {
    let id = 0, last = performance.now();
    const tick = (now) => { if (!alive()) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; if (fn(dt, now) !== false) id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick); cleanups.push(() => cancelAnimationFrame(id));
  };
  const done = (lines, keep) => { if (lines) (keep ? add : say)(lines); setActs([{ text: U.on, run: next }]); };
  return {
    W: W[beat.id], all: W, U, T, h, stage, root, reduced, kind: day.kind, picks: day.picks, plateUrl,
    say, add, acts: setActs, done, later, frame, alive, plate,
    pick: (k, v) => { day.picks[k] = v; write(); },
    tell: (text) => { status.textContent = ""; setTimeout(() => { status.textContent = T(text); }, 40); },
    onLeave: (f) => cleanups.push(f),
    title: (l) => setTitle(day.at, l),
    clock: setClock,
    flash: () => { if (reduced) return; flash.classList.remove("is-on"); void flash.offsetWidth; flash.classList.add("is-on"); },
    hut: (start, after) => hut(start, (stampLine) => { if (alive()) after(stampLine); }),
    ride: (run, after) => { cleanups.push(ride(run, (r) => { if (alive()) after(r); })); },
    stamps: () => save.stampCount(), unlocked: () => save.gateUnlocked(), stampTotal: STAMP_IDS.length, mmss,
    rider: () => (save.rider("ride") === "board" ? "board" : "ski"),   // the rider made in the town square
    // Everything but the picture goes away until the next touch or key, or until the time runs out.
    hideUI: (ms, after) => {
      root.classList.add("day--hide");
      let over = false;
      const back = () => { if (over) return; over = true; root.classList.remove("day--hide"); removeEventListener("pointerdown", back, true); removeEventListener("keydown", back, true); if (alive()) after?.(); };
      setTimeout(() => { addEventListener("pointerdown", back, true); addEventListener("keydown", back, true); }, 350);
      later(back, ms); cleanups.push(back);
    }
  };
}

function setTitle(i, l) { title.replaceChildren(h("span", { class: "lop-sr" }, `Part ${i + 1} of ${BEATS.length}. `), T(l)); }

function open(i) {
  clear();
  day.at = i; write();
  if (i >= BEATS.length) return ending();
  const beat = BEATS[i];
  root.dataset.screen = "beat"; skip.hidden = false;
  paintStrip(i); setClock(of(beat.time)); setTitle(i, (beat.head ? beat.head(day, W) : W[beat.id]).title); plate(of(beat.plate));
  said.replaceChildren(); acts.replaceChildren();
  beat.run(ctxFor(beat));
  title.focus({ preventScroll: true });
}
const next = () => open(day.at + 1);
function skipBeat() { const beat = BEATS[day.at]; if (!beat) return; beat.skipped?.(day); write(); next(); }

function hut(start, after) {
  const had = save.hasStamp(start);
  root.inert = true; root.classList.add("day--away");
  mountGateCheck(hutRoot, {
    safety, content, save, reduced, start,
    onClose: () => {
      root.inert = false; root.classList.remove("day--away");
      const got = save.hasStamp(start);
      after(got && !had ? U.stampNew : got ? U.stampHad : U.stampNone);
    }
  });
}

/* ---------- the ride down: the real mountain, in a frame of its own ---------- */
// The game's page puts its engine on its own window. This page opens it straight on a run, waits for the engine,
// listens for the end of the run and takes the frame away again. Nothing in the game's files changes for it.
// after(result) gets { run, time, top, drop }, or null when the rider came back early. The return value tidies up.
const mmss = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
function ride(run, after) {
  const at = new URL("../", import.meta.url);
  at.search = new URLSearchParams({ phase: "run", run, j: day.kind === "closing" ? "3.62" : "2.6", nobar: "1", ...(store === throwaway ? { fresh: "1" } : {}) }).toString();
  const R = W[13], frame = h("iframe", { class: "day-ride__frame", title: T(U.rideName), src: at.href });
  const out = h("button", { type: "button", class: "day-ride__out lop-label", onclick: () => close(null) }, h("span", { class: "day-out__mark", html: chevron() }), T(U.rideOut));
  const card = h("div", { class: "day-ride__card lop-paper lop-on-light", hidden: true });
  // The game opens on its own title and loading ticket. A plain curtain holds the day's mood until the snow is under the skis.
  const curtain = h("div", { class: "day-ride__wait" }, h("p", { class: "lop-label" }, T(U.rideWait)), h("span", { class: "day-ride__bar", "aria-hidden": "true" }));
  const wrap = h("div", { class: "day-ride" }, frame, curtain, out, card);
  const lift = () => { if (curtain.isConnected) { curtain.classList.add("is-off"); setTimeout(() => curtain.remove(), 700); } };
  let over = false, engine = null, timer = 0, hooked = false, ticks = 0;
  const undo = [];
  const tidy = () => {
    if (over) return false;
    over = true; clearInterval(watch); clearTimeout(timer);
    undo.splice(0).forEach((f) => { try { f(); } catch { /* the frame may be gone already */ } });
    wrap.remove(); root.inert = false; root.classList.remove("day--away");
    reread();
    return true;
  };
  const close = (result) => { if (tidy()) after(result); };
  const finished = (r) => {
    const result = { run: r.run, time: r.time, top: r.top, drop: r.drop };
    const cell = (k, v) => [h("dt", { class: "lop-fine" }, T(k)), h("dd", { class: "lop-label lop-num" }, v)];
    const on = h("button", { type: "button", class: "lop-btn", onclick: () => close(result) }, T(U.on));
    card.replaceChildren(
      h("p", { class: "day-ride__head lop-small-title" }, `${T(R.stats.head)}. ${T(R.runs[r.run] || R.runs.groomed)}.`),
      h("dl", {}, [...cell(R.stats.time, mmss(r.time)), ...cell(R.stats.top, `${r.top} km/h`), ...cell(R.stats.drop, `${r.drop} m`)]), on);
    timer = setTimeout(() => { card.hidden = false; out.hidden = true; on.focus({ preventScroll: true }); status.textContent = `${T(R.stats.head)}. ${T(R.stats.time)} ${mmss(r.time)}.`; }, reduced ? 200 : 1400);
  };
  // The engine arrives a little after the page does. Once it is there: its own finish ticket stays out of the way, and this page hears the run end.
  const watch = setInterval(() => {
    let w = null;
    if (++ticks > 200) { clearInterval(watch); lift(); return; }   // 40 seconds: show whatever the frame has to say
    try { w = frame.contentWindow; engine = w && w.game; } catch { engine = null; }
    if (!engine || !engine.on) return;
    if (!hooked) {
      hooked = true;
      try { w.document.head.append(Object.assign(w.document.createElement("style"), { textContent: '.pd[data-phase="finish"] { display: none !important; }' })); } catch { /* the ticket shows for a moment, no harm */ }
      undo.push(engine.on("finish", finished));
      undo.push(engine.on("phase", ({ phase }) => { if (phase !== "run" && phase !== "finish" && phase !== "loading") close(null); }));
    }
    if (engine.state.phase !== "run") return;
    clearInterval(watch); lift();
    try { w.focus(); } catch { /* keys work after the first touch instead */ }
  }, 200);
  root.inert = true; root.classList.add("day--away");
  document.body.append(wrap);
  return tidy;
}

/* ---------- the cover and the ending ---------- */

function cover() {
  clear();
  root.dataset.screen = "cover"; skip.hidden = true; paintStrip(-1); setClock(""); plate("dawn");
  title.replaceChildren(T(U.name));
  say([U.sub, U.rule, U.minutes]);
  const begin = () => { day = blank(day.days); open(0); };
  setActs(day.at > 0 && day.at < BEATS.length ? [{ text: U.resume, run: () => open(day.at) }, { text: U.again, run: begin, quiet: true }] : [{ text: U.start, run: begin }]);
}

function ending() {
  const E = W.end, p = day.picks, rim = p.route === "rim";
  root.dataset.screen = "end"; root.classList.add("day--long"); skip.hidden = true; paintStrip(BEATS.length); setClock(""); plate("end");
  title.replaceChildren(T(E.title));
  if (!day.over) { day.over = true; day.days = (day.days || 0) + 1; write(); }

  const names = Object.fromEntries(W[4].items.map((it) => [it.id, T(it.name)]));
  const angle = W[13].angles.find((a) => a.id === p.angle);
  const diary = [
    [E.labels.kind, T(W.kinds[day.kind])],
    [E.labels.time, p.time],
    [E.labels.bag, (p.extras || []).map((id) => names[id]).join(", ") || T(E.labels.none)],
    [E.labels.shot, angle && T(angle.name)],
    [E.labels.ride, p.ride && `${T(W[13].runs[p.ride.run] || W[13].runs.groomed)}, ${mmss(p.ride.time)}${p.ride.on ? `, ${T(E.labels.on[p.ride.on] || E.labels.on.ski)}` : ""}`]
  ].filter(([, v]) => v);
  const n = save.stampCount();

  said.replaceChildren(
    line(rim ? E.rim : E.turn), line(E.same),
    h("h2", { class: "day-sub lop-label" }, T(E.diary)),
    h("dl", { class: "day-diary" }, diary.flatMap(([k, v]) => [h("dt", { class: "lop-fine" }, T(k)), h("dd", { class: "lop-label" }, v)])),
    h("p", { class: "day-line lop-body lop-num" }, `${n} of ${STAMP_IDS.length} ${T(E.stamps)}.${n < STAMP_IDS.length ? ` ${T(E.hut)}` : ""}`),
    h("div", { class: "day-honest" }, E.honest.map(line), line(E.never)),
    h("h2", { class: "day-sub lop-label" }, T(E.training)),
    h("ul", { class: "day-links" }, safety.TRAINING.map((t) => h("li", { class: "lop-fine" }, link(t.url, t.name), `${t.by}. ${t.where}.`)))
  );
  slip.scrollTop = 0;
  setActs([{ text: U.again, run: () => { day = blank(day.days); open(0); } }, { text: U.out, run: () => { location.href = "../"; }, quiet: true }]);
  title.focus({ preventScroll: true });
}

/* ---------- ?words: where every line came from ---------- */

function wordsView() {
  const rows = audit(W, safety, content), bad = rows.filter((r) => !r.ok);
  const count = (f) => rows.filter((r) => r.from === f).length;
  document.body.classList.add("day-words-page");
  root.replaceChildren(h("main", { class: "day-words lop-on-light" },
    h("h1", { class: "lop-title" }, "Every line, and where it came from"),
    h("p", { class: "lop-body" }, `${rows.length} lines. ${count("S")} read from shared/safety.js, ${count("C")} from shared/content.js, ${count("R")} from the research report, ${count("P")} placeholders.`),
    h("p", { class: `lop-body day-words__verdict${bad.length ? " is-bad" : ""}` }, bad.length ? `${bad.length} line${bad.length > 1 ? "s" : ""} no longer match their file.` : "Every S and C line matches its file word for word."),
    h("table", { class: "day-words__table" },
      h("thead", {}, h("tr", {}, ["Part", "From", "Line", "Matches"].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", {}, rows.map((r) => h("tr", { "data-from": r.from, class: r.ok ? "" : "is-bad" },
        h("td", { class: "lop-fine" }, r.path), h("td", { class: "lop-label" }, r.from + (r.n ? ` ${r.n}` : "")), h("td", {}, r.t), h("td", { class: "lop-fine" }, r.from === "S" || r.from === "C" ? (r.ok ? "yes" : "NO") : ""))))),
    h("h2", { class: "lop-small-title" }, "Held back, not shown anywhere"),
    h("ul", { class: "lop-body" }, HELD.map((x) => h("li", {}, `Part ${x.beat}. ${x.about} ${x.why}`)))
  ));
  window.dayAudit = { rows: rows.length, bad: bad.map((r) => r.path) };
}

/* ---------- start ---------- */

window.day = { get state() { return day; }, get save() { return save; }, open, W };
if (q.has("words")) wordsView();
else {
  const want = q.get("beat");
  if (want) {
    day = blank(day.days);
    if (q.get("time")) day.picks.time = q.get("time");
    if (q.get("extras")) day.picks.extras = q.get("extras").split(",").filter(Boolean).slice(0, 3);
    if (q.get("end")) day.picks.route = q.get("end") === "rim" ? "rim" : "turn";
    open(want === "end" ? BEATS.length : Math.min(BEATS.length, Math.max(1, Number(want) || 1)) - 1);
  } else cover();
}
