// Find a partner. Four moments by the hut door: who with, the clipboard, one at a time, and where to stop.
import { h, walk } from "./parts.js";
import { doorScene, slopeScene, woodScene } from "./art.js";

export function partner(host, ctx) {
  const { points } = ctx.station, { reduced } = ctx, moving = [];

  // Ski the first person down their line, leaving tracks.
  function ski(scene) {
    const line = scene.querySelector(".art-track"), who = scene.querySelector(".art-first"), full = line.getTotalLength(), at = (t) => { const p = line.getPointAtLength(full * t); return `translate(${p.x - 214}px, ${p.y - 98}px)`; };
    const tracks = scene.querySelectorAll(".art-track");
    who.style.transform = at(1); tracks.forEach((t) => (t.style.strokeDashoffset = "0"));
    if (reduced) return;
    const N = 24, frames = Array.from({ length: N + 1 }, (_, i) => ({ transform: at(i / N) })), o = { duration: 1700, easing: "cubic-bezier(.35,0,.3,1)" };
    moving.push(who.animate(frames, o), ...[...tracks].map((t) => t.animate([{ strokeDashoffset: "1" }, { strokeDashoffset: "0" }], o)));
  }

  // The hut's clipboard: a place, a time, then onto the hook.
  function clipboard(settle) {
    const plan = { where: null, back: null };
    const line = (key, label, options) => {
      return h("fieldset", { class: "hut-clip__line" }, h("legend", { class: "hut-clip__label lop-label" }, label), h("div", { class: "hut-clip__opts" }, options.map((text, i) => h("button", { type: "button", class: "hut-write lop-label", "aria-pressed": "false", onclick: (e) => {
        plan[key] = i; e.currentTarget.parentNode.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
      } }, text))));
    };
    return h("div", { class: "hut-clip" }, h("div", { class: "hut-clip__paper lop-on-light" },
      h("p", { class: "hut-clip__with lop-label" }, "Party of three"),
      line("where", "Where you're going", ["The birch run, then the lift back up", "Out there somewhere"]),
      line("back", "When you'll be back", ["By three o'clock", "When we're done"]),
      h("button", { type: "button", class: "lop-btn lop-btn--dark", onclick: () => {
        if (plan.where === null || plan.back === null) { ctx.say("The clipboard has two lines. Fill in both, then hang it up."); return; }
        settle({ ok: plan.where === 0 && plan.back === 0, say: points[3] });
      } }, "Hang it on the hook")));
  }

  walk(ctx, host, [
    { art: doorScene(), ask: "Two friends by the door are heading the same way as you.", picks: [
      { text: "Go on your own", ok: false, say: points[0] },
      { text: "Go with them", ok: true, say: points[0], act: (s) => s.classList.add("is-together") }
    ] },
    { art: doorScene().replace('class="art-scene"', 'class="art-scene is-with"'), ask: "The hut keeps a clipboard for plans. Fill it in before you go.", place: clipboard },
    { art: slopeScene(), ask: "The three of you are at the top of a slope that could slide. Who goes?", picks: [
      { text: "All three, side by side", ok: false, say: points[1] },
      { text: "One of you at a time", ok: true, say: points[1], act: ski }
    ] },
    { art: woodScene(), ask: "Later, in the birches. You're out in front and want to stop. Where?", picks: [
      { text: "In behind this clump of trees", ok: false, say: points[2] },
      { text: "Out where you can see each other", ok: true, say: points[2], act: (s) => s.classList.add("is-seen") }
    ] }
  ], (side) => ctx.finish(side, [points[4]]));
  return { destroy() { moving.forEach((a) => a.cancel()); } };
}
