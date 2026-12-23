// Know the gate rules. Three moments: tracks beyond a rope, a closed gate on a powder morning, an open gate.
import { h, drawing, walk } from "./parts.js";
import { ropeScene, gateScene } from "./art.js";

export function rules(host, ctx) {
  const { points } = ctx.station, { HONEST } = ctx.safety, ja = ctx.content.SIGNS_JA, { reduced } = ctx;

  // Two tags on a nail. The one that belongs goes on the gate and stays there.
  function tags(settle, scene) {
    const hung = h("p", { class: "hut-hung lop-sign", "aria-hidden": "true" });
    const hang = (word, ok) => () => {
      hung.textContent = word; scene.append(hung);
      if (!reduced) {
        const drop = hung.animate(ok ? [{ transform: "translate(-50%, -18px)", opacity: 0 }, { transform: "translate(-50%, 0)", opacity: 1 }] : [{ transform: "translate(-50%, 0) rotate(0)", opacity: 1 }, { transform: "translate(-50%, 0) rotate(9deg)", opacity: 1, offset: 0.3 }, { transform: "translate(-30%, 130px) rotate(32deg)", opacity: 0 }], { duration: ok ? 260 : 620, easing: ok ? "cubic-bezier(.22,1,.36,1)" : "cubic-bezier(.5,0,.8,.5)" });
        if (!ok) drop.finished.then(() => { if (hung.textContent === word) hung.remove(); }, () => {});
      } else if (!ok) hung.remove();
      settle({ ok, say: points[3] });
    };
    return h("div", { class: "hut-nails" }, h("button", { type: "button", class: "hut-nail lop-sign", onclick: hang("A promise", false) }, "A promise"), h("button", { type: "button", class: "hut-nail lop-sign", onclick: hang("Permission", true) }, "Permission"));
  }

  walk(ctx, host, [
    { art: ropeScene(), ask: "Someone's fresh tracks run off under the rope.", picks: [
      { text: "Duck under and follow them", ok: false, say: points[1] },
      { text: "Stay this side and look for the gate", ok: true, say: `${points[1]} ${points[0]}` }
    ] },
    { art: gateScene("closed", { sign: "CLOSED", ja: ja.closed }), ask: "It's a powder morning and the gate is closed.", picks: [
      { text: "Go round the side of it", ok: false, say: HONEST.closed },
      { text: "Go and ski something else", ok: true, say: points[2] }
    ] },
    { art: () => drawing(gateScene("open", { sign: "GATE", ja: ja.gate }), "hut-scene"), ask: "Now the gate is open. Which tag belongs on it?", place: tags }
  ], (side) => ctx.finish(side, [points[4]]));
}
