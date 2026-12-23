// The five ink stamps from the hut beside the gate.
//
//   import { stampSVG } from "./gate/stamps.js";
//   el.innerHTML = stampSVG("kit", { size: 120 });
//
// Each stamp is one ink on whatever it is pressed onto: the paper shows through the cut-away parts, so it
// works on white, snow and frost. The ink colour is --ink from tokens.css. A stamp is decoration by default
// and hidden from screen readers. Pass { label: "..." } when it stands on its own and needs a name.
//
// How the drawing works: the picture is a mask. White parts carry ink, black parts are cut out of the rubber.
// A filter then roughens the edges and thins the ink in patches, the way a real pad does.

const WORDS = { kit: "KIT", forecast: "FORECAST", partner: "PARTNER", beacon: "BEACON", rules: "RULES" };
export const STAMP_ORDER = ["kit", "forecast", "partner", "beacon", "rules"];

// The small turn each stamp lands with, in degrees. Fixed, so a stamp looks the same every time you see it.
export const STAMP_TURN = { kit: -9, forecast: 6, partner: -4, beacon: 11, rules: -7 };

const at = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)].map((n) => +n.toFixed(2)); };
const arc = (from, to, r) => { const [x1, y1] = at(from, r), [x2, y2] = at(to, r); return `M${x1} ${y1}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`; };
const ring = (r, w, extra = "") => `<circle cx="100" cy="100" r="${r}" fill="none" stroke="#fff" stroke-width="${w}" ${extra}/>`;

// Every stamp has its own rim, taken from what the station is about.
const RIMS = {
  // webbing with a line of stitches
  kit: () => ring(93, 7) + ring(93, 1.6, 'stroke="#000" style="stroke:#000" stroke-dasharray="6 5"') + ring(65, 2.4),
  // five steps, each heavier than the last, like the scale on the board
  forecast: () => [3, 4.6, 6.4, 8.4, 10.6].map((w, i) => `<path d="${arc(i * 72 - 178, i * 72 - 112, 92)}" fill="none" stroke="#fff" stroke-width="${w}"/>`).join("") + ring(65, 2.4),
  // two lines side by side
  partner: () => ring(95, 3.6) + ring(88.5, 3.6) + ring(65, 2.4),
  // a signal going out
  beacon: () => [0, 1, 2, 3, 4, 5].map((i) => `<path d="${arc(i * 60 + 6, i * 60 + 54, 95)}" fill="none" stroke="#fff" stroke-width="4"/><path d="${arc(i * 60 + 14, i * 60 + 46, 88)}" fill="none" stroke="#fff" stroke-width="2.6"/>`).join("") + ring(65, 2.4),
  // twisted rope
  rules: () => { let s = ""; for (let i = 0; i < 46; i++) { const d = i * 360 / 46, [x, y] = at(d, 92); s += `<ellipse cx="${x}" cy="${y}" rx="7.4" ry="3.1" fill="#fff" transform="rotate(${(d + 38).toFixed(1)} ${x} ${y})"/>`; } return s + ring(65, 2.4); }
};

// w: ink. k: cut out of the rubber.
const PICTURES = {
  kit: `<g transform="rotate(-10 100 100)">
    <path d="M84 60C70 44 60 60 66 78M116 60c14-16 24 0 18 18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
    <path d="M78 56h44l8 9v66l-9 10H79l-9-10V65z" fill="#fff"/>
    <path d="M78 66h44v36H78z" fill="#000"/>
    <path d="M100 70l11 14h-7v13h-8V84h-7z" fill="#fff"/>
    <path d="M80 98h8M112 98h8" stroke="#fff" stroke-width="3"/>
    <circle cx="100" cy="121" r="11" fill="#000"/><circle cx="100" cy="121" r="6.5" fill="#fff"/>
    <path d="M78 113v16M122 113v16" stroke="#000" stroke-width="3.4"/>
  </g>`,
  forecast: `<path d="M44 78L100 47l56 31v9L100 57 44 87z" fill="#fff"/>
    <path d="M60 82L100 62l40 20v52H60z" fill="#fff"/>
    <path d="M66 86h68v42H66z" fill="#000"/>
    <path d="M70 124v-7h9v7zM83 124v-13h9v13zM96 124v-20h9v20zM109 124V98h9v26zM122 124V91h9v33z" fill="#fff"/>
    <path d="M100.500 100l-6-8h12z" fill="#fff"/>
    <path d="M66 134h7v20h-7zM127 134h7v20h-7z" fill="#fff"/>
    <path d="M48 154c14-7 30-4 42-2s34-6 62 1" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>`,
  partner: `<g>
    <path d="M36 164c0-32 14-46 40-46s36 14 36 46z" fill="#fff"/>
    <path d="M56 88c0-16 9-26 21-26s21 10 21 26v8H56z" fill="#fff"/>
    <path d="M52 84h50v15H52z" fill="#000"/><path d="M56 87h42v9l-9 3H79l-2-3-2 3H65l-9-3z" fill="#fff"/>
    <path d="M62 96l8-8M68 97l8-8" stroke="#000" stroke-width="2"/>
    <path d="M61 103h32l-3 12H64z" fill="#fff"/>
    <path d="M76 176c0-42 16-54 48-54s46 14 46 54z" fill="#fff" stroke="#000" stroke-width="5"/>
    <path d="M100 95c0-19 10-30 24-30s24 11 24 30v26h-48z" fill="#000"/>
    <path d="M103 95c0-17 9-27 21-27s21 10 21 27v3h-42z" fill="#fff"/>
    <path d="M124 69v10M113 72l3 9M135 72l-3 9" stroke="#000" stroke-width="2.6"/>
    <path d="M97 90h54v17H97z" fill="#000"/><path d="M101 93h46v11l-10 3h-11l-2-4-2 4h-11l-10-3z" fill="#fff"/>
    <path d="M109 104l10-10M116 105l10-10" stroke="#000" stroke-width="2.200"/>
    <path d="M106 111h36l-3 14h-30z" fill="#fff"/>
    <path d="M124 134v40M108 136l-6 40M140 136l6 40" stroke="#000" stroke-width="2.6"/>
  </g>`,
  beacon: `${[24, 37, 50].map((r, i) => [0, 90, 180, 270].map((d) => `<path d="${arc(d - 30 + i * 2, d + 30 - i * 2, r)}" fill="none" stroke="#fff" stroke-width="${6.6 - i * 1.3}"/>`).join("")).join("")}
    <g transform="rotate(12 100 100)"><path d="M92 82q8-11 16 0" fill="none" stroke="#fff" stroke-width="3.200"/>
    <path d="M91 82h18l4 5v26l-4 5H91l-4-5V87z" fill="#fff"/><path d="M91 88h18v12H91z" fill="#000"/><circle cx="100" cy="108.500" r="4.200" fill="#000"/>
    <path d="M100 90l4.500 5h-9z" fill="#fff"/></g>
    <path d="M62 64l5 5M138 64l-5 5M62 136l5-5M138 136l-5-5" stroke="#fff" stroke-width="3.400" stroke-linecap="round"/>`,
  rules: `<path d="M44 90q10 16 24 12M156 90q-10 16-24 12M44 112q10 14 24 8M156 112q-10 14-24 8" fill="none" stroke="#fff" stroke-width="3.400" stroke-dasharray="5 2.600"/>
    <path d="M39 82h6v52h-6zM155 82h6v52h-6z" fill="#fff"/>
    <path d="M66 68h9v78h-9zM125 68h9v78h-9z" fill="#fff"/>
    <path d="M54 68q2-12 14-11 10-9 22-3 10-8 22-1 12-6 20 2 14-2 14 13v2H54z" fill="#fff"/>
    <path d="M52 71h96" stroke="#000" stroke-width="2.800"/>
    <path d="M55 73h90v9H55z" fill="#fff"/>
    <path d="M75 104h50v10H75z" fill="#fff"/>
    <path d="M84 102l-7 14M96 102l-7 14M118 102l-7 14M130 102l-7 14" stroke="#000" stroke-width="4"/>
    <circle cx="100" cy="109" r="16" fill="#000"/><circle cx="100" cy="109" r="13" fill="#fff"/><path d="M92 106h16v6H92z" fill="#000"/>
    <path d="M46 149q14-10 28-3 14 6 26 1 14-6 26 0 16-6 28 3" fill="none" stroke="#fff" stroke-width="3.600" stroke-linecap="round"/>`
};

let made = 0;

export function stampSVG(id, { size, label } = {}) {
  if (!PICTURES[id]) return "";
  const n = STAMP_ORDER.indexOf(id) + 1, u = `lop-st-${id}-${++made}`;
  const dims = size ? `width="${size}" height="${size}"` : 'width="100%" height="100%"';
  const who = label ? `role="img" aria-label="${String(label).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}"` : 'aria-hidden="true"';
  const type = 'font-family="Saira, \'Avenir Next Condensed\', \'Roboto Condensed\', \'Arial Narrow\', sans-serif" font-weight="800" text-rendering="geometricPrecision" style="font-stretch:80%;font-variation-settings:\'wdth\' 80"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" ${dims} ${who} focusable="false" style="display:block;overflow:visible">
  <defs>
    <path id="${u}-t" d="M27.500 100a72.500 72.500 0 0 1 145 0"/><path id="${u}-b" d="M15.500 100a84.500 84.500 0 0 0 169 0"/>
    <clipPath id="${u}-c"><circle cx="100" cy="100" r="61.500"/></clipPath>
    <filter id="${u}-f" x="-4" y="-4" width="208" height="208" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="${n * 7}" result="wob"/>
      <feDisplacementMap in="SourceGraphic" in2="wob" scale="2.600" xChannelSelector="R" yChannelSelector="G" result="ink"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.62" numOctaves="2" seed="${n * 11}" result="grain"/>
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 5.200 0 0 0 -0.900" result="speck"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="2" seed="${[7, 12, 17, 44, 13][n - 1]}" result="blot"/>
      <feColorMatrix in="blot" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.250 0 0 0.360" result="press"/>
      <feComposite in="ink" in2="speck" operator="in" result="a"/><feComposite in="a" in2="press" operator="in"/>
    </filter>
    <mask id="${u}-m" maskUnits="userSpaceOnUse" x="-4" y="-4" width="208" height="208">
      ${RIMS[id]()}
      <g fill="#fff" ${type}>
        <text font-size="19" letter-spacing="${id === "kit" ? 9 : id === "rules" ? 6 : 3.4}" text-anchor="middle"><textPath href="#${u}-t" startOffset="50%">${WORDS[id]}</textPath></text>
        <text font-size="13.500" letter-spacing="1.900" text-anchor="middle"><textPath href="#${u}-b" startOffset="50%">POWDER DAY ${n} OF 5</textPath></text>
      </g>
      <circle cx="22.500" cy="106" r="2.600" fill="#fff"/><circle cx="177.500" cy="106" r="2.600" fill="#fff"/>
      <g clip-path="url(#${u}-c)">${PICTURES[id]}</g>
    </mask>
  </defs>
  <g filter="url(#${u}-f)"><rect x="-2" y="-2" width="204" height="204" style="fill:var(--ink, #12365A)" mask="url(#${u}-m)"/></g>
</svg>`;
}
