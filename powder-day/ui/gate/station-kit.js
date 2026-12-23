// Pack the bag. Eight things on the bench, one pack. The three that must go in are STATIONS[0].must.
import { h, drawing } from "./parts.js";
import { item, pack } from "./art.js";

export function kit(host, ctx) {
  const { station, reduced } = ctx, inside = new Set(), flying = new Set();
  let done = false;
  const bag = drawing(pack(), "hut-bag");
  const tag = h("div", { class: "hut-tag" }, h("p", { class: "lop-body" }, "Choose something from the bench. Choose it again to take it out."));
  const tally = h("p", { class: "hut-count lop-label lop-num" }, "The pack is empty.");

  const bench = h("ul", { class: "hut-bench" }, station.items.map((it) => h("li", {}, h("button", { type: "button", class: "hut-thing", "aria-pressed": "false", "data-id": it.id, onclick: (e) => toggle(it, e.currentTarget) }, drawing(item(it.id, "hut-thing__art")), h("span", { class: "hut-thing__name lop-label" }, it.name)))));

  function toggle(it, btn) {
    const put = !inside.has(it.id);
    put ? inside.add(it.id) : inside.delete(it.id);
    btn.setAttribute("aria-pressed", String(put));
    fly(it.id, btn, put);
    const have = station.must.filter((m) => inside.has(m)).length;
    tally.textContent = inside.size ? `${inside.size} in the pack. ${have} of the ${station.must.length} that go in first.` : "The pack is empty.";
    tag.replaceChildren(h("p", { class: "hut-tag__name lop-sign" }, it.name), h("p", { class: "lop-body" }, it.why));
    ctx.announce(`${it.name}, ${put ? "in the pack" : "back on the bench"}. ${put ? it.why + " " : ""}${tally.textContent}`);
    if (have === station.must.length && !done) { done = true; ctx.finish(side, station.points, { focus: false }); }
  }

  // The thing travels between its place on the bench and the open pack.
  function fly(id, btn, put) {
    const inPack = bag.querySelector(`[data-in="${id}"]`);
    const show = () => inPack.classList.toggle("is-in", inside.has(id));
    if (reduced || !btn.animate) { show(); return; }
    const a = btn.querySelector("svg").getBoundingClientRect(), b = inPack.getBoundingClientRect();
    if (!put) show();
    const ghost = drawing(item(id), "hut-flying"); ghost.style.cssText = `left:${a.x}px;top:${a.y}px;width:${a.width}px`; host.append(ghost); flying.add(ghost);
    const over = `translate(${b.x + b.width / 2 - a.x - a.width / 2}px, ${b.y + b.height / 2 - a.y - a.height / 2}px) scale(${b.height / a.height})`;
    const frames = [{ transform: "none" }, { transform: over }]; if (!put) frames.reverse();
    ghost.animate(frames, { duration: 300, easing: "cubic-bezier(.3,.1,.25,1)" }).finished.then(() => { ghost.remove(); flying.delete(ghost); show(); }, () => {});
  }

  const side = h("div", { class: "hut-side" }, tag, tally);
  host.append(h("div", { class: "hut-table" }, bench, bag), side);
  return { destroy() { flying.forEach((g) => g.remove()); } };
}
