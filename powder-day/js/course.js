// The three ways down, as pure maths. No three.js in here, so it can be checked in Node.
// Facing downhill (+z), +x is the rider's left: the gate is out to the left, the slopestyle course is to the right, lower down.
import { clamp, lerp, smooth, axisX } from "./land.js";
import { PARK, halfAt } from "./park.js";

export const TOP_Z = 62;          // where you stand at the top to choose
export const FINISH_Z = 1387;     // the groomed run and the trees end here, at the bottom post. The course has a finish of its own
export const GATE_Z = 100;
export const ROPE_OFF = 27;       // the boundary rope runs this far left of the middle of the groomed run

const easeOut = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return 1 - (1 - t) * (1 - t); };
export const mid = (z) => axisX(z) + 6;                                    // the middle of the groomed run
export const groomedHalf = (z) => lerp(24, 13, smooth(520, 720, z));
const gateOff = (z) => (ROPE_OFF + 51 * easeOut(GATE_Z, 250, z)) * (1 - smooth(1080, 1290, z));
// the glade's one sure line weaves, so you still have to turn
const weave = (z) => 5.5 * Math.sin(z / 31) * smooth(560, 640, z) * (1 - smooth(1040, 1110, z));

export const RUNS = {
  groomed: { id: "groomed", centre: mid, half: groomedHalf, start: { z: 74, a: 0 } },
  // the course is a straight strip of its own: you are set down on its start deck
  park: { id: "park", centre: () => PARK.x, half: halfAt, start: { z: PARK.startZ, a: 0 }, finish: PARK.finish },
  gate: {
    id: "gate", centre: (z) => mid(z) + gateOff(z) + weave(z),
    half: (z) => lerp(lerp(20, 15, smooth(520, 640, z)), groomedHalf(z), smooth(1180, 1290, z)),
    start: { z: GATE_Z - 6, a: Math.atan(51 * 2 / 150) }
  }
};
for (const r of Object.values(RUNS)) r.start.x = r.id === "gate" ? mid(GATE_Z) + ROPE_OFF - 6 * (51 * 2 / 150) : r.centre(r.start.z);
// how far each run has wandered from the groomed one: the way the hill is leading you, without the weave you steer yourself
RUNS.groomed.off = () => 0; RUNS.park.off = () => 0;
// where a run ends
export const finishZ = (run) => RUNS[run].finish || FINISH_Z;
// above the gate the line you are set down on runs straight through the middle of it, at the angle the gate stands at
const GATE_RUN = 51 * 2 / 150;      // the lean of gateOff just below the gate: the two must meet without a kink
RUNS.gate.off = (z) => z < GATE_Z ? ROPE_OFF - (GATE_Z - z) * GATE_RUN : gateOff(z);

export const TOP = { x: mid(TOP_Z), z: TOP_Z };
// the gate stands in the rope line. You go through it heading left and down.
export const GATE = { x: mid(GATE_Z) + ROPE_OFF, z: GATE_Z, a: 0.6 };
export const FINISH = { x: mid(FINISH_Z), z: FINISH_Z };

// metres outside the nearest groomed edge (negative on the groomed run or on the course)
export function clearance(x, z) {
  const g = Math.abs(x - mid(z)) - groomedHalf(z);
  return z > PARK.top - 30 && z < PARK.stop + 30 ? Math.min(g, Math.max(Math.abs(x - PARK.x) - PARK.half - 1, PARK.top - 8 - z, z - PARK.stop - 6)) : g;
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
  } else if (run === "park") {
    const h = halfAt(z); lo = PARK.x - h; hi = PARK.x + h;
  } else {
    const m = mid(z), g = groomedHalf(z);
    lo = m - g - 1.5; hi = m + g + 1.5;
  }
  if (x < lo) { out.over = lo - x; out.back = 1; } else if (x > hi) { out.over = x - hi; out.back = -1; }
  return out;
}
