// 7.8 The village. One signpost, seven signs. The camera goes to the place, the panel opens when it gets there.
import { h } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { sign, post, arrowKeys } from "../parts/signs.js";

export function villageView(ctx) {
  const { game, content, save } = ctx, off = [];
  const glassLine = () => {
    const n = content.RESORTS.filter((r) => save.hasGlass(r.id)).length;
    return n ? n + " of " + content.RESORTS.length + " glasses" : "The shot glasses";
  };
  const sill = h("span", null, glassLine());

  const go = (place) => (e) => {
    for (const s of el.querySelectorAll(".sign")) s.classList.toggle("is-going", s === e.currentTarget);
    game.act("place", { place });
  };
  const signs = [
    sign({ id: "chair", name: "Chairlift", word: content.SIGNS_JA.lift, sub: "Up to the three signs", sym: "chair", tone: "blue", dir: "right", size: "sign--big", onclick: () => game.act("ride") }),
    sign({ id: "lodge", name: "Lodge", sub: "Films by Blaize Kelly", tone: "white", dir: "right", onclick: go("lodge") }),
    sign({ id: "shelf", name: "Window sill", sub: sill, tone: "white", dir: "left", onclick: go("shelf") }),
    sign({ id: "square", name: "Town square", sub: "Your rider and your colours", tone: "white", dir: "left", onclick: go("square") }),
    sign({ id: "story", name: "Story", sub: "How it started", tone: "white", dir: "right", onclick: go("story") }),
    // The side quest is a page of its own (powder-day/day/). Its Village button comes back here.
    sign({ id: "day", name: "Day on the mountain", sub: "One backcountry day, start to finish", tone: "white", dir: "left", attrs: { role: "link" }, onclick: () => { location.href = new URL("./day/", location.href).href; } }),
    sign({ id: "board", name: "Noticeboard", sub: "Links and who gets the credit", tone: "night", dir: "plate", attrs: { "aria-haspopup": "dialog" }, onclick: () => ctx.open("board") })
  ];
  const head = h("div.post-head", null,
    h("span.bolt.bolt--t", { "aria-hidden": "true" }), h("span.bolt.bolt--b", { "aria-hidden": "true" }),
    h("img", { src: ctx.asset("love-of-powder-lockup-light.svg"), alt: "Love of Powder", width: 1988, height: 361 }));
  const el = h("section", { "aria-label": "The village" },
    h("h1.lop-sr", { tabindex: "-1", "data-start": true }, "The village"),
    post("village", "Around the village", head, signs),
    h("button.tab.tab--settings", { type: "button", onclick: () => ctx.open("settings") }, symbol("dial"), h("span", null, "Settings")));

  off.push(arrowKeys(el, ".sign"));
  off.push(save.on((d, what) => { if (what === "glasses" || what === "reset") sill.textContent = glassLine(); }));
  return {
    el, leaves: 260,
    arrived: () => { for (const s of el.querySelectorAll(".is-going")) s.classList.remove("is-going"); },
    focus: () => el.querySelector("[data-start]").focus({ preventScroll: true }),
    destroy: () => off.forEach((f) => f())
  };
}
