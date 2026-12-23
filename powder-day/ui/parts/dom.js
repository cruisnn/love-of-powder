// Small helpers for building the interface. No framework, no build step.

// h("button.sign.is-blue", { type: "button", onclick: fn }, "Label", childNode)
export function h(sel, props, ...kids) {
  const [tag, ...classes] = sel.split(".");
  const el = document.createElement(tag || "div");
  if (classes.length) el.className = classes.join(" ");
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null) continue;
    if (k.startsWith("aria-")) { el.setAttribute(k, String(v)); continue; } // aria-pressed needs the word "false"
    if (v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className += " " + v;
    else if (k === "html") el.innerHTML = v; // our own drawings only, never outside text
    else el.setAttribute(k, v === true ? "" : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const kid of kids) {
    if (kid === undefined || kid === null || kid === false) continue;
    if (Array.isArray(kid)) add(el, kid);
    else el.append(kid.nodeType ? kid : String(kid));
  }
}

// Turns a drawing written as text into an element. Drawings are decoration, so they are hidden from screen readers.
export function draw(markup, cls) {
  const t = document.createElement("template");
  t.innerHTML = markup.trim();
  const el = t.content.firstElementChild;
  el.setAttribute("aria-hidden", "true");
  el.setAttribute("focusable", "false");
  if (cls) el.setAttribute("class", ((el.getAttribute("class") || "") + " " + cls).trim());
  return el;
}

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Japanese sign words sit beside the English and stay silent for screen readers.
export const ja = (text, cls = "") => text ? h("span.ja", { lang: "ja", "aria-hidden": "true", class: cls }, text) : null;

// The same drawing every time: a seeded random, so nothing changes shape between visits.
export function seeded(seed) {
  let a = 0;
  for (const c of String(seed)) a = (Math.imul(a, 31) + c.charCodeAt(0)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const nf = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
export const num = (n) => nf.format(Math.round(Number(n) || 0));
export function clock(seconds) {
  const tenths = Math.max(0, Math.round((Number(seconds) || 0) * 10));
  const m = Math.floor(tenths / 600), s = (tenths - m * 600) / 10;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
}
export function clockWords(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0)), m = Math.floor(s / 60);
  const sec = s - m * 60;
  return (m ? m + (m === 1 ? " minute " : " minutes ") : "") + sec + (sec === 1 ? " second" : " seconds");
}

// A text node that only touches the page when the words change. Used by the ten-times-a-second numbers.
export function liveText(el) {
  const node = document.createTextNode("");
  el.append(node);
  let last = "";
  return (text) => { if (text !== last) { last = text; node.nodeValue = text; } };
}

// Collects things to undo, so every view can clean up after itself in one call.
export function bin() {
  const list = [];
  return {
    add: (fn) => { list.push(fn); return fn; },
    on(target, type, fn, opts) { target.addEventListener(type, fn, opts); list.push(() => target.removeEventListener(type, fn, opts)); },
    empty() { while (list.length) { try { list.pop()(); } catch (e) { console.error(e); } } }
  };
}
