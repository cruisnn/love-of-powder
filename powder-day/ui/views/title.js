// 7.3 Loading and title. A day ticket hanging from the top of the screen. The barcode prints as the mountain
// loads, and Start is the stub you tear off.
import { h, draw, ja, seeded } from "../parts/dom.js";
import { symbol, runs } from "../parts/symbols.js";
import { lanyard } from "../parts/things.js";

function barcode() {
  const r = seeded("day-ticket");
  let x = 0, d = "";
  while (x < 300) { const w = 1 + Math.floor(r() * 4) * 1.1; if (x + w > 300) break; d += `M${x.toFixed(1)} 0h${w.toFixed(1)}v40h-${w.toFixed(1)}z`; x += w + 1.4 + r() * 3.4; }
  return draw(`<svg class="barcode" viewBox="0 0 300 40" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="${d}" fill="currentColor"/></svg>`);
}

export function titleView(ctx, { phase }) {
  const { game, content, save } = ctx, R = runs(content), off = [];
  const done = Object.values(save.data.runs).some((r) => r && r.count), rides = save.data.rides;

  const printed = barcode();
  const word = h("span.stub-word.lop-sign", null, "Loading");
  const far = h("span.stub-far.lop-num", null, "0%");
  const bar = h("span.stub-bar", { role: "progressbar", "aria-label": "Loading the mountain", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": 0 });
  const wait = h("div.stub.stub--wait", null, word, far, bar);
  const start = h("button.stub.stub--go", { type: "button", onclick: () => game.act("start") }, h("span.stub-word.lop-sign", null, "Start"), symbol("right"));
  const stub = h("div.daypass-stub", null, wait);

  const el = h("section", { "aria-label": "Powder Day" },
    h("div.daypass", null,
      lanyard(),
      h("div.daypass-main", null,
        h("span.hole", { "aria-hidden": "true" }),
        h("img.daypass-logo", { src: ctx.asset("love-of-powder-lockup-dark.svg"), alt: "Love of Powder", width: 1988, height: 361 }),
        h("h1.daypass-name.lop-headline", null, h("span", null, "Powder "), h("span", null, "Day")),
        h("p.daypass-line", null, "Three ways down. One of them you have to earn."),
        h("ul.daypass-runs", { role: "list", "aria-label": "The three runs" },
          Object.values(R).map((r) => h("li", null, symbol(r.sym), h("span.lop-sign", null, r.name), ja(r.ja)))),
        h("div.daypass-code", null,
          h("span.code-faint", null, barcode()), h("span.code-ink", null, printed),
          rides || done ? h("p.daypass-been", null, h("span", null, "Rides ", h("b.lop-num", null, rides)), h("span", null, "Stamps ", h("b.lop-num", null, save.stampCount() + " of 5"))) : null)),
      stub),
    h("button.tab.tab--settings", { type: "button", onclick: () => ctx.open("settings") }, symbol("dial"), h("span", null, "Settings")));

  const ink = el.querySelector(".code-ink");
  const paint = (p) => {
    const pc = Math.round(Math.max(0, Math.min(1, p || 0)) * 100);
    far.textContent = pc + "%";
    bar.setAttribute("aria-valuenow", pc);
    ink.style.clipPath = `inset(0 ${100 - pc}% 0 0)`;
  };
  const go = (move) => {
    paint(1);
    stub.replaceChildren(start);
    el.classList.add("is-ready");
    if (move) ctx.say("Ready when you are.");
  };
  if (phase === "title") go(false);
  else { paint(game.state.loaded); off.push(game.on("load", ({ p }) => paint(p))); }

  return {
    el, leaves: 560,
    phase(p) { if (p === "title") go(true); },
    focus: () => start.isConnected && start.focus(),
    destroy: () => off.forEach((f) => f())
  };
}
