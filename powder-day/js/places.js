// Where everything people built stands, as pure maths. No three.js in here, so it can be checked in Node.
// One list feeds the scenery, the clearings in the forest and the things a skier can run into.
// Facing downhill (+z), +x is the rider's left. A yaw of a turns a model's own +z to (sin a, cos a).
import { clamp, smooth, fbm, LIFT } from "./land.js";
import { mid, groomedHalf, RUNS, GATE, FINISH, ROPE_OFF, GATE_Z, FEATURES } from "./course.js";

// ---------- the lift line ----------
const ldx = LIFT.top.x - LIFT.bottom.x, ldz = LIFT.top.z - LIFT.bottom.z;
export const LIFT_DIR = { x: ldx / LIFT.length, z: ldz / LIFT.length };   // uphill along the rope
export const LIFT_YAW = Math.atan2(ldx, ldz);
export const LIFT_SIDE = { x: -LIFT_DIR.z, z: LIFT_DIR.x };              // towards the line that carries you up (the +x side)
export const LINE_OFF = 2.2;                                             // each rope is this far from the middle
export const CHAIR_GAP = 30;                                             // metres between chairs

// ---------- the road out of the village ----------
export const AVENUE = (z) => -48 - 12 * (z - 1540) / 160;
export const AVENUE_YAW = Math.atan2(-12, 160);

// a spot given in a thing's own metres (lx to its left, lz out of its front), as a place on the map
export function from(p, lx, lz) {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return { x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c };
}

// ---------- the list ----------
// model: its name in village.glb. sink: how far its base is set into the snow. r: the ground it needs clear of trees.
// solid: a skier bounces off it. tilt: laid along the slope instead of standing plumb. key: a name other code asks for.
const LIST = [];
const put = (model, x, z, yaw = 0, o = {}) => { const p = { model, x, z, yaw, sink: 0.1, r: 0, solid: false, zone: "base", ...o }; LIST.push(p); return p; };

// --- the top ---
export const HUT = put("screen_hut", 41.2, 84.5, -2.576, { zone: "top", r: 3.2, solid: true, sink: 0.3, key: "hut" });
export const BOARD = put("info_board", 43.6, 93.2, 0.56, { zone: "top", key: "board" });
put("sign_post", 21.5, 70, 0, { zone: "top", key: "sign-top" });
// the summit: a wind fence behind the station, poles down both edges of the track across to the signs, and lamps for the last chair
for (let x = -108; x <= -64; x += 4) put("fence_run", x, 7 + 0.05 * (x + 86), 0, { zone: "top", sink: 0.05 });
for (const [x, z] of [[-66, 44], [-46, 52], [-26, 58], [-6, 63.5], [-58, 30], [-30, 41.5], [-2, 49.5]]) put("piste_pole", x, z, 0, { zone: "top", sink: 0 });
put("lamp_post", -73, 37, 0.5, { zone: "top" });
put("lamp_post", 23.5, 62, -2.2, { zone: "top" });
put("snow_stake", -72, 17, 2.4, { zone: "top", sink: 0.05 });
{ const p = from(HUT, 3.1, 1.6); put("ski_cluster_A", p.x, p.z, HUT.yaw, { zone: "top" }); }
{ const p = from(HUT, -3.3, 1.2); put("ski_cluster_B", p.x, p.z, HUT.yaw, { zone: "top" }); }
// the gate is not in the list: it is its own object, because its bar and its lamps change
export const GATE_POSTS = [from({ x: GATE.x, z: GATE.z, yaw: GATE.a }, 1.19, 0), from({ x: GATE.x, z: GATE.z, yaw: GATE.a }, -1.19, 0)];

// --- the edges of the runs ---
for (let z = 140; z <= 1330; z += 38) {
  if (z > 660) put("piste_pole", mid(z) + groomedHalf(z) + 2.2, z, 0, { zone: "piste", sink: 0 });
  if (z > 650) put("piste_pole", mid(z) - groomedHalf(z) - 2.2, z, 0, { zone: "piste", sink: 0 });
  else if (z >= 180 && z < 610) put("piste_pole", RUNS.park.centre(z) - RUNS.park.half(z) - 2.2, z, 0, { zone: "piste", sink: 0 });
}

// --- the park: steel on the boxes and the rail, flags at the way in and at every lip ---
for (const s of [-1, 1]) put("park_flag", RUNS.park.centre(176) + s * (RUNS.park.half(176) - 1.5), 176, 0, { zone: "park", sink: 0 });
for (const f of FEATURES) {
  if (f.kind === "kicker") for (const s of [-1, 1]) put("park_flag", f.x + s * (f.W / 2 + 1.1), f.z - 0.4, 0, { zone: "park", sink: 0 });
  else put(f.kind === "box" ? "park_box" : "park_rail", f.x, f.z, 0, { zone: "park", sink: 0, tilt: true });
}

// --- the finish ---
put("sign_post", 6.5, 1398, 0, { key: "sign-finish" });
for (let z = 1354; z <= 1394; z += 4) for (const s of [-1, 1]) put("fence_run", mid(z) + s * 14.5, z, Math.PI / 2, { sink: 0.05 });

// --- the village ---
export const LODGE = put("lodge", -14, 1470, -0.32, { r: 11, sink: 0.5, key: "lodge" });
const onLodge = (model, lx, lz, o) => { const p = from(LODGE, lx, lz); return put(model, p.x, p.z, LODGE.yaw, o); };
onLodge("vending", 6.4, 5.6, { key: "vending" });
onLodge("ski_cluster_A", -6.0, 6.2);
onLodge("ski_cluster_B", 1.2, 5.9);
export const HATCH = put("hatch", -64, 1492, 0.72, { r: 4.5, sink: 0.3, key: "hatch" });
export const CABIN = put("cabin_A", -88, 1470, 0.5, { r: 6.5, sink: 0.4, key: "cabin" });
put("cabin_B", 22, 1492, -0.75, { r: 6, sink: 0.4 });
put("woodpile", -95, 1474, 0.5);
put("snow_stake", -38, 1508, Math.PI, { sink: 0.05, key: "stake" });
// the near end of the square, where you stand when you arrive: skis left standing, a lamp, and the fence along the path
put("ski_cluster_A", -26.6, 1521.5, 2.5);
put("ski_cluster_B", -36.5, 1514, -0.6);
put("lamp_post", -22.5, 1515, 2.4);
for (let i = 0; i < 5; i++) put("fence_run", -19.5 - i * 0.45, 1500 + i * 4, 1.46, { sink: 0.05 });
put("woodpile", 3, 1484, -0.32);
put("cabin_A", 4, 1512, -1.0, { r: 6.5, sink: 0.4 });
// lamp posts: the arm reaches out along the post's own +x
for (const [x, z, yaw] of [[-30, 1500, 1.9], [-52, 1478, -1.2], [-80, 1452, -1.6], [-104, 1436, -1.9], [-26, 1482, 2.6], [4, 1404, 1.57], [-2, 1440, 1.2], [-50, 1530, -1.57]]) put("lamp_post", x, z, yaw);
// a torii at the edge of the trees, with a lantern either side of the way in
export const TORII = put("torii", 36, 1452, -1.17, { r: 3 });
for (const s of [-1, 1]) { const p = from(TORII, s * 2.5, 2.6); put("stone_lantern", p.x, p.z, TORII.yaw, { key: "lantern" }); }
// the car park: nobody has dug these out since the last fall
put("car_snowed", -76, 1536, 0.1); put("car_snowed", -82, 1537, -0.06); put("car_snowed", -92, 1540, 0.14); put("truck_snowed", -70, 1548, 1.5);

// --- the road: ploughed walls, the arrows that mark its edge, and poles carrying the wires ---
const WALL_GAPS = [[1, 1597, 1607], [-1, 1634, 1646], [1, 1664, 1688]]; // side, from, to: where a way in is kept dug
for (let z = 1551, k = 0; z <= 1697; z += 6, k++) for (const s of [-1, 1]) {
  if (WALL_GAPS.some(([side, a, b]) => side === s && z > a && z < b)) continue;
  put((k + (s > 0 ? 1 : 0)) % 3 ? "snow_wall_A" : "snow_wall_B", AVENUE(z) + s * 7.2, z, AVENUE_YAW - Math.PI / 2 + (s < 0 ? Math.PI : 0), { zone: "road", sink: 0.05 });
}
for (let z = 1560; z <= 1690; z += 32) put("arrow_pole", AVENUE(z) + 8.9, z, Math.PI + AVENUE_YAW, { zone: "road" });
export const POLES = [];
for (let z = 1548; z <= 1700; z += 38) POLES.push(put("utility_pole", AVENUE(z) - 9.6, z, AVENUE_YAW, { zone: "road" }));
put("pension_A", -30.6, 1602, -Math.PI / 2, { zone: "road", r: 9, sink: 0.4 });
put("pension_B", -76.5, 1640, Math.PI / 2, { zone: "road", r: 9, sink: 0.4 });
put("hotel_block", -24.5, 1676, -Math.PI / 2, { zone: "road", r: 19, sink: 0.5 });
put("barn_silo", 58, 1616, -1.9, { zone: "road", r: 12, sink: 0.4 });
put("lamp_post", AVENUE(1576) + 9.2, 1576, Math.PI + AVENUE_YAW, { zone: "road" });
put("lamp_post", AVENUE(1650) - 9.2, 1650, AVENUE_YAW, { zone: "road" });

export const PROPS = LIST;
export const prop = (key) => LIST.find((p) => p.key === key);

// ---------- the boundary rope ----------
// It runs down the left edge of the groomed run from above the top spot to the trees, and the gate stands in it.
// Two lengths: one down to the gate's upper post, one on from its lower post.
export const ROPE = (() => {
  const upper = [], lower = [];
  for (let z = 64; z <= 640; z += 8) (z < GATE_Z ? upper : lower).push({ x: mid(z) + ROPE_OFF, z, post: true });
  while (upper.length && GATE_Z - upper[upper.length - 1].z < 3) upper.pop();
  while (lower.length && lower[0].z - GATE_Z < 3) lower.shift();
  upper.push({ ...GATE_POSTS[0], post: false }); lower.unshift({ ...GATE_POSTS[1], post: false });
  return [upper, lower];
})();

// ---------- trees placed by hand in the village and beside the summit: model, x, z, size ----------
export const VILLAGE_TREES = [
  ["spruce_A", -16, 1449, 1.25], ["spruce_A", -36, 1446, 1.12], ["spruce_B", -6, 1456, 1.1], ["spruce_C", -45, 1452, 1.25],
  ["spruce_A", -74, 1484, 1.05], ["spruce_B", -79, 1494, 1.0], ["birch_A", -43.5, 1503, 1.0], ["birch_C", -27.5, 1493, 1.25],
  ["birch_B", 14, 1500, 1.1], ["spruce_B", 30, 1478, 1.2], ["birch_A", -100, 1458, 1.15], ["spruce_C", -62, 1516, 1.0],
  ["spruce_B", -41, 1519.5, 1.3], ["spruce_A", -47, 1524, 1.05], ["birch_C", -12, 1522, 1.2], ["spruce_C", 13, 1519, 1.15],
  // beside the summit, off every run: three huddles of small spruce buried in rime, with the scrub the wind has left round them
  ["spruce_C", -12.5, 84, 0.75], ["spruce_C", -15.5, 87.5, 0.6], ["spruce_C", -14.5, 90.5, 0.45], ["shrub_A", -11.5, 81.5, 1.2], ["pillow_A", -17, 83, 1.3], ["sapling_A", -19, 88, 1.2],
  ["spruce_C", -27, 94, 0.85], ["spruce_C", -31, 97, 0.65], ["spruce_C", -24.5, 98, 0.5], ["birch_C", -34, 92, 0.7], ["shrub_B", -22, 92, 1.3], ["pillow_A", -29, 100, 1.4],
  ["spruce_C", -44, 84, 0.7], ["spruce_C", -47, 88, 0.55], ["sapling_B", -41, 87, 1.3]
];

// ---------- where no wild tree may stand ----------
const seg = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
const CLEAR = LIST.filter((p) => p.r > 0).map((p) => ({ x: p.x, z: p.z, r2: (p.r + 3) ** 2 }));
CLEAR.push({ x: LIFT.bottom.x, z: LIFT.bottom.z + 2, r2: 19 ** 2 }, { x: LIFT.top.x, z: LIFT.top.z, r2: 19 ** 2 });
export function blocked(x, z) {
  if (z > 1350) {
    const wob = (fbm(x / 34 + 2.1, z / 34 - 7.3, 2) - 0.37) * 24;          // a ragged edge, not a ruled one
    if (seg(x, z, -112, 1424, 18, 1474) < 42 + wob) return true;           // the plaza, from the lift across to the lodge
    if (seg(x, z, -28, 1400, -50, 1556) < 34 + wob) return true;           // from the finish down to the road
    if (seg(x, z, -58, 1540, -96, 1542) < 15 + wob * 0.4) return true;     // the car park
    if (z > 1530 && Math.abs(x - AVENUE(z)) < 11) return true;             // the road and its walls
  }
  for (const c of CLEAR) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < c.r2) return true; }
  return false;
}

// ---------- snow that has been walked, skied or ploughed flat ----------
const WAYS = [
  [8, [-4, 1392], [-10, 1430], [-34, 1486], [-48, 1540], [AVENUE(1700), 1700]],
  [7, [-10, 1420], [-70, 1432], [-106, 1425]],
  [13, [-20, 1492], [-56, 1500]],
  [9, [-54, 1539], [-96, 1541]]
];
// up top: the apron round the station, the track that drops off the bench and runs across to the three signs, and the walk over to the hut
const TOP_WAYS = [
  [11, [-86, 14], [-86, 40]],
  [7, [-80, 32], [-62, 37], [-40, 46], [-8, 55], [18, 62]],
  [4.5, [18, 62], [30, 76], [37.4, 90]]
];
function along(ways, x, z) {
  let best = 0;
  for (const w of ways) {
    const half = w[0];
    for (let i = 1; i < w.length - 1; i++) {
      const d = seg(x, z, w[i][0], w[i][1], w[i + 1][0], w[i + 1][1]);
      if (d < half + 1.5) best = Math.max(best, 1 - smooth(half - 2, half + 1.5, d));
    }
  }
  return best;
}
export function packed(x, z) {
  if (z < 130) return z > -12 ? along(TOP_WAYS, x, z) : 0;
  if (z < 1380) return 0;
  return along(WAYS, x, z) * smooth(1380, 1396, z);
}

// ---------- the town square ----------
// The trodden ground between the lodge and the hatch. The visitor's rider stands here whenever nobody is riding.
export const SQUARE = { x: -33, z: 1494, a: -0.24 };

// ---------- where the camera stands ----------
// pos: x, metres above the snow, z. look: a point in the world (its height is metres above the snow there too).
export const VIEWS = {
  title: { pos: [-6, 33, 1402], look: [-150, 150, 2700], fov: 50 },
  plaza: { pos: [-30, 1.9, 1532], look: [-50, 12, 1440], fov: 58 },
  lodge: { pos: [from(LODGE, -1.2, 13).x, 1.7, from(LODGE, -1.2, 13).z], look: [from(LODGE, -2.4, 4.5).x, 2.6, from(LODGE, -2.4, 4.5).z], fov: 50 },
  shelf: { pos: [from(LODGE, 3.8, 9.2).x, 1.6, from(LODGE, 3.8, 9.2).z], look: [from(LODGE, 3.6, 4.5).x, 1.8, from(LODGE, 3.6, 4.5).z], fov: 46 },
  story: { pos: [from(CABIN, 1.6, 11.5).x, 1.7, from(CABIN, 1.6, 11.5).z], look: [CABIN.x, 2.3, CABIN.z], fov: 50 },
  // close to your rider. On a wide screen the rider stands left of the card, on an upright one above it.
  square: { pos: [SQUARE.x - 4.4, 1.5, SQUARE.z + 5.4], look: [SQUARE.x + 1.1, 0.8, SQUARE.z + 0.9], fov: 42,
    tall: { pos: [SQUARE.x - 3.6, 1.1, SQUARE.z + 4.6], look: [SQUARE.x, -0.62, SQUARE.z], fov: 50 } },
  chair: { pos: [-104, 1.9, 1433], look: [-116.5, 4.2, 1410], fov: 56 },
  top: { pos: [18.3, 2.2, 50], look: [-160, 250, 1300], fov: 58 },
  gate: { pos: [37.4, 1.9, 90.2], look: [45.75, 2.1, 100], fov: 56 }   // behind the hut, on the line through the gate, with the board on your left
};
export { FINISH };
