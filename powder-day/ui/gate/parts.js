// Small pieces the stations share.

// h("p", { class: "x", onclick: fn }, "text", node, ...). Strings go in as text, never as markup.
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "html") el.innerHTML = v;                       // our own drawings only
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), (e) => { if (el.isConnected) v(e); }); // a button already taken away does nothing
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return el;
}

export const ja = (text) => h("span", { class: "hut-ja", lang: "ja", "aria-hidden": "true" }, text);
export const drawing = (markup, cls = "") => h("div", { class: `hut-drawing ${cls}`, html: markup });
export const link = (url, name) => h("a", { class: "lop-link", href: url, target: "_blank", rel: "noopener" }, name, h("span", { class: "lop-sr" }, " (opens in a new tab)"));
export const mmss = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export const spoken = (ms) => { const s = Math.floor(ms / 1000), m = Math.floor(s / 60), r = s % 60; return [m ? `${m} minute${m > 1 ? "s" : ""}` : "", r || !m ? `${r} second${r === 1 ? "" : "s"}` : ""].filter(Boolean).join(" "); };

// For buttons that change what is under the pointer: the second half of a double click must not answer the next thing.
export const single = (run) => (e) => { if (e.detail < 2) run(); };

// Signpost boards: the things you can choose to do. Each pick is { text, run }.
export const picks = (list) => h("div", { class: "hut-picks" }, list.map((p) => h("button", { type: "button", class: "hut-pick", onclick: single(p.run) }, h("span", {}, p.text))));

// A run of small moments, one after another, each with a drawing, a question and things to do.
//   { art, ask, place(host)?, picks: [{ text, ok, say, act(scene) }] }
// A wrong turn gets a line from the safety file and another go. The right one gets its line and a way on.
export function walk(ctx, host, moments, end) {
  let n = 0;
  const show = () => {
    const m = moments[n];
    const scene = typeof m.art === "string" ? drawing(m.art, "hut-scene") : m.art();
    const ask = h("h3", { class: "hut-q lop-small-title", tabindex: "-1" }, m.ask);
    const side = h("div", { class: "hut-side" });
    const settle = (p) => {
      if (p.act) p.act(scene);
      if (!p.ok) { ctx.say(p.say); return; }
      boards.remove();
      ctx.say(p.say);
      if (n + 1 < moments.length) {
        const next = h("button", { type: "button", class: "lop-btn", onclick: single(() => { n++; ctx.hush(); show(); }) }, "Next");
        side.append(next); next.focus({ preventScroll: true }); ctx.see(next);
      } else end(side);
    };
    const boards = m.place ? m.place(settle, scene) : picks(m.picks.map((p) => ({ text: p.text, run: () => settle(p) })));
    side.append(h("p", { class: "hut-count lop-label lop-num" }, `${n + 1} of ${moments.length}`), ask, boards, ctx.sayEl);
    host.replaceChildren(scene, side);
    if (n) { ask.focus({ preventScroll: true }); ctx.see(scene, "start"); }
  };
  show();
}
