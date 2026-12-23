// The country beyond the mountain you ski.
// One snow volcano standing alone at the end of the avenue, ranges on either side, and between them the valley floor:
// paddocks, windbreaks, a river, farms, a town on a grid, a neighbouring ski hill with its lights on.
// The forest that covers it all is worked out here as one map (createFar), planted by cards.js and painted beyond their reach.
// Everything on the valley floor comes from one set of lists (roads, river, buildings, trees, lamps), drawn once into a map
// the ground reads, and used again for the lights that come on at dusk.
import * as THREE from "three";
import { clamp, smooth, fbm, gfbm, crags, rng, heightFn, Z_MIN, Z_MAX, X_HALF } from "./land.js";
import { reliefAt } from "./relief.js";
import { G, SUN_AZ, hook, GLSL_UNIFORMS, GLSL_FOG } from "./atmos.js";
import { groundAt, ruler, meshFrom, strips } from "./terrain.js";

export const YOTEI = { x: -1300, z: 10400, R: 5600, L: 2300, Hv: 2028, rim: 350 };
const PLAIN = -78, E_R = Math.exp(-YOTEI.R / YOTEI.L);
const BOX = { x0: -6000, z0: 1500, w: 14000, h: 7000 };   // the part of the valley that gets a painted map
const PHI = 0.21, CS = Math.cos(PHI), SN = Math.sin(PHI), SEC = 545; // the survey grid the farms and back roads follow
const SHX = -Math.sin(SUN_AZ), SHZ = -Math.cos(SUN_AZ), SHL = 2.2;   // which way shadows fall, and how long per metre of height
const TAU = Math.PI * 2;

// ranges: these are old, round, snow-loaded hills. Broad humps first, then a few long soft ridgelines laid over them,
// all pushed about so no crest runs straight. About 0..1.5.
function ridged(x, z) {
  const wx = x + 0.3 * gfbm(x * 1.7 + 9.1, z * 1.7 - 4.4, 2), wz = z + 0.3 * gfbm(x * 1.7 - 2.6, z * 1.7 + 6.8, 2);
  const h = clamp(gfbm(wx, wz, 3) + 0.45, 0, 1.2);
  return 0.95 * h * h + 0.5 * crags(wx * 1.25 + 4.2, wz * 1.25 - 1.3, 3);
}

// ---------- the shape of the land ----------
// Also reports: lift, how far this spot stands above the valley floor (999 on the home mountain), and gully, 0..1.
const _o = { lift: 0, gully: 0 };
export function farHeight(x, z, o = _o) {
  o.lift = 999; o.gully = 0;
  const ox = Math.max(0, Math.abs(x) - X_HALF), oz = Math.max(0, Z_MIN - z, z - Z_MAX), out = Math.hypot(ox, oz);
  if (out <= 0) return heightFn(x, z);
  const s = Math.max(0, z - Z_MAX), keep = 1 - smooth(150, 1500, s), home = heightFn(x, z) * keep;
  // above the village the feet of the ranges wander; no range starts along a ruled line
  const wob = 520 * smooth(1500, 700, z), qx = x + wob * gfbm(x / 2700 + 1.7, z / 2700 - 3.3, 2), qz = z + wob * gfbm(x / 2700 - 6.1, z / 2700 + 0.9, 2);
  const xs = qx - 40 * Math.sin(z / 1900), left = xs > 0, ax = Math.abs(xs);
  const half = 300 + (left ? 1.6 : 0.45) * s;                       // the valley opens out, wider to the left
  const fade = 1 - (left ? smooth(1400, 3200, s) : smooth(3000, 4600, s));
  const rc = Math.hypot(x - YOTEI.x, z - YOTEI.z), clear = smooth(0.5 * YOTEI.R, YOTEI.R, rc);
  const back = 1100 * (1 - smooth(500, 1500, qz));                    // the upper mountain stands clear of its neighbours
  let lift = (680 * smooth(half + back, half + back + 1900, ax) * fade + 520 * smooth(Z_MIN - 1300, Z_MIN - 3700, qz)) * clear * (0.25 + 0.95 * ridged(x / 2300 + 5.1, z / 2300 - 2.3)) * smooth(0, 700, out);
  lift += 620 * smooth(9500, 13500, Math.hypot(x, z - 3000)) * clear * (0.3 + ridged(x / 3100 - 2.2, z / 3100 + 7.7));
  let y = home + PLAIN * smooth(0, 1800, s) + (fbm(x / 420 + 3.3, z / 420 - 8.1, 2) - 0.37) * 9 * smooth(300, 1500, s);
  if (rc < YOTEI.R) {
    const rr = Math.max(rc, YOTEI.rim), th = Math.atan2(x - YOTEI.x, z - YOTEI.z), c = Math.cos(th), sn = Math.sin(th);
    let h = YOTEI.Hv * (Math.exp(-rr / YOTEI.L) - E_R) / (1 - E_R) * smooth(YOTEI.R, 0.82 * YOTEI.R, rc);
    h *= 1 + (0.028 * Math.sin(2 * th + 0.7) + 0.018 * Math.sin(3 * th + 2.1) + 0.012 * Math.sin(7 * th)) * (1 - smooth(350, 1500, rc)); // the rim is not level
    if (rc < YOTEI.rim) h -= 120 * (1 - (rc / YOTEI.rim) ** 2);                                                                              // the crater
    h += 25 * (fbm(x / 900, z / 900, 3) - 0.44) * smooth(YOTEI.R, 0.6 * YOTEI.R, rc);
    // gullies run straight down a volcano, so the noise is read around the cone, not across it
    let g1 = 1 - clamp(Math.abs(fbm(c * 4 + 11 + rc / 6000, sn * 4 - 4 - rc / 7000, 2) / 0.375 - 1) * 3, 0, 1);
    let g2 = 1 - clamp(Math.abs(fbm(c * 8 - 3 - rc / 5000, sn * 8 + 9 + rc / 6500, 2) / 0.375 - 1) * 3, 0, 1);
    g1 *= g1 * (3 - 2 * g1); g2 *= g2 * (3 - 2 * g2);
    const d1 = smooth(380, 1100, rc) * (1 - smooth(2600, 4300, rc)), d2 = smooth(900, 2000, rc) * (1 - smooth(3000, 4600, rc));
    h -= 70 * g1 * d1 + 30 * g2 * d2;
    o.gully = Math.max(g1 * d1, 0.6 * g2 * d2);
    lift += h;
  }
  o.lift = s > 0 ? lift + Math.max(0, home - 4) : 999;
  return y + lift + reliefAt(x, z) * (1 - keep);   // the home ground brought its own wear with it
}

// ---------- small tools for lines on a map ----------
function curve(p, step = 40) { // a smooth line through the points, as short straight pieces
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * (b[0] - c[0]) + d[0] - a[0]) * t3),
        0.5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * (b[1] - c[1]) + d[1] - a[1]) * t3)]);
    }
  }
  out.push(p[p.length - 1]); return out;
}
function walk(pts, gap, fn, start = gap / 2) { // call fn at even steps along a line: x, z, heading x, heading z, count
  let need = start, n = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 1e-6) continue;
    const dx = (bx - ax) / L, dz = (bz - az) / L;
    while (need <= L) { fn(ax + dx * need, az + dz * need, dx, dz, n++); need += gap; }
    need -= L;
  }
}
const xAt = (pts, z) => { for (let i = 0; i < pts.length - 1; i++) if (pts[i + 1][1] >= z) return pts[i][0] + (pts[i + 1][0] - pts[i][0]) * clamp((z - pts[i][1]) / Math.max(pts[i + 1][1] - pts[i][1], 1e-6), 0, 1); return pts[pts.length - 1][0]; };

// ---------- the valley floor: one plan, drawn as a map ----------
function planValley(lite, maxAniso) {
  const R = rng(20181), o = { lift: 0, gully: 0 };
  const flat = (x, z) => { farHeight(x, z, o); return o.lift < 14; };
  const lamps = [], trees = [], builds = [], silos = [], minor = [], tracks = [], parks = [];
  const WARM = 0, WINDOW = 1, COOL = 2;
  const lamp = (x, z, h, size, kind) => lamps.push([x, z, h, size, kind]);
  const tree = (x, z, r, kind) => trees.push([x, z, r, kind]);
  const ROOFS = ["#4a5560", "#2f5d8a", "#3f6b5a", "#4a5560", "#2f5d8a", "#8a2f2a"], WALLS = ["#5b626a", "#3f4348", "#767e86", "#4a4642", "#2e3338"];
  let shed = 0.16; // how many roofs have shed their snow and show their colour: steep tin roofs do, and Hokkaido has plenty
  function build(x, z, w, d, rot, h, lit, big) {
    const roof = R() < shed ? ROOFS[Math.floor(R() * ROOFS.length)] : "#f6f8fb";
    builds.push({ x, z, w, d, rot, h, roof, wall: WALLS[Math.floor(R() * WALLS.length)] });
    const n = big ? big : (lit ? 1 + (R() < 0.4 ? 1 : 0) : 0), cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i < n; i++) { const u = (R() - 0.5) * w * 0.8, v = -d / 2 - 1.5; lamp(x + u * cr - v * sr, z + u * sr + v * cr, 2.2 + R() * Math.max(1, h - 3.5), 1.7, R() < 0.72 ? WINDOW : COOL); }
  }

  // main roads
  const avenue = curve([[-48, 1540], [-60, 1700], [-90, 2000], [-150, 2500], [-190, 3000], [-267, 3641], [-420, 4900], [-557, 5759]]);
  const T = { x: 2050, z: 3330, rot: -0.05, nu: 9, nv: 7, pu: 122, pv: 72 }, tc = Math.cos(T.rot), ts = Math.sin(T.rot);
  const fromTown = (u, v) => [T.x + u * tc - v * ts, T.z + u * ts + v * tc];
  const toTown = (x, z) => [(x - T.x) * tc + (z - T.z) * ts, -(x - T.x) * ts + (z - T.z) * tc];
  const TW = T.nu * T.pu, TH = T.nv * T.pv;
  const inTown = (x, z) => { const [u, v] = toTown(x, z); return u > -70 && u < TW + 70 && v > -70 && v < TH + 70; };
  const inStrip = (x, z) => z < 2780 && Math.abs(x + 100) < 470;
  const east = curve([[-301, 3920], [600, 3800], [1500, 3650], fromTown(-150, 282), fromTown(TW + 150, 282), [4200, 3500], [5600, 3640], [8200, 3950]]);
  const toTownRoad = curve([[-60, 1705], [300, 1850], [1000, 2150], [1800, 2480], [2330, 2700], [2480, 2930], [2500, 3085], fromTown(456, 0)]);
  const ring = []; for (let a = -1.12; a <= 1.121; a += 0.02) ring.push([YOTEI.x + 4700 * Math.sin(a), YOTEI.z - 4700 * Math.cos(a)]);
  const river = curve([[-1500, 4300], [-700, 3880], [0, 3500], [800, 3190], [1500, 3000], [2700, 2900], [4000, 2900], [6000, 3050], [8200, 3320]], 60)
    .map(([x, z], i) => [x + 30 * Math.sin(i * 0.37), z + 34 * Math.sin(i * 0.23 + 1)]);
  const rail = river.filter((p) => p[0] > -700).map(([x, z]) => [x, z + 150]);
  const nearRiver = (x, z, d) => { for (const p of river) if (Math.abs(p[0] - x) < d && Math.abs(p[1] - z) < d) return true; return false; };

  // the survey grid: back roads on most lines, a windbreak of spruce along some
  const gx = (u, v) => u * CS - v * SN, gz = (u, v) => BOX.z0 + u * SN + v * CS;
  const cells = [], woods = [];
  for (let iu = -8; iu <= 20; iu++) for (let iv = -6; iv <= 16; iv++) {
    const u0 = iu * SEC, v0 = iv * SEC, mx = gx(u0 + SEC / 2, v0 + SEC / 2), mz = gz(u0 + SEC / 2, v0 + SEC / 2);
    const inBox = mx > BOX.x0 - SEC && mx < BOX.x0 + BOX.w + SEC && mz > BOX.z0 + 150 && mz < BOX.z0 + BOX.h + SEC;
    if (!inBox) continue;
    if (flat(mx, mz) && !inTown(mx, mz) && !inStrip(mx, mz)) {
      // about one block in four was never cleared: birch woodland, with ragged edges that spill over the survey lines
      if (R() < 0.26) woods.push([u0, v0, Array.from({ length: 12 }, () => R())]);
      else cells.push([u0, v0, 1 + Math.floor(R() * 4), R() < 0.5, [R(), R(), R(), R()]]);
    }
    for (const dir of [0, 1]) {
      const ax = gx(u0, v0), az = gz(u0, v0), bx = gx(u0 + (dir ? 0 : SEC), v0 + (dir ? SEC : 0)), bz = gz(u0 + (dir ? 0 : SEC), v0 + (dir ? SEC : 0));
      const mxx = (ax + bx) / 2, mzz = (az + bz) / 2;
      if (!flat(ax, az) || !flat(bx, bz) || inTown(mxx, mzz) || inStrip(mxx, mzz) || az < BOX.z0 + 220 || bz < BOX.z0 + 220) { R(); R(); continue; }
      if (R() < 0.62) minor.push([[ax, az], [bx, bz]]);
      if (R() < 0.34) { // a shelter belt, one or two rows deep, along part of the line
        const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, from = R() * 0.3 * L, to = L * (0.6 + R() * 0.4), rows = R() < 0.4 ? 2 : 1, sd = R() < 0.5 ? 1 : -1;
        for (let r = 0; r < rows; r++) for (let d = from; d < to; d += 6.5 + R() * 2.5) {
          const off = sd * (13 + r * 8) + (R() - 0.5) * 2;
          const tx = ax + dx * d - dz * off, tz = az + dz * d + dx * off;
          if (!nearRiver(tx, tz, 30)) tree(tx, tz, 3.6 + R() * 1.8, 0);
        }
      }
    }
  }
  // willows and alder along the river
  walk(river, 13, (x, z, dx, dz) => { for (const sd of [-1, 1]) if (R() < 0.5) { const off = sd * (27 + R() * 34); tree(x - dz * off, z + dx * off, 3.5 + R() * 2.5, R() < 0.72 ? 1 : 0); } });

  // lamps along the avenue, lighter on the other roads
  walk(avenue, 68, (x, z, dx, dz, n) => { if (z > 1700 && z < 4000) { const sd = n % 2 ? 9 : -9; lamp(x - dz * sd, z + dx * sd, 7, 3, WARM); } });
  walk(toTownRoad, 96, (x, z, dx, dz, n) => { const sd = n % 2 ? 8 : -8; lamp(x - dz * sd, z + dx * sd, 7, 2.8, WARM); });
  walk(east, 170, (x, z, dx, dz) => { if (!inTown(x, z)) lamp(x - dz * 8, z + dx * 8, 7, 2.6, WARM); });
  walk(ring, 420, (x, z, dx, dz) => lamp(x - dz * 8, z + dx * 8, 7, 2.6, WARM));

  // the town: blocks on a grid, two rows of houses to a block, a few bigger roofs, a station on the line
  shed = 0.42;
  for (let bi = 0; bi < T.nu; bi++) for (let bj = 0; bj < T.nv; bj++) {
    const edge = bi === 0 || bi === T.nu - 1 || bj === 0 || bj === T.nv - 1, thin = edge ? 0.42 : 0.12;
    if (R() < 0.07) { // a school, a supermarket, a hall: one big roof and its car park
      const [x, z] = fromTown(bi * T.pu + 34, bj * T.pv + 30); build(x, z, 48, 26, T.rot, 9, true, 4);
      const [px, pz] = fromTown(bi * T.pu + 86, bj * T.pv + 30); parks.push([px, pz, 40, 46, T.rot]); lamp(px, pz, 9, 3.4, COOL);
      continue;
    }
    for (let row = 0; row < 2; row++) for (let k = 0; k < 5; k++) {
      if (R() < thin) { R(); R(); R(); R(); continue; }
      const w = 11 + R() * 8, d = 8 + R() * 5, [x, z] = fromTown(bi * T.pu + 11 + k * 22 + (R() - 0.5) * 4, bj * T.pv + (row ? 45 : 15) + (R() - 0.5) * 4);
      build(x, z, w, d, T.rot, R() < 0.12 ? 11 : 6 + R() * 2.5, R() < 0.74);
    }
  }
  for (let u = -110; u < TW + 110; u += 46) { const [x, z] = fromTown(u, 282 + (Math.round(u / 46) % 2 ? 9 : -9)); lamp(x, z, 7, 3, WARM); }
  for (let v = 20; v < TH; v += 64) { const [x, z] = fromTown(456 + 8, v); lamp(x, z, 7, 2.8, WARM); }
  build(2500, 3098, 46, 12, 0.02, 7, true, 5);
  for (let i = -2; i <= 2; i++) lamp(2500 + i * 34, 3078, 6, 3, COOL);

  // the strip below the village: side streets off the avenue, pensions along them, the odd hotel, car parks
  shed = 0.3;
  const sideStreets = [];
  [1790, 1905, 2030, 2160, 2300, 2450, 2610].forEach((zc, i) => {
    const sd = i % 2 ? 1 : -1, ax = xAt(avenue, zc), len = 170 + R() * 210, bend = (R() - 0.5) * 90;
    sideStreets.push([[ax, zc], [ax + sd * len, zc + bend]]);
    const dx = sd * len, dz = bend, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, rot = Math.atan2(uz, ux);
    for (let d = 34; d < L - 6; d += 27) for (const side of [-1, 1]) {
      if (R() < 0.2) continue;
      const hotel = R() < 0.13, off = side * (hotel ? 22 : 17);
      build(ax + ux * d - uz * off, zc + uz * d + ux * off, hotel ? 34 : 12 + R() * 5, hotel ? 15 : 9.5 + R() * 2.5, rot, hotel ? 17 : 7 + R() * 2, true, hotel ? 7 : 0);
    }
    for (let d = 20; d < L; d += 58) lamp(ax + ux * d - uz * 6, zc + uz * d + ux * 6, 6, 2.8, WARM);
  });
  parks.push([-150, 1765, 64, 46, 0.06], [78, 1772, 58, 40, -0.05]); lamp(-150, 1765, 9, 3.4, COOL); lamp(78, 1772, 9, 3.4, COOL);

  // farmsteads: house, barn, silo, an L of shelter trees on the weather side, one light in the yard
  const farms = [];
  shed = 0.45;
  for (let i = 0; i < 900 && farms.length < 72; i++) {
    const x = BOX.x0 + 500 + R() * (BOX.w - 1000), z = BOX.z0 + 420 + R() * (BOX.h - 900);
    if (!flat(x, z) || !flat(x + 60, z + 60) || inTown(x, z) || inStrip(x, z) || nearRiver(x, z, 120) || farms.some((f) => Math.hypot(f[0] - x, f[1] - z) < 300)) continue;
    farms.push([x, z]);
    const L = (u, v) => [x + u * CS - v * SN, z + u * SN + v * CS], quarter = R() < 0.5 ? Math.PI / 2 : 0;
    build(x, z, 10, 8, PHI, 6, true); { const [bx, bz] = L(30, 6); build(bx, bz, 25, 11, PHI + quarter, 8, false); }
    if (R() < 0.6) { const [sx, sz] = L(30, -14); silos.push([sx, sz, 3.4]); }
    for (let k = 0; k < 10; k++) { const [tx, tz] = L(-24 + (R() - 0.5) * 3, -22 + k * 6.2); tree(tx, tz, 4 + R() * 1.5, 0); }
    for (let k = 1; k < 9; k++) { const [tx, tz] = L(-24 + k * 6.2, -26 + (R() - 0.5) * 3); tree(tx, tz, 4 + R() * 1.5, 0); }
    tracks.push([L(8, 14), L(90 + R() * 80, 16)]);
    { const [lx, lz] = L(14, 12); lamp(lx, lz, 6, 2.4, R() < 0.5 ? WARM : COOL); }
  }

  // the neighbours' ski hill on the right-hand spur: pistes cut through the trees, two of them lit for night skiing
  let best = -1e9, topX = -3000, topZ = 4000;
  for (let z = 3100; z <= 5300; z += 100) for (let x = -3800; x <= -1900; x += 100) { const h = farHeight(x, z); if (h > best) { best = h; topX = x; topZ = z; } }
  const trace = (x, z) => {
    const p = [[x, z]];
    for (let i = 0; i < 70; i++) {
      const e = 45, hx = farHeight(x + e, z) - farHeight(x - e, z), hz = farHeight(x, z + e) - farHeight(x, z - e), l = Math.hypot(hx, hz);
      if (l < 0.9) break;
      x -= hx / l * 30; z -= hz / l * 30; p.push([x, z]); farHeight(x, z, o);
      if (o.lift < 12 || x < BOX.x0 + 300 || x > BOX.x0 + BOX.w - 300 || z < BOX.z0 + 250 || z > BOX.z0 + BOX.h - 300) break;
    }
    return p;
  };
  const pistes = [[0, 0], [150, -170], [90, 210], [330, 60]].map(([dx, dz]) => trace(topX + dx, topZ + dz)).filter((p) => p.length > 8);
  let skiRoad = null;
  if (pistes.length) {
    const end = pistes[0][pistes[0].length - 1], lx = end[0] + 40, lz = end[1] - 30;
    build(lx, lz, 40, 16, 0.2, 9, true, 5); parks.push([lx + 60, lz - 10, 60, 40, 0.2]); lamp(lx + 60, lz - 10, 9, 3.4, COOL);
    skiRoad = curve([[lx + 70, lz + 10], [(lx + xAt(avenue, lz)) / 2, lz - 90], [xAt(avenue, lz), lz]]);
    pistes.forEach((p, i) => { if (i % 2 === 0) walk(p, 52, (x, z, dx, dz, n) => { const sd = n % 2 ? 16 : -16; lamp(x - dz * sd, z + dx * sd, 13, 6, COOL); }); });
  }

  // ---------- draw it ----------
  const W = lite ? 2048 : 4096, Hc = W / 2, WA = W / 2, HA = Hc / 2, S = W / BOX.w, SA = WA / BOX.w;
  const mk = (w, h) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return cv; };
  const cv = mk(W, Hc), av = mk(WA, HA), c = cv.getContext("2d"), a = av.getContext("2d");
  c.fillStyle = "#fff"; c.fillRect(0, 0, W, Hc); a.fillStyle = "#000"; a.fillRect(0, 0, WA, HA);
  c.setTransform(S, 0, 0, S, -BOX.x0 * S, -BOX.z0 * S); a.setTransform(SA, 0, 0, SA, -BOX.x0 * SA, -BOX.z0 * SA);
  c.lineCap = c.lineJoin = a.lineCap = a.lineJoin = "round";
  a.globalCompositeOperation = "lighten"; // aux: red is lamp glow on the snow, green is shade, blue is "no trees here"; each kept apart
  const stroke = (ctx, pts, w, style) => { ctx.strokeStyle = style; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); };

  // paddocks
  c.save(); c.translate(0, BOX.z0); c.rotate(PHI);
  for (const [u0, v0, n, across, tone] of cells) for (let k = 0; k < n; k++) {
    const t = 235 + Math.floor(tone[k] * 19); c.fillStyle = `rgb(${t - 3},${t},${t + 2})`;
    const span = (SEC - 12) / n;
    if (across) c.fillRect(u0 + 6 + k * span, v0 + 6, span - 5, SEC - 12); else c.fillRect(u0 + 6, v0 + 6 + k * span, SEC - 12, span - 5);
  }
  // woodland, as a scatter of crowns seen from above: mostly bare birch, some spruce
  const tile = mk(128, 128), tl = tile.getContext("2d");
  for (let i = 0; i < 2300; i++) {
    const spruce = R() < 0.2, x = R() * 128, y = R() * 128, r = (spruce ? 1.0 : 0.8) + R() * 0.6;
    tl.fillStyle = spruce ? "#1b2824" : "rgba(98,91,86,0.72)";
    for (const ox of [0, 128, -128]) for (const oy of [0, 128, -128]) { if (x + ox < -3 || x + ox > 131 || y + oy < -3 || y + oy > 131) continue; tl.beginPath(); tl.arc(x + ox, y + oy, r, 0, TAU); tl.fill(); }
  }
  const blob = (ctx, u0, v0, s) => {
    ctx.beginPath();
    for (let k = 0; k < 12; k++) { const ang = k / 12 * TAU, rad = SEC * (0.4 + 0.34 * s[k]), px = u0 + SEC / 2 + Math.cos(ang) * rad, pv = v0 + SEC / 2 + Math.sin(ang) * rad; if (k) ctx.lineTo(px, pv); else ctx.moveTo(px, pv); }
    ctx.closePath(); ctx.fill();
  };
  c.restore();
  // the river: open dark water between drifted snow, and the railway that follows it
  stroke(c, river, 84, "#e9eef4"); stroke(c, river, 30, "#22323f"); stroke(a, river, 70, "#0000ff");
  stroke(c, rail, 13, "#e3e9ef"); stroke(c, rail, 4.5, "#666e77");
  // roads
  for (const m of minor) stroke(c, m, 7, "#c4ccd5");
  for (const m of tracks) stroke(c, m, 5, "#ccd3db");
  for (const m of sideStreets) stroke(c, m, 9, "#aab3bd");
  if (skiRoad) { stroke(c, skiRoad, 8, "#aab3bd"); stroke(a, skiRoad, 30, "#0000ff"); }
  c.save(); c.translate(T.x, T.z); c.rotate(T.rot);
  for (let bi = 0; bi < T.nu; bi++) for (let bj = 0; bj < T.nv; bj++) { c.fillStyle = "#b7c0c9"; c.fillRect(bi * T.pu - 6, bj * T.pv - 6, T.pu, T.pv); c.fillStyle = "#eef2f6"; c.fillRect(bi * T.pu, bj * T.pv, T.pu - 12, T.pv - 12); }
  c.restore();
  const mains = [avenue, east, toTownRoad, ring];
  for (const m of mains) stroke(c, m, 24, "#e1e7ed");
  for (const m of mains) stroke(c, m, 11, "#5f6872");
  for (const m of [avenue, ring]) stroke(a, m, 34, "#0000ff");
  for (const p of pistes) stroke(a, p, 48, "#0000ff");
  pistes.forEach((p, i) => { if (i % 2 === 0) { stroke(a, p, 90, "rgba(255,0,0,0.2)"); stroke(a, p, 54, "rgba(255,0,0,0.42)"); } });
  // car parks, with the cars as specks
  for (const [x, z, w, d, rot] of parks) {
    c.save(); c.translate(x, z); c.rotate(rot); c.fillStyle = "#aeb7c1"; c.fillRect(-w / 2, -d / 2, w, d);
    for (let u = -w / 2 + 4; u < w / 2 - 4; u += 3.4) for (let v = -d / 2 + 6; v < d / 2 - 4; v += 12) if (R() < 0.55) { c.fillStyle = R() < 0.5 ? "#f3f5f8" : (R() < 0.5 ? "#3b4149" : "#7d8791"); c.fillRect(u, v, 2.2, 4.6); }
    c.restore(); a.fillStyle = "#0000ff"; a.fillRect(x - w / 2 - 6, z - d / 2 - 6, w + 12, d + 12);
  }
  // shade first: trees, then roofs
  a.strokeStyle = "#00e600"; a.lineWidth = 7.5; a.beginPath();
  for (const [x, z, r, kind] of trees) { const h = (kind ? 9 : 14) * r / 4.5; a.moveTo(x, z); a.lineTo(x + SHX * h * SHL, z + SHZ * h * SHL); }
  a.stroke();
  a.fillStyle = "#00e600";
  for (const b of builds) {
    const cr = Math.cos(b.rot), sr = Math.sin(b.rot);
    a.save(); a.translate(b.x, b.z); a.rotate(b.rot);
    for (const t of [0.34, 0.67, 1]) { const ox = SHX * b.h * SHL * t, oz = SHZ * b.h * SHL * t; a.fillRect(-b.w / 2 + ox * cr + oz * sr, -b.d / 2 - ox * sr + oz * cr, b.w, b.d); }
    a.restore();
  }
  // trees as crowns seen from above
  for (const kind of [1, 0]) {
    c.fillStyle = kind ? "rgba(98,91,86,0.72)" : "#1b2824"; c.beginPath();
    for (const [x, z, r, k] of trees) if (k === kind) { c.moveTo(x + r, z); c.arc(x, z, r, 0, TAU); }
    c.fill();
  }
  // buildings: the wall you would see from the mountain, then the roof with its snow on
  for (const b of builds) {
    c.save(); c.translate(b.x, b.z); c.rotate(b.rot);
    c.fillStyle = b.wall; c.fillRect(-b.w / 2 - 0.8, -b.d / 2 - 3.4, b.w + 1.6, b.d + 4.2);
    c.fillStyle = b.roof; c.fillRect(-b.w / 2, -b.d / 2, b.w, b.d);
    c.restore();
  }
  c.fillStyle = "#c9d0d8"; c.beginPath(); for (const [x, z, r] of silos) { c.moveTo(x + r, z); c.arc(x, z, r, 0, TAU); } c.fill();
  // the pool of light each lamp throws on the snow
  for (const [x, z, , size, kind] of lamps) {
    const r = size * (kind === WINDOW ? 6 : 10), g = a.createRadialGradient(x, z, 0, x, z, r), k = kind === WINDOW ? 0.34 : 0.62;
    g.addColorStop(0, `rgba(255,0,0,${k})`); g.addColorStop(1, "rgba(255,0,0,0)"); a.fillStyle = g; a.fillRect(x - r, z - r, 2 * r, 2 * r);
  }
  // a second small map, for whoever plants the trees. Red: woodland on the valley floor, the blocks nobody cleared and the
  // river banks. Green: where no tree may stand, whatever the forest around it is doing.
  const kv = mk(2048, 1024), q = kv.getContext("2d"), SK = 2048 / BOX.w;
  q.fillStyle = "#000"; q.fillRect(0, 0, 2048, 1024); q.setTransform(SK, 0, 0, SK, -BOX.x0 * SK, -BOX.z0 * SK); q.globalCompositeOperation = "lighten"; q.lineCap = q.lineJoin = "round";
  q.save(); q.translate(0, BOX.z0); q.rotate(PHI); q.fillStyle = "#ff0000"; for (const [u0, v0, s] of woods) blob(q, u0, v0, s); q.restore();
  q.setLineDash([340, 150, 180, 230]); stroke(q, river, 230, "#ff0000"); q.setLineDash([]); stroke(q, river, 130, "#ff0000");
  stroke(q, river, 78, "#00ff00"); stroke(q, rail, 26, "#00ff00");
  for (const m of [avenue, east, toTownRoad, ring]) stroke(q, m, 36, "#00ff00");
  for (const m of sideStreets) stroke(q, m, 30, "#00ff00");
  for (const m of minor.concat(tracks)) stroke(q, m, 16, "#00ff00");
  if (skiRoad) stroke(q, skiRoad, 26, "#00ff00");
  for (const p of pistes) stroke(q, p, 52, "#00ff00");
  q.fillStyle = "#00ff00";
  for (const [x, z, w, d, rot] of parks) { q.save(); q.translate(x, z); q.rotate(rot); q.fillRect(-w / 2 - 8, -d / 2 - 8, w + 16, d + 16); q.restore(); }
  for (const b of builds) { q.save(); q.translate(b.x, b.z); q.rotate(b.rot); q.fillRect(-b.w / 2 - 8, -b.d / 2 - 8, b.w + 16, b.d + 16); q.restore(); }
  q.save(); q.translate(T.x, T.z); q.rotate(T.rot); q.fillRect(-30, -30, TW + 60, TH + 60); q.restore();

  // the map gives way to plain snow before its edges
  const fadeEdge = (ctx, w, h, col0, col1, comp) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = comp;
    const m = w * 0.035, bands = [[0, 0, m, 0, 0, 0, m, h], [w, 0, w - m, 0, w - m, 0, m, h], [0, h, 0, h - m, 0, h - m, w, m]];
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of bands) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, col0); g.addColorStop(1, col1); ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh); }
  };
  fadeEdge(c, W, Hc, "rgba(255,255,255,1)", "rgba(255,255,255,0)", "source-over");
  fadeEdge(a, WA, HA, "rgba(0,0,0,1)", "rgba(0,0,0,0)", "source-over");

  const tex = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    t.flipY = false; t.anisotropy = Math.min(8, maxAniso); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true; return t;
  };
  return { land: tex(cv, true), aux: tex(av, false), planting: tex(kv, false), trees, lamps, kinds: { WARM, WINDOW, COOL }, roads: { avenue, east, toTownRoad, ring }, river, pistes, town: T, builds, farms };
}

// ---------- where the forest stands ----------
// One map of the whole country, drawn once from straight above while the game loads. Red: how thick the forest is.
// Green: how much of it is spruce. Blue: how tall it grows. The rule is the one forest.js plants the home mountain by,
// worked out from the same noise, so the forest runs on across the border with no change in it.
// The far trees are planted from this map and the ground is painted from it, so the two always agree.
const WOODS_VS = /* glsl */`
uniform vec4 uBox; attribute vec3 color;
varying vec3 vP; varying vec3 vN; varying vec3 vC;
void main() { vP = position; vN = normal; vC = color; gl_Position = vec4( ( position.xz - uBox.xy ) * uBox.zw * 2.0 - 1.0, 0.0, 1.0 ); }`;
const WOODS_FS = /* glsl */`
uniform sampler2D uPlanting; uniform sampler2D uAux; uniform vec4 uLandBox; uniform vec3 uYotei; uniform vec4 uHome;
varying vec3 vP; varying vec3 vN; varying vec3 vC;
float cell( ivec2 p ) { uint n = uint( p.x ) * 374761393u ^ uint( p.y ) * 668265263u; n = ( n ^ ( n >> 13 ) ) * 1274126177u; return float( n ^ ( n >> 16 ) ) / 4294967295.0; }
float value( vec2 p ) {
	vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); ivec2 c = ivec2( i );
	return mix( mix( cell( c ), cell( c + ivec2( 1, 0 ) ), f.x ), mix( cell( c + ivec2( 0, 1 ) ), cell( c + ivec2( 1, 1 ) ), f.x ), f.y );
}
float fbm2( vec2 p ) { return 0.5 * value( p ) + 0.25 * value( p * 2.03 ); }
float fbm3( vec2 p ) { return fbm2( p ) + 0.125 * value( p * 2.03 * 2.03 ); }
void main() {
	vec2 p = vP.xz, off = max( max( uHome.xy - p, p - uHome.zw ), 0.0 ); float away = length( off );
	float cone = 1.0 - smoothstep( uYotei.z * 0.7, uYotei.z, distance( p, uYotei.xy ) );
	// height as the forest feels it: the volcano keeps its trees higher up
	float alt = vP.y + ( fbm2( p / 140.0 + vec2( 9.0, 0.0 ) ) - 0.5 ) * 110.0 + ( fbm2( p / 37.0 + vec2( 2.0, 5.0 ) ) - 0.5 ) * 36.0 - 280.0 * cone;
	// the far ranges are bigger mountains and their trees climb higher: without this they stand as bare white walls
	alt -= ( 110.0 * smoothstep( 1200.0, 3200.0, away ) + 230.0 * smoothstep( 3500.0, 9000.0, away ) ) * ( 1.0 - cone );
	float wood = 1.0 - smoothstep( 235.0, 390.0, alt ), park = 0.5 * ( 1.0 - smoothstep( 452.0, 512.0, alt ) );
	float patchy = 0.42 + 0.58 * smoothstep( 0.3, 0.56, fbm3( p / 95.0 + vec2( 3.0, 0.0 ) ) );
	float cover = max( wood, park ) * patchy + smoothstep( 380.0, 440.0, alt ) * ( 1.0 - smoothstep( 505.0, 535.0, alt ) ) * 0.05;
	float spruce = clamp( smoothstep( 0.5, 0.64, fbm3( p / 120.0 + vec2( 40.0, 7.0 ) ) ) * 0.8
		+ smoothstep( 1340.0, 1430.0, p.y ) * ( 1.0 - smoothstep( 1750.0, 2300.0, p.y ) ) * 0.3 * ( 1.0 - smoothstep( 200.0, 900.0, off.x ) )
		+ smoothstep( 0.4, 0.55, fbm2( p / 760.0 + vec2( 5.3, 1.9 ) ) ) * 0.3 * smoothstep( 200.0, 1200.0, away ) + 0.16, 0.0, 1.0 ) * ( 1.0 - 0.85 * smoothstep( 225.0, 370.0, alt ) );
	// the farmed valley floor and the gullies stay open, along a ragged line
	float bare = smoothstep( 0.36, 0.62, vC.b + ( fbm2( p / 60.0 + 21.0 ) - 0.375 ) * 0.9 * smoothstep( 0.02, 0.2, vC.b ) );
	cover *= 1.0 - bare;
	vec2 uv = ( p - uLandBox.xy ) * uLandBox.zw;
	if ( min( min( uv.x, uv.y ), min( 1.0 - uv.x, 1.0 - uv.y ) ) > 0.0 ) {
		vec2 stray = vec2( value( p / 34.0 ), value( p / 34.0 + 51.0 ) ) - 0.5;
		float block = texture2D( uPlanting, uv + stray * 64.0 * uLandBox.zw ).r * smoothstep( 0.0, 0.05, min( min( uv.x, 1.0 - uv.x ), 1.0 - uv.y ) );
		spruce = mix( spruce, 0.1 + 0.55 * smoothstep( 0.44, 0.56, fbm2( p / 210.0 + 3.0 ) ), block * bare );
		cover = max( cover, block * ( 0.55 + 0.4 * patchy ) );
		cover *= ( 1.0 - texture2D( uPlanting, uv ).g ) * ( 1.0 - texture2D( uAux, uv ).b );
	}
	cover *= smoothstep( 0.66, 0.75, normalize( vN ).y );
	gl_FragColor = vec4( cover, spruce, mix( 1.0, 0.5, smoothstep( 290.0, 480.0, alt ) ), 1.0 );
}`;

// ---------- the ground itself ----------
const PARS = /* glsl */`
uniform sampler2D uLand; uniform sampler2D uAux; uniform vec4 uLandBox; uniform vec3 uYotei; uniform float uNight;
uniform sampler2D uWoods; uniform vec4 uWoodsBox; uniform vec4 uHome; uniform vec4 uReach;
float fAO; float fSnow; float lopFarLit;
float fH1( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float fN( vec2 x ) {
	vec2 i = floor( x ), f = fract( x ), u = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( fH1( i ), fH1( i + vec2( 1.0, 0.0 ) ), u.x ), mix( fH1( i + vec2( 0.0, 1.0 ) ), fH1( i + vec2( 1.0, 1.0 ) ), u.x ), u.y );
}
`;
const SURFACE = /* glsl */`
{
	vec3 wp = lopWorld();
	mat3 toView = mat3( viewMatrix );
	vec3 Ng = normalize( normal * toView );
	vec3 toEye = cameraPosition - wp; float dist = length( toEye ); toEye /= dist;
	float fp = uPix * dist / max( dot( toEye, Ng ), 0.06 );     // metres of ground under one pixel
	float rc = distance( wp.xz, uYotei.xy );
	float cone = 1.0 - smoothstep( uYotei.z * 0.7, uYotei.z, rc );

	// the painted valley floor: colour, and three masks (lamp glow, shade, no trees)
	vec2 uv = ( wp.xz - uLandBox.xy ) * uLandBox.zw;
	float inBox = step( 0.0, min( min( uv.x, uv.y ), min( 1.0 - uv.x, 1.0 - uv.y ) ) );
	vec2 uvc = clamp( uv, 0.0, 1.0 );
	vec3 land = mix( vec3( 1.0 ), texture2D( uLand, uvc ).rgb, inBox );
	vec3 aux = texture2D( uAux, uvc ).rgb * inBox;

	// rock where it is too steep to hold snow: on the cone that means gully walls and the crags under the rim
	float nA = fN( wp.xz * 0.0031 ), nB = fN( wp.xz * 0.011 + 17.3 );
	float ledge = fN( vec2( wp.y * 0.011 + nA * 3.2, dot( wp.xz, vec2( 0.006, 0.004 ) ) ) );
	float slope = 1.0 - Ng.y;
	float steep = slope + ( ledge - 0.5 ) * 0.2 + ( nA - 0.5 ) * 0.1 + ( nB - 0.5 ) * 0.035;
	// on the far ranges a cliff is broken up by gullies and ledges full of snow, so it reads as crags and not as one dark blot
	if ( slope > 0.12 && cone < 1.0 ) {
		vec2 bend = 2.4 * vec2( fN( wp.xz * 0.013 + wp.y * 0.011 ), fN( wp.xz * 0.012 + 40.0 - wp.y * 0.013 ) );   // so the pattern never lines up as a grid on a steep wall
		float chip = fN( vec2( dot( wp.xz, vec2( 0.024, - 0.018 ) ), dot( wp.xz, vec2( 0.018, 0.024 ) ) ) + wp.y * 0.004 + bend ) * 0.4
			+ fN( vec2( wp.y * 0.034 + dot( wp.xz, vec2( 0.015, - 0.012 ) ), dot( wp.xz, vec2( 0.013, 0.02 ) ) - wp.y * 0.021 ) + bend.yx ) * 0.34
			+ fN( vec2( wp.y * 0.058 + dot( wp.xz, vec2( 0.045, 0.032 ) ), dot( wp.xz, vec2( - 0.034, 0.05 ) ) - wp.y * 0.05 ) - bend * 1.8 ) * 0.26;
		steep += ( chip - 0.56 ) * 0.42 * ( 1.0 - cone );
	}
	float rock = smoothstep( mix( 0.36, 0.3, cone ), mix( 0.52, 0.4, cone ), steep );   // these hills hold their snow: rock only on real cliffs
	float strata = fN( vec2( wp.y * 0.05 + nA * 2.4, dot( wp.xz, vec2( 0.021, 0.013 ) ) ) );
	vec3 rockCol = mix( vec3( 0.03, 0.036, 0.047 ), vec3( 0.115, 0.122, 0.135 ), strata * strata );
	rockCol = mix( rockCol, vec3( 0.36, 0.385, 0.42 ), 0.55 * ( 1.0 - cone ) );   // and dusted with snow

	// The forest. Out to a few kilometres real trees stand here (cards.js), and the ground only needs what they do to the
	// snow: the long shade they throw, and a little litter. Beyond that the trees are finer than the eye can part, and the
	// ground is painted as their crowns would look from here: a fine, even grain with the snow showing between.
	vec4 woods = texture2D( uWoods, ( wp.xz - uWoodsBox.xy ) * uWoodsBox.zw );
	float cover = woods.r, spruce = woods.g;
	float out_ = length( max( max( uHome.xy - wp.xz, wp.xz - uHome.zw ), 0.0 ) );
	float stand = 1.0 - smoothstep( uReach.x, uReach.y, out_ );    // the share of the forest that real trees still carry here
	float grainAt = log2( max( uPix * dist * 1.3, 5.0 ) ), g0 = floor( grainAt );
	float grain = mix( fN( wp.xz * exp2( - g0 ) + 7.0 ), fN( wp.xz * exp2( - g0 - 1.0 ) + 7.0 ), grainAt - g0 );
	float thick = clamp( cover * mix( 1.25, 0.85, smoothstep( 0.15, 0.8, dot( toEye, Ng ) ) ), 0.0, 0.86 );
	float crown = smoothstep( 0.8 - 0.86 * thick, 1.16 - 0.86 * thick, grain ) * step( 0.004, cover );
	// seen along the ground a crown is squashed to less than a dot high, and a speckle would break up into dashes: use the plain average
	crown = mix( crown, thick, 0.35 + 0.65 * smoothstep( 0.8, 2.6, fp * exp2( - grainAt ) ) ) * ( 1.0 - stand );
	vec3 birchCol = vec3( 0.48, 0.475, 0.48 ), spruceCol = vec3( 0.28, 0.3, 0.317 );   // bark and needles with the snow they carry
	vec3 crownCol = mix( birchCol, spruceCol, smoothstep( 0.1, 0.75, spruce + ( grain - 0.5 ) * 0.5 ) );

	vec2 sd = vec2( - SHADE_X, - SHADE_Z ), al = vec2( dot( wp.xz, sd ), dot( wp.xz, vec2( - sd.y, sd.x ) ) );
	float fine = 1.0 - smoothstep( 2.5, 9.0, uPix * dist );
	float hiS = mix( 0.5, fN( al * vec2( 1.0 / 26.0, 1.0 / 5.2 ) ) * 0.65 + fN( al * vec2( 1.0 / 17.0, 1.0 / 2.9 ) + 9.0 ) * 0.35, fine );
	float loS = mix( 0.5, fN( al * vec2( 1.0 / 60.0, 1.0 / 5.6 ) + 3.0 ), fine );
	float full = cover * ( 0.62 + 0.4 * spruce );
	float shade = smoothstep( 0.92 - full, 1.22 - full, mix( hiS, loS, uFar.w ) ) * ( 0.62 + 0.3 * spruce ) * smoothstep( 0.0, 0.08, cover );

	vec3 col = vec3( 0.9, 0.925, 0.955 ) * land;
	col = mix( col, vec3( 0.34, 0.32, 0.3 ), 0.1 * cover * stand );
	// saplings and brush between the trees, which give a far wood its body; none at the home border, where the snow has none
	col = mix( col, crownCol, stand * thick * 0.42 * smoothstep( 60.0, 900.0, out_ ) );
	col = mix( col, crownCol, crown );
	col = mix( col, rockCol, rock * ( 1.0 - 0.6 * cover ) );
	fSnow = ( 1.0 - rock ) * ( 1.0 - 0.7 * crown );
	diffuseColor.rgb = col;
	// match the home mountain's snow where the two meet, then go matt with distance
	vec2 dn = ( wp.xz - uDomain.xy ) * uDomain.zw;
	vec2 dm = max( - dn, dn - 1.0 ) / uDomain.zw;
	float away = smoothstep( 0.0, 500.0, max( dm.x, dm.y ) );
	roughnessFactor = mix( mix( 0.58, 0.82, away ), 0.93, 1.0 - fSnow );
	fAO = vColor.g * ( 1.0 - 0.2 * cover ) * ( 1.0 - 0.2 * crown );
	// direct sun: ridgelines far up-sun (baked into the mesh), and the painted shade of trees and roofs
	lopFarLit = smoothstep( -0.03 - 0.04 * cone, 0.035 + 0.05 * cone, uFar.x - vColor.r * 1.6 ) * ( 1.0 - 0.8 * aux.g ) * ( 1.0 - shade * uFar.y * ( 0.5 + 0.5 * stand ) );
	totalEmissiveRadiance += uLampCol * ( aux.r * uNight * 1.05 );
}
`;

const LIGHT_VS = /* glsl */`
attribute vec3 aCol; attribute vec2 aLamp;   // aLamp: how wide the glow is in metres, and a number of its own
varying vec3 vCol;
uniform float uAmt;
${GLSL_UNIFORMS}
${GLSL_FOG}
void main() {
	vec4 wp = modelMatrix * vec4( position, 1.0 );
	vec3 to = wp.xyz - cameraPosition; float d = length( to );
	// far away a lamp is smaller than a pixel: keep it one small dot and dim it by the area it has lost, so it never flickers
	float px = aLamp.x / ( uPix * d ), size = clamp( px, 1.7, 48.0 ), k = min( px / size, 1.0 );
	float tw = 1.0 - 0.22 * ( 0.5 + 0.5 * sin( uTime * ( 1.1 + aLamp.y * 2.3 ) + aLamp.y * 41.0 ) ) * step( 0.001, aLamp.y );
	vCol = aCol * ( uAmt * tw * k * k * exp( - lopAir( cameraPosition, to / d, d ) ) );
	gl_PointSize = size;
	gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const LIGHT_FS = /* glsl */`
varying vec3 vCol;
void main() {
	float a = max( 1.0 - length( gl_PointCoord - 0.5 ) * 2.0, 0.0 );
	gl_FragColor = vec4( vCol * a * a, 1.0 );
}`;

export function createFar(opts = {}) {
  const lite = !!opts.lite, t0 = performance.now();
  const fineX = lite ? 60 : 40, fineZ = lite ? 70 : 40;
  const X = ruler(-4500, 3020, -11500, 11500, fineX, 520, 1.13), Z = ruler(Z_MIN - 3000, 11010, -9500, 16600, fineZ, 520, 1.13);
  const cx = X.length, cz = Z.length, H = new Float32Array(cx * cz), B = new Float32Array(cx * cz), o = { lift: 0, gully: 0 };
  const inside = (x, z) => Math.abs(x) <= X_HALF - 2 && z >= Z_MIN + 2 && z <= Z_MAX - 2;
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) {
    const x = X[i], z = Z[j], k = j * cx + i;
    if (inside(x, z)) { H[k] = groundAt(x, z) - 1.5; B[k] = 0; continue; }
    H[k] = farHeight(x, z, o) - 0.6;
    B[k] = Math.max(o.gully, o.lift > 900 ? 0 : (1 - smooth(14, 55, o.lift)) * smooth(0, 200, z - Z_MAX)); // where trees do not grow: gullies, and the farmed valley floor
  }

  // a coarse copy of the whole country, for working out which slopes the sun cannot reach and which hollows see less sky
  const step = 80, mx0 = X[0], mz0 = Z[0], MW = Math.ceil((X[cx - 1] - mx0) / step) + 1, MD = Math.ceil((Z[cz - 1] - mz0) / step) + 1, M = new Float32Array(MW * MD);
  for (let j = 0; j < MD; j++) for (let i = 0; i < MW; i++) M[j * MW + i] = farHeight(mx0 + i * step, mz0 + j * step);
  const at = (x, z) => {
    const fx = clamp((x - mx0) / step, 0, MW - 1.001), fz = clamp((z - mz0) / step, 0, MD - 1.001), ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, p = iz * MW + ix;
    return (M[p] * (1 - tx) + M[p + 1] * tx) * (1 - tz) + (M[p + MW] * (1 - tx) + M[p + MW + 1] * tx) * tz;
  };
  const sx = Math.sin(SUN_AZ), sz = Math.cos(SUN_AZ);
  const m = meshFrom(X, Z, H, (i, j, k, out) => {
    const x = X[i], z = Z[j], h0 = at(x, z);
    let best = 0; for (let d = 70; d < 9000; d *= 1.12) { const t = (at(x + sx * d, z + sz * d) - h0 - 3) / d; if (t > best) best = t; }
    let ring = 0; for (let n = 0; n < 8; n++) ring += at(x + 160 * Math.cos(n * 0.7854), z + 160 * Math.sin(n * 0.7854));
    out[0] = Math.min(1, best / 1.6);
    out[1] = clamp(1 - Math.max(0, (ring / 8 - h0) / 160) * 2.2, 0.5, 1);
    out[2] = clamp(B[k], 0, 1);
  }, (i, j) => !(inside(X[i], Z[j]) && inside(X[i + 1], Z[j]) && inside(X[i], Z[j + 1]) && inside(X[i + 1], Z[j + 1]) && Math.abs(X[i]) < X_HALF - 50 && Math.abs(X[i + 1]) < X_HALF - 50 && Z[j] > Z_MIN + 50 && Z[j + 1] < Z_MAX - 50));

  // On the volcano the shade line runs across long smooth gully walls, where one value every 40 m or more shows as a flight
  // of steps. Smooth those values over a few neighbours, across and then down, twice.
  {
    const c = m.colr, i0 = X.findIndex((v) => v > YOTEI.x - YOTEI.R * 0.9), i1 = X.findIndex((v) => v > YOTEI.x + YOTEI.R * 0.9), j0 = Z.findIndex((v) => v > YOTEI.z - YOTEI.R * 0.9), jx = Z.findIndex((v) => v > YOTEI.z + YOTEI.R * 0.9), j1 = jx < 0 ? cz - 3 : Math.min(jx, cz - 3), line = new Float32Array(Math.max(cx, cz));
    const pass = (lo, hi, at0, gap) => {
      for (let n = lo; n < hi; n++) line[n] = (c[at0 + (n - 2) * gap] + c[at0 + (n - 1) * gap] + c[at0 + n * gap] + c[at0 + (n + 1) * gap] + c[at0 + (n + 2) * gap]) / 5;
      for (let n = lo; n < hi; n++) c[at0 + n * gap] = Math.round(line[n]);
    };
    for (let twice = 0; twice < 2; twice++) {
      for (let j = j0; j < j1; j++) pass(i0, i1, j * cx * 3, 3);
      for (let i = i0; i < i1; i++) pass(j0, j1, i * 3, cx * 3);
    }
  }

  // the height of the ground exactly as it is drawn, flat triangle by flat triangle, so a tree planted by it neither floats
  // nor sinks. out: height, and how high the land stands towards the sun (0..1, as the mesh carries it)
  const finder = (R) => { const lo = R[0], n = Math.ceil((R[R.length - 1] - lo) / 20) + 2, T = new Uint16Array(n); let i = 0; for (let k = 0; k < n; k++) { while (i < R.length - 2 && R[i + 1] <= lo + k * 20) i++; T[k] = i; } return (v) => { let i = T[clamp(Math.floor((v - lo) / 20), 0, n - 1)]; while (i < R.length - 2 && R[i + 1] <= v) i++; return i; }; };
  const colOf = finder(X), rowOf = finder(Z);
  const land = (x, z, out) => {
    const i = colOf(x), j = rowOf(z), k = j * cx + i, fx = clamp((x - X[i]) / (X[i + 1] - X[i]), 0, 1), fz = clamp((z - Z[j]) / (Z[j + 1] - Z[j]), 0, 1);
    const p = H[k], q = H[k + 1], s = H[k + cx], t = H[k + cx + 1], c = m.colr;
    out[0] = fx + fz <= 1 ? p + fx * (q - p) + fz * (s - p) : t + (1 - fx) * (s - t) + (1 - fz) * (q - t);
    out[1] = ((c[k * 3] * (1 - fx) + c[k * 3 + 3] * fx) * (1 - fz) + (c[(k + cx) * 3] * (1 - fx) + c[(k + cx) * 3 + 3] * fx) * fz) / 255;
    return out;
  };

  const maxAniso = opts.renderer ? opts.renderer.capabilities.getMaxAnisotropy() : 4;
  const plan = planValley(lite, maxAniso);
  const reach = lite ? { one0: 220, one1: 360, row0: 1500, row1: 2300 } : { one0: 650, one1: 900, row0: 3000, row1: 4300 };
  const woodsN = lite ? 1024 : 2048, woodsBox = new THREE.Vector4(X[0], Z[0], 1 / (X[cx - 1] - X[0]), 1 / (Z[cz - 1] - Z[0])), home = new THREE.Vector4(-X_HALF, Z_MIN, X_HALF, Z_MAX);
  const woodsRT = new THREE.WebGLRenderTarget(woodsN, woodsN, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
  const U = {
    uLand: { value: plan.land }, uAux: { value: plan.aux },
    uLandBox: { value: new THREE.Vector4(BOX.x0, BOX.z0, 1 / BOX.w, 1 / BOX.h) },
    uYotei: { value: new THREE.Vector3(YOTEI.x, YOTEI.z, YOTEI.R) }, uNight: { value: 0 },
    uWoods: { value: woodsRT.texture }, uWoodsBox: { value: woodsBox }, uHome: { value: home }, uReach: { value: new THREE.Vector4(reach.row0, reach.row1, reach.one0, reach.one1) }
  };
  const material = hook(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, vertexColors: true }), {
    key: "far", uniforms: U,
    patch(sh) {
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <clipping_planes_pars_fragment>", "#include <clipping_planes_pars_fragment>\n" + PARS + `\n#define SHADE_X ${(-SHX).toFixed(5)}\n#define SHADE_Z ${(-SHZ).toFixed(5)}\n`)
        .replace("#include <color_fragment>", "")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + SURFACE)
        .replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace("lopFarShadow( lopWorld() )", "lopFarLit"))
        .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= fAO * mix( vec3( 1.0 ), uShade, fSnow );\n\treflectedLight.indirectSpecular *= fAO;");
    }
  });
  const group = new THREE.Group(); group.name = "far";
  strips(m, 24, material, group, (mesh) => { mesh.receiveShadow = false; mesh.castShadow = false; });

  // draw the woods map from the ground just built, and read it back once for the planting
  let seen = null;
  if (opts.renderer) {
    const gl = opts.renderer, sc = new THREE.Scene(), eye = new THREE.Camera();
    const ink = new THREE.ShaderMaterial({ vertexShader: WOODS_VS, fragmentShader: WOODS_FS, side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { uBox: { value: woodsBox }, uPlanting: { value: plan.planting }, uAux: U.uAux, uLandBox: U.uLandBox, uYotei: U.uYotei, uHome: U.uHome } });
    for (const c of group.children) { const twin = new THREE.Mesh(c.geometry, ink); twin.frustumCulled = false; sc.add(twin); }
    const was = gl.getRenderTarget(), old = new THREE.Color(), oldA = gl.getClearAlpha(); gl.getClearColor(old);
    gl.setClearColor(0x000000, 0); gl.setRenderTarget(woodsRT); gl.clear(); gl.render(sc, eye);
    seen = new Uint8Array(woodsN * woodsN * 4); gl.readRenderTargetPixels(woodsRT, 0, 0, woodsN, woodsN, seen);
    gl.setRenderTarget(was); gl.setClearColor(old, oldA); ink.dispose(); plan.planting.dispose();
  }
  const woodsAt = (x, z, out) => { // thickness of the forest, share of spruce, how tall it grows
    const u = clamp((x - woodsBox.x) * woodsBox.z * woodsN - 0.5, 0, woodsN - 1.001), v = clamp((z - woodsBox.y) * woodsBox.w * woodsN - 0.5, 0, woodsN - 1.001), i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = (j * woodsN + i) * 4, d = woodsN * 4;
    for (let c = 0; c < 3; c++) out[c] = ((seen[k + c] * (1 - fu) + seen[k + 4 + c] * fu) * (1 - fv) + (seen[k + d + c] * (1 - fu) + seen[k + d + 4 + c] * fu) * fv) / 255;
    return out;
  };

  // ---------- the lights that come on at dusk ----------
  const GAIN = 90, TINT = [[1.0, 0.84, 0.62], [0.72, 0.58, 0.42], [0.82, 0.9, 1.0]];
  const n = plan.lamps.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), lmp = new Float32Array(n * 2), rr = rng(77);
  plan.lamps.forEach(([x, z, h, size, kind], i) => {
    pos[i * 3] = x; pos[i * 3 + 1] = farHeight(x, z) + h; pos[i * 3 + 2] = z;
    const t = TINT[kind], v = GAIN * (0.75 + 0.5 * rr());
    col[i * 3] = t[0] * v; col[i * 3 + 1] = t[1] * v; col[i * 3 + 2] = t[2] * v;
    lmp[i * 2] = size; lmp[i * 2 + 1] = 0.05 + rr();
  });
  const lightMat = new THREE.ShaderMaterial({
    uniforms: { ...G, uAmt: { value: 0 } }, vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: true
  });
  const points = (p, c, l) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aCol", new THREE.BufferAttribute(c, 3)); g.setAttribute("aLamp", new THREE.BufferAttribute(l, 2));
    const pt = new THREE.Points(g, lightMat); pt.frustumCulled = false; pt.visible = false; group.add(pt); return pt;
  };
  const lampPts = points(pos, col, lmp);

  // a few cars out on the roads: white coming towards you, red going away
  const routes = [plan.roads.avenue.filter((p) => p[1] > 1700), plan.roads.east, plan.roads.toTownRoad].map((pts) => {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, cum, len: cum[cum.length - 1] };
  });
  const NC = lite ? 8 : 14, cars = [], cpos = new Float32Array(NC * 3), ccol = new Float32Array(NC * 3), clmp = new Float32Array(NC * 2);
  for (let i = 0; i < NC; i++) { cars.push({ route: routes[i % routes.length], at: rr(), speed: 11 + rr() * 6, dir: rr() < 0.5 ? 1 : -1 }); clmp[i * 2] = 2.6; clmp[i * 2 + 1] = 0; }
  const carPts = points(cpos, ccol, clmp);

  function update(_state, E, camera, time) {
    U.uNight.value = E.lamp; lightMat.uniforms.uAmt.value = E.lamp;
    const on = E.lamp > 0.01; lampPts.visible = carPts.visible = on;
    if (!on) return;
    for (let i = 0; i < NC; i++) {
      const c = cars[i], r = c.route, s = ((((c.at * r.len + c.dir * c.speed * time) % r.len) + r.len) % r.len);
      let k = 1; while (k < r.cum.length - 1 && r.cum[k] < s) k++;
      const a = r.pts[k - 1], b = r.pts[k], f = (s - r.cum[k - 1]) / Math.max(r.cum[k] - r.cum[k - 1], 1e-6), x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
      cpos[i * 3] = x; cpos[i * 3 + 1] = farHeight(x, z) + 1.2; cpos[i * 3 + 2] = z;
      const towards = ((b[0] - a[0]) * (camera.position.x - x) + (b[1] - a[1]) * (camera.position.z - z)) * c.dir > 0;
      ccol[i * 3] = towards ? 90 : 46; ccol[i * 3 + 1] = towards ? 88 : 3; ccol[i * 3 + 2] = towards ? 80 : 2;
    }
    carPts.geometry.attributes.position.needsUpdate = true; carPts.geometry.attributes.aCol.needsUpdate = true;
  }

  const stats = { far: cx + "x" + cz, lamps: n, roofs: plan.builds.length, farms: plan.farms.length, pistes: plan.pistes.length, ms: Math.round(performance.now() - t0) };
  return { group, update, stats, plan, material, U, land, woodsAt: seen ? woodsAt : null, reach, forgetWoods() { seen = null; } };
}
