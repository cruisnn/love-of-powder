// Panels. Each one is a real <dialog>, so the browser keeps focus inside it, makes the page behind it inert,
// handles Escape and gives focus back to whatever opened it.
import { h, draw } from "./dom.js";
import { symbol } from "./symbols.js";

export function openSheet(host, { name, label, view, calm, onClosed }) {
  const opener = document.activeElement;
  let done = false, finish = null, leaving = 0;
  const el = h("dialog.sheet", { class: "sheet--" + name, "aria-label": label, "data-panel": name });
  const api = {
    el, name, opener,
    // now = true skips the way out, used when the whole phase is changing underneath. It also cuts short a
    // way out that has already started, so nothing is left hanging over the next view.
    close(now, reason) {
      if (done && !(now && finish)) return;
      if (!done) {
        done = true;
        finish = () => { finish = null; clearTimeout(leaving); if (el.open) el.close(); view.destroy && view.destroy(); el.remove(); onClosed && onClosed(api, reason); };
      }
      if (now) finish();
      else { el.classList.remove("is-in"); leaving = setTimeout(finish, calm() ? 120 : 170); }
    }
  };
  el.append(view.el);
  el.addEventListener("cancel", (e) => { e.preventDefault(); if (view.onEscape && view.onEscape()) return; api.close(false, "escape"); });
  // A press on the dimmed part outside a small sheet closes it, the way people expect.
  el.addEventListener("pointerdown", (e) => { if (e.target === el && view.small) api.close(false, "outside"); });
  host.append(el);
  el.showModal();
  const first = el.querySelector("[data-first]");
  if (first) first.focus({ preventScroll: true });
  requestAnimationFrame(() => { if (!done) el.classList.add("is-in"); });
  return api;
}

export const closeButton = (onclick, text = "Close", cls = "") =>
  h("button.close", { type: "button", onclick, class: cls }, h("span", null, text), symbol("close"));

// A heading that can take focus when a panel opens, so a screen reader starts at the top.
export const firstHeading = (tag, cls, text) => h(tag + "." + cls, { tabindex: "-1", "data-first": true }, text);
export { draw };
