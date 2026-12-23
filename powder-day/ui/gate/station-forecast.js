// Read today's board. Yesterday's sheet is still pinned on top, today's level card has dropped off its hook,
// and there is a note about slopes. Each one is answered by reading what is on the board.
import { h, ja, drawing, picks, single } from "./parts.js";
import { roof, hill, HILL, item } from "./art.js";

export function forecast(host, ctx) {
  const { station, safety, content } = ctx, { points } = station, scale = safety.DANGER_SCALE;
  const today = scale[2], yesterday = scale[0]; // level 3 today, level 1 yesterday: both made up, and the board says so

  const chip = (d) => h("span", { class: "hut-chip lop-num", style: `background:${d.chip};color:${d.ink}` }, String(d.level));
  const level = (d) => h("div", { class: "hut-level" }, chip(d), h("span", { class: "lop-small-title" }, d.name));

  const hook = h("div", { class: "hut-hook" }, h("span", { class: "hut-hook__gap lop-fine" }, "Level card missing"));
  const sheetToday = h("article", { class: "hut-sheet", "aria-label": "Today's sheet" }, h("p", { class: "hut-sheet__day lop-sign" }, "Today"), hook, h("p", { class: "lop-body" }, today.advice), h("p", { class: "hut-sheet__note lop-body", hidden: true }, points[4]));
  const sheetOld = h("article", { class: "hut-sheet hut-sheet--old", "aria-label": "Yesterday's sheet" }, h("p", { class: "hut-sheet__day lop-sign" }, "Yesterday"), level(yesterday), h("p", { class: "lop-body" }, yesterday.advice), h("p", { class: "lop-body hut-strong" }, yesterday.ours));
  const pile = h("div", { class: "hut-pile" }, sheetOld);

  const rows = (pick) => scale.map((d) => {
    const body = [chip(d), h("span", { class: "hut-row5__words" }, h("span", { class: "lop-small-title" }, d.name), h("span", { class: "hut-row5__advice lop-fine" }, d.advice), h("span", { class: "hut-row5__ours lop-label" }, d.ours))];
    return h("li", { "data-level": d.level }, pick ? h("button", { type: "button", class: "hut-row5", onclick: () => pick(d) }, body) : h("div", { class: "hut-row5" }, body));
  });
  const list = h("ol", { class: "hut-scale" }, rows());
  const board = h("div", { class: "hut-board lop-on-light" }, drawing(roof(), "hut-board__roof"),
    h("div", { class: "hut-board__face" },
      h("p", { class: "hut-board__name lop-sign" }, "Avalanche information", ja(content.SIGNS_JA.avalancheInfo)),
      h("div", { class: "hut-board__left" }, pile, h("p", { class: "hut-made lop-fine" }, safety.HONEST.made), h("div", { class: "hut-found" }, drawing(item("map")), h("p", { class: "lop-fine" }, "Trail map"))),
      h("div", { class: "hut-sheet hut-sheet--scale" }, h("p", { class: "hut-sheet__day lop-sign" }, "The scale"), list)));
  const side = h("div", { class: "hut-side" });
  host.append(side, board);

  const step = (n, text, ...rest) => {
    const q = h("h3", { class: "hut-q lop-small-title", tabindex: "-1" }, text);
    side.replaceChildren(h("p", { class: "hut-count lop-label lop-num" }, `${n} of 3`), q, ...rest, ctx.sayEl);
    if (n > 1) { q.focus({ preventScroll: true }); ctx.see(side, "start"); }
  };
  const next = (label, go) => { const b = h("button", { type: "button", class: "lop-btn", onclick: single(() => { ctx.hush(); go(); }) }, label); side.append(b); b.focus({ preventScroll: true }); ctx.see(b); };

  // 1. Whose day is this?
  const boards = picks([
    { text: "Go by the sheet on top", run: () => ctx.say(points[0]) },
    { text: "Lift it and look underneath", run: () => {
      boards.remove(); ctx.say(points[0]);
      pile.replaceChildren(sheetToday, sheetOld); sheetOld.setAttribute("aria-hidden", "true"); sheetOld.inert = true;
      if (ctx.reduced) sheetOld.remove(); else sheetOld.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-18%) rotate(-7deg)", opacity: 1, offset: 0.45 }, { transform: "translate(-30%, 60%) rotate(-24deg)", opacity: 0 }], { duration: 620, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" }).finished.then(() => sheetOld.remove(), () => {});
      next("Read today's sheet", two);
    } }
  ]);
  step(1, "There's a sheet pinned to the board. What do you do?", boards);

  // 2. Put the level card back.
  function two() {
    list.replaceChildren(...rows((d) => {
      if (d !== today) { ctx.say(`That one reads: ${d.advice} Look at today's sheet again.`); return; }
      list.replaceChildren(...rows()); list.children[2].classList.add("is-today");
      hook.replaceChildren(level(today)); ctx.say(points[3]); next("Read the note", three);
    }));
    step(2, "Today's level card has fallen off. Which one on the scale matches the words on the sheet?");
  }

  // 3. Where on the hill?
  function three() {
    const note = sheetToday.querySelector(".hut-sheet__note"); note.hidden = false;
    const art = drawing(hill(), "hut-hill");
    let found = false;
    const zone = (key, text, ok) => ({ text, run: () => {
      if (found) return;
      if (!ok) { ctx.say(`Read the note again. ${points[4]}`); return; }
      found = true; names.remove(); art.classList.add("is-found"); ctx.say(points[4]); ctx.finish(side, [points[1]]);
    } });
    const zones = { top: zone("top", "The shoulder at the top", false), face: zone("face", "The steep face", true), flat: zone("flat", "The flat ground below", false) };
    const map = art.querySelector("svg"), NS = "http://www.w3.org/2000/svg";
    for (const [k, d] of Object.entries(HILL)) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); p.setAttribute("class", "hut-zone"); p.addEventListener("click", zones[k].run); map.append(p); } // the same three choices as the buttons, for a finger or a mouse
    const names = picks(Object.values(zones));
    step(3, "The note on today's sheet gives a slope angle. Where on this hill do most slabs start?", art, names);
  }
}
