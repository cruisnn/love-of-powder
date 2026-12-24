// 7.10 The window sill. Every trip, one shot glass. A line of them at home does for a trophy cabinet,
// so the words come first, the glasses stand in a row, and nothing here keeps score except the count.
import { h, draw, num, seeded } from "../parts/dom.js";
import { symbol, STAMPS } from "../parts/symbols.js";
import { inkStamp, stampSlots, tickStamp } from "../parts/things.js";
import { drawnGlass, drawnGhost, loadManifest } from "../parts/glass.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

// Night outside: stars, two lines of hills, a few lights on in the valley. Drawn once, never moves.
function night() {
  const r = seeded("sill night"), p = (n) => n.toFixed(1);
  let stars = "", lights = "";
  for (let i = 0; i < 150; i++) stars += `<circle cx="${p(r() * 1600)}" cy="${p(r() * r() * 520)}" r="${p(0.6 + r() * r() * 1.9)}" opacity="${p(0.35 + r() * 0.65)}"/>`;
  for (let i = 0; i < 60; i++) { const row = Math.floor(r() * 4); lights += `<circle cx="${p(600 + r() * (420 - row * 40) + row * 30)}" cy="${p(596 + row * 13 + r() * 5)}" r="${p(1 + r() * 1.300)}" opacity="${p(0.5 + r() * 0.5)}"/>`; }
  const hill = (y, amp, seed) => { const q = seeded(seed); let d = `M0 700V${y}`; for (let x = 0; x <= 1600; x += 80) d += `Q${x + 40} ${p(y - amp * q())} ${x + 80} ${p(y - amp * q() * 0.55)}`; return d + "V700z"; };
  return draw(`<svg class="sill-night" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="nightsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B1017"/><stop offset=".5" stop-color="#0D1E31"/><stop offset="1" stop-color="#1B3A58"/></linearGradient></defs>
    <path d="M0 0h1600v700H0z" fill="url(#nightsky)"/><g fill="#fff">${stars}</g>
    <path d="${hill(560, 90, "far hill")}" fill="#16304B"/><path d="${hill(650, 60, "near hill")}" fill="#0D1E31"/><g fill="#E2EEF7">${lights}</g></svg>`);
}
// Snow banked along the sill. The back strip is behind the glasses, the front strip covers their feet.
function bank(cls, seed, top, dip) {
  const r = seeded(seed); let d = `M0 60V${top}`;
  for (let x = 0; x < 1600; x += 100) d += `q50 ${(-dip * r()).toFixed(1)} 100 ${((r() - 0.5) * 3).toFixed(1)}`;
  return draw(`<svg class="${cls}" viewBox="0 0 1600 60" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="${d}V60z" fill="currentColor"/></svg>`);
}

export function sillPanel(ctx) {
  const { content, save } = ctx, T = content.TROPHY, off = [], view = { label: T.ask };
  const total = content.RESORTS.length, known = new Set(content.RESORTS.map((r) => r.id));
  const count = () => save.data.glasses.filter((id) => known.has(id)).length;
  const inRegion = (k) => content.RESORTS.filter((r) => r.region === k);
  let pics = null, chosen = null, lodge = null;

  // ---------- the swing tag that tells you about one glass ----------
  const tag = h("div.swing", { id: "swing" });
  const tell = (g) => {
    chosen = g;
    const home = g.id === "home", has = home ? save.gateUnlocked() : save.hasGlass(g.id);
    tag.replaceChildren(...[h("span.swing-hole", { "aria-hidden": "true" }),
      h("h3.swing-name", null, g.name),
      h("p.swing-where", null, g.where, g.high ? h("span.swing-high", null, h("b.lop-num", null, num(g.high)), " m at the top") : null),
      h("p.swing-note", null, g.note),
      home ? h("p.swing-state", null, save.stampCount() + " of 5 stamps") : h("p.swing-state", null, has ? "On your shelf." : T.empty),
      has ? inkStamp({ big: home ? "Gate" : "Skied", ring: "Love of Powder    Powder Day    ", seed: g.id, cls: "swing-ink" }) : null].filter(Boolean));
    for (const b of line.querySelectorAll(".glass")) b.classList.toggle("is-told", b.dataset.id === g.id);
  };

  // ---------- one glass ----------
  const art = (g) => {
    const full = h("span.glass-full"), ghost = h("span.glass-ghost"), el = h("span.glass-art", { "aria-hidden": "true" }, ghost, full);
    const fill = () => {
      const got = pics && pics.glasses[g.id];
      const pic = (src, drawn) => { const i = h("img", { src: ctx.glasses(src), alt: "", width: 360, height: 480, decoding: "async", draggable: "false" }); i.onerror = () => i.replaceWith(drawn()); return i; };
      full.replaceChildren(got && got.img ? pic(got.img, () => drawnGlass(g.id, g.name)) : drawnGlass(g.id, g.name));
      if (got && got.spill) el.style.setProperty("--spill", got.spill);      // the colour of the light it throws on the oak
      ghost.replaceChildren(pics && pics.ghost ? pic(pics.ghost, drawnGhost) : drawnGhost());
    };
    fill();
    return { el, fill };
  };
  const arts = [];
  const glass = (g) => {
    const a = art(g); arts.push(a);
    const home = g.id === "home", place = h("span.glass-tick", { "aria-hidden": "true" });
    const slots = home ? stampSlots(save) : null;
    const b = h("button.glass", { type: "button", "data-id": g.id, class: home ? "glass--home" : "", tabindex: "-1", "aria-describedby": "gd-" + g.id,
      onfocus: () => { if (chosen !== g) tell(g); },
      onpointerenter: (e) => { if (e.pointerType === "mouse" && chosen !== g) tell(g); },
      onclick: () => {
        rove(b);
        if (home) { tell(g); return; }
        const on = save.toggleGlass(g.id);
        b.classList.toggle("just", on);
        tell(g);
        ctx.say(g.name + (on ? " is on your shelf. " : " is off your shelf. ") + count() + " of " + total + ".");
      } },
      a.el,
      h("span.glass-label", null, h("span.glass-name", null, g.name), home ? slots.el : place));
    const about = h("span", { hidden: true, id: "gd-" + g.id }, [g.where, g.high ? num(g.high) + " metres at the top" : "", g.note, home ? save.stampCount() + " of 5 stamps: " + (STAMPS.filter(([i]) => save.hasStamp(i)).map((s) => s[1]).join(", ") || "none yet") : ""].filter(Boolean).map((x) => x.replace(/\.$/, "")).join(". ") + ".");
    const paint = () => {
      const has = home ? save.gateUnlocked() : save.hasGlass(g.id);
      b.classList.toggle("is-full", has);
      if (home) slots.paint(); else { b.setAttribute("aria-pressed", has); place.replaceChildren(has ? tickStamp() : ""); }
    };
    paint();
    return { li: h("li", null, b, about), b, g, paint };
  };

  // ---------- the line ----------
  const homeGlass = glass(T.home), groups = Object.entries(content.REGIONS).map(([k, name]) => ({ k, name, list: inRegion(k).map(glass) })).filter((g) => g.list.length);
  const every = [homeGlass, ...groups.flatMap((g) => g.list)];
  const tally = (k) => { const l = inRegion(k); return l.filter((r) => save.hasGlass(r.id)).length + " of " + l.length; };
  const line = h("div.line-scroll", { role: "toolbar", "aria-label": "Shot glasses. Left and right to move, Enter to tick one." },
    h("ul.line-group", { "aria-label": "This mountain" }, homeGlass.li),
    groups.map((g) => {
      g.count = h("span.lop-num", null, tally(g.k));
      return h("ul.line-group", { "aria-label": g.name, "data-region": g.k }, h("li.stake", { role: "presentation" }, h("span.stake-plate", null, h("span.lop-sign", null, g.name), g.count)), g.list.map((x) => x.li));
    }));

  // One stop for Tab, then the arrow keys walk along the shelf.
  const rove = (b) => { for (const x of every) x.b.tabIndex = x.b === b ? 0 : -1; };
  line.addEventListener("keydown", (e) => {
    const at = every.findIndex((x) => x.b === document.activeElement), step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (at < 0 || (!step && e.key !== "Home" && e.key !== "End")) return;
    e.preventDefault();
    const to = every[e.key === "Home" ? 0 : e.key === "End" ? every.length - 1 : Math.max(0, Math.min(every.length - 1, at + step))];
    rove(to.b); to.b.focus({ preventScroll: true });
    // Next door is a slide. Home and End are a long way off, so the shelf goes straight there and focus is never out of sight.
    goTo(where(to.b) - (line.clientWidth - to.b.offsetWidth) / 2, !step);
  });

  // How far along the shelf something stands, and a slide to it. If the browser drops the slide (it can, when the page
  // lays itself out again at the same moment), go straight there, so the glass you are on is never out of sight.
  const where = (e) => line.scrollLeft + e.getBoundingClientRect().left - line.getBoundingClientRect().left;
  let landing = 0;
  const goTo = (left, now) => {
    const from = line.scrollLeft;
    clearTimeout(landing);
    line.scrollTo({ left, behavior: now || ctx.calm() ? "auto" : "smooth" });
    landing = setTimeout(() => { if (line.scrollLeft === from) line.scrollTo({ left }); }, 350);
  };
  off.push(() => clearTimeout(landing));
  const along = (dir) => goTo(line.scrollLeft + dir * line.clientWidth * 0.8);
  const back = h("button.along.along--l", { type: "button", "aria-label": "Along the shelf, left", tabindex: "-1", onclick: () => along(-1) }, symbol("left"));
  const on = h("button.along.along--r", { type: "button", "aria-label": "Along the shelf, right", tabindex: "-1", onclick: () => along(1) }, symbol("right"));
  const regionBtns = groups.map((g) => { g.jump = h("span.lop-num", null, tally(g.k)); return h("button.region", { type: "button", onclick: () => { goTo(where(line.querySelector(`[data-region="${g.k}"] .stake`)) - (parseFloat(getComputedStyle(line).scrollPaddingLeft) || 16)); rove(g.list[0].b); } }, h("span", null, g.name), g.jump); });

  // ---------- the lodge behind the glass ----------
  // You stand outside, looking in. The glasses are on the oak sill just inside the pane, the room is a few metres beyond,
  // so as you walk along the window the room slides past more slowly than the glasses do. One upright of the window
  // frame stands at the start of each region and goes along with the shelf.
  const room = h("div.sill-room", { "aria-hidden": "true" }, h("span.sill-fire"));
  const bars = h("div.sill-bars", { "aria-hidden": "true" });
  const posts = () => {
    if (!lodge) return;
    bars.replaceChildren(...[...line.querySelectorAll(".stake")].map((st) => { const b = h("span.sill-bar"); b.style.left = (st.offsetLeft + st.offsetWidth / 2) + "px"; return b; }));
  };
  const pan = () => {
    if (!lodge) return;
    const far = Math.max(1, line.scrollWidth - line.clientWidth), spare = Math.max(0, room.offsetWidth - line.clientWidth);
    // Calm motion: the room stays put, a little left of the middle where the stove is, and only the shelf moves.
    const at = ctx.calm() ? 0.3 : Math.min(1, Math.max(0, line.scrollLeft / far));
    room.style.transform = `translate3d(${(-at * spare).toFixed(1)}px,0,0)`;
    bars.style.transform = `translate3d(${(-line.scrollLeft).toFixed(1)}px,0,0)`;
  };

  let queued = false;
  const ends = () => { queued = false; back.disabled = line.scrollLeft < 8; on.disabled = line.scrollLeft + line.clientWidth > line.scrollWidth - 8; pan(); };
  line.addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(ends); } }, { passive: true });
  const watch = new ResizeObserver(() => { posts(); ends(); }); watch.observe(line); off.push(() => watch.disconnect());

  // ---------- the count and the rest ----------
  const tallyBig = h("b.lop-num");
  const paint = () => {
    const n = count();
    tallyBig.textContent = n + " of " + total;
    for (const x of every) x.paint();
    for (const g of groups) { g.count.textContent = tally(g.k); g.jump.textContent = tally(g.k); }
  };
  off.push(save.on((d, what) => { if (what === "glasses" || what === "stamps" || what === "reset") { paint(); if (chosen) tell(chosen); } }));
  paint();
  rove(homeGlass.b);
  const shelf = h("div.shelf", null, room, bars, bank("bank bank--back", "bank a", 30, 34), line, bank("bank bank--front", "bank b", 34, 22), h("span.shelf-board", { "aria-hidden": "true" }));

  view.el = h("div.sill", null, night(),
    h("header.sill-words", null, firstHeading("h2", "lop-title", T.ask), h("div.sill-story", null, T.story.map((s) => h("p", null, s))), h("p.sill-invite", null, T.invite)),
    closeButton(() => view.close(), "Close", "close--dark"),
    h("div.sill-count", null, h("p", null, tallyBig, h("span", null, " on the sill"))),
    shelf, tag,
    h("div.regions", { role: "group", "aria-label": "Jump along the shelf" }, back, regionBtns, on));
  tell(chosen || homeGlass.g);

  // The lodge set first (glasses lit by the room, the oak board, the room itself). If it is not there, the cold set
  // on the snowy ledge, and if that is not there either, the drawn glasses. ?manifest=cold in the mock asks for the cold set.
  const show = (m) => {
    pics = m; arts.forEach((a) => a.fill());
    if (m.sill) { shelf.classList.add("has-pic"); shelf.style.setProperty("--sill-pic", `url("${ctx.glasses(m.sill)}")`); }
    if (!m.room) return;
    lodge = m;
    const [w, t] = Array.isArray(m.roomSize) && m.roomSize[1] > 0 ? m.roomSize : [2400, 1000];
    room.style.setProperty("--room-pic", `url("${ctx.glasses(m.room)}")`);
    room.style.setProperty("--room-ratio", (w / t).toFixed(4));
    view.el.classList.add("sill--lodge");
    posts(); pan();
  };
  const inFolder = (m, dir) => {
    for (const g of Object.values(m.glasses)) if (g && g.img) g.img = dir + g.img;
    for (const k of ["ghost", "sill", "room"]) if (m[k]) m[k] = dir + m[k];
    return m;
  };
  const flag = ctx.flags.manifest;
  if (flag !== "none") {
    const cold = () => loadManifest(ctx.glasses(flag === "broken" ? "nothing-here.json" : "manifest.json"));
    (flag ? cold() : loadManifest(ctx.glasses("lodge/manifest.json")).then((m) => (m ? inFolder(m, "lodge/") : cold()))).then((m) => {
      if (m && view.el.isConnected) show(m);
    });
  }
  view.destroy = () => off.forEach((f) => f());
  return view;
}
