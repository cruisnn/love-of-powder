// Powder Day, the interface. mountUI(root, game, { content, safety, save }) and that is the whole surface.
// The contract with the engine is docs/GAME-API.md. This file only decides which view is up, where focus
// goes, and whether movement is calm. Everything you see is in views/ and parts/.
import { h, bin } from "./parts/dom.js";
import { openSheet } from "./parts/sheet.js";
import { titleView } from "./views/title.js";
import { villageView } from "./views/village.js";
import { hudView } from "./views/hud.js";
import { summitView } from "./views/summit.js";
import { hutView } from "./views/hut.js";
import { finishView } from "./views/finish.js";
import { settingsPanel } from "./views/settings.js";
import { filmsPanel } from "./views/films.js";
import { sillPanel } from "./views/sill.js";
import { storyPanel } from "./views/story.js";
import { boardPanel } from "./views/board.js";
import { trainingPanel } from "./views/training.js";
import { squarePanel } from "./views/square.js";

const here = new URL("./", import.meta.url);
const FONTS = "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400..700&family=Saira:wdth,wght@75..100,500..800&display=swap";

// Loading and title share one ticket, so the ticket stays up while the word on it changes.
const VIEWS = {
  loading: ["title", titleView], title: ["title", titleView], base: ["village", villageView], lift: ["lift", hudView],
  top: ["summit", summitView], gate: ["hut", hutView], run: ["run", hudView], finish: ["finish", finishView]
};
const PANELS = { settings: settingsPanel, lodge: filmsPanel, shelf: sillPanel, story: storyPanel, board: boardPanel, training: trainingPanel, square: squarePanel };
const PLACES = ["lodge", "shelf", "story", "square"]; // village places that open a panel when the camera arrives

export function mountUI(root, game, { content, safety, save, flags = {} }) {
  const undo = bin(), state = game.state;
  const live = h("p.lop-sr", { "aria-live": "polite", "aria-atomic": "true" });
  const el = h("div.pd", { "data-touch": (flags.touch !== undefined ? flags.touch : matchMedia("(pointer: coarse)").matches) ? "yes" : "no" }, live);
  undo.on(window, "pointerdown", (e) => { if (e.pointerType === "touch") el.dataset.touch = "yes"; }, { passive: true });
  const styles = ensureStyles(el);
  root.append(el);

  // ---------- calm motion ----------
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  const calm = () => { const m = save.setting("motion"); return m === "reduced" || (m !== "full" && system.matches); };
  const paintMotion = () => { el.dataset.motion = calm() ? "calm" : "full"; };
  paintMotion();
  undo.on(system, "change", paintMotion);
  undo.add(save.on((data, what) => { if (what === "settings" || what === "reset") paintMotion(); }));

  // ---------- talking to screen readers ----------
  // A modal panel makes everything behind it silent, so messages go to the panel that is up.
  let sayTimer = 0;
  const say = (text) => {
    let to = live;
    const up = panels[panels.length - 1];
    if (up) { to = up.el.querySelector("[data-live]"); if (!to) { to = h("p.lop-sr", { "aria-live": "polite", "data-live": true }); up.el.append(to); } }
    clearTimeout(sayTimer);
    to.textContent = "";
    sayTimer = setTimeout(() => { to.textContent = text; }, 60);
  };
  undo.add(() => clearTimeout(sayTimer));

  // ---------- panels ----------
  const panels = [];
  const ctx = {
    game, content, safety, save, flags, calm, say, root: el,
    asset: (path) => new URL("../../assets/" + path, here).href,
    glasses: (path) => new URL("../assets/glasses/" + path, here).href,
    open(name, props = {}) {
      if (panels.some((p) => p.name === name)) return null;
      const view = PANELS[name](ctx, props);
      const p = openSheet(el, {
        name, label: view.label, view, calm,
        onClosed(api, reason) {
          panels.splice(panels.indexOf(api), 1);
          props.onClosed && props.onClosed(reason);
          // The browser gives focus back by itself. If the opener has gone, the view decides.
          if (!panels.length && (!document.activeElement || document.activeElement === document.body)) current && current.view.focus && current.view.focus();
        }
      });
      view.close = (now, reason) => p.close(now, reason);
      panels.push(p);
      return p;
    },
    close: (name) => { const p = panels.find((x) => x.name === name); if (p) p.close(); },
    closeAll: () => { for (const p of [...panels].reverse()) p.close(true, "phase"); }
  };

  // ---------- which view is up ----------
  let current = null;
  const show = (phase, from) => {
    const [name, make] = VIEWS[phase] || VIEWS.loading;
    if (current && current.name === name) { current.view.phase && current.view.phase(phase, from); return; }
    ctx.closeAll();
    if (current) retire(current);
    const view = make(ctx, { phase, from, result });
    view.el.classList.add("view");
    view.el.dataset.view = name;
    current = { name, view };
    el.dataset.phase = phase;
    el.append(view.el);
    requestAnimationFrame(() => requestAnimationFrame(() => view.el.classList.add("is-in")));
    if (from !== undefined && view.focus) view.focus(); // on first paint nobody asked us to move focus
    if (view.hello) say(view.hello);
  };
  const going = new Set();
  const retire = ({ view }) => {
    view.el.inert = true;
    view.el.classList.remove("is-in");
    view.el.classList.add("is-out");
    const gone = () => { clearTimeout(t); going.delete(gone); view.destroy && view.destroy(); view.el.remove(); };
    const t = setTimeout(gone, calm() ? 170 : view.leaves || 200);
    going.add(gone);
  };

  // ---------- the engine ----------
  let result = null, ready = false;
  undo.add(game.on("finish", (r) => { result = r; if (current && current.name === "finish") current.view.result && current.view.result(r); }));
  undo.add(game.on("phase", ({ phase, from }) => { if (phase === "run" || phase === "lift") result = null; if (ready) show(phase, from); }));
  undo.add(game.on("place", ({ place }) => { if (ready && state.phase === "base") arrive(place); }));
  undo.add(game.on("pause", ({ paused }) => {
    if (!ready) return;
    const up = panels.find((p) => p.name === "settings");
    if (paused && !up) ctx.open("settings", { paused: true, onClosed: () => { if (state.paused) game.act("pause", { on: false }); } });
    else if (!paused && up) up.close();
  }));

  function arrive(place) {
    if (current && current.view.arrived) current.view.arrived(place);
    if (!PLACES.includes(place)) return;
    ctx.open(place, { onClosed: (reason) => { if (reason !== "phase" && state.phase === "base") game.act("place", { place: "plaza" }); } });
  }

  // ---------- keys. The engine reads its own steering keys, everything else is ours. ----------
  undo.on(window, "keydown", (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (state.phase !== "run" && state.phase !== "lift") return;
    const p = e.key === "p" || e.key === "P", esc = e.key === "Escape";
    if (!p && !esc) return;
    if (panels.length && esc) return; // the panel handles its own Escape
    e.preventDefault();
    game.act("pause", { on: !state.paused });
  });

  // ---------- go ----------
  let dead = false;
  styles.then(() => {
    if (dead) return;
    ready = true;
    show(state.phase);
    if (state.phase === "base" && state.place && state.place !== "plaza") arrive(state.place);
    if (state.paused) ctx.open("settings", { paused: true, onClosed: () => { if (state.paused) game.act("pause", { on: false }); } });
  });

  return {
    destroy() {
      dead = true;
      ctx.closeAll();
      for (const gone of [...going]) gone();
      if (current) { current.view.destroy && current.view.destroy(); current = null; }
      undo.empty();
      el.remove();
    },
    ctx
  };
}

// Adds the stylesheets and the two typefaces if the page has not already linked them, and waits for ours,
// so nobody sees the interface undressed. The fonts are allowed to arrive late.
function ensureStyles(el) {
  const head = document.head, links = [...document.querySelectorAll("link[rel=stylesheet]")];
  const need = (href, ours) => {
    if (links.some((l) => l.href === href || (!ours && l.href.includes("family=Saira")))) return null;
    const l = h("link", { rel: "stylesheet", href });
    head.append(l);
    return ours ? new Promise((ok) => { l.onload = l.onerror = ok; setTimeout(ok, 4000); }) : null;
  };
  need(FONTS, false);
  return Promise.all(["tokens.css", "ui.css", "panels.css"].map((f) => need(new URL(f, here).href, true)));
}
