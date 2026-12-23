// Every drawing in the hut, as SVG markup. Flat shapes in the brand's cold colours, like a screen print.
// Nothing here carries meaning on its own: each drawing sits next to text that says the same thing.

const N = "#0D1E31", O = "#0B1017", S = "#475B70", B = "#1496D4", F = "#E2EEF7", M = "#F3F7FB", W = "#FFFFFF", I = "#12365A", C = "#5CC8F2", L = "#C9DCEA";
const S2 = "#2F4358", S3 = "#22364B", L2 = "#A9C4D8", B2 = "#0F74A8"; // in-between tints of the same colours

const rnd = (seed) => { let s = (seed * 7919 + 17) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const f = (n) => +n.toFixed(1);
export const svg = (w, h, body, cls = "", extra = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" class="${cls}" aria-hidden="true" focusable="false" ${extra}>${body}</svg>`;

/* ---------- trees, snow, sky ---------- */

export function birch(x, y, h, w, seed = 1, { bark = W, shade = L, mark = N, twig = mark } = {}) {
  const r = rnd(seed), lean = (r() - 0.5) * h * 0.07, top = y - h;
  const cx = (t) => x + lean * t * t, hw = (t) => w * (0.5 - 0.42 * t);
  let s = "";
  for (let i = 0; i < 7; i++) {
    const t = 0.42 + r() * 0.52, side = i % 2 ? 1 : -1, len = h * (0.1 + r() * 0.13) * (1.25 - t), bx = cx(t), by = y - h * t;
    s += `<path d="M${f(bx)} ${f(by)}q${f(side * len * 0.55)} ${f(-len * 0.35)} ${f(side * len)} ${f(-len * 1.15)}" fill="none" stroke="${twig}" stroke-width="${f(Math.max(0.8, w * 0.13))}" stroke-linecap="round"/>`;
  }
  s += `<path d="M${f(x - w * 0.62)} ${y}Q${f(x - hw(0.1))} ${f(y - h * 0.06)} ${f(cx(0.5) - hw(0.5))} ${f(y - h * 0.5)}L${f(cx(1) - hw(1))} ${top}h${f(hw(1) * 2)}L${f(cx(0.5) + hw(0.5))} ${f(y - h * 0.5)}Q${f(x + hw(0.1))} ${f(y - h * 0.06)} ${f(x + w * 0.62)} ${y}z" fill="${bark}"/>`;
  s += `<path d="M${f(x + w * 0.2)} ${y}L${f(cx(0.5) + hw(0.5) * 0.35)} ${f(y - h * 0.5)}L${f(cx(1) + hw(1) * 0.3)} ${top}h${f(hw(1) * 0.7)}L${f(cx(0.5) + hw(0.5))} ${f(y - h * 0.5)}L${f(x + w * 0.62)} ${y}z" fill="${shade}"/>`;
  for (let t = 0.05; t < 0.96; t += 0.045 + r() * 0.07) {
    const k = hw(t), yy = f(y - h * t), left = r() < 0.55, len = k * (0.5 + r() * 1.05), th = f(Math.max(0.7, w * (0.05 + r() * 0.1)));
    const a = left ? cx(t) - k : cx(t) + k;
    s += `<path d="M${f(a)} ${f(yy - th)}q${f((left ? 1 : -1) * len)} ${th} 0 ${f(th * 2)}z" fill="${mark}"/>`;
  }
  return `<g>${s}</g>`;
}

const flakes = (w, h, n, seed, fill = W) => { const r = rnd(seed); let s = ""; for (let i = 0; i < n; i++) s += `<circle cx="${f(r() * w)}" cy="${f(r() * h)}" r="${f(0.7 + r() * r() * 2.4)}"/>`; return `<g fill="${fill}">${s}</g>`; };

const mountain = (x, y, w, h, body, snow) => `<path d="M${x - w / 2} ${y}C${x - w * 0.26} ${y - h * 0.3} ${x - w * 0.14} ${y - h * 0.72} ${x - w * 0.055} ${y - h}q${w * 0.03} ${h * 0.045} ${w * 0.055} ${h * 0.02}t${w * 0.05} 0C${x + w * 0.14} ${y - h * 0.72} ${x + w * 0.26} ${y - h * 0.3} ${x + w / 2} ${y}z" fill="${body}"/>
  <path d="M${x - w * 0.055} ${y - h}q${w * 0.03} ${h * 0.045} ${w * 0.055} ${h * 0.02}t${w * 0.05} 0C${x + w * 0.1} ${y - h * 0.84} ${x + w * 0.14} ${y - h * 0.7} ${x + w * 0.2} ${y - h * 0.5}l${-w * 0.035} ${-h * 0.05} ${-w * 0.02} ${h * 0.14} ${-w * 0.04} ${-h * 0.19} ${-w * 0.03} ${h * 0.24} ${-w * 0.035} ${-h * 0.25} ${-w * 0.04} ${h * 0.3} ${-w * 0.03} ${-h * 0.29} ${-w * 0.045} ${h * 0.2} ${-w * 0.02} ${-h * 0.17} ${-w * 0.05} ${h * 0.13}C${x - w * 0.14} ${y - h * 0.68} ${x - w * 0.09} ${y - h * 0.86} ${x - w * 0.055} ${y - h}z" fill="${snow}"/>`;

/* ---------- the gate ---------- */

// Timber posts, a beam with snow on it, a hanging sign and a striped bar. x is the middle, y the ground.
export function gate(x, y, k, { bar = "down", sign = "GATE", ja = "", post = S, dark = S2, plate = W, letter = N } = {}) {
  const stripes = Array.from({ length: 9 }, (_, i) => `<path d="M${-72 + i * 17} -72h9l-6 13h-9z" fill="${B}"/>`).join("");
  // Down, the bar crosses the gateway. Up, it has swung round on its post towards you, clear of the way through.
  const arm = bar === "up"
    ? `<g class="art-bar"><path d="M-80 -74L-138 -58V-34L-80 -58z" fill="${W}"/><path d="M-86 -72.300l-9 2.500v18l9-4zM-104 -67.400l-10 2.800v19.600l10-4.400zM-123 -62.100l-11 3v21.800l11-4.700z" fill="${B}"/><path d="M-138 -58l-5-1v25l5 0z" fill="${N}"/></g>`
    : `<g class="art-bar"><path d="M-80 -73H78v14H-80z" fill="${W}"/>${stripes}<path d="M-80 -73H78v2.500H-80z" fill="${W}" opacity="0.5"/><circle cx="0" cy="-66" r="17" fill="${N}"/><circle cx="0" cy="-66" r="14" fill="${W}"/><path d="M-9 -69.500H9v7H-9z" fill="${N}"/></g>`;
  return `<g transform="translate(${x} ${y}) scale(${k})">
    <path d="M-96 2q12-9 26-3 10 3 18 3zM60 2q10-10 24-6 10 2 16 6z" fill="${W}"/>
    <path d="M-88 0V-176h16V0zM72 0V-176h16V0z" fill="${post}"/><path d="M-78 0V-176h6V0zM82 0V-176h6V0z" fill="${dark}"/>
    <path d="M-88 -120l30-38h10l-40 52zM88 -120l-30-38h-10l40 52z" fill="${dark}"/>
    <path d="M-108 -186H108v18H-108z" fill="${post}"/><path d="M-108 -173H108v5H-108z" fill="${dark}"/>
    <path d="M-114 -186q-3-13 12-14 10-10 26-5 16-9 34-1 18-9 38-1 18-8 36 0 16-7 32 1 14-6 26 4 18 0 16 13z" fill="${W}"/>
    <path d="M-114 -186q40 5 74 1 46 5 80 0 40 4 66-1l-2 5q-40 3-66 0-40 5-78 1-40 4-72-1z" fill="${L}"/>
    <path d="M-40 -168v9M40 -168v9" stroke="${N}" stroke-width="2.500"/>
    <g class="art-sign"><rect x="-54" y="-160" width="108" height="42" rx="2.500" fill="${plate}"/><rect x="-50.500" y="-156.500" width="101" height="35" rx="1.500" fill="none" stroke="${letter}" stroke-width="1.600"/>
      <text x="0" y="${ja ? -137 : -131}" text-anchor="middle" font-family="var(--display)" font-weight="800" font-size="${ja ? 18 : 24}" letter-spacing="1.500" fill="${letter}" style="font-stretch:78%">${sign}</text>
      ${ja ? `<text x="0" y="-125" text-anchor="middle" font-family="var(--text)" font-weight="700" font-size="10" letter-spacing="1.500" fill="${letter}" lang="ja">${ja}</text>` : ""}</g>
    ${arm}<path d="M-84 -76h12v20h-12z" fill="${dark}"/>
  </g>`;
}

// A rope on low posts with small pennants. From (x1, y1) to (x2, y2).
export function rope(x1, y1, x2, y2, n, k = 1, { line = S, flag = B, post = S2 } = {}) {
  let s = "";
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, ax = x1 + (x2 - x1) * a, ay = y1 + (y2 - y1) * a, bx = x1 + (x2 - x1) * b, by = y1 + (y2 - y1) * b, sag = 13 * k, my = (ay + by) / 2 + sag;
    s += `<path d="M${f(ax)} ${f(ay)}Q${f((ax + bx) / 2)} ${f(my + sag * 0.6)} ${f(bx)} ${f(by)}" fill="none" stroke="${line}" stroke-width="${f(2.6 * k)}"/>`;
    for (const t of [0.25, 0.5, 0.75]) { const px = ax + (bx - ax) * t, py = ay + (by - ay) * t + sag * 3.2 * t * (1 - t); s += `<path d="M${f(px - 5 * k)} ${f(py)}h${f(10 * k)}l${f(-5 * k)} ${f(13 * k)}z" fill="${flag}"/>`; }
  }
  for (let i = 0; i <= n; i++) { const px = x1 + (x2 - x1) * (i / n), py = y1 + (y2 - y1) * (i / n); s += `<path d="M${f(px - 3 * k)} ${f(py - 8 * k)}h${f(6 * k)}v${f(52 * k)}h${f(-6 * k)}z" fill="${post}"/><path d="M${f(px - 5 * k)} ${f(py - 7 * k)}q${f(5 * k)} ${f(-9 * k)} ${f(10 * k)} 0z" fill="${W}"/><path d="M${f(px - 9 * k)} ${f(py + 45 * k)}q${f(9 * k)} ${f(-8 * k)} ${f(18 * k)} 0z" fill="${W}"/>`; }
  return s;
}

// The printed picture: night, the volcano, birches and the gate with its bar down.
// Taller than it is wide: the scene keeps its shape at the foot and the extra height is sky.
//   at: where the gate stands across the picture. reach: how tall the near birches are. clear: leave the left side open for a title. sky: extra sky on top.
export function poster(w = 480, h = 420, { ja = "", at = 0.5, reach = 0.9, clear = false, sky = 0 } = {}) {
  const H = Math.min(h - sky, w * 0.92), y = (t) => f(h - H * (1 - t)), gx = w * at;
  const back = clear ? [[at - 0.21, 0.73, 0.44, 7, 3], [at - 0.27, 0.72, 0.34, 5, 9]] : [[at - 0.2, 0.74, 0.5, 7, 3], [at + 0.18, 0.73, 0.48, 6, 9], [at + 0.29, 0.735, 0.55, 8, 12]];
  const near = clear ? [[0.955, 0.98, 1.05, 22, 33]] : [[0.075, 0.96, reach, 21, 21], [0.94, 0.98, reach * 1.08, 24, 33], [0.17, 0.88, reach * 0.8, 11, 41]];
  const stand = (list) => list.map(([x, t, k, bw, s]) => birch(f(w * x), y(t), f(H * k), bw, s)).join("");
  return svg(w, h, `
  <rect width="${w}" height="${h}" fill="${N}"/>
  <path d="M0 0H${w}V${y(0.34)}Q${w * 0.5} ${y(0.2)} 0 ${y(0.4)}z" fill="${O}"/>
  ${flakes(w, y(0.62), Math.round(w * h / 4400), 5, L2)}
  ${mountain(clear ? w * (at - 0.1) : w * 0.6, y(0.72), Math.min(w * 0.98, H * 1.5), H * 0.44, I, L)}
  <path d="M0 ${y(0.63)}Q${w * 0.2} ${y(0.55)} ${w * 0.42} ${y(0.63)}T${w} ${y(0.6)}V${h}H0z" fill="${S3}"/>
  <path d="M0 ${y(0.72)}Q${w * 0.24} ${y(0.655)} ${w * 0.52} ${y(0.71)}T${w} ${y(0.68)}V${h}H0z" fill="${L2}"/>
  ${stand(back)}
  <path d="M0 ${y(0.8)}Q${w * 0.3} ${y(0.73)} ${w * 0.6} ${y(0.79)}T${w} ${y(0.77)}V${h}H0z" fill="${F}"/>
  ${rope(-20, y(0.735), f(gx - 91), y(0.755), Math.max(2, Math.round((gx - 71) / 84)), 0.8, { line: N, post: S })}${rope(f(gx + 86), y(0.755), w + 24, y(0.735), Math.max(1, Math.round((w - gx - 62) / 84)), 0.8, { line: N, post: S })}
  ${flakes(w, h, 30, 11)}${gate(gx, y(0.87), 0.98, { ja })}
  ${stand(near)}
  <path d="M0 ${y(0.92)}Q${w * 0.24} ${y(0.85)} ${w * 0.5} ${y(0.91)}T${w} ${y(0.9)}V${h}H0z" fill="${W}"/>
  <path d="M${w * 0.2} ${y(0.955)}q${w * 0.14}-9 ${w * 0.27} 2M${w * 0.62} ${y(0.95)}q${w * 0.1} 9 ${w * 0.22} 0" stroke="${L}" stroke-width="3" fill="none" stroke-linecap="round"/>`, "art-poster", `preserveAspectRatio="${clear ? "xMaxYMax" : "xMidYMax"} slice"`);
}
// The end of the route on the stamp card: the gate as a line drawing in card ink.
export const cardGate = (open) => svg(200, 200, `
  <g fill="none" stroke="var(--ink)" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round">
    ${open ? '<path d="M61 132q14-9 26-30l9 6 8-9 34 33z" fill="var(--frost-line)" stroke-width="2.400"/>' : ""}
    <path d="M58 158V66M142 158V66M46 66h108v-9H46z"/><path d="M44 57q4-10 16-7 12-9 26-3 14-7 28 0 14-6 26 3 14-2 16 7"/>
    <path d="M34 160q18-8 34-2 30 7 60 1 20-7 38 1"/>
    ${open ? '<path d="M142 98l42 14v19l-42-16z" fill="var(--powder-white)"/><path d="M152 102v16M163 106v16M174 109v17"/>' : '<path d="M54 104h92v11H54z" fill="var(--powder-white)"/><path d="M70 104l-6 11M84 104l-6 11M128 104l-6 11M142 104l-6 11"/><circle cx="100" cy="109.500" r="12" fill="var(--powder-white)"/><path d="M95 109.500h10" stroke-width="4"/>'}
  </g>`, "art-cardgate");

/* ---------- people ---------- */

// Front view, standing on skis. About 60 wide and 130 tall at k = 1. x is the middle, y the snow.
export const person = (x, y, k, { jacket = B, dark = B2, legs = N, helmet = W, band = N, pack = false, skis = true, cls = "" } = {}) => `<g ${cls ? `class="${cls}"` : ""}><g transform="translate(${x} ${y}) scale(${k})">
  ${pack ? `<path d="M-21 -88q0-9 9-9h24q9 0 9 9v34h-42z" fill="${S}"/>` : ""}
  ${skis ? `<path d="M-14 -3h8l1 15q-1 9-5 9t-5-9zM6 -3h8l1 15q-1 9-5 9t-5-9z" fill="${jacket === B ? N : B}"/><path d="M-10 6v9M10 6v9" stroke="${W}" stroke-width="1.600"/>` : ""}
  <path d="M-34 -52L-39 0M34 -52L39 0" stroke="${S}" stroke-width="2.400"/><path d="M-43 -5h8M35 -5h8" stroke="${S}" stroke-width="2.200"/>
  <path d="M-15 3q-2 5 4 5t5-5v-10h-9zM15 3q2 5-4 5t-5-5v-10h9z" fill="${O}"/>
  <path d="M-17 -52h34l-1 47h-13l-2-30h-2l-2 30h-13z" fill="${legs}"/>
  <path d="M-17 -12h14v7h-14zM3 -12h14v7H3z" fill="${S}"/>
  <path d="M-19 -90q19-8 38 0 13 5 16 22l3 17-9 3-7-19 1 21q-23 7-46 0l1-21-7 19-9-3 3-17q3-17 16-22z" fill="${jacket}"/>
  <path d="M0 -93v45q12 0 23-3l-1-21 7 19 9-3-3-17q-3-17-16-22-9-4-19-4z" fill="${dark}" opacity="0.55"/>
  <path d="M0 -92v46" stroke="${W}" stroke-width="1.600" opacity="0.8"/>
  <circle cx="-33.500" cy="-49" r="5.500" fill="${O}"/><circle cx="33.500" cy="-49" r="5.500" fill="${O}"/>
  <path d="M-9 -93h18v7q-9 5-18 0z" fill="${band}"/>
  <path d="M-15 -108q0-17 15-17t15 17v6h-30z" fill="${helmet}"/><path d="M0 -125q15 0 15 17v6H6z" fill="${L}"/>
  <path d="M-12 -103h24v6q-6 9-12 9t-12-9z" fill="${band}"/>
  <path d="M-15.500 -110h31v9q-1 4-6 4h-6l-3.500-3-3.500 3h-6q-5 0-6-4z" fill="${O}"/><path d="M-12 -107.500h24v6q-1 2-4 2h-4l-4-3-4 3h-4q-3 0-4-2z" fill="${C}"/><path d="M-9 -101l5-6h4l-5 6z" fill="${W}" opacity="0.8"/>
</g></g>`;

const YOU = { jacket: B, dark: B2, legs: N, helmet: W, band: N };
const PAL = { jacket: M, dark: L2, legs: S2, helmet: N, band: B };
const PAL2 = { jacket: I, dark: N, legs: S, helmet: L, band: W };

// Two friends by the hut door, and you.
export const doorScene = () => svg(640, 340, `
  <rect width="640" height="340" fill="${S3}"/>
  ${Array.from({ length: 11 }, (_, i) => `<path d="M${i * 62 + 8} 0V292" stroke="${N}" stroke-width="2.500"/><path d="M${i * 62 + 10.500} 0V292" stroke="${S2}" stroke-width="1"/>`).join("")}
  <path d="M0 292H640V340H0z" fill="${N}"/><path d="M0 292H640v4H0z" fill="${O}"/>
  <path d="M250 40h140v252H250z" fill="${O}"/><path d="M258 48h124v244H258z" fill="${S2}"/>
  <path d="M289 48v244M320 48v244M351 48v244" stroke="${S3}" stroke-width="2.500"/>
  <path d="M272 64h96v92h-96z" fill="${O}"/><path d="M277 69h86v82h-86z" fill="${I}"/>
  <path d="M277 126q24-12 44-4t42-5v34h-86z" fill="${F}"/>${birch(294, 140, 66, 6, 4)}${birch(346, 138, 62, 5, 8)}${flakes(82, 60, 14, 3).replace("<g ", '<g transform="translate(279 71)" ')}
  <path d="M320 69v82M277 110h86" stroke="${O}" stroke-width="4"/><circle cx="270" cy="184" r="5" fill="${L2}"/>
  <path d="M36 72H206v10H36zM434 72H604v10H434z" fill="${S}"/>
  ${[60, 104, 148, 188, 456, 500, 544, 586].map((x) => `<path d="M${x} 82v8q0 5 5 5" fill="none" stroke="${L2}" stroke-width="3" stroke-linecap="round"/>`).join("")}
  <path d="M452 92q-15 5-13 40 1 28-5 44 17 5 36 0-4-16-3-44 1-35-15-40z" fill="${S}"/><path d="M544 92q-9 17-10 30h22q-2-13-12-30z" fill="${B}"/><path d="M530 122h28v6h-28z" fill="${W}"/>
  <path d="M598 292l-7-190 6-7 6 7-1 190z" fill="${L2}"/><path d="M614 292l-5-184 6-7 6 7-2 184z" fill="${L}"/><path d="M590 214h30v7h-30z" fill="${N}"/>
  ${person(94, 318, 1.42, { ...PAL, pack: true, skis: false })}${person(186, 324, 1.42, { ...PAL2, pack: true, skis: false })}
  ${person(486, 324, 1.42, { ...YOU, pack: true, skis: false, cls: "art-you" })}`, "art-scene", 'preserveAspectRatio="xMidYMid slice"');

// A wide slope seen from across the valley. One skier goes from the ridge to the foot of it.
const slopeGround = (far = "") => `
  <rect width="640" height="360" fill="${I}"/><path d="M0 0H640V54Q320 20 0 66z" fill="${N}"/>
  ${mountain(520, 130, 330, 100, "#1D4A76", L)}${far}
  <path d="M0 78Q90 58 190 68T400 62 640 84V360H0z" fill="${M}"/>
  <path d="M0 78Q90 58 190 68T400 62 640 84v11Q520 74 400 74T190 80 0 92z" fill="${W}"/>
  <path d="M640 118Q560 150 520 210T440 300 470 360H640z" fill="${F}"/>
  <path d="M0 150Q70 170 96 230T60 360H0z" fill="${F}"/>
  <path d="M150 128q60 12 118 2M320 176q70 14 130 0M190 236q50 12 110 2M330 300q50 10 96 0M120 312q40 9 90 1" stroke="${L}" stroke-width="3" fill="none" stroke-linecap="round"/>`;

export const TRACK = "M214 98C262 124 306 132 292 158S208 184 214 212 292 236 300 262 262 296 268 326";
export const slopeScene = () => svg(640, 360, `${slopeGround()}
  <path class="art-track" d="${TRACK}" pathLength="1" fill="none" stroke="${L2}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1"/>
  <path class="art-track" d="${TRACK}" pathLength="1" fill="none" stroke="${M}" stroke-width="2.200" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1"/>
  ${[[470, 188, 104, 10, 2], [508, 214, 128, 12, 5], [446, 236, 112, 11, 7], [548, 250, 140, 14, 10], [492, 282, 142, 14, 14], [584, 306, 168, 17, 19], [598, 204, 110, 10, 23], [530, 336, 160, 17, 28]].map(([x, y, h, w, s]) => `<ellipse cx="${x + 6}" cy="${y}" rx="${w * 1.6}" ry="${w * 0.35}" fill="${L}"/>${birch(x, y, h, w, s)}`).join("")}
  <ellipse cx="136" cy="100" rx="17" ry="4" fill="${L}"/>${person(136, 96, 0.36, PAL2)}<ellipse cx="175" cy="98" rx="17" ry="4" fill="${L}"/>${person(175, 94, 0.36, PAL)}
  <g class="art-first"><ellipse cx="214" cy="100" rx="17" ry="4" fill="${L}"/>${person(214, 96, 0.36, YOU)}</g>`, "art-scene", 'preserveAspectRatio="xMidYMid slice"');

// In among the birches. You start half hidden behind a clump of them and move out to where the other two can see you.
export const woodScene = () => svg(640, 350, `
  <rect width="640" height="350" fill="${I}"/><path d="M0 0H640V60Q330 24 0 74z" fill="${N}"/>
  ${mountain(330, 134, 300, 84, "#1D4A76", L)}
  <path d="M0 122Q150 98 320 112T640 100V350H0z" fill="${L2}"/>
  ${[[250, 128, 92, 6, 3], [288, 124, 80, 5, 8], [352, 122, 88, 6, 14], [404, 124, 96, 7, 21], [206, 134, 100, 7, 26], [470, 122, 92, 6, 30], [560, 122, 100, 7, 34]].map(([x, y, h, w, s]) => birch(x, y, h, w, s)).join("")}
  <path d="M0 160Q160 134 330 150T640 138V350H0z" fill="${F}"/>
  ${[[44, 196, 176, 14, 2], [612, 190, 170, 13, 17], [286, 172, 120, 9, 11]].map(([x, y, h, w, s]) => `<ellipse cx="${x + 6}" cy="${y}" rx="${w * 1.6}" ry="${w * 0.35}" fill="${L}"/>${birch(x, y, h, w, s)}`).join("")}
  <path d="M0 224Q180 196 350 214T640 204V350H0z" fill="${M}"/>
  <path d="M196 262q50 9 104 0M330 330q70 9 130-2M64 312q40 8 92 1" stroke="${L}" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path class="art-sight" d="M192 178L372 236" stroke="${B}" stroke-width="3" stroke-dasharray="3 8" stroke-linecap="round" fill="none" opacity="0"/>
  <ellipse cx="118" cy="240" rx="30" ry="6" fill="${L}"/>${person(118, 234, 0.72, PAL2)}<ellipse cx="172" cy="248" rx="30" ry="6" fill="${L}"/>${person(172, 242, 0.72, PAL)}
  <g class="art-hide"><ellipse cx="536" cy="306" rx="42" ry="8" fill="${L}"/>${person(536, 298, 1, YOU)}</g>
  ${[[506, 304, 262, 21, 5], [566, 312, 280, 24, 19], [536, 324, 236, 17, 28]].map(([x, y, h, w, s]) => `<ellipse cx="${x + 8}" cy="${y}" rx="${w * 1.6}" ry="${w * 0.35}" fill="${L}"/>${birch(x, y, h, w, s)}`).join("")}`, "art-scene", 'preserveAspectRatio="xMidYMid slice"');

// A rope across the slope with somebody's fresh tracks on the far side of it.
export const ropeScene = () => svg(640, 340, `
  <rect width="640" height="340" fill="${I}"/><path d="M0 0H640V46Q320 14 0 60z" fill="${N}"/>
  ${mountain(150, 122, 360, 96, "#1D4A76", L)}
  <path d="M0 84Q130 58 280 74T640 66V340H0z" fill="${M}"/><path d="M0 84Q130 58 280 74T640 66v11Q440 72 280 86T0 98z" fill="${W}"/>
  <path d="M640 96Q540 130 470 122T330 150 180 142 0 164V200H640z" fill="${F}"/>
  ${[0, 1].map((i) => `<path d="M${392 + i * 9} 254C${372 + i * 9} 222 ${430 + i * 9} 210 ${424 + i * 9} 186S${356 + i * 9} 168 ${366 + i * 9} 146 ${426 + i * 9} 126 ${416 + i * 9} 108 ${380 + i * 9} 94 ${388 + i * 9} 82" fill="none" stroke="${i ? L2 : "#8FB3CC"}" stroke-width="${i ? 3.4 : 3.8}" stroke-linecap="round"/>`).join("")}
  ${[[92, 168, 116, 11, 2], [146, 150, 100, 9, 6], [232, 158, 120, 11, 9], [520, 150, 112, 10, 12], [580, 172, 136, 13, 16], [300, 140, 92, 8, 20], [472, 134, 90, 8, 25]].map(([x, y, h, w, s]) => `<ellipse cx="${x + 6}" cy="${y}" rx="${w * 1.6}" ry="${w * 0.35}" fill="${L}"/>${birch(x, y, h, w, s)}`).join("")}
  <path d="M0 250Q160 232 320 246T640 236V340H0z" fill="${W}"/>
  <path d="M60 300q60 10 130 0M420 312q70 10 150-2" stroke="${L}" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${rope(-24, 212, 664, 206, 6, 1.18, { line: N })}
  ${person(196, 310, 0.92, { ...YOU, pack: true })}`, "art-scene", 'preserveAspectRatio="xMidYMid slice"');

// The gate, close up. state: "closed" on a powder morning, "open" with the bar up.
export const gateScene = (state, { sign, ja } = {}) => svg(640, 340, `
  <rect width="640" height="340" fill="${state === "closed" ? S : I}"/><path d="M0 0H640V60Q320 26 0 80z" fill="${state === "closed" ? S2 : N}"/>
  ${state === "closed" ? "" : mountain(150, 220, 460, 150, "#1D4A76", L)}
  <path d="M0 214Q150 186 320 206T640 194V340H0z" fill="${state === "closed" ? L : L2}"/>
  ${[[66, 236, 196, 13, 2], [118, 226, 170, 10, 6], [208, 222, 176, 9, 9], [438, 220, 168, 9, 12], [520, 228, 184, 11, 16], [586, 238, 208, 15, 20], [268, 216, 150, 7, 27], [390, 214, 150, 7, 31]].map(([x, y, h, w, s]) => birch(x, y, h, w, s)).join("")}
  <path d="M0 250Q160 226 330 244T640 232V340H0z" fill="${F}"/>
  ${rope(-24, 226, 196, 236, 2, 1.1, { line: N })}${rope(444, 236, 664, 224, 2, 1.1, { line: N })}
  ${gate(320, 290, 1.28, { bar: state === "closed" ? "down" : "up", sign, ja })}
  <path d="M0 296Q150 276 320 290T640 280V340H0z" fill="${W}"/><path d="M70 318q60 9 130 0M430 320q60 9 130-1" stroke="${L}" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${flakes(640, 330, state === "closed" ? 110 : 26, 7)}`, "art-scene", 'preserveAspectRatio="xMidYMid slice"');

/* ---------- the hill on the forecast board ---------- */

// A side view: a gentle shoulder, a face drawn at about 38 degrees, and flat ground below. zones are the parts you can press.
export const HILL = { top: "M24 74L190 62L214 82V260H24z", face: "M200 64L406 224V260H200z", flat: "M392 214L420 226H596V260H392z" };
export const hill = () => svg(620, 270, `
  <path d="M24 74Q110 58 190 62Q206 64 222 80L398 218Q412 228 436 228H596V262H24z" fill="${F}"/>
  <path d="M24 74Q110 58 190 62Q206 64 222 80L398 218Q412 228 436 228H596" fill="none" stroke="${I}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
  <g class="art-slab" opacity="0"><path d="M222 80L330 165l-12 13L208 92z" fill="${B}"/><path d="M214 86l-9 9" stroke="${I}" stroke-width="3"/>
    <path d="M338 160Q398 206 440 212H548" fill="none" stroke="${B}" stroke-width="4" stroke-dasharray="9 8" stroke-linecap="round"/><path d="M544 203l13 9-13 9" fill="none" stroke="${B}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>
  ${[[70, 70, 40, 2], [96, 67, 48, 5], [130, 64, 38, 8], [500, 228, 50, 11], [526, 228, 42, 14], [560, 228, 54, 17]].map(([x, y, h, s]) => birch(x, y, h, 5, s, { shade: L, mark: I, bark: W, twig: I })).join("")}`, "art-hill");

/* ---------- the bench: pack and kit ---------- */

// Each thing is drawn in a 120 by 120 box.
export const ITEMS = {
  transceiver: `<path d="M44 18C30 4 20 22 30 40M76 18c14-14 24 4 14 22" fill="none" stroke="${B}" stroke-width="6" stroke-linecap="round"/>
    <path d="M38 16h44q8 0 9 8l3 66q0 14-12 15H38q-12-1-12-15l3-66q1-8 9-8z" fill="${N}"/><path d="M70 16h12q8 0 9 8l3 66q0 14-12 15H70z" fill="${O}"/>
    <rect x="37" y="26" width="46" height="36" rx="3" fill="${F}"/><path d="M60 31l10 12h-6v13h-8V43h-6z" fill="${I}"/><path d="M41 57h7M72 57h7" stroke="${I}" stroke-width="2.500"/>
    <circle cx="60" cy="82" r="13" fill="${S}"/><circle cx="60" cy="82" r="8" fill="${B}"/><path d="M36 74v16M84 74v16" stroke="${S}" stroke-width="4" stroke-linecap="round"/>`,
  probe: `<g stroke-linecap="round"><path d="M22 104L70 14" stroke="${S}" stroke-width="7"/><path d="M36 108L84 18" stroke="${B}" stroke-width="7"/><path d="M50 110L98 20" stroke="${L2}" stroke-width="7"/><path d="M64 112L108 32" stroke="${N}" stroke-width="7"/></g>
    <path d="M70 14q8-10 14 4M36 108q7 8 14 2M98 20q9-8 10 12" fill="none" stroke="${I}" stroke-width="2.500"/>
    <path d="M36 62l54 28-6 12-54-28z" fill="${N}"/><path d="M40 69l45 23" stroke="${C}" stroke-width="3"/>`,
  shovel: `<path d="M60 8h26q5 0 5 5t-5 5h-8v36h-10V18h-8q-5 0-5-5t5-5z" fill="${N}" transform="translate(-13 0)"/>
    <path d="M55 40h10v24H55z" fill="${S}"/><path d="M34 60h52l5 8-3 30q-14 16-28 18-14-2-28-18l-3-30z" fill="${B}"/><path d="M60 60h26l5 8-3 30q-14 16-28 18z" fill="${B2}"/>
    <path d="M46 68v30M74 68v30" stroke="${N}" stroke-width="3" stroke-linecap="round" opacity="0.55"/><path d="M53 54h14v24q-7 8-14 0z" fill="${N}"/><path d="M34 60h52" stroke="${W}" stroke-width="2.500" opacity="0.7"/>`,
  thermos: `<path d="M44 14h32q4 0 4 4v16H40V18q0-4 4-4z" fill="${S}"/><path d="M40 26h40" stroke="${N}" stroke-width="2.500"/><path d="M36 34h48v70q0 8-8 8H44q-8 0-8-8z" fill="${M}"/><path d="M66 34h18v70q0 8-8 8H66z" fill="${L2}"/><path d="M36 60h48v22H36z" fill="${B}"/><path d="M46 78l9-12 7 8 5-5 8 9z" fill="${W}"/><path d="M36 34h48v70q0 8-8 8H44q-8 0-8-8z" fill="none" stroke="${S}" stroke-width="2"/>`,
  camera: `<path d="M22 40h20l7-11h22l7 11h20q6 0 6 6v44q0 6-6 6H22q-6 0-6-6V46q0-6 6-6z" fill="${N}"/><path d="M16 56h88v24H16z" fill="${S}"/><circle cx="60" cy="68" r="24" fill="${O}"/><circle cx="60" cy="68" r="18" fill="${I}"/><circle cx="60" cy="68" r="10" fill="${B}"/><path d="M50 60q4-7 11-7" stroke="${W}" stroke-width="3.500" fill="none" stroke-linecap="round"/><rect x="84" y="45" width="12" height="6" rx="1.500" fill="${C}"/><path d="M26 34h10v6H26z" fill="${S}"/>`,
  map: `<path d="M14 32l30-10 32 10 30-10v66l-30 10-32-10-30 10z" fill="${W}"/><path d="M44 22l32 10v66L44 88z" fill="${F}"/><path d="M14 32l30-10 32 10 30-10v66l-30 10-32-10-30 10z" fill="none" stroke="${S}" stroke-width="2.500" stroke-linejoin="round"/><path d="M44 22v66M76 32v66" stroke="${L2}" stroke-width="2"/>
    <path d="M24 84l18-34 12 16 14-26 26 42" fill="none" stroke="${I}" stroke-width="3" stroke-linejoin="round"/><path d="M68 42q-10 12 2 20t-4 22" fill="none" stroke="${B}" stroke-width="4" stroke-linecap="round"/><path d="M32 40h8v8h-8z" fill="${N}"/><path d="M90 40l6 6-6 6-6-6z" fill="${N}"/>`,
  snack: `<path d="M60 18q8 0 13 9l31 54q8 18-11 21H27q-19-3-11-21l31-54q5-9 13-9z" fill="${W}"/><path d="M60 18q8 0 13 9l31 54q8 18-11 21H70z" fill="${F}"/><path d="M60 18q8 0 13 9l31 54q8 18-11 21H27q-19-3-11-21l31-54q5-9 13-9z" fill="none" stroke="${L2}" stroke-width="2.500"/><path d="M42 62h36v40H42z" fill="${N}"/><path d="M42 62h36" stroke="${S}" stroke-width="2.500"/>
    <g fill="${L2}"><ellipse cx="54" cy="36" rx="4" ry="2" transform="rotate(-30 54 36)"/><ellipse cx="68" cy="46" rx="4" ry="2" transform="rotate(20 68 46)"/><ellipse cx="32" cy="82" rx="4" ry="2" transform="rotate(-50 32 82)"/><ellipse cx="90" cy="78" rx="4" ry="2" transform="rotate(40 90 78)"/><ellipse cx="50" cy="52" rx="4" ry="2" transform="rotate(10 50 52)"/></g>`,
  gloves: `<g transform="rotate(9 78 66)"><path d="M56 104V52q0-12 10-12h24q12 0 12 14v50z" fill="${S2}"/><path d="M58 70q-14-4-12-16t12-8z" fill="${S2}"/><path d="M52 92h54v18H52z" fill="${L2}"/></g>
    <g transform="rotate(-8 44 62)"><path d="M22 98V34q0-14 12-14h20q13 0 13 16v62z" fill="${I}"/><path d="M64 66q17-3 16-17T66 40z" fill="${I}"/><path d="M34 22v28M45 20v30M56 22v28" stroke="${N}" stroke-width="2.500" stroke-linecap="round"/><path d="M18 84h54v20H18z" fill="${B}"/><path d="M18 92h54" stroke="${W}" stroke-width="2.500"/></g>`
};
export const item = (id, cls = "") => svg(120, 120, ITEMS[id], cls);

// Where each thing sits when it is in the pack: x, y, scale, turn. Drawn back to front.
const IN = [["probe", 34, 8, 1.25, -14], ["map", 150, 34, 0.95, 12], ["shovel", 168, 2, 1.2, 10], ["thermos", 96, 26, 1.1, -5], ["gloves", 52, 70, 0.85, -12], ["camera", 156, 84, 0.85, 7], ["snack", 116, 88, 0.72, -6], ["transceiver", 78, 70, 0.98, 5]];
export const pack = () => svg(320, 372, `
  <ellipse cx="160" cy="354" rx="138" ry="12" fill="${L2}"/>
  <path d="M70 128Q66 74 98 70H222Q254 74 250 128V210H70z" fill="${O}"/><path d="M136 72q0-28 24-28t24 28" fill="none" stroke="${N}" stroke-width="9"/>
  <path d="M80 130q0-44 26-48H214q26 4 26 48v70H80z" fill="${S3}"/>
  ${IN.map(([id, x, y, k, r]) => `<g class="art-in" data-in="${id}" transform="translate(${x} ${y}) rotate(${r} 60 60) scale(${k})">${ITEMS[id]}</g>`).join("")}
  <path d="M46 196q-18 6-16 34l5 76q2 22 20 24l14-6V190zM274 196q18 6 16 34l-5 76q-2 22-20 24l-14-6V190z" fill="${B2}"/>
  <path d="M58 172q50 20 102 20t102-20q10 0 11 12l5 128q1 34-32 36H74q-33-2-32-36l5-128q1-12 11-12z" fill="${B}"/>
  <path d="M208 187q30-5 54-15 10 0 11 12l5 128q1 34-32 36h-46q22-70 8-161z" fill="${B2}"/>
  <path d="M58 172q50 20 102 20t102-20" fill="none" stroke="${N}" stroke-width="6" stroke-linecap="round"/><path d="M58 180q50 20 102 20t102-20" fill="none" stroke="${W}" stroke-width="1.800" stroke-dasharray="6 5" opacity="0.75"/>
  <path d="M84 244h152q10 0 10 10v58q0 14-14 14H88q-14 0-14-14v-58q0-10 10-10z" fill="${N}" opacity="0.92"/><path d="M84 256h152" stroke="${L2}" stroke-width="3" stroke-dasharray="4 3"/><path d="M226 256l10 17" stroke="${W}" stroke-width="4" stroke-linecap="round"/>
  <path d="M112 312l28-32 16 18 12-14 30 28z" fill="none" stroke="${W}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M100 190v54M220 190v54" stroke="${N}" stroke-width="9"/><path d="M92 214h16v12H92zM212 214h16v12h-16z" fill="${L2}"/>`, "art-pack");

/* ---------- small things ---------- */

export const roof = () => svg(1000, 64, `<path d="M18 64L60 30H940L982 64z" fill="${S2}"/><path d="M18 64L30 54H970L982 64z" fill="${N}"/>
  <path d="M34 54q-14-3-8-13 6-9 24-10 26-20 70-16 60-14 118-4 70-12 138 0 74-10 148 0 70-11 140 1 66-10 122 2 60-10 104 6 42-2 62 11 24 2 26 13 2 9-14 10-20 7-46 1-30 8-66 0-46 8-90 1-60 8-120 0-66 8-132 0-60 7-128 0-54 8-110 0-48 7-92 0-32 6-60-1-20 5-36-1z" fill="${W}"/>
  <path d="M60 51q24 6 48 0 44 7 92 0 56 7 110 0 68 7 128 0 66 8 132 0 60 8 120 0 44 7 90-1 36 8 66 0" fill="none" stroke="${L}" stroke-width="3"/>`, "art-roof", 'preserveAspectRatio="none"');

export const arrowUp = (cls = "") => svg(100, 100, '<path d="M50 6L88 52H64V94H36V52H12z" fill="currentColor"/>', cls);
export const chevron = (cls = "") => svg(24, 24, '<path d="M15 4L7 12l8 8" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="square"/>', cls);

// The rubber stamp as it comes down on the card: a round wooden block and a turned handle, seen from above.
export const rubber = () => svg(200, 200, `<circle cx="100" cy="104" r="96" fill="${O}" opacity="0.22"/><circle cx="100" cy="100" r="94" fill="${S2}"/><circle cx="100" cy="100" r="94" fill="none" stroke="${N}" stroke-width="4"/><circle cx="100" cy="100" r="82" fill="none" stroke="${S}" stroke-width="2.500"/>
  <path d="M30 84q70-16 140 0M24 112q76 16 152 0M44 58q56-12 112 0M44 144q56 12 112 0" stroke="${S3}" stroke-width="2.500" fill="none"/>
  <circle cx="103" cy="106" r="47" fill="${O}" opacity="0.4"/><circle cx="100" cy="98" r="45" fill="${S}"/><circle cx="100" cy="98" r="45" fill="none" stroke="${S2}" stroke-width="4"/><path d="M70 82q12-20 34-20" stroke="${L2}" stroke-width="7" stroke-linecap="round" fill="none"/>`, "art-rubber");
