// 7.9 The lodge. Eight films as a deck of posters. The one you pick is pinned to the wall, and the player
// is only created when somebody presses play. Until then there is a picture and a button.
import { h, num } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { pin, snowCap } from "../parts/things.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

const TONES = ["obsidian", "snow", "blue", "night", "frost", "obsidian", "snow", "blue"];
const spoken = (len) => { const p = len.split(":").map(Number); return p[0] + (p[0] === 1 ? " minute " : " minutes ") + (p[1] ? p[1] + " seconds" : ""); };

// YouTube answers a missing big picture with a tiny grey one, not an error, so both cases use the fallback.
function thumb(film, cls) {
  const img = h("img", { class: cls, alt: "", decoding: "async", referrerpolicy: "no-referrer", draggable: "false" });
  let tries = 0;
  const next = () => { tries++; if (tries === 1) img.src = film.thumbFallback; else { img.onload = img.onerror = null; img.remove(); } };
  img.onerror = next;
  img.onload = () => { if (img.naturalWidth <= 120) next(); };
  img.src = film.thumb;
  return img;
}

export function filmsPanel(ctx) {
  const { content } = ctx, view = { label: "The lodge: films" };
  const all = content.FILMS.map((f, i) => ({ ...f, tone: TONES[i % TONES.length] }));
  let kind = "all", now = all[0], list = all;

  // ---------- the pinned one ----------
  const screen = h("div.reel-screen"), bill = h("div.reel-bill");
  const reel = h("article.reel", null, pin("pin--l"), pin("pin--r"), screen, bill);
  const play = () => {
    const f = now;
    const frame = h("iframe", {
      src: f.embed, title: f.title + ". " + f.credit, allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true,
      referrerpolicy: "strict-origin-when-cross-origin"
    });
    screen.replaceChildren(frame);
    frame.focus();
  };
  const pinUp = (f, quiet) => {
    now = f;
    screen.replaceChildren(
      h("span.reel-blank", { "aria-hidden": "true" }, symbol("play")),
      thumb(f, "reel-img"),
      h("button.reel-play", { type: "button", "aria-label": "Play " + f.title + ", " + spoken(f.length), onclick: play }, h("span.reel-play-mark", null, symbol("play")), h("span.reel-play-word.lop-sign", null, "Play")));
    bill.replaceChildren(
      h("h3.reel-title", null, f.title),
      h("dl.reel-facts", null, h("div", null, h("dt", null, "Length"), h("dd.lop-num", null, f.length)), h("div", null, h("dt", null, "Where"), h("dd", null, f.where))),
      h("p.reel-credit", null, f.credit),
      h("a.lop-link.reel-out", { href: f.url, target: "_blank", rel: "noopener noreferrer" }, "Watch on YouTube", h("span.lop-sr", null, " (opens in a new tab)")));
    if (!quiet) { reel.classList.remove("is-new"); void reel.offsetWidth; reel.classList.add("is-new"); ctx.say(f.title + ". " + f.credit + ", " + f.where + "."); }
    for (const c of deck.children) { const on = c.dataset.film === f.id; c.classList.toggle("is-up", on); c.setAttribute("aria-pressed", on); }
  };

  // ---------- the deck ----------
  const deck = h("div.deck", { role: "group", "aria-label": "Pick a film" });
  const deal = () => {
    list = kind === "all" ? all : all.filter((f) => f.kind === kind);
    const mid = (list.length - 1) / 2;
    deck.style.setProperty("--n", list.length);
    deck.replaceChildren(...list.map((f, i) => h("button.poster", {
      type: "button", "data-film": f.id, class: "poster--" + f.tone, "aria-pressed": "false",
      style: `--o:${i - mid};--y:${((i - mid) * (i - mid)).toFixed(2)};--i:${i}`,
      "aria-label": f.title + ", " + spoken(f.length) + ", " + f.where + ". " + f.credit, onclick: () => { if (f !== now || screen.querySelector("iframe")) pinUp(f); }
    }, h("span.poster-pic", null, thumb(f, "")), h("span.poster-words", null, h("span.poster-title", null, f.title), h("span.poster-foot", null, h("span.lop-num", null, f.length), h("span", null, f.where.split(",")[0])), h("span.poster-credit", null, f.credit)))));
  };
  deck.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step && e.key !== "Home" && e.key !== "End") return;
    const cards = [...deck.children], at = cards.indexOf(document.activeElement);
    e.preventDefault();
    const to = cards[e.key === "Home" ? 0 : e.key === "End" ? cards.length - 1 : (at + step + cards.length) % cards.length];
    if (to) { to.focus(); to.scrollIntoView({ block: "nearest", inline: "center" }); }
  });

  // ---------- filters: index tabs along the top of the deck ----------
  const tabs = h("div.kinds", { role: "group", "aria-label": "Kind of film" }, Object.entries(content.FILM_KINDS).map(([k, name]) => {
    const n = k === "all" ? all.length : all.filter((f) => f.kind === k).length;
    return n ? h("button.kind", { type: "button", "data-kind": k, "aria-pressed": k === kind, onclick: () => {
      kind = k;
      for (const t of tabs.children) t.setAttribute("aria-pressed", t.dataset.kind === k);
      deal();
      if (!list.includes(now)) pinUp(list[0], true); else pinUp(now, true);
      ctx.say(name + ". " + n + (n === 1 ? " film." : " films."));
    } }, h("span", null, name), h("span.lop-num", null, num(n))) : null;
  }));

  deal();
  pinUp(now, true);
  view.el = h("div.lodge", null,
    h("header.panel-top", null, firstHeading("h2", "lop-title", "The lodge"), h("p.panel-note", null, all[0].credit), closeButton(() => view.close())),
    reel, h("div.deck-wrap", null, tabs, deck),
    ctx.flags.runthrough ? runThrough() : null);
  return view;
}

// 7.12 The filmmaker's own kit, training and planning. Off by default: nothing goes in here until he writes it.
// Turn it on with mountUI(..., { flags: { runthrough: true } }).
function runThrough() {
  return h("section.runthrough", { "aria-labelledby": "rt-head" }, snowCap("runthrough"),
    h("h3.lop-small-title", { id: "rt-head" }, "A run-through with Blaize Kelly"),
    h("ul", { role: "list" }, ["The kit", "The training", "Planning a day"].map((t) =>
      h("li.rt-slot", null, h("h4.lop-sign", null, t), h("p", null, "To come, in Blaize's own words.")))));
}
