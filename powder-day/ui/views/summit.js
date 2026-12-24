// 7.6 The top of the mountain. Three enamel signs on one birch post.
import { h, ja, num } from "../parts/dom.js";
import { symbol, runs } from "../parts/symbols.js";
import { stampSlots } from "../parts/things.js";
import { sign, post, arrowKeys } from "../parts/signs.js";

export function summitView(ctx, { from }) {
  const { game, content, safety, save } = ctx, s = game.state, R = runs(content), n = save.stampCount();
  const gate = ["locked", "open", "closed"].includes(s.gate) ? s.gate : "locked";
  const pick = (run) => () => game.act("choose", { run });
  const best = (id) => { const r = save.data.runs[id]; return r && r.score !== undefined ? "Your best score is " + r.score.toFixed(1) : r && r.count ? r.count + (r.count === 1 ? " run so far" : " runs so far") : id === "park" ? "Slopestyle: rails and three jumps" : "Always open"; };

  // The plate that hangs under the gate sign. Three states that differ in words, colour and shape, not colour alone.
  const status = {
    locked: () => h("span.status.status--locked", null, h("b.lop-sign", null, "Locked"), h("span.status-n", null, n + " of 5 stamps"), stampSlots(save).el),
    open: () => h("span.status.status--open", null, h("b.lop-sign", null, "Open"), h("span.status-n", null, safety.HONEST.open)),
    closed: () => h("span.status.status--closed", null, h("b.lop-sign", null, "Closed", ja(content.SIGNS_JA.closed)), h("span.status-n", null, safety.HONEST.closed))
  }[gate]();

  const gateSign = sign({
    id: "gate", name: R.gate.name, word: R.gate.ja, sym: "gate", tone: "night", dir: "plate", size: "sign--gate is-" + gate,
    sub: { locked: "Earn your stamps at the hut", open: "The deep birch run", closed: "Come back next ride" }[gate],
    attrs: gate === "closed" ? { "aria-disabled": "true" } : {},
    onclick: () => { if (gate === "locked") game.act("gate"); else if (gate === "open") game.act("choose", { run: "gate" }); else ctx.say(safety.HONEST.closed); }
  });
  const hung = h("div.gate-hung", null, gateSign, h("span.links", { "aria-hidden": "true" }), status);
  gateSign.setAttribute("aria-describedby", status.id = "gate-status");

  const head = h("div.post-head.post-head--summit", null,
    h("span.bolt.bolt--t", { "aria-hidden": "true" }), h("span.bolt.bolt--b", { "aria-hidden": "true" }),
    h("p.lop-sign", null, "Summit", ja(content.SIGNS_JA.summit)), h("p.lop-num", null, num(s.alt) + " m"));

  const el = h("section", { "aria-label": "The top of the mountain" },
    h("h1.lop-sr", { tabindex: "-1", "data-start": true }, "The top of the mountain. Three ways down."),
    post("summit", "Three ways down", head, [
      sign({ id: "groomed", name: R.groomed.name, word: R.groomed.ja, sub: best("groomed"), sym: "groomed", dir: "left", onclick: pick("groomed") }),
      sign({ id: "park", name: R.park.name, word: R.park.ja, sub: best("park"), sym: "park", dir: "right", onclick: pick("park") }),
      hung
    ]),
    h("div.corner", null,
      h("button.tab", { type: "button", onclick: () => game.act("home") }, symbol("down"), h("span", null, "Back to the village")),
      gate === "open" ? h("button.tab", { type: "button", onclick: () => game.act("gate") }, symbol("gate"), h("span", null, "Visit the hut")) : null),
    h("button.tab.tab--settings", { type: "button", onclick: () => ctx.open("settings") }, symbol("dial"), h("span", null, "Settings")));

  const off = arrowKeys(el, ".sign");
  const hello = { locked: "The gate is locked. " + n + " of 5 stamps.", open: "The gate is open. " + safety.HONEST.open, closed: "The gate is closed. " + safety.HONEST.closed }[gate];
  return {
    el, leaves: 260, hello: "The top of the mountain. " + hello,
    // Coming back from the hut, focus returns to the gate you left.
    focus: () => (from === "gate" ? gateSign : el.querySelector("[data-start]")).focus({ preventScroll: true }),
    destroy: off
  };
}
