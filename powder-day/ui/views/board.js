// 7.8 The noticeboard outside the lodge. Where to find Love of Powder, who gets the credit, and the rope.
import { h } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { pin, snowCap } from "../parts/things.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

export const linkList = (content) => h("ul.links-list", { role: "list" }, Object.values(content.LINKS).map((l) => h("li", null,
  h("a.link-strip", { href: l.url, target: "_blank", rel: "noopener noreferrer" },
    h("span.link-name.lop-sign", null, l.label), h("span.link-handle", null, l.handle), h("span.link-note", null, l.note), symbol("out"), h("span.lop-sr", null, "(opens in a new tab)")))));

export function boardPanel(ctx) {
  const { content } = ctx, view = { label: "The noticeboard" }, C = content.CREDIT;
  view.el = h("div.board", null,
    snowCap("board", { w: 900, depth: 17, sag: 12 }),
    h("header.panel-top", null, firstHeading("h2", "lop-title", "Noticeboard"), closeButton(() => view.close())),
    h("div.board-pins", null,
      h("section.bill.bill--credit", { "aria-labelledby": "bill-credit" }, pin(),
        h("h3.bill-head", { id: "bill-credit" }, C.headline),
        h("ol.bill-rules", null, C.rules.map((r) => h("li", null, r))),
        h("div.form-slip", null, h("p.lop-fine", null, "How a credit reads"), C.template.map((t) => h("p.form-line", null, t)))),
      h("section.bill.bill--links", { "aria-label": "Find us" }, pin(), linkList(content)),
      h("section.bill.bill--rope", { "aria-label": "Beyond the ropes" }, h("span.rope", { "aria-hidden": "true" }), symbol("gate"),
        h("p", null, content.BEYOND_THE_ROPES),
        h("button.lop-link.linkish", { type: "button", "aria-haspopup": "dialog", onclick: () => ctx.open("training") }, "Training and forecasts")),
      h("p.sign-off", null, content.SIGN_OFF)));
  return view;
}
