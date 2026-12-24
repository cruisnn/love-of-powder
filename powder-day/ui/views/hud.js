// 7.4 The chairlift ride and the run. The ticket is now clipped to your jacket: small, solid and easy to read
// over bright snow. Ten times a second it changes text and moves one marker, and nothing else.
import { h, liveText, num, ja } from "../parts/dom.js";
import { symbol, runs } from "../parts/symbols.js";
import { lanyard } from "../parts/things.js";

export function hudView(ctx, { phase }) {
  const { game, content, save } = ctx, s = game.state, off = [], lift = phase === "lift";
  const what = lift ? { name: "Chairlift", ja: content.SIGNS_JA.lift, sym: "chair" } : runs(content)[s.run] || runs(content).groomed;

  const big = h("b.lop-num"), a = h("b.lop-num"), b = h("b.lop-num");
  const setBig = liveText(big), setA = liveText(a), setB = liveText(b);
  const mark = h("span.line-mark", null, symbol(lift ? "chair" : "down"));
  const line = h("span.line", { "aria-hidden": "true" }, h("span.line-rail"), h("span.line-run", null, mark));
  const figure = (label, node, unit) => h("span.figure", null, h("span.figure-label", null, label), h("span.figure-value", null, node, h("i", null, unit)));

  // On the lift you watch the height, on the way down you watch the speed.
  const ticket = h("div.pass", { "aria-hidden": "true" }, lanyard(),
    h("div.pass-paper", null,
      h("span.hole"),
      h("p.pass-run.lop-sign", null, symbol(what.sym), h("span", null, what.name), ja(what.ja)),
      h("p.pass-big", null, big, h("i", null, lift ? "metres" : "km/h")),
      h("p.pass-small", null, lift ? [figure("Speed", b, "km/h")] : [figure("Height", a, "m"), figure("Dropped", b, "m")]),
      line));

  const pause = h("button.tab.tab--pause", { type: "button", "aria-label": "Pause", onclick: () => game.act("pause", { on: true }) }, symbol("pause"));
  const el = h("section", { "aria-label": lift ? "On the chairlift" : "Skiing, " + what.name },
    h("h1.lop-sr", { tabindex: "-1", "data-start": true }, lift ? "On the chairlift" : "Skiing: " + what.name), ticket, pause);

  let lastX = -1;
  const paint = () => {
    if (lift) { setBig(num(s.alt)); setB(num(s.speed)); }
    else { setBig(num(s.speed)); setA(num(s.alt)); setB(num(s.drop)); }
    const x = Math.round((s.progress || 0) * 1000) / 10;
    if (x !== lastX) { lastX = x; mark.parentNode.style.transform = `translateX(${x}%)`; }
  };
  paint();
  off.push(game.on("hud", paint));

  // ---------- chairlift ----------
  if (lift) {
    const words = h("p.talk-words");
    const plate = h("div.talk", { hidden: true }, h("span.bolt.bolt--l", { "aria-hidden": "true" }), words, h("span.bolt.bolt--r", { "aria-hidden": "true" }));
    const skip = h("button.lop-btn.lop-btn--dark.skip", { type: "button", hidden: !s.canSkip, onclick: () => game.act("skip") }, "Skip the ride", symbol("skip"));
    const foot = h("div.lift-foot", null, plate, skip);
    el.append(foot);
    const say = ({ text }) => { if (!text) return; words.textContent = text; plate.hidden = false; ctx.say(text); };
    off.push(game.on("talk", say));
    off.push(game.on("hud", () => { if (skip.hidden === s.canSkip) skip.hidden = !s.canSkip; }));
  } else {
    // ---------- run ----------
    const note = h("p.shout", { "aria-hidden": "true" });
    let noteTimer = 0;
    const shout = (text) => { note.textContent = text; note.classList.add("is-up"); clearTimeout(noteTimer); noteTimer = setTimeout(() => note.classList.remove("is-up"), 1500); };
    off.push(() => clearTimeout(noteTimer));
    off.push(game.on("jump", ({ air }) => { if (air >= 0.9) shout(air.toFixed(1) + " seconds in the air"); }));
    off.push(game.on("bump", ({ kind }) => shout({ tree: "That was a tree.", fence: "That was the fence.", fall: "Up you get." }[kind] || "Up you get.")));
    el.append(note, pads(ctx, off));
    if (!save.saw("steer")) el.append(hint(ctx, off));
  }

  return {
    el, leaves: 200,
    hello: lift ? "On the chairlift." + (s.canSkip ? " You can skip the ride." : "") : "Skiing. " + what.name + ".",
    focus: () => el.querySelector("[data-start]").focus({ preventScroll: true }),
    destroy: () => { off.forEach((f) => f()); }
  };
}

// Big thumb pads. Left thumb steers. Right thumb pops, holds a tuck, or brakes. Shown on touch screens only.
function pads(ctx, off) {
  const { game } = ctx, down = new Set();
  const steer = () => game.act("steer", { x: (down.has("right") ? 1 : 0) - (down.has("left") ? 1 : 0) });
  const send = (id) => {
    if (id === "brake" || id === "tuck") game.act(id, { on: down.has(id) });
    else if (id === "pop") { if (down.has("pop")) game.act("pop"); }
    else steer();
  };
  const pad = (id, name, sym, word) => {
    const press = (e) => { e.preventDefault(); if (down.has(id)) return; down.add(id); b.classList.add("is-down"); try { b.setPointerCapture(e.pointerId); } catch (err) { /* old browser */ } send(id); };
    const lift = () => { if (!down.delete(id)) return; b.classList.remove("is-down"); send(id); };
    const b = h("button.pad", { type: "button", class: "pad--" + id, "aria-label": name, onpointerdown: press, onpointerup: lift, onpointercancel: lift, onlostpointercapture: lift,
      onkeydown: (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); down.add(id); b.classList.add("is-down"); send(id); } },
      onkeyup: (e) => { if (e.key === " " || e.key === "Enter") lift(); }, onblur: lift,
      oncontextmenu: (e) => e.preventDefault() }, symbol(sym), word ? h("span.pad-word.lop-sign", null, name) : null);
    return b;
  };
  const letGo = () => { if (!down.size) return; down.clear(); for (const b of document.querySelectorAll(".pad.is-down")) b.classList.remove("is-down"); game.act("steer", { x: 0 }); game.act("brake", { on: false }); game.act("tuck", { on: false }); };
  off.push(letGo);
  off.push(game.on("pause", ({ paused }) => paused && letGo()));
  return h("div.pads", null, h("div.pads-steer", null, pad("left", "Steer left", "left"), pad("right", "Steer right", "right")),
    h("div.pads-do", null, pad("tuck", "Tuck", "tuck", true), pad("brake", "Brake", "plough", true), pad("pop", "Pop", "pop", true)));
}

// Once, on the very first run. It goes when you start steering, or after a while.
function hint(ctx, off) {
  const cap = (t, cls = "") => h("kbd.cap", { class: cls }, t);
  const el = h("div.hint", { role: "note" },
    h("p.hint-row.hint-keys", null, h("span.caps", null, cap(symbol("left")), cap(symbol("right"))), h("span.or", null, "or"), h("span.caps", null, cap("A"), cap("D")), h("b", null, "Steer")),
    h("p.hint-row.hint-keys", null, h("span.caps", null, cap(symbol("down"))), h("span.or", null, "or"), h("span.caps", null, cap("S")), h("b", null, "Brake")),
    h("p.hint-row.hint-keys", null, h("span.caps", null, cap(symbol("up"))), h("span.or", null, "or"), h("span.caps", null, cap("W")), h("b", null, "Tuck")),
    h("p.hint-row.hint-keys", null, h("span.caps", null, cap("Space", "cap--wide")), h("b", null, "Pop")),
    h("p.hint-row.hint-touch", null, h("b", null, "Drag to steer, or use the pads."), h("span", null, "Right thumb to pop, tuck or brake.")));
  let t = 0;
  const gone = () => { clearTimeout(t); ctx.save.see("steer"); el.classList.add("is-gone"); removeEventListener("keydown", keys); };
  const keys = (e) => { if (/^(Arrow(Left|Right|Down|Up)|[adswADSW ])$/.test(e.key)) { clearTimeout(t); t = setTimeout(gone, 1400); } };
  addEventListener("keydown", keys);
  t = setTimeout(gone, 9000);
  off.push(() => { clearTimeout(t); removeEventListener("keydown", keys); });
  // a pad, or a finger on the snow itself
  const pads = (e) => { if (e.target.closest && e.target.closest(".pad, canvas")) { removeEventListener("pointerdown", pads); clearTimeout(t); t = setTimeout(gone, 1400); } };
  addEventListener("pointerdown", pads);
  off.push(() => removeEventListener("pointerdown", pads));
  return el;
}
