// Enamel signs, and the birch post they are bolted to. The village and the summit both use these.
import { h, draw, ja } from "./dom.js";
import { symbol } from "./symbols.js";
import { snowCap, birch, mound } from "./things.js";

// The pointed end. It stretches with the sign, the lines keep their weight.
const tip = () => draw(`<svg class="sign-tip" viewBox="0 0 40 100" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path class="tip-face" d="M0 0h6l34 50L6 100H0z"/><path class="tip-line" d="M-2 7h5l28.500 43L3 93h-5" vector-effect="non-scaling-stroke"/></svg>`);

const bolt = (cls) => h("span.bolt", { "aria-hidden": "true", class: cls });

// One sign. tone: white, night, blue. dir: right or left (which way it points), or plate (square ends).
export function sign({ id, name, word, sub, sym, tone = "white", dir = "right", size = "", onclick, attrs = {}, extra }) {
  return h("button.sign", { type: "button", "data-sign": id, class: `sign--${tone} sign--${dir} ${size}`, onclick, ...attrs },
    dir === "plate" ? null : tip(),
    h("span.sign-face", null,
      bolt("bolt--t"), bolt("bolt--b"),
      sym ? h("span.sign-sym", null, symbol(sym)) : null,
      h("span.sign-words", null,
        h("span.sign-name.lop-sign", null, name, ja(word)),
        sub ? h("span.sign-sub", null, sub) : null),
      extra),
    snowCap(id, { w: 340, depth: 14, sag: 10 }));
}

// The post, with whatever is bolted to it, standing in a heap of snow.
export function post(seed, label, head, items, foot) {
  return h("nav.post", { "aria-label": label },
    birch(seed),
    head,
    h("ul.post-signs", { role: "list" }, items.map((it) => h("li", null, it))),
    foot,
    mound(seed));
}

// Up and down (and Home, End) move between the signs, as well as Tab. It works as soon as you arrive, before anything
// has been focused, and keeps out of the way of an open panel, a view on its way out and shortcuts.
export function arrowKeys(el, selector) {
  const move = (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step && e.key !== "Home" && e.key !== "End") return;
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !el.isConnected || el.matches(".is-out") || document.querySelector("dialog[open]")) return;
    if (document.activeElement !== document.body && !el.contains(document.activeElement)) return;
    const all = [...el.querySelectorAll(selector)];
    if (!all.length) return;
    const at = all.indexOf(document.activeElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : at < 0 ? 0 : (at + step + all.length) % all.length;
    e.preventDefault();
    all[next].focus();
  };
  addEventListener("keydown", move);
  return () => removeEventListener("keydown", move);
}
