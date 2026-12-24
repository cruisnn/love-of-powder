// The slopestyle course, as pure maths. No three.js in here, so a whole run can be ridden and judged in Node.
// One straight roped strip on the rider's right of the lower mountain, lying down the fall line, laid out the way a contest course is:
// a start gate on a raised deck, two rail sections with three lines to choose from, three jumps one after the other, and a finish corral.
// Facing downhill (+z), +x is the rider's left. There is room to ride round everything.
import { clamp, lerp, smooth, heightAt } from "./land.js";

export const PARK = { x: -56, half: 20, top: 880, startZ: 887, end: 0, finish: 0, stop: 0 };
const STEP = 0.25, RAD = Math.PI / 180, tan = (d) => Math.tan(d * RAD), q = (v) => Math.round(v / STEP) * STEP;
const hill = (x, z) => (heightAt(x, z - 2) - heightAt(x, z + 2)) / 4;        // how steeply the hill itself falls here

// ---------- shaped snow ----------
// A shaped line is a list of knots: [metres down the line, how steeply it falls there]. Between knots the fall changes evenly,
// and two knots at one spot make a crease (a lip). Metres dropped by the time you are s down the line:
function dropBy(knots, s) {
  let d = 0;
  for (let i = 0; i < knots.length - 1; i++) {
    const [a, ga] = knots[i], [b, gb] = knots[i + 1];
    if (s <= a) break;
    if (b <= a) continue;
    const e = Math.min(s, b);
    d += (ga + lerp(ga, gb, (e - a) / (b - a))) / 2 * (e - a);
  }
  return d;
}
// The line starts on the hill's own snow. One stretch of it (the landing) is left free, and is made as long as it takes
// for the far end to come back down onto the hill's own snow. What is kept is how far the line stands above or below the hill.
function build(x, z0, knotsFor) {
  const y0 = heightAt(x, z0);
  const miss = (free) => { const kn = knotsFor(free), len = kn[kn.length - 1][0]; return y0 - dropBy(kn, len) - heightAt(x, z0 + len); };
  let lo = 0, hi = 90;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (miss(m) > 0) lo = m; else hi = m; }
  const free = q((lo + hi) / 2), knots = knotsFor(free), len = knots[knots.length - 1][0], n = Math.round(len / STEP) + 1, off = new Float32Array(n), left = miss(free);
  let most = 0;
  for (let i = 0; i < n; i++) {
    const s = i * STEP;
    off[i] = y0 - dropBy(knots, s) - heightAt(x, z0 + s) - left * smooth(len - 8, len, s);
    most = Math.max(most, Math.abs(off[i]));
  }
  off[n - 1] = 0;
  return { x, z0, z1: z0 + len, len, off, free, most, knots };
}
const offAt = (sh, z) => { const f = clamp((z - sh.z0) / STEP, 0, sh.off.length - 1.001), i = Math.floor(f); return lerp(sh.off[i], sh.off[i + 1], f - i); };
// snow piled up stands at about 45 degrees: the higher the pile, the wider its sides
const sides = (h) => 0.8 + Math.abs(h);

// ---------- the start ----------
// A level deck to stand on, raised at its downhill end, and a steep roll-in off the front of it.
export const DROP = (() => {
  const x = PARK.x, z0 = PARK.top, g0 = hill(x, z0);
  const D = build(x, z0, (free) => [[0, g0], [1.5, 0.03], [12, 0.03], [15, tan(27)], [15 + free, tan(27)], [23 + free, hill(x, z0 + 23 + free)]]);
  Object.assign(D, { kind: "drop", id: "drop", edge: z0 + 12, half: 9 });
  D.reach = D.half + sides(D.most) + 0.5;
  D.at = (u, z) => { const h = offAt(D, z); return u <= D.half ? h : h * (1 - smooth(D.half, D.half + sides(h), u)); };
  return D;
})();

// ---------- boxes and rails ----------
// len: metres of steel. hw: half its width. top(s): how high the steel stands above the snow s metres along it.
// cw: how close you have to be to be drawn onto it (the smaller ones forgive more).
const flat = (h) => () => h;
const jib = (id, name, size, kind, len, hw, cw, top) => ({ id, name, size, kind, len, hw, cw, top });
const LINES = [12, 0, -12];     // the easy line on the rider's left, the middle one, and the hard one on the right
const ROWS = [
  [jib("box", "Flat box", "S", "box", 6, 0.45, 1.3, flat(0.3)),
    jib("flatdown", "Flat-down box", "M", "box", 9, 0.32, 1.0, (s) => 0.3 + 0.5 * (s < 4 ? s / 4 : (9 - s) / 5)),
    jib("rail", "Flat rail", "L", "rail", 9, 0.07, 0.7, flat(0.45))],
  [jib("floor", "Dance floor", "S", "box", 6, 0.75, 1.4, flat(0.3)),
    jib("rainbow", "Rainbow box", "M", "box", 7, 0.32, 1.0, (s) => 0.3 + 0.7 * Math.sin(Math.PI * s / 7)),
    jib("kink", "Kinked rail", "L", "rail", 12, 0.07, 0.65, (s) => 0.5 + 0.5 * (s < 4 ? 0 : s < 8 ? (s - 4) / 4 : (12 - s) / 4))]
];
export const JIBS = [], SECTIONS = [];
let cursor = Math.ceil(DROP.z1) + 12, last = DROP.z1 - 6;
ROWS.forEach((row, r) => {
  const sec = { id: "rail-" + (r + 1), name: r ? "Rail two" : "Rail one", kind: "rails", from: last, gate: cursor, v: 9, x0: PARK.x - 16, x1: PARK.x + 16 };
  row.forEach((j, i) => {
    j.z = cursor; j.x = PARK.x + LINES[i]; j.section = sec.id; j.h0 = j.top(0); j.R = 3.5 + 5 * j.h0; j.wide = Math.max(j.hw + 0.5, 0.95);
    j.z0 = j.z - j.R; j.z1 = j.z + 2; j.reach = j.wide + 1.2;
    j.ramp = (s) => s < 0 ? j.h0 * smooth(-j.R, -0.4, s) : j.h0 * (1 - smooth(0.4, 2, s));       // the snow that carries you up onto it
    j.at = (u, z) => j.ramp(z - j.z) * (1 - smooth(j.wide, j.wide + 1, u));
    JIBS.push(j);
  });
  sec.z0 = cursor - 8; sec.z1 = cursor + Math.max(...row.map((j) => j.len)) + 2;
  last = sec.z1 - 1; cursor = Math.ceil(sec.z1) + (r ? 8 : 18);
  SECTIONS.push(sec);
});

// ---------- the jumps ----------
// take: degrees above level at the lip. run: metres of in-run that is part of the shape. curve and ramp: the kicker.
// table: metres from lip to knuckle, falling at `fall` degrees. land: the landing's angle. ease: where the landing lets you back onto the hill.
// dig: how far the in-run is dug down to find the snow the jump is built from. wK, wL: kicker and landing widths.
// v: the speed the course sets you up for at the lip, in metres a second.
const SIZES = {
  M: { take: 15, run: 12, curve: 8, ramp: 3.5, table: 7, fall: 6, knuckle: 2, land: 28, ease: 7, dig: 0.9, wK: 6, wL: 12, v: 12 },
  L: { take: 19, run: 16, curve: 10, ramp: 4.25, table: 10, fall: 8, knuckle: 3, land: 30, ease: 9, dig: 1.8, wK: 8, wL: 14, v: 13 }
};
function jump(size, z0, n) {
  const J = { ...SIZES[size], size, kind: "jump", id: "jump-" + n, name: ["Jump one", "Jump two", "Jump three"][n - 1] }, x = PARK.x;
  const pre = J.run + J.curve + J.ramp, g0 = hill(x, z0), gA = g0 + J.dig / (0.8 * J.run);
  const sh = build(x, z0, (free) => {
    const a = pre + J.table, b = a + J.knuckle, c = b + free, d = c + J.ease;
    return [[0, g0], [q(J.run * 0.4), gA], [J.run, gA], [J.run + J.curve, -tan(J.take)], [pre, -tan(J.take)], [pre, tan(J.fall)], [a, tan(J.fall)],
      [b, tan(J.land)], [c, tan(J.land)], [d, hill(x, z0 + d)]];
  });
  Object.assign(J, sh, { pre, lip: z0 + pre, kick: z0 + J.run, knuckleZ: z0 + pre + J.table, land0: z0 + pre + J.table + J.knuckle });
  J.land1 = J.land0 + sh.free;
  const rise = dropBy(sh.knots, J.run) - dropBy(sh.knots, pre);            // metres the kicker lifts you: speed you have to bring with you
  J.vin = Math.sqrt(J.v * J.v + 2 * 9.81 * rise + 2 * (0.33 + 0.005 * J.v * J.v) * (J.curve + J.ramp));
  J.halfAt = (z) => z <= J.lip ? J.wK / 2 : lerp(J.wK / 2, J.wL / 2, clamp((z - J.lip) / J.table, 0, 1));
  J.reach = J.wL / 2 + sides(sh.most) + 0.5;
  J.at = (u, z) => { const h = offAt(J, z), w = J.halfAt(z); return u <= w ? h : h * (1 - smooth(w, w + sides(h), u)); };
  return J;
}
export const JUMPS = [];
["M", "M", "L"].forEach((size, i) => {
  const J = jump(size, cursor, i + 1);
  JUMPS.push(J);
  SECTIONS.push({ id: J.id, name: J.name, kind: "jump", from: last, gate: J.kick, v: J.vin, size });
  last = J.land0; cursor = Math.ceil(J.z1) + 6;
});
PARK.end = JUMPS[2].z1; PARK.finish = Math.round(PARK.end + 10); PARK.stop = PARK.finish + 36;

// ---------- the contest dressing ----------
// Below the last landing the nets close in, so that everyone comes through the finish arch and stops in the corral.
export const CORRAL = 12;
export const halfAt = (z) => lerp(PARK.half, CORRAL, clamp((z - (PARK.end - 9)) / (PARK.finish - PARK.end + 9), 0, 1));
// Where the built things stand. All of it is outside the nets, except the two legs of the start gate.
export const STAGE = {
  gate: { x: PARK.x, z: PARK.top + 17, half: 7.2, high: 6.6 },                       // the gantry you drop in under, a little way down the in-run so it frames the course
  arch: { x: PARK.x, z: PARK.finish, half: CORRAL + 1, high: 7.2 },                  // the finish
  tower: { x: PARK.x + PARK.half + 6, z: Math.round(JUMPS[2].land0 + 2), r: 4.5 },   // the judges, looking up the jump line
  screen: { x: PARK.x, z: PARK.stop + 5, r: 5 },                                     // the scoreboard at the bottom of the corral
  sign: { x: PARK.x + 9.7, z: PARK.top + 16.4, r: 0.9 }                              // what a park asks of you, beside the start gate
};
// The wording on the course. The four duties are the ones a park in Japan asks of everyone who rides it.
export const WORDS = {
  name: ["Slopestyle", "\u30b9\u30ed\u30fc\u30d7\u30b9\u30bf\u30a4\u30eb"], start: ["Start", "\u30b9\u30bf\u30fc\u30c8"], finish: ["Finish", "\u30d5\u30a3\u30cb\u30c3\u30b7\u30e5"],
  judges: ["Judges", "\u30b8\u30e3\u30c3\u30b8"], score: ["Score", "\u30b9\u30b3\u30a2"],
  duties: [
    ["Read the signs and do what they ask", "\u63b2\u793a\u677f\u306a\u3069\u306e\u6ce8\u610f\u66f8\u306b\u5f93\u3046"],
    ["Ride inside what you can do", "\u81ea\u3089\u306e\u80fd\u529b\u3068\u6280\u8853\u306e\u7bc4\u56f2\u5185\u3067\u6ed1\u8d70\u3059\u308b"],
    ["See that the landing is clear before you drop", "\u7740\u5730\u70b9\u306e\u5468\u56f2\u306e\u5b89\u5168\u3092\u78ba\u8a8d\u3057\u3066\u304b\u3089\u30b9\u30bf\u30fc\u30c8\u3059\u308b"],
    ["Wear a helmet and the padding you need", "\u30d8\u30eb\u30e1\u30c3\u30c8\u305d\u306e\u4ed6\u5fc5\u8981\u306a\u9632\u5177\u3092\u7740\u7528\u3059\u308b"]
  ],
  smart: ["Start small", "Make a plan", "Always look", "Respect", "Take it easy"]
};
export const POSTS = [-1, 1].map((s) => ({ x: STAGE.gate.x + s * STAGE.gate.half, z: STAGE.gate.z, r: 0.3 }));

const SHAPES = [DROP, ...JIBS, ...JUMPS];
export const inPark = (x, z) => z >= PARK.top && z <= PARK.stop && Math.abs(x - PARK.x) <= PARK.half + 2;
// metres of shaped snow above (or below) the hill's own snow
export function lift(x, z) {
  if (z < PARK.top || z > PARK.end || Math.abs(x - PARK.x) > PARK.half + 6) return 0;
  let h = 0;
  for (const s of SHAPES) {
    if (z < s.z0 || z > s.z1) continue;
    const u = Math.abs(x - s.x);
    if (u < s.reach) h += s.at(u, z);
  }
  return h;
}
// the box or rail lying past (x, z), near enough to be drawn onto it
export function steelAt(x, z) {
  if (z < SECTIONS[0].z0 || z > SECTIONS[1].z1) return null;
  for (const j of JIBS) if (z >= j.z && z <= j.z + j.len && Math.abs(x - j.x) < j.cw) return j;
  return null;
}
// how far its steel stands above the snow that is drawn there (the snow ramp is already in the snow), or -1 off either end
export const steelTop = (j, z) => { const s = z - j.z; return s < 0 || s > j.len ? -1 : j.top(s) - j.ramp(s); };
// the jump whose kicker you are on
export function jumpAt(x, z) {
  for (const J of JUMPS) if (z >= J.kick - 1 && z <= J.lip + 2 && Math.abs(x - J.x) < J.wK / 2 + 1) return J;
  return null;
}
// where a jump put you down: short of the landing, on it, or past it
export const landedAt = (J, z) => z < J.land0 - 1 ? "short" : z > J.land1 + J.ease * 0.8 ? "long" : "landing";

// What the course is doing for you here. v: the speed it settles you to on the way in to the next feature (0 when it leaves you be).
// help: it is also bringing you up to that speed, so the line through the middle always makes the landing.
const _zone = { v: 0, help: false };
export function zoneAt(x, z, out = _zone) {
  out.v = 0; out.help = false;
  if (z < PARK.top || z > PARK.end || Math.abs(x - PARK.x) > PARK.half + 2) return out;
  for (const s of SECTIONS) {
    if (z >= s.gate) continue;
    if (z >= s.from) { out.v = s.v; out.help = s.kind === "jump" && z > s.gate - 16; }
    break;
  }
  return out;
}

// ---------- tricks ----------
// A trick is what the rider did, as plain numbers:
//   on steel   { kind: "slide", section, size, part (how much of it you rode, 0 to 1), side (rode it sideways), sw (riding switch) }
//   in the air { kind: "air", section ("" away from a jump), size, half (half turns, + to the rider's left), grab, sw, at ("short", "landing", "long"), clean, fell }
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export function trickName(t, ride = "ski", goofy = false) {
  const board = ride === "board", sw = t.sw ? "switch " : "";
  if (t.kind === "slide") return cap(sw + (board ? (t.side ? "boardslide" : "50-50") : (t.side ? "rail slide" : "50-50")));
  const grab = t.grab ? (board ? "Indy" : "Safety") : "";
  if (!t.half) return cap(sw + (grab ? grab + " grab" : "straight air"));
  const left = t.half > 0, way = board ? (left !== goofy ? "frontside" : "backside") : (left ? "left" : "right");
  return cap(sw + way + " " + Math.abs(t.half) * 180 + (grab ? " " + grab : ""));
}
const SLIDE = { S: 7, M: 10, L: 13 }, AIR = { S: 5, M: 7, L: 9 };
// what the judges give it, out of the 20 a section is worth
export function points(t) {
  if (t.fell) return 1;
  if (t.kind === "slide") return Math.min(20, (SLIDE[t.size] + (t.side ? 4 : 0) + (t.sw ? 2 : 0)) * clamp(t.part / 0.8, 0, 1));
  if (!t.section) return 0;
  const p = AIR[t.size] + 2.5 * Math.abs(t.half) + (t.grab ? 3 : 0) + (t.sw ? 2 : 0);
  return Math.min(20, p * (t.at === "short" ? 0.5 : 1) * (t.clean ? 1 : 0.6));
}
// A run's score out of 100: the best thing you did in each of the five sections, and less for doing the same thing twice.
// tricks: [{ section, name, pts }] in the order they happened
export function judge(tricks) {
  const best = new Map(), seen = new Set();
  for (const t of tricks) {
    if (!t.section) continue;
    const pts = t.pts * (seen.has(t.name) ? 0.7 : 1);
    if (t.pts > 1) seen.add(t.name);
    if (!best.has(t.section) || pts > best.get(t.section).pts) best.set(t.section, { pts, name: t.name });
  }
  const sections = SECTIONS.map((s) => ({ id: s.id, name: s.name, pts: Math.round((best.get(s.id)?.pts || 0) * 10) / 10, trick: best.get(s.id)?.name || "" }));
  return { total: Math.round(sections.reduce((a, s) => a + s.pts, 0) * 10) / 10, sections };
}

// where the finely meshed snow has to go (x0, x1, z0, z1)
// zs: the creases, which need a row of the mesh of their own
export const PATCHES = [
  { x0: DROP.x - DROP.reach, x1: DROP.x + DROP.reach, z0: DROP.z0 - 1, z1: DROP.z1 + 1, zs: [DROP.z0 + 1.5, DROP.edge, DROP.z0 + 15] },
  ...SECTIONS.filter((s) => s.kind === "rails").map((s) => ({ x0: s.x0, x1: s.x1, z0: s.z0 - 1, z1: s.z1 + 1, zs: [s.gate] })),
  ...JUMPS.map((J) => ({ x0: J.x - J.reach, x1: J.x + J.reach, z0: J.z0 - 1, z1: J.z1 + 1, zs: [J.kick, J.lip, J.knuckleZ, J.land0, J.land1] }))
];
