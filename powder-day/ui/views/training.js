// Real courses and real forecasts. The game points here and stops. Every word comes from shared/safety.js.
import { h } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { pin, snowCap } from "../parts/things.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

const row = (t) => h("li", null, h("a.train-link", { href: t.url, target: "_blank", rel: "noopener noreferrer" },
  h("b", null, t.name), h("span", null, [t.by, t.where].filter(Boolean).join(", ")), symbol("out"), h("span.lop-sr", null, "(opens in a new tab)")));

export function trainingPanel(ctx) {
  const { safety } = ctx, view = { label: "Where to learn" };
  const kinds = [["course", "Courses in the snow"], ["talk", "Talks"], ["read", "To read tonight"]];
  view.el = h("div.board.train", null,
    snowCap("training", { w: 900, depth: 17, sag: 12 }),
    h("header.panel-top", null, firstHeading("h2", "lop-title", "Where to learn"), closeButton(() => view.close())),
    h("p.train-say", null, safety.HONEST.game + " " + safety.HONEST.course),
    h("div.train-cols", null,
      h("div.bill", null, pin(), kinds.map(([k, name]) => { const list = safety.TRAINING.filter((t) => t.kind === k); return list.length ? h("section", null, h("h3.lop-small-title", null, name), h("ul", { role: "list" }, list.map(row))) : null; })),
      h("section.bill", null, pin(), h("h3.lop-small-title", null, "Today's forecasts"), h("ul", { role: "list" }, safety.FORECASTS.map(row)))));
  return view;
}
