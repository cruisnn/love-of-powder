// 7.9 The town square. Your rider stands in the snow behind this card. How you ride and what you wear are
// free, and none of it makes you faster. Nobody else is here yet: no chat, no accounts, nothing leaves the browser.
import { h, clock, num } from "../parts/dom.js";
import { closeButton, firstHeading } from "../parts/sheet.js";
import { runs } from "../parts/symbols.js";
import { punch } from "./settings.js";

let cards = 0;
export function squarePanel(ctx) {
  const { content, save } = ctx, K = content.KIT, W = K.words, id = "kit-" + (++cards);
  const me = () => save.data.rider;
  const view = { label: "Town square" };

  const ride = punch(W.ride, K.rides, me().ride, (v) => { save.rider("ride", v); paint(); });
  const stance = punch(W.stance, K.stances, me().stance, (v) => save.rider("stance", v), W.either);   // only a board has a leading foot

  // One row picks the part of the kit, one sheet of paint chips colours it.
  let part = K.parts[0][0];
  const partWord = ([, onSkis, onBoard]) => (onBoard && me().ride === "board" ? onBoard : onSkis);
  const parts = K.parts.map((p) => {
    const word = h("span", null, partWord(p));
    return { key: p[0], p, word, el: h("label.kit-part", null, h("input", { type: "radio", name: id + "-part", value: p[0], checked: p[0] === part, onchange: () => { part = p[0]; paint(); } }), word) };
  });
  const chips = K.colours.map(([key, name, hex]) => {
    const input = h("input", { type: "radio", name: id + "-colour", value: key, onchange: () => save.rider(part, key) });
    return { key, input, el: h("label.chip", null, input, h("span.chip-paint", { style: "--paint:" + hex, "aria-hidden": "true" }), h("span.chip-name", null, name)) };
  });
  const chipsFor = h("legend.lop-sr");
  function paint() {
    stance.hidden = me().ride !== "board";
    for (const x of parts) x.word.textContent = partWord(x.p);
    chipsFor.textContent = partWord(K.parts.find((p) => p[0] === part)) + " colour";
    for (const c of chips) c.input.checked = c.key === me()[part];
  }

  // What this browser remembers of your winter. Nobody else can see it.
  const R = runs(content), d = save.data, rows = [["Chair rides", num(d.rides)]];
  for (const key of Object.keys(R)) {
    const r = d.runs[key];
    if (r && r.count) rows.push([R[key].name, num(r.count) + (r.count === 1 ? " run" : " runs") + ", best " + clock(r.best)]);
  }
  rows.push(["Safety stamps", save.stampCount() + " of " + Object.keys(d.stamps).length]);
  rows.push(["Glasses on the sill", content.RESORTS.filter((x) => save.hasGlass(x.id)).length + " of " + content.RESORTS.length]);

  view.el = h("div.kitcard", null,
    h("header.kitcard-top", null, firstHeading("h2", "lop-small-title", "Town square"), closeButton(() => view.close())),
    h("p.kitcard-lead", null, W.same),
    ride, stance,
    h("div.kit", null,
      h("fieldset", null, h("legend", null, "Colours"), h("div.kit-parts", null, parts.map((x) => x.el))),
      h("fieldset", null, chipsFor, h("div.chips", null, chips.map((c) => c.el))),
      h("p.lop-fine.punch-note", null, W.free)),
    h("section.winter", { "aria-labelledby": id + "-winter" },
      h("h3", { id: id + "-winter" }, "Your winter"),
      h("dl", null, rows.map(([k, v]) => h("div", null, h("dt", null, k), h("dd.lop-num", null, v))))),
    h("p.lop-fine.kitcard-quiet", null, W.quiet));
  paint();
  return view;
}
