// The physical things the interface is made of: snow on top of signs, a birch post, a lanyard, torn paper,
// ink stamps and the row of stamp slots. All drawn here, all still.
import { h, draw, esc, seeded } from "./dom.js";
import { symbol, symbolMarkup, STAMPS } from "./symbols.js";

let uid = 0;
const id = (p) => p + "-" + (++uid);
const f = (n) => Math.round(n * 10) / 10;

// A smooth line through points, used for every soft edge.
function soft(points) {
  let d = "";
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i], p1 = points[i], p2 = points[i + 1], p3 = points[i + 2] || p2;
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

// Settled snow along the top edge of a sign. It sits proud of the edge and sags over the front in places.
export function snowCap(seed, { w = 320, depth = 15, sag = 9 } = {}) {
  const r = seeded("snow" + seed), top = [], low = [], n = Math.round(w / 34);
  const lump = r() * 6;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = t * w, edge = Math.min(1, Math.min(t, 1 - t) * 7);
    top.push([x, 26 - edge * (depth * (0.62 + 0.38 * Math.sin(t * 5.2 + lump)) + r() * 3)]);
    low.push([x, 27 + edge * (r() * r() * sag + 1.5)]);
  }
  top[0] = [1, 25]; top[n] = [w - 1, 25]; low[0] = [2, 28]; low[n] = [w - 2, 28];
  const back = low.slice().reverse();
  const shape = (dy) => `M${top[0][0]} ${f(top[0][1])}${soft(top)}L${f(back[0][0])} ${f(back[0][1] + dy)}${soft(back.map(([x, y]) => [x, y + dy]))}Z`;
  const g = id("sn");
  return draw(`<svg class="snowcap" viewBox="0 0 ${w} 42" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".62" stop-color="#F3F7FB"/><stop offset="1" stop-color="#C9DCEA"/></linearGradient></defs>
    <path d="${shape(3.4)}" fill="#0D1E31" opacity=".22"/><path d="${shape(0)}" fill="url(#${g})"/></svg>`);
}

// A birch trunk for signs to hang on. The marks run across, the way birch bark really does.
export function birch(seed, { w = 46, tall = 1300 } = {}) {
  const r = seeded("birch" + seed), g = id("bk");
  let marks = "";
  for (let y = 6; y < tall; y += 7 + r() * 17) {
    const len = 4 + r() * r() * 26, x = r() * (w - len * 0.6) - len * 0.2, th = 0.8 + r() * 2.2, bow = 1 + r() * 2.4;
    marks += `<path d="M${f(x)} ${f(y)}q${f(len / 2)} ${f(bow)} ${f(len)} 0" stroke-width="${f(th)}" opacity="${f(0.42 + r() * 0.5)}"/>`;
  }
  let scars = "";
  for (let y = 120 + r() * 120; y < tall; y += 210 + r() * 260) {
    const x = 8 + r() * (w - 30), s = 8 + r() * 7;
    scars += `<path d="M${f(x)} ${f(y)}c${f(s * 0.4)} ${f(-s * 0.9)} ${f(s * 1.3)} ${f(-s)} ${f(s * 1.7)} 0c${f(-s * 0.3)} ${f(s * 0.7)} ${f(-s * 1.3)} ${f(s * 0.8)} ${f(-s * 1.7)} 0Z"/>`;
  }
  return draw(`<svg class="birch" viewBox="0 0 ${w} ${tall}" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${g}"><stop offset="0" stop-color="#8FA5BA"/><stop offset=".16" stop-color="#D5E1EC"/><stop offset=".42" stop-color="#FFFFFF"/><stop offset=".74" stop-color="#DCE7F1"/><stop offset="1" stop-color="#6F869C"/></linearGradient></defs>
    <path d="M1 0h${w - 2}v${tall}H1z" fill="url(#${g})"/><g stroke="#0B1017" stroke-linecap="round" fill="none">${marks}</g><g fill="#0B1017" opacity=".86">${scars}</g></svg>`);
}

// A mound of snow for the foot of a post.
export function mound(seed, w = 260, tall = 70) {
  const r = seeded("mound" + seed), pts = [];
  for (let i = 0; i <= 9; i++) { const t = i / 9; pts.push([t * w, tall - 2 - Math.sin(t * Math.PI) ** 1.5 * (tall * 0.76) - r() * 4]); }
  const g = id("md");
  return draw(`<svg class="mound" viewBox="0 0 ${w} ${tall}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="${g}" x1=".2" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#C9DCEA"/></linearGradient></defs>
    <path d="M0 ${tall}L${f(pts[0][0])} ${f(pts[0][1])}${soft(pts)}L${w} ${tall}Z" fill="url(#${g})"/></svg>`);
}

// The strap and clip a lift ticket hangs from.
export function lanyard() {
  return h("span.lanyard", { "aria-hidden": "true" }, h("span.lanyard-strap"),
    draw(`<svg class="lanyard-clip" viewBox="0 0 40 58" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M8 0h24v13l-4 5H12l-4-5z" fill="#0D1E31"/><path d="M10 9.500h20" stroke="#5CC8F2" stroke-width="1.400" stroke-dasharray="2.400 1.800"/>
      <path d="M15 17h10v7l3.500 5v12.500a8.500 8.500 0 0 1-17 0V29l3.500-5z" fill="#C9DCEA"/><path d="M15 17h4v8l-3.500 5v12a8 8 0 0 0 2 5.200 8.500 8.500 0 0 1-6-8.100V29l3.500-5z" fill="#fff"/>
      <path d="M16.500 32.500a3.500 3.500 0 0 1 7 0v8a3.500 3.500 0 0 1-7 0z" fill="#475B70"/><circle cx="20" cy="21" r="1.700" fill="#475B70"/></svg>`));
}

// Torn paper. A ragged strip that carries on from the bottom of a ticket.
export function torn(seed, w = 480) {
  const r = seeded("torn" + seed);
  let d = `M0 0H${w}V8`, x = w, back = [];
  while (x > 0) { x = Math.max(0, x - (5 + r() * 15)); const y = 7 + r() * 9 + (r() > 0.86 ? 5 : 0); d += `L${f(x)} ${f(y)}`; back.push([x, y]); }
  const fibre = back.map(([a, b], i) => (i ? "L" : "M") + f(a) + " " + f(b - 2.2)).join("");
  return draw(`<svg class="torn" viewBox="0 0 ${w} 22" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="${d}V0Z" fill="var(--powder-white)"/><path d="${fibre}" fill="none" stroke="#C9DCEA" stroke-width="1.600"/></svg>`);
}

// A round rubber stamp with words running round the ring. The ink is uneven on purpose.
export function inkStamp({ big, ring, seed = "ink", cls = "" }) {
  const p = id("ring"), m = id("wear"), r = seeded(seed + big);
  const lines = big.split("|"), size = lines.length > 1 ? 31 : 36;
  let wear = "";
  for (let i = 0; i < 46; i++) wear += `<circle cx="${f(r() * 160)}" cy="${f(r() * 160)}" r="${f(0.5 + r() * r() * 2.6)}"/>`;
  for (let i = 0; i < 5; i++) wear += `<path d="M${f(r() * 160)} ${f(r() * 160)}l${f(8 + r() * 26)} ${f(-4 + r() * 8)}" stroke="#000" stroke-width="${f(0.7 + r() * 1.300)}"/>`;
  return draw(`<svg class="ink ${cls}" viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">
    <defs><path id="${p}" d="M80 80m-58.500 0a58.500 58.500 0 1 1 117 0a58.500 58.500 0 1 1-117 0"/><mask id="${m}"><path d="M0 0h160v160H0z" fill="#fff"/>${wear}</mask></defs>
    <g mask="url(#${m})" fill="none" stroke="var(--ink)"><circle cx="80" cy="80" r="75" stroke-width="4.500"/><circle cx="80" cy="80" r="49" stroke-width="2.400"/>
    <text fill="var(--ink)" stroke="none" class="lop-sign" font-size="16.500" letter-spacing="1.200"><textPath href="#${p}" textLength="350" lengthAdjust="spacing">${esc(ring)}</textPath></text>
    ${lines.map((t, i) => `<text x="80" y="${f(80 + size * 0.36 + (i - (lines.length - 1) / 2) * size * 0.98)}" text-anchor="middle" fill="var(--ink)" stroke="none" class="lop-sign" font-size="${size}" style="letter-spacing:0">${esc(t)}</text>`).join("")}</g></svg>`);
}

// The small round tick stamp on a glass label, and its empty dashed place before anybody presses.
export const tickStamp = () => draw(`<svg class="tick-ink" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="24" cy="24" r="21" fill="var(--ink)"/><circle cx="24" cy="24" r="17" stroke="#fff" stroke-width="1.600"/><path d="m14.500 24.500 7 8 12.500-16" stroke="#fff" stroke-width="5"/></svg>`);

// Five places for five stamps. Filled ones are inked, empty ones show the shape that belongs there.
export function stampSlots(save, { cls = "" } = {}) {
  const el = h("span.slots", { "aria-hidden": "true", class: cls });
  const paint = () => {
    el.replaceChildren(...STAMPS.map(([sid], i) => {
      const got = save.hasStamp(sid);
      return draw(`<svg class="slot${got ? " is-inked" : ""}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" style="--turn:${[-7, 5, -3, 8, -5][i]}deg">
        ${got ? `<circle cx="32" cy="32" r="29" fill="var(--ink)"/><circle cx="32" cy="32" r="24.500" fill="none" stroke="#fff" stroke-width="1.700"/>` : `<circle cx="32" cy="32" r="28" fill="none" stroke="var(--alpine-slate)" stroke-width="2.400" stroke-dasharray="5 4.500"/>`}
        <g transform="translate(17 17) scale(.625)" fill="none" color="${got ? "#fff" : "#475B70"}">${symbolMarkup(sid)}</g></svg>`);
    }));
  };
  paint();
  return { el, paint };
}

export const pin = (tone = "") => h("span.pin", { "aria-hidden": "true", class: tone });
export { symbol };
