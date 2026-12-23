// Shot glasses. Rendered pictures come from assets/glasses/manifest.json when they exist. Until then, and for
// any glass that is missing from the list, a drawn one stands in: same glass, a different print for every place.
import { draw, esc, seeded } from "./dom.js";

let uid = 0;
const f = (n) => Math.round(n * 10) / 10;

// What gets printed on each glass, in one or two flat colours. Picked from the note about the place.
const PRINTS = {
  lights: `<path d="M22 100h76v24H22z" fill="A"/><path d="M34 100V74M60 100V66M86 100V74" stroke="B" stroke-width="3"/><path d="M27 70h14l-7 8zM53 62h14l-7 8zM79 70h14l-7 8z" fill="C"/>`,
  birch: `<path d="M34 60h9v64h-9zM56 56h10v68H56zM79 62h9v62h-9z" fill="C"/><path d="M34 74h6M38 92h5M34 108h5M56 70h6M61 86h5M56 102h7M79 78h5M83 96h5M79 112h6" stroke="B" stroke-width="3"/>`,
  storm: `<path d="M20 72c14-10 26 10 40 0s26 10 40 0M20 90c14-10 26 10 40 0s26 10 40 0M20 108c14-10 26 10 40 0s26 10 40 0" stroke="A" stroke-width="7" fill="none"/>`,
  sun: `<circle cx="60" cy="88" r="17" fill="A"/><path d="M60 60v-6M60 122v-6M32 88h-6M94 88h-6M40 68l-4-4M84 112l-4-4M80 68l4-4M36 112l4-4" stroke="A" stroke-width="5"/>`,
  steam: `<path d="M24 116c20-18 52-18 72 0v8H24z" fill="A"/><path d="M44 96c-7-9 7-13 0-24M60 92c-7-9 7-13 0-26M76 96c-7-9 7-13 0-24" stroke="C" stroke-width="5" fill="none"/>`,
  tram: `<path d="M20 64l80-12" stroke="B" stroke-width="3"/><path d="M60 58v14" stroke="B" stroke-width="4"/><path d="M36 72h48v40H36z" fill="A"/><path d="M42 80h15v14H42zM63 80h15v14H63z" fill="C"/>`,
  trees: `<path d="M36 60l15 24h-8l13 24H16l13-24h-8zM84 54l16 27h-8l13 27H63l13-27h-8z" fill="A"/><path d="M34 108h5v14h-5zM81 108h6v14h-6z" fill="B"/>`,
  flake: `<path d="M60 58v62M33 73l54 32M87 73l-54 32" stroke="A" stroke-width="6"/><path d="M52 62l8 8 8-8M52 116l8-8 8 8" stroke="A" stroke-width="5" fill="none"/>`,
  bowls: `<path d="M20 62c10 40 34 40 40 14 6 26 30 26 40-14v62H20z" fill="A"/><path d="M34 122c4-14 10-20 18-24M70 122c2-12 8-18 16-24" stroke="C" stroke-width="3" fill="none"/>`,
  crag: `<path d="M22 124l20-34 8 6 16-42 9 14 6-3 17 59z" fill="A"/><path d="M66 54l9 14 6-3 7 24-10-6-7 8-12-6z" fill="C"/>`,
  lake: `<path d="M20 86l18-20 14 14 16-24 32 30z" fill="A"/><path d="M22 96h76M28 106h64M36 116h48" stroke="B" stroke-width="4"/>`,
  waffle: `<path d="M38 62h44v44H38z" fill="A"/><path d="M52 62v44M67 62v44M38 77h44M38 92h44" stroke="C" stroke-width="3.500"/><path d="M30 114h60v5H30z" fill="B"/>`
};
const PICK = {
  niseko: "lights", rusutsu: "birch", kiroro: "storm", furano: "flake", asahidake: "steam", hakuba: "crag", nozawa: "steam",
  whistler: "bowls", revelstoke: "trees", sunshine: "sun", bigwhite: "trees", alta: "flake", jackson: "tram", palisades: "sun", vail: "bowls",
  chamonix: "tram", valdisere: "crag", zermatt: "crag", verbier: "sun", engelberg: "bowls", stanton: "flake", are: "waffle",
  thredbo: "trees", perisher: "tram", fallscreek: "birch", hotham: "storm", buller: "sun", treblecone: "lake", mthutt: "storm", home: "birch"
};
const INKS = [["#1496D4", "#0D1E31", "#FFFFFF"], ["#0D1E31", "#1496D4", "#E2EEF7"], ["#475B70", "#0D1E31", "#FFFFFF"], ["#12365A", "#5CC8F2", "#FFFFFF"]];

const BODY = "M14 20 22 138q1 10 11 10h54q10 0 11-10l8-118z";

export function drawnGlass(id, name) {
  const r = seeded("glass" + id), n = ++uid, ink = INKS[Math.floor(r() * INKS.length)];
  const print = (PRINTS[PICK[id]] || PRINTS.flake).replace(/"A"/g, `"${ink[0]}"`).replace(/"B"/g, `"${ink[1]}"`).replace(/"C"/g, `"${ink[2]}"`);
  // One word on the glass, or two when the first is short: Hakuba, but Mt Hutt and Big White.
  const [one, two] = String(name).split(/[\s-]/), label = (one.length < 4 && two ? one + " " + two : one).slice(0, 12), word = esc(label), long = label.length > 9;
  return draw(`<svg class="glass-svg" viewBox="0 0 120 160" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs><clipPath id="gb${n}"><path d="${BODY}"/></clipPath>
    <linearGradient id="gg${n}"><stop offset="0" stop-color="#fff" stop-opacity=".78"/><stop offset=".13" stop-color="#C9DCEA" stop-opacity=".5"/><stop offset=".5" stop-color="#E2EEF7" stop-opacity=".72"/><stop offset=".88" stop-color="#C9DCEA" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity=".84"/></linearGradient></defs>
    <path d="${BODY}" fill="url(#gg${n})"/>
    <g clip-path="url(#gb${n})">${print}<path d="M26 24l7 116" stroke="#fff" stroke-width="6" opacity=".7"/><path d="M96 26l-6 108" stroke="#fff" stroke-width="2.500" opacity=".8"/>
      <path d="M8 32h104v18H8z" fill="${ink[1]}"/><text x="60" y="${long ? 45 : 46}" text-anchor="middle" font-size="${long ? 12.5 : 15}" class="lop-sign" fill="${ink[1] === "#0D1E31" ? "#fff" : "#0B1017"}" textLength="${f(Math.min(66, label.length * 8.2))}" lengthAdjust="spacingAndGlyphs">${word}</text>
      <path d="M18 128h84v24H18z" fill="#fff" opacity=".62"/><path d="M20 128h80" stroke="#fff" stroke-width="2.500"/><path d="M34 138h40" stroke="#1496D4" stroke-width="3" opacity=".55"/>
    </g>
    <path d="${BODY}" stroke="#fff" stroke-width="2"/><ellipse cx="60" cy="20" rx="46" ry="6.500" fill="#fff" opacity=".5"/><ellipse cx="60" cy="20" rx="46" ry="6.500" stroke="#fff" stroke-width="2.600"/></svg>`);
}

export const drawnGhost = () => draw(`<svg class="glass-svg" viewBox="0 0 120 160" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="${BODY}" fill="#C9DCEA" opacity=".1"/><g stroke="#C9DCEA" opacity=".72"><path d="${BODY}" stroke-width="2" stroke-dasharray="7 5"/><ellipse cx="60" cy="20" rx="46" ry="6.500" stroke-width="2"/><path d="M22 128h76" stroke-width="1.600" stroke-dasharray="7 5"/></g></svg>`);

// The list of rendered pictures, or null if it is not there, broken, or shaped wrong.
export async function loadManifest(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const m = await res.json();
    return m && typeof m.glasses === "object" && m.glasses ? m : null;
  } catch (e) { return null; }
}
