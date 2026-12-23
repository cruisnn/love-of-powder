// The gate check: a ski patrol hut beside the gate, five hands-on stations and a paper stamp card.
//
//   const gate = mountGateCheck(root, { safety, content, save, reduced, onClose });
//   gate.close();
//
// Every safety line on screen is read from shared/safety.js at run time. Nothing here restates one.
// Views: door (the honest lines) -> card -> a station -> card -> back of the card (the ending).
// Escape goes back one level at a time. Optional: start: "door" | "card" | "back" | a station id.

import { h, ja, drawing, link, single } from "./parts.js";
import { stampSVG, STAMP_ORDER, STAMP_TURN } from "./stamps.js";
import { poster, cardGate, rubber, chevron } from "./art.js";
import { kit } from "./station-kit.js";
import { forecast } from "./station-forecast.js";
import { partner } from "./station-partner.js";
import { beacon } from "./station-beacon.js";
import { rules } from "./station-rules.js";

const PLAY = { kit, forecast, partner, beacon, rules };
const PLACE = { kit: "On the bench", forecast: "On the wall", partner: "By the door", beacon: "Out the back", rules: "At the rope" };

const css = new URL("./gate.css", import.meta.url).href;
if (typeof document !== "undefined" && ![...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => l.href === css)) {
  document.head.append(h("link", { rel: "stylesheet", href: css }));
}

export function mountGateCheck(root, { safety, content, save, reduced = false, onClose, start = "door" }) {
  const { HONEST, STATIONS, TRAINING, FORECASTS, SOURCES } = safety;
  const signs = (content && content.SIGNS_JA) || {};
  const opener = document.activeElement;
  let view = null, live = null, closed = false, endingSeen = false, fresh = null, route = null, timer = 0, lines = [];

  const room = h("div", { class: "hut-room" });
  const status = h("p", { class: "lop-sr", "aria-live": "polite", role: "status" });
  const hut = h("section", { class: "hut lop-on-dark", role: "dialog", "aria-modal": "true", "aria-label": "The gate check", tabindex: "-1", "data-motion": reduced ? "calm" : null }, room, status);

  // Lines said close together are read as one, so nothing gets cut off.
  const announce = (text) => {
    lines.push(text); clearTimeout(timer);
    timer = setTimeout(() => { status.textContent = ""; const all = lines.join(" "); lines = []; timer = setTimeout(() => { status.textContent = all; }, 30); }, 60);
  };

  const see = (el, block = "nearest") => el.scrollIntoView({ block, behavior: reduced ? "auto" : "smooth" });

  function put(name, ...kids) {
    if (live) { live.destroy?.(); live = null; }
    if (route) { route.disconnect(); route = null; }
    view = name; hut.dataset.view = name;
    room.replaceChildren(...kids);
    hut.scrollTop = 0;
  }

  /* ---------- the door ---------- */

  function door() {
    const title = h("h2", { class: "hut-door__title lop-headline", tabindex: "-1" }, "The gate check");
    put("door", h("div", { class: "hut-door hut-enamel lop-on-light" },
      drawing(poster(900, 330, { ja: signs.gate }) + poster(480, 600, { ja: signs.gate, reach: 1.45 }), "hut-door__art hut-art"),
      h("div", { class: "hut-door__words" },
        title, ja(signs.gate),
        h("figure", { class: "hut-quote" }, h("blockquote", { class: "lop-title" }, HONEST.never), h("figcaption", { class: "lop-label" }, link(SOURCES[HONEST.neverSource].url, SOURCES[HONEST.neverSource].name))),
        h("p", { class: "lop-body hut-strong" }, HONEST.game),
        h("p", { class: "lop-body" }, HONEST.made),
        h("p", { class: "lop-body" }, "There are five small jobs in the hut and an ink stamp for each. Five stamps unlock the gate in this game."),
        h("div", { class: "hut-row" },
          h("button", { type: "button", class: "lop-btn", onclick: () => card() }, "Go into the hut"),
          h("button", { type: "button", class: "lop-btn lop-btn--quiet", onclick: leave }, "Back to the signs")))));
    title.focus({ preventScroll: true });
  }

  /* ---------- the front of the card ---------- */

  function card({ focus } = {}) {
    const stamping = fresh; fresh = null;
    const count = save.stampCount(), open = save.gateUnlocked();
    const title = h("h2", { class: "hut-card__title lop-headline", tabindex: "-1" }, "Stamp card");
    const slots = STATIONS.map((s, i) => {
      const got = save.hasStamp(s.id), label = `${s.title}. ${PLACE[s.id]}. ${got ? "Stamped. Do it again if you like." : "No stamp yet."}`;
      return h("li", {}, h("button", { type: "button", class: "hut-slot", "data-id": s.id, "data-got": got, "aria-label": label, onclick: () => station(s.id) },
        h("span", { class: "hut-slot__ring" }, h("span", { class: "hut-slot__n lop-sign" }, String(i + 1)), got ? h("span", { class: "hut-slot__ink", style: `--turn:${STAMP_TURN[s.id]}deg`, html: stampSVG(s.id) }) : null),
        h("span", { class: "hut-slot__name lop-label" }, s.title), h("span", { class: "hut-slot__place lop-fine" }, PLACE[s.id])));
    });
    const track = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    track.setAttribute("class", "hut-route"); track.setAttribute("aria-hidden", "true");
    const grid = h("ol", { class: "hut-slots" }, slots, h("li", { class: "hut-end" }, drawing(cardGate(open), "hut-slot__ring"), h("span", { class: "hut-slot__name lop-label" }, "The gate"), h("span", { class: "hut-slot__place lop-fine" }, open ? "Unlocked" : "Locked")));
    const over = h("button", { type: "button", class: `lop-btn${open ? "" : " lop-btn--quiet"}`, onclick: () => back() }, "Turn the card over");
    put("card", h("div", { class: "hut-card lop-paper lop-on-light" },
      h("header", { class: "hut-card__cover lop-on-dark" }, drawing(poster(900, 400, { ja: signs.gate, at: 0.79, clear: true, sky: 90 }) + poster(480, 940, { ja: signs.gate }), "hut-card__art hut-art"),
        h("div", { class: "hut-card__head" }, title, h("p", { class: "hut-card__count lop-label lop-num" }, `${count} of ${STATIONS.length} stamps`))),
      h("div", { class: "hut-card__body" }, h("div", { class: "hut-card__map" }, track, grid),
        h("footer", { class: "hut-card__foot" }, h("p", { class: "lop-label" }, open ? HONEST.open : HONEST.game),
          h("div", { class: "hut-row" }, over, h("button", { type: "button", class: "lop-btn lop-btn--quiet", onclick: leave }, "Leave the hut"))))));

    route = new ResizeObserver(() => drawRoute(track, grid, open)); route.observe(grid);
    const landed = stamping && grid.querySelector(`[data-id="${stamping}"]`);
    if (landed) {
      const name = STATIONS.find((s) => s.id === stamping).title;
      const after = () => { if (open && view === "card") { over.focus({ preventScroll: true }); see(over); } };
      landed.focus({ preventScroll: true }); landed.scrollIntoView({ block: "center", behavior: "auto" });
      announce(`${name}: stamped. ${count} of ${STATIONS.length} stamps.${open ? " The gate in this game is unlocked. " + HONEST.open : ""}`);
      if (reduced) after(); else press(landed, after);
    } else {
      const from = focus && grid.querySelector(`[data-id="${focus}"]`);
      (from || title).focus({ preventScroll: true }); if (from) from.scrollIntoView({ block: "center", behavior: "auto" });
    }
  }

  // Two ski tracks from stamp to stamp, stopping at the foot of the gate, or running through it once it is unlocked. Drawn from where the slots really are.
  // At the end of a row they swing wide of the name, cross between the rows and come back in from the left.
  function drawRoute(track, grid, open) {
    const box = grid.getBoundingClientRect(); if (!box.width) return;
    const at = [...grid.children].map((li) => { const b = li.querySelector(".hut-slot__ring").getBoundingClientRect(), c = li.getBoundingClientRect(); return { x: b.x - box.x + b.width / 2, y: b.y - box.y + b.height / 2, r: b.width / 2, top: c.top - box.y, foot: c.bottom - box.y }; });
    let d = `M${at[0].x} ${at[0].y}`;
    for (let i = 1; i < at.length; i++) {
      const a = at[i - 1], b = at[i];
      if (i === at.length - 1) { const foot = b.y + b.r * 0.62; d += `C${a.x + a.r} ${a.y + a.r * 0.5} ${b.x - a.r * 0.9} ${foot} ${b.x - b.r * 0.1} ${foot}`; if (open) d += `C${b.x + b.r * 0.5} ${foot} ${b.x - b.r * 0.3} ${b.y + b.r * 0.4} ${b.x + b.r * 0.06} ${b.y + b.r * 0.3}`; continue; }
      if (Math.abs(b.y - a.y) < 8) { d += `C${a.x + a.r} ${a.y + a.r * 0.5} ${b.x - a.r} ${b.y - a.r * 0.5} ${b.x} ${b.y}`; continue; }
      const out = Math.min(a.x + a.r + 34, box.width + 4), back = Math.max(b.x - b.r - 34, -4), mid = (a.foot + b.top) / 2, k = Math.min(20, mid - a.y);
      d += `H${a.x + a.r * 0.8}Q${out} ${a.y} ${out} ${a.y + a.r * 0.7}V${mid - k}Q${out} ${mid} ${out - k} ${mid}H${back + k}Q${back} ${mid} ${back} ${mid + k}V${Math.max(mid + k, b.y - b.r * 0.7)}Q${back} ${b.y} ${b.x - b.r * 0.8} ${b.y}H${b.x}`;
    }
    track.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    track.innerHTML = `<g fill="none" stroke-linecap="round"><path d="${d}" stroke="var(--frost-line)" stroke-width="10"/><path d="${d}" stroke="var(--powder-white)" stroke-width="5"/></g>`;
  }
  // The rubber comes down, leans on the card and lifts off. The ink is there when it leaves.
  function press(slot, after) {
    const ring = slot.querySelector(".hut-slot__ring"), ink = slot.querySelector(".hut-slot__ink"), turn = STAMP_TURN[slot.dataset.id];
    const block = drawing(rubber(), "hut-rubber"); ring.append(block);
    const pose = (x, y, k, r, o, offset, easing) => ({ transform: `translate(${x}%, ${y}%) scale(${k}) rotate(${r}deg)`, opacity: o, offset, ...(easing && { easing }) });
    ink.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.46 }, { opacity: 1, offset: 0.47 }, { opacity: 1, offset: 1 }], { duration: 760 });
    slot.closest(".hut-card").animate([{ transform: "none", offset: 0 }, { transform: "none", offset: 0.42 }, { transform: "translateY(2px)", offset: 0.5 }, { transform: "none", offset: 1 }], { duration: 760 });
    const a = block.animate([pose(34, -62, 1.5, turn - 14, 0, 0, "cubic-bezier(.5,0,.9,.5)"), pose(12, -22, 1.22, turn - 5, 1, 0.24, "cubic-bezier(.6,0,1,.7)"), pose(0, 0, 1, turn, 1, 0.42), pose(0, 0, 0.97, turn, 1, 0.6, "cubic-bezier(.3,0,.2,1)"), pose(-26, -58, 1.42, turn + 10, 0, 1)], { duration: 760, fill: "forwards" });
    a.finished.then(() => { block.remove(); after(); }, () => {});
  }

  /* ---------- the back of the card ---------- */

  function back({ leaving = false } = {}) {
    const five = save.gateUnlocked(); if (five) endingSeen = true;
    const title = h("h2", { class: "hut-back__title lop-title", tabindex: "-1" }, five ? HONEST.done : HONEST.game);
    const KIND = { read: "Read", talk: "Talk", course: "Course" };
    let ids = 0; // two of the forecasts share a name, so each link is described by the line under it
    const row = (url, name, under) => { const a = link(url, name), id = `hut-by-${++ids}`; a.setAttribute("aria-describedby", id); return h("li", {}, a, h("span", { class: "lop-fine", id }, under)); };
    const list = (rows, kind) => h("ul", { class: "hut-list" }, rows.map((r) => row(r.url, r.name, (kind ? `${KIND[r.kind]}. ` : "") + [r.by, r.where].filter(Boolean).join(", "))));
    const out = (cls) => h("button", { type: "button", class: `lop-btn ${cls}`, onclick: leave }, "Leave the hut");
    put("back", h("div", { class: "hut-card hut-card--back lop-paper lop-on-light" },
      h("header", { class: "hut-back__head" }, title, h("p", { class: "lop-body" }, HONEST.course), five ? h("p", { class: "lop-body hut-strong" }, HONEST.open) : null, five ? h("div", { class: "hut-back__ink", html: STAMP_ORDER.map((id) => `<span style="--turn:${STAMP_TURN[id]}deg">${stampSVG(id)}</span>`).join("") }) : null,
        h("div", { class: "hut-row" }, out(""), h("button", { type: "button", class: "lop-btn lop-btn--quiet", onclick: () => card() }, "Turn the card back"))),
      h("section", { class: "hut-back__col" }, h("h3", { class: "lop-small-title" }, "Real training"), list(TRAINING, true), h("h3", { class: "lop-small-title" }, "Real forecasts"), list(FORECASTS)),
      h("section", { class: "hut-back__col" }, h("h3", { class: "lop-small-title" }, "Where this comes from"),
        h("ul", { class: "hut-list" }, Object.values(SOURCES).map((s) => row(s.url, s.name, s.by + (s.note === "[JP]" ? ", from the Japanese page" : ""))))),
      h("footer", { class: "hut-back__foot" }, out("lop-btn--quiet"))));
    title.focus({ preventScroll: true });
    if (leaving) announce("Before you go, the back of the card.");
  }

  /* ---------- a station ---------- */

  function station(id) {
    const s = STATIONS.find((x) => x.id === id), n = STATIONS.indexOf(s) + 1;
    const title = h("h2", { class: "hut-plate__title lop-small-title", tabindex: "-1" }, s.title);
    const work = h("div", { class: `hut-work hut-work--${id}` });
    const sayEl = h("p", { class: "hut-say lop-body", hidden: true });
    const had = save.hasStamp(id);
    let passed = false;
    const ctx = {
      station: s, safety, content, reduced, announce, see, sayEl, had,
      say(text) { sayEl.hidden = false; sayEl.textContent = text; if (!reduced) sayEl.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "cubic-bezier(.22,1,.36,1)" }); announce(text); if (sayEl.isConnected) see(sayEl); },
      hush() { sayEl.hidden = true; sayEl.textContent = ""; },
      pass() { if (passed) return; passed = true; if (save.stamp(id)) fresh = id; },
      // The last slip of a station: the line to leave with, and the way back to the card.
      finish(host, texts, { focus = true, extra } = {}) {
        ctx.pass();
        const key = `hut-end-${id}`;
        const btn = h("button", { type: "button", class: "lop-btn", "aria-describedby": key, onclick: single(() => card({ focus: id })) }, had ? "Back to the card" : "Stamp the card");
        const slip = h("div", { class: "hut-slip" }, h("div", { id: key }, extra || null, texts.map((t) => h("p", { class: "lop-body" }, t))), btn);
        host.append(slip); if (focus) btn.focus({ preventScroll: true }); else announce(texts.join(" ")); see(slip);
        return slip;
      }
    };
    put(id, h("div", { class: "hut-station" },
      h("header", { class: "hut-top" },
        h("button", { type: "button", class: "hut-return lop-label", onclick: () => card({ focus: id }) }, h("span", { html: chevron(), class: "hut-return__mark" }), "Card"),
        h("div", { class: "hut-plate lop-on-light" }, h("span", { class: "hut-plate__n lop-sign", "aria-hidden": "true" }, String(n)), title)),
      h("p", { class: "hut-ask lop-body" }, s.ask), work));
    title.focus({ preventScroll: true });
    live = PLAY[id](work, ctx) || null;
  }

  /* ---------- leaving, keys ---------- */

  // The honest ending comes before the door, the first time someone leaves with all five.
  function leave() {
    if (closed) return;
    if (save.gateUnlocked() && !endingSeen) { back({ leaving: true }); return; }
    const unlocked = save.gateUnlocked(); close(); onClose?.({ unlocked });
  }

  function close() {
    if (closed) return; closed = true;
    clearTimeout(timer); live?.destroy?.(); route?.disconnect(); hut.remove();
    if (opener && opener.isConnected && document.activeElement === document.body) opener.focus?.({ preventScroll: true });
  }

  hut.addEventListener("keydown", (e) => {
    e.stopPropagation(); // the mountain behind the hut listens for the same keys
    if (e.key === "Escape") { e.preventDefault(); if (view === "door" || view === "card") leave(); else if (view === "back") card(); else card({ focus: view }); }
    if (e.key === "Tab") {
      const all = [...hut.querySelectorAll('button, a[href], [tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent), first = all[0], last = all.at(-1), now = document.activeElement;
      if (e.shiftKey ? now === first || !all.includes(now) && !(now.compareDocumentPosition(first) & 2) : now === last) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    }
  });
  hut.addEventListener("keyup", (e) => e.stopPropagation());

  root.append(hut);
  if (start === "card") card(); else if (start === "back") back(); else if (PLAY[start]) station(start); else door();
  return { close };
}
