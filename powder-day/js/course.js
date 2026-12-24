// The three ways down, as pure maths. No three.js in here, so it can be checked in Node.
// Facing downhill (+z), +x is the rider's left: the gate is out to the left, the park is to the right.
import { clamp, lerp, smooth, axisX } from "./land.js";

export const TOP_Z = 62;          // where you stand at the top to choose
export const FINISH_Z = 1387;     // every run ends here, at the bottom post
export const GATE_Z = 100;
export const ROPE_OFF = 27;       // the boundary rope runs this far left of the middle of the groomed run

const easeOut = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return 1 - (1 - t) * (1 - t); };
export const mid = (z) => axisX(z) + 6;                                    // the middle of the groomed run
export const groomedHalf = (z) => lerp(24, 13, smooth(520, 720, z));
const parkOff = (z) => -50 * smooth(TOP_Z, 172, z) * (1 - smooth(520, 640, z));
const gateOff = (z) => (ROPE_OFF + 51 * easeOut(GATE_Z, 250, z)) * (1 - smooth(1080, 1290, z));
// the glade's one sure line weaves, so you still have to turn
const weave = (z) => 5.5 * Math.sin(z / 31) * smooth(560, 640, z) * (1 - smooth(1040, 1110, z));

export const RUNS = {
  groomed: { id: "groomed", centre: mid, half: groomedHalf, start: { z: 74, a: 0 } },
  park: {
    id: "park", centre: (z) => mid(z) + parkOff(z),
    half: (z) => lerp(lerp(22, 11, smooth(70, 160, z)), groomedHalf(z), smooth(560, 640, z)),
    start: { z: 74, a: -0.3 }
  },
  gate: {
    id: "gate", centre: (z) => mid(z) + gateOff(z) + weave(z),
    half: (z) => lerp(lerp(20, 15, smooth(520, 640, z)), groomedHalf(z), smooth(1180, 1290, z)),
    start: { z: GATE_Z - 6, a: Math.atan(51 * 2 / 150) }
  }
};
for (const r of Object.values(RUNS)) r.start.x = r.id === "gate" ? mid(GATE_Z) + ROPE_OFF - 6 * (51 * 2 / 150) : r.centre(r.start.z);
// how far each run has wandered from the groomed one: the way the hill is leading you, without the weave you steer yourself
RUNS.groomed.off = () => 0; RUNS.park.off = parkOff;
// above the gate the line you are set down on runs straight through the middle of it, at the angle the gate stands at
const GATE_RUN = 51 * 2 / 150;      // the lean of gateOff just below the gate: the two must meet without a kink
RUNS.gate.off = (z) => z < GATE_Z ? ROPE_OFF - (GATE_Z - z) * GATE_RUN : gateOff(z);

export const TOP = { x: mid(TOP_Z), z: TOP_Z };
// the gate stands in the rope line. You go through it heading left and down.
export const GATE = { x: mid(GATE_Z) + ROPE_OFF, z: GATE_Z, a: 0.6 };
export const FINISH = { x: mid(FINISH_Z), z: FINISH_Z };

// metres outside the nearest groomed edge (negative on the groomed run or in the park)
export function clearance(x, z) {
  const g = Math.abs(x - mid(z)) - groomedHalf(z);
  return z < 660 ? Math.min(g, Math.abs(x - RUNS.park.centre(z)) - RUNS.park.half(z)) : g;
}
// 1 in the heart of the gate run, 0 well outside it
export function glade(x, z) {
  if (z < GATE_Z - 30 || z > 1300) return 0;
  const h = RUNS.gate.half(z), d = Math.abs(x - RUNS.gate.centre(z));
  return 1 - smooth(h - 4, h + 5, d);
}
// how much of the snow here has been groomed: 1 on the piste, 0 in powder
export function groomed(x, z) {
  if (z < 40 || z > 1440) return 0;
  const edge = 1 - smooth(-3, 1.5, clearance(x, z));
  return edge * smooth(40, 70, z);
}

// ---------- the park ----------
// kind, how far down, how far left of the park's middle, then its size. Everything lines up with the fall line.
const P = (z, dx) => RUNS.park.centre(z) + dx;
export const FEATURES = [
  { kind: "kicker", z: 205, x: P(205, 0), H: 1.1, L: 8, W: 6 },
  { kind: "box", z: 262, x: P(262, 5.5) },
  { kind: "kicker", z: 318, x: P(318, -1), H: 1.6, L: 9, W: 6 },
  { kind: "rail", z: 378, x: P(378, -5.5) },
  { kind: "kicker", z: 440, x: P(440, 1), H: 2.0, L: 10, W: 6.5 },
  { kind: "box", z: 496, x: P(496, -4.5) }
];
for (const f of FEATURES) {
  if (f.kind === "kicker") { f.z0 = f.z - f.L - 1; f.z1 = f.z + 1.6; f.r = f.W / 2 + 2.2; }
  else if (f.kind === "box") { f.z0 = f.z - 6.4; f.z1 = f.z + 3; f.r = 1.5; f.top = 0.46; }
  else { f.z0 = f.z - 8.5; f.z1 = f.z + 3.5; f.r = 1.6; f.top = 1.04; f.end = 0.48; }
}
// shaped snow and steel on top of the hill: metres above the snow that would be there otherwise.
// out.slide comes back 1 while you are on a box or a rail
const _f = { slide: 0 };
export function featureHeight(x, z, out = _f) {
  out.slide = 0;
  if (z < 190 || z > 502) return 0;
  for (const f of FEATURES) {
    if (z < f.z0 || z > f.z1) continue;
    const dx = Math.abs(x - f.x);
    if (dx > f.r) return 0;
    if (f.kind === "kicker") {
      const t = clamp((z - (f.z - f.L)) / f.L, 0, 1), body = z <= f.z ? f.H * t * t : f.H * (1 - smooth(0, 1.3, z - f.z));
      return body * (1 - smooth(f.W / 2, f.W / 2 + 1.9, dx));
    }
    const steel = f.kind === "box" ? 0.32 : 0.3, from = f.kind === "box" ? -3 : -3.5, dz = z - f.z;
    if (dz >= from) { if (dx < steel) { out.slide = 1; return f.kind === "box" ? f.top : lerp(f.top, f.end, (dz - from) / 7); } return 0; }
    // the snow ramp that carries you up onto it
    return f.top * smooth(f.z0 - f.z, from - 0.3, dz) * (1 - smooth(0.7, f.r, dx));
  }
  return 0;
}

// ---------- where a skier may go ----------
// How far outside the allowed snow, in metres (0 inside), and which way is back: +1 means back is towards +x.
const _w = { over: 0, back: 0 };
export function bounds(run, x, z, out = _w) {
  out.over = 0; out.back = 0;
  let lo, hi;
  if (run === "gate") {
    const c = RUNS.gate.centre(z), h = RUNS.gate.half(z) + lerp(26, 9, smooth(520, 640, z)) * (1 - smooth(1180, 1290, z));
    lo = c - h; hi = c + h;
    if (z < 1180) lo = Math.max(lo, mid(z) + ROPE_OFF - 60 * easeOut(GATE_Z + 4, GATE_Z - 6, z)); // not back under the rope
  } else {
    const m = mid(z), g = groomedHalf(z);
    lo = z < 660 ? Math.min(m - g, RUNS.park.centre(z) - RUNS.park.half(z)) : m - g; hi = m + g;
    lo -= 1.5; hi += 1.5;
  }
  if (x < lo) { out.over = lo - x; out.back = 1; } else if (x > hi) { out.over = x - hi; out.back = -1; }
  return out;
}
