// The mountain as pure maths. No three.js in here, so it can be checked in Node.
// Units are metres. Y is up. The summit sits near z = 0 and the fall line runs towards +z.
// The village is near z = 1480 at y = 0.

import { reliefAt } from "./relief.js";
const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
export function fbm(x, z, oct) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); a *= 0.5; f *= 2.03; }
  return s;
}
function ridged(x, z) {
  let s = 0, a = 0.55, f = 1;
  for (let i = 0; i < 4; i++) { const n = 1 - Math.abs(vnoise(x * f, z * f) * 2 - 1); s += a * n * n; a *= 0.5; f *= 2.1; }
  return s;
}
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Noise with no grain to it. The noise above is laid on a square lattice, and a ridge drawn from it runs in boxes:
// fine for drifts a few metres across, wrong for a mountain. This one is used for every landform bigger than a roller.
function gnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a0 = hash2(ix, iz) * TAU, a1 = hash2(ix + 1, iz) * TAU, a2 = hash2(ix, iz + 1) * TAU, a3 = hash2(ix + 1, iz + 1) * TAU;
  const a = Math.cos(a0) * fx + Math.sin(a0) * fz, b = Math.cos(a1) * (fx - 1) + Math.sin(a1) * fz;
  const c = Math.cos(a2) * fx + Math.sin(a2) * (fz - 1), d = Math.cos(a3) * (fx - 1) + Math.sin(a3) * (fz - 1);
  return (a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz) * 1.41;
}
// about -1..1; every layer is turned as well as shrunk, so no direction is favoured
export function gfbm(x, z, oct) {
  let s = 0, a = 0.5;
  for (let i = 0; i < oct; i++) { s += a * gnoise(x, z); a *= 0.5; const t = 1.62 * x - 1.22 * z; z = 1.22 * x + 1.62 * z + 7.3; x = t - 3.1; }
  return s;
}
// ridges that branch: where one layer makes a crest the next layer is laid on stronger, so spurs grow off ridgelines
// and the valleys between stay plain. About 0..1.
export function crags(x, z, oct) {
  let s = 0, a = 0.5, w = 1;
  for (let i = 0; i < oct; i++) {
    const g = gnoise(x, z); let n = 1.07 - Math.sqrt(g * g + 0.005); n *= n * w; w = clamp(n * 1.8, 0, 1); // crests rounded, as deep snow leaves them
    s += a * n; a *= 0.5; const t = 1.62 * x - 1.22 * z; z = 1.22 * x + 1.62 * z + 7.3; x = t - 3.1;
  }
  return s;
}

// ---------- the fall line ----------
export const Z_MIN = -560, Z_MAX = 1700, X_HALF = 430;
export const RUN_Z0 = 74, RUN_Z1 = 1392;      // where the skier drops in and where they stop
export const TREELINE_Z = 610;                // birch start here
export const VILLAGE_Z = 1480;

function slopeAt(z) {
  // tan of the pitch along the fall line
  let s = 0.02;
  s += smooth(40, 135, z) * 0.46;      // roll over into the bowl, about 26 degrees
  s -= smooth(520, 730, z) * 0.21;     // eases into the trees, about 15 degrees
  s -= smooth(1150, 1340, z) * 0.22;   // run-out
  s -= smooth(1340, 1430, z) * 0.05;   // flat village
  if (z < 0) s = lerp(0.02, -0.05, smooth(0, -140, z)); // behind the summit the ground dips a little before the headwall
  return s;
}
const PROFILE_STEP = 2;
const profile = (() => {
  const n = Math.ceil((Z_MAX - Z_MIN) / PROFILE_STEP) + 1, t = new Float32Array(n);
  // integrate from the village upwards so the village is y = 0
  const iVillage = Math.round((1440 - Z_MIN) / PROFILE_STEP);
  for (let i = iVillage - 1; i >= 0; i--) t[i] = t[i + 1] + slopeAt(Z_MIN + (i + 0.5) * PROFILE_STEP) * PROFILE_STEP;
  for (let i = iVillage + 1; i < n; i++) t[i] = t[i - 1] - slopeAt(Z_MIN + (i - 0.5) * PROFILE_STEP) * PROFILE_STEP * 0;
  return t;
})();
function base(z) {
  const f = clamp((z - Z_MIN) / PROFILE_STEP, 0, profile.length - 1.001), i = Math.floor(f);
  return lerp(profile[i], profile[i + 1], f - i);
}
export const axisX = (z) => 16 * Math.sin(z / 250) + 9 * Math.sin(z / 97 + 1.3);

// The two old summits survive only as their lowest skirts on the skied side, which is all of them anybody skis or stands on.
const cone = (u) => Math.pow(u, 1.7) * 0.72 + Math.pow(u, 5) * 0.28;
function skirt(x, z, cx, cz, H, R, stretch) {
  const d = Math.hypot(x - cx, (z - cz) * stretch), t = Math.max(0, 1 - d / R);
  if (t <= 0 || t >= 0.42 || z < -140) return 0;
  return H * cone(t) * (0.8 + 0.45 * ridged(x / 150 + 3.1, z / 150 - 1.7)) * (1 - smooth(0.2, 0.42, t)) * smooth(-140, -20, z);
}

// Noise that also reports its slope, and land built from it the way water leaves land: each finer layer is laid on thinner
// wherever the layers above it are already steep, so ridges run long and the valleys between them stay smooth.
const _n = [0, 0, 0];
function vnoised(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const dux = 30 * fx * fx * (fx * (fx - 2) + 1), duz = 30 * fz * fz * (fz * (fz - 2) + 1);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1), k = a - b - c + d;
  _n[0] = a + (b - a) * ux + (c - a) * uz + k * ux * uz; _n[1] = dux * (b - a + k * uz); _n[2] = duz * (c - a + k * ux);
  return _n;
}
export function worn(x, z, oct) {
  let s = 0, a = 0.5, dx = 0, dz = 0;
  for (let i = 0; i < oct; i++) {
    const n = vnoised(x, z); dx += n[1]; dz += n[2];
    s += a * n[0] / (1 + dx * dx + dz * dz);
    a *= 0.5; const t = 1.6 * x - 1.2 * z; z = 1.2 * x + 1.6 * z; x = t;
  }
  return s;
}

// The top station stands on the mountain's shoulder. Behind it the ground swells into the true summit, a bald dome,
// with a lower knoll across a saddle. Nothing starts within 130 m of the middle of the summit flat, so the ground the
// lift and the signs stand on is untouched.
const WALL = { x: -20, z: 40 };
const DOMES = [
  { x: -190, z: -335, H: 88, a: 350, b: 270, c: Math.cos(0.5), s: Math.sin(0.5) },
  { x: 215, z: -215, H: 46, a: 260, b: 200, c: Math.cos(-0.7), s: Math.sin(-0.7) }
];
function crown(x, z) {
  const r = Math.hypot(x - WALL.x, z - WALL.z);
  if (r < 130 || z > 140) return 0;
  // nothing out here is a circle: the plan of each dome is pushed about before it is measured
  const wx = x + 110 * (fbm(x / 210 + 4.4, z / 210 - 9.2, 2) - 0.5), wz = z + 110 * (fbm(x / 210 - 7.7, z / 210 + 2.6, 2) - 0.5);
  let y = 0;
  for (const d of DOMES) {
    const dx = wx - d.x, dz = wz - d.z, u = (dx * d.c + dz * d.s) / d.a, v = (dz * d.c - dx * d.s) / d.b, q = u * u + v * v;
    if (q < 1) y += d.H * (1 - q) * (1 - q);
  }
  // the saddle between them is a broad swell, not a notch
  const A = DOMES[0], B = DOMES[1], ex = B.x - A.x, ez = B.z - A.z, f = clamp(((wx - A.x) * ex + (wz - A.z) * ez) / (ex * ex + ez * ez), 0, 1);
  const off = Math.hypot(wx - A.x - ex * f, wz - A.z - ez * f) / 210;
  if (off < 1) y += 24 * (1 - off * off) * (1 - off * off);
  // shoulders and shallow gullies, deeper the higher the ground stands
  y *= 0.95 + 0.4 * gfbm(x / 300 + 12.3, z / 300 - 5.1, 3);
  return y * smooth(130, 250, r) * smooth(140, 20, z);
}

// The arms: either side of the bowl the mountain runs down as a ridge. Up by the summit there is no arm, and the
// shoulder just rounds off towards its edge. The foot is where the old slope began, so nothing moves on the map itself.
function arms(x, z, ax) {
  if (ax <= 270) return 0;
  const k = x > 0 ? 3.1 : 8.6, zz = x > 0 ? z + 137 : z;
  const foot = 270 + 40 * vnoise(zz / 120, k), t = clamp((ax - foot) / (425 - foot), 0, 1);
  const low = smooth(60, 520, z), tall = 82 * (0.55 + 0.9 * vnoise(zz / 340, k + 2.4)) * (1 - 0.45 * smooth(1250, 1420, z));
  const rise = lerp(-26, tall, low) * t * t * (3 - 2 * t);   // eases out at the crest, so no edge runs along it
  return rise + gfbm(x / 250 + k, z / 250 - k, 4) * 40 * t * low;
}

// The mountain as a whole. The runs lie in a bowl cut into its southern face; this is the skin of that face, measured
// down the fall line as if the bowl had never been cut, and never rising on the way down.
const PEAK = { x: -120, z: -380 };
const SKIN_STEP = 4, SKIN_Z0 = -40;
const skinTable = (() => {
  const n = Math.ceil((2400 - SKIN_Z0) / SKIN_STEP) + 1, t = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const z = SKIN_Z0 + i * SKIN_STEP;
    t[i] = base(z) + lerp(-10, 110, smooth(-40, 520, z)) * (1 - smooth(1100, 1500, z));
    if (i && t[i] > t[i - 1]) t[i] = t[i - 1];
  }
  return t;
})();
function skin(z) {
  const f = clamp((z - SKIN_Z0) / SKIN_STEP, 0, skinTable.length - 1.001), i = Math.floor(f);
  return lerp(skinTable[i], skinTable[i + 1], f - i);
}
// Beyond the arms and behind the summit the same mountain carries on. It is the end of a long ridge: behind the peak
// the ground stays high and runs back to join the range, and to either side it falls away, ribbed with spurs, to rolling
// low country. Close in it is still the ground the arms left; further out it is this.
// Nothing changes within 280 m of the fall line or in front of the peak, so the map people ski is untouched.
function massif(x, z, ax, y) {
  const wx = x + 170 * gfbm(x / 900 + 3.1, z / 900 - 7.7, 2), wz = z + 170 * gfbm(x / 900 - 5.2, z / 900 + 1.4, 2);
  const lat = Math.max(0, Math.abs(wx - axisX(z)) - 400), back = Math.max(0, PEAK.z - wz);
  if (lat <= 0 && back <= 0) return y;
  const zr = Math.max(z, PEAK.z), fwd = zr - PEAK.z + 0.42 * back, zeff = PEAK.z + Math.sqrt(fwd * fwd + 1.32 * lat * lat);
  const w = smooth(0, 260, lat + back), high = skin(zeff);
  const spurs = (crags(wx / 760 + 31.4, wz / 760 - 12.9, 3) - 0.42) * 150 * clamp(high / 260, 0.04, 1);
  const hills = (gfbm(wx / 1150 - 8.8, wz / 1150 + 4.1, 4) + 0.3) * 85 * (1 - clamp(high / 200, 0, 1)) * smooth(1350, 950, z);
  return high + (y - skin(zr)) * (1 - w) + (spurs + hills) * w;
}
// where stone may break through the snow, 0..1. These hills hold their snow.
export function rockAt(x, z) { return 0; }

// Ground somebody levelled: the bench the top of the lift stands on, and the shelf under the hut by the gate.
const BENCH = { x: -86, z: 26, flat: 17, edge: 40 };
const PADS = [BENCH, { x: 40.6, z: 83.6, flat: 5, edge: 11 }];

// The continuous height function. The mesh samples this; everything placed on the snow uses the mesh sampler below.
export function heightFn(x, z) {
  let y = wild(x, z);
  for (const p of PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d >= p.edge) continue;
    if (p.y === undefined) p.y = wild(p.x, p.z);
    y = lerp(p.y, y, smooth(p.flat, p.edge, d));
  }
  return y;
}
function wild(x, z) {
  const ax = Math.abs(x - axisX(z));
  let y = base(z);
  const inVillage = smooth(1330, 1440, z);
  const walls = lerp(1, 0.55, smooth(560, 760, z)) * (1 - inVillage * 0.8) * smooth(-40, 120, z);
  const s = smooth(60, 330, ax);
  y += 78 * Math.pow(s, 1.55) * walls;                                   // the bowl walls
  y += arms(x, z, ax) * (1 - inVillage * 0.6);
  y += crown(x, z);
  y += skirt(x, z, -205, -310, 265, 440, 1.12) + skirt(x, z, 235, -235, 158, 340, 1.2);
  const rollers = (fbm(x / 165 + 7, z / 165, 4) - 0.47) * 17 + (fbm(x / 36, z / 36 + 4, 3) - 0.46) * 2.1;
  y += rollers * (1 - inVillage) * smooth(-80, 150, z + 60);
  y += (fbm(x / 60, z / 60, 2) - 0.45) * 1.2 * inVillage;                 // the village is not perfectly flat
  return massif(x, z, ax, y) + reliefAt(x, z);
}

// ---------- the grid the mesh is built from ----------
export const grid = (() => {
  const xs = [];
  let x = 0; const half = [0];
  while (x < X_HALF) { const step = lerp(3.2, 7.5, smooth(70, 330, x)); x += step; half.push(Math.min(x, X_HALF)); }
  for (let i = half.length - 1; i > 0; i--) xs.push(-half[i]);
  for (let i = 0; i < half.length; i++) xs.push(half[i]);
  const dz = 5.2, nz = Math.ceil((Z_MAX - Z_MIN) / dz) + 1, nx = xs.length;
  const ys = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) ys[j * nx + i] = heightFn(xs[i], Z_MIN + j * dz);
  return { xs: Float32Array.from(xs), nx, nz, dz, ys };
})();

function col(x) {
  const xs = grid.xs; let lo = 0, hi = grid.nx - 1;
  if (x <= xs[0]) return 0; if (x >= xs[hi]) return hi - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
  return lo;
}
// Height of the rendered surface (exact to the triangles), so nothing floats or sinks.
export function heightAt(x, z) {
  const { xs, nx, nz, dz, ys } = grid;
  const i = col(x), fzr = clamp((z - Z_MIN) / dz, 0, nz - 1.0001), j = Math.floor(fzr);
  const fx = clamp((x - xs[i]) / (xs[i + 1] - xs[i]), 0, 1), fz = fzr - j;
  const a = ys[j * nx + i], b = ys[j * nx + i + 1], c = ys[(j + 1) * nx + i], d = ys[(j + 1) * nx + i + 1];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
export function normalAt(x, z, out) {
  const e = 1.6, hx = heightAt(x + e, z) - heightAt(x - e, z), hz = heightAt(x, z + e) - heightAt(x, z - e);
  const nx = -hx, ny = 2 * e, nz = -hz, l = Math.hypot(nx, ny, nz);
  out[0] = nx / l; out[1] = ny / l; out[2] = nz / l; return out;
}

// ---------- the skier's line: linked turns that tighten in the trees ----------
const PATH_STEP = 1;
const pathTable = (() => {
  const n = Math.ceil((RUN_Z1 - RUN_Z0) / PATH_STEP) + 1, phase = new Float32Array(n);
  for (let i = 1; i < n; i++) {
    const z = RUN_Z0 + i * PATH_STEP;
    const wavelength = lerp(lerp(84, 44, smooth(520, 720, z)), 70, smooth(1230, 1360, z));
    phase[i] = phase[i - 1] + (TAU / wavelength) * PATH_STEP;
  }
  return { n, phase };
})();
function pathPhase(z) {
  const f = clamp((z - RUN_Z0) / PATH_STEP, 0, pathTable.n - 1.001), i = Math.floor(f);
  return lerp(pathTable.phase[i], pathTable.phase[i + 1], f - i);
}
export function pathAmp(z) {
  const open = lerp(26, 8.5, smooth(520, 720, z));
  return open * smooth(RUN_Z0, RUN_Z0 + 46, z) * (1 - smooth(1300, RUN_Z1, z));
}
export const pathX = (z) => axisX(z) + 6 + pathAmp(z) * Math.sin(pathPhase(z));
// signed turn strength, -1..1. Positive means the skier is out on the +x side of the turn.
export const pathTurn = (z) => Math.sin(pathPhase(z)) * smooth(RUN_Z0, RUN_Z0 + 46, z) * (1 - smooth(1300, RUN_Z1, z));

// ---------- the chairlift ----------
export const LIFT = (() => {
  const bottom = { x: -118, z: 1418 }, top = { x: BENCH.x, z: BENCH.z };
  const at = (u) => ({ x: lerp(bottom.x, top.x, u), z: lerp(bottom.z, top.z, u) });
  // nine towers spaced evenly up the line, and one more where the slope rolls over below the top station
  const us = [0];
  for (let k = 1; k <= 9; k++) us.push(k / 10);
  us.push(0.96, 1);
  const N = us.length - 2;
  // the first and last are the stations: their rope height is fixed by the building, so only towers are raised
  // the pack's loading deck is 3.6 m under the rope, so 4.3 leaves it one step above the snow instead of up on a plinth
  const heights = us.map((u, k) => (k === 0 || k === us.length - 1 ? 4.3 : 12));
  const ground = (u) => { const p = at(u); return heightAt(p.x, p.z); };
  // raise towers until the rope clears the snow everywhere
  for (let pass = 0; pass < 6; pass++) {
    for (let k = 0; k < us.length - 1; k++) {
      let worst = 1e9;
      for (let s = 1; s < 24; s++) {
        const f = s / 24, u = lerp(us[k], us[k + 1], f);
        const rope = lerp(ground(us[k]) + heights[k], ground(us[k + 1]) + heights[k + 1], f) - 1.1 * 4 * f * (1 - f);
        worst = Math.min(worst, rope - ground(u));
      }
      const need = k === 0 || k === us.length - 2 ? 3.4 : 7.5; // chairs come in low at the stations
      if (worst < need) {
        const lift = (need - worst) * 0.6, a = k > 0, b = k + 1 < us.length - 1;
        if (a) heights[k] += lift * (b ? 1 : 2);
        if (b) heights[k + 1] += lift * (a ? 1 : 2);
      }
    }
  }
  const towers = us.map((u, k) => { const p = at(u), g = heightAt(p.x, p.z); return { u, x: p.x, z: p.z, ground: g, top: g + heights[k], height: heights[k] }; });
  const length = Math.hypot(top.x - bottom.x, top.z - bottom.z);
  function rope(u) {
    const uu = clamp(u, 0, 1); let k = 0;
    while (k < us.length - 2 && us[k + 1] < uu) k++;
    const f = (uu - us[k]) / (us[k + 1] - us[k]), p = at(uu);
    return { x: p.x, y: lerp(towers[k].top, towers[k + 1].top, f) - 1.1 * 4 * f * (1 - f), z: p.z };
  }
  return { bottom, top, towers, rope, at, length, count: N };
})();

// ---------- where things may stand ----------
export function nearRun(x, z, margin) { return z > RUN_Z0 - 30 && z < RUN_Z1 + 40 && Math.abs(x - pathX(clamp(z, RUN_Z0, RUN_Z1))) < margin; }
export function nearLift(x, z, margin) { const u = clamp((LIFT.bottom.z - z) / (LIFT.bottom.z - LIFT.top.z), 0, 1); return Math.abs(x - LIFT.at(u).x) < margin && z > LIFT.top.z - 20 && z < LIFT.bottom.z + 20; }
export const ALTITUDE_OFFSET = 262; // so the top station reads about 1,308 m, like a certain mountain in Hokkaido
