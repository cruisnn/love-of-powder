// 7.7 The finish. What is left of your ticket, lying on the snow.
import { h, num, clock, clockWords, ja } from "../parts/dom.js";
import { symbol, runs } from "../parts/symbols.js";
import { torn, inkStamp } from "../parts/things.js";

export function finishView(ctx, { result }) {
  const { game, content, safety, save } = ctx;
  const el = h("section", { "aria-label": "Finished" });
  const again = h("button.lop-btn", { type: "button", onclick: () => game.act("ride") }, "Ride again");
  const home = h("button.lop-btn.lop-btn--quiet", { type: "button", onclick: () => game.act("home") }, "Back to the village");

  const paint = (r) => {
    const run = runs(content)[r.run] || runs(content).groomed, mine = save.data.runs[r.run];
    const mark = r.first ? ["First|run", "First time down"] : r.faster ? ["New|best", "Faster than last time"] : null;
    const cell = (label, value, unit) => h("div", null, h("dt", null, label), h("dd.lop-num", null, value, unit ? h("i", null, " " + unit) : null));
    const slip = r.run === "gate" ? h("aside.slip", { "aria-label": "About this run" },
      h("p.slip-lead", null, safety.HONEST.game),
      h("p.lop-body", null, safety.HONEST.course),
      h("button.lop-link.linkish", { type: "button", "aria-haspopup": "dialog", onclick: () => ctx.open("training") }, "Where to learn")) : null;
    el.replaceChildren(h("div.stubend", { class: slip ? "has-slip" : "" },
      h("div.stubend-paper", null,
        torn("finish-" + r.run),
        h("h1.stubend-run.lop-sign", { tabindex: "-1", "data-start": true }, symbol(run.sym), h("span", null, run.name), ja(run.ja)),
        mark ? inkStamp({ big: mark[0], ring: "Powder Day    Powder Day    ", seed: r.run, cls: "stubend-ink" }) : null,
        h("p.stubend-time.lop-num", null, h("span.lop-sr", null, "Time: " + clockWords(r.time)), h("span", { "aria-hidden": "true" }, clock(r.time))),
        mark ? h("p.stubend-mark", null, mark[1]) : mine && mine.best ? h("p.stubend-mark", null, "Your best is ", h("b.lop-num", null, clock(mine.best))) : null,
        h("dl.stubend-more", null, cell("Top speed", num(r.top), "km/h"), cell("Vertical drop", num(r.drop), "m"), r.jumps ? cell("Jumps", num(r.jumps)) : null),
        h("div.stubend-go", null, again, home)),
      slip));
    ctx.say(`Finished. ${run.name}, ${clockWords(r.time)}. Top speed ${num(r.top)} kilometres an hour. Vertical drop ${num(r.drop)} metres.` + (mark ? " " + mark[1] + "." : ""));
  };
  let want = false;
  const focus = () => { want = true; const t = el.querySelector("[data-start]"); if (t) t.focus({ preventScroll: true }); };
  if (result) paint(result);
  return { el, leaves: 240, result(r) { paint(r); if (want) focus(); }, focus };
}
