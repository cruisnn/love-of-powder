// The snow surface. land.js holds the mountain's shape on a coarse grid; this turns it into a smooth,
// finely meshed surface, adds wind drifts, and answers "how high is the snow here?" for everything that stands on it.
import * as THREE from "three";
import { clamp, smooth, fbm, grid, rockAt, Z_MIN, Z_MAX, X_HALF } from "./land.js";
import { G, SUN_AZ } from "./atmos.js";
import { groomed } from "./course.js";
import { packed } from "./places.js";

const { xs, nx, nz, dz, ys } = grid;
function col(x) {
  let lo = 0, hi = nx - 1;
  if (x <= xs[0]) return 0; if (x >= xs[hi]) return hi - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
  return lo;
}
const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
// the coarse grid, read as a smooth surface
function smoothH(x, z) {
  const i = col(x), fzr = clamp((z - Z_MIN) / dz, 0, nz - 1.0001), j = Math.floor(fzr), fz = fzr - j;
  const j0 = Math.max(0, j - 1) * nx, j1 = j * nx, j2 = (j + 1) * nx, j3 = Math.min(nz - 1, j + 2) * nx;
  const i0 = Math.max(0, i - 1), i2 = i + 1, i3 = Math.min(nx - 1, i + 2);
  const p0 = cr(ys[j0 + i0], ys[j1 + i0], ys[j2 + i0], ys[j3 + i0], fz), p1 = cr(ys[j0 + i], ys[j1 + i], ys[j2 + i], ys[j3 + i], fz);
  const p2 = cr(ys[j0 + i2], ys[j1 + i2], ys[j2 + i2], ys[j3 + i2], fz), p3 = cr(ys[j0 + i3], ys[j1 + i3], ys[j2 + i3], ys[j3 + i3], fz);
  const x1 = xs[i], x2 = xs[i2], h = x2 - x1, t = clamp((x - x1) / h, 0, 1), t2 = t * t, t3 = t2 * t;
  const m1 = i0 === i ? (p2 - p1) / h : (p2 - p0) / (x2 - xs[i0]), m2 = i3 === i2 ? (p2 - p1) / h : (p3 - p1) / (xs[i3] - x1);
  return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * h * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * h * m2;
}
// wind drifts and soft lumps, quieter where the village keeps its snow ploughed
function drift(x, z) {
  const v = smooth(1330, 1440, z), wide = Math.max(smooth(140, 230, Math.abs(x)), smooth(-70, -130, z));   // out where the mesh is coarse, lumps finer than it can carry turn into streaks
  return ((fbm(x / 9 + 11.3, z / 14 - 4.1, 3) - 0.47) * 0.55 * (1 - 0.8 * wide) + (fbm(x / 2.6 - 7.7, z / 3.1 + 2.9, 2) - 0.46) * 0.09 * (1 - wide)) * (1 - 0.7 * v);
}
// The piste machine irons most of the lumps out of the groomed runs.
// Level ground (the bench under the top station, the shelf under the hut) is shaped in land.js, where the lift line is worked out too.
export const groundAt = (x, z) => smoothH(x, z) + drift(x, z) * (1 - 0.75 * Math.max(groomed(x, z), packed(x, z)));
export function groundNormal(x, z, out) {
  const e = 0.8, hx = groundAt(x + e, z) - groundAt(x - e, z), hz = groundAt(x, z + e) - groundAt(x, z - e), l = Math.hypot(hx, 2 * e, hz);
  out[0] = -hx / l; out[1] = 2 * e / l; out[2] = -hz / l; return out;
}

// spacing that is fine in the middle and stretches towards the edges
export function ruler(a, b, lo, hi, fine, coarse, grow) {
  const out = [];
  for (let v = a; v < b - fine * 0.4; v += fine) out.push(v);
  out.push(b);
  let v = b, s = fine; while (v < hi) { s = Math.min(s * grow, coarse); v = hi - v < s * 1.5 ? hi : v + s; out.push(v); }
  v = a; s = fine; while (v > lo) { s = Math.min(s * grow, coarse); v = v - lo < s * 1.5 ? lo : v - s; out.unshift(v); }
  return Float32Array.from(out);
}

export function meshFrom(X, Z, H, colourAt, keep) {
  const cx = X.length, cz = Z.length, n = cx * cz;
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), colr = new Uint8Array(n * 3), tmp = [0, 0, 0];
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) {
    const k = j * cx + i, i0 = Math.max(0, i - 1), i1 = Math.min(cx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(cz - 1, j + 1);
    const hx = (H[j * cx + i1] - H[j * cx + i0]) / (X[i1] - X[i0]), hz = (H[j1 * cx + i] - H[j0 * cx + i]) / (Z[j1] - Z[j0]), l = Math.hypot(hx, 1, hz);
    pos[k * 3] = X[i]; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = Z[j];
    nor[k * 3] = Math.round(-hx / l * 127); nor[k * 3 + 1] = Math.round(127 / l); nor[k * 3 + 2] = Math.round(-hz / l * 127);
    colourAt(i, j, k, tmp); colr[k * 3] = tmp[0] * 255; colr[k * 3 + 1] = tmp[1] * 255; colr[k * 3 + 2] = tmp[2] * 255;
  }
  return { cx, cz, pos, nor, colr, keep };
}
// cut a big grid into strips so the camera only draws the ones it can see
export function strips(m, rowsPer, material, group, setup) {
  const { cx, cz, pos, nor, colr, keep } = m;
  for (let r0 = 0; r0 < cz - 1; r0 += rowsPer) {
    const r1 = Math.min(cz - 1, r0 + rowsPer), rows = r1 - r0 + 1, a = r0 * cx * 3, b = (r1 + 1) * cx * 3, idx = [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cx - 1; i++) {
      if (keep && !keep(i, r0 + j)) continue;
      const p = j * cx + i, q = p + 1, s = p + cx, t = s + 1; idx.push(p, s, q, q, s, t);
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos.slice(a, b), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor.slice(a, b), 3, true));
    g.setAttribute("color", new THREE.BufferAttribute(colr.slice(a, b), 3, true));
    g.setIndex(new THREE.BufferAttribute(rows * cx > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    const mesh = new THREE.Mesh(g, material); setup(mesh); group.add(mesh);
  }
}

// ---------- the mountain you ski on ----------
export function buildTerrain(material, opts = {}) {
  const k = opts.lite ? 1.7 : 1;
  const X = ruler(-135, 126, -X_HALF, X_HALF, 1.2 * k, 6.5 * k, 1.1), Z = ruler(-70, 1630, Z_MIN, Z_MAX, 2 * k, 5 * k, 1.1);
  const cx = X.length, cz = Z.length, H = new Float32Array(cx * cz);
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) H[j * cx + i] = groundAt(X[i], Z[j]);
  const at = (i, j) => H[clamp(j, 0, cz - 1) * cx + clamp(i, 0, cx - 1)];
  const hollow = (i, j, di, dj) => { // how far this spot sits below its surroundings, per metre of reach
    const ring = (at(i - di, j) + at(i + di, j) + at(i, j - dj) + at(i, j + dj) + at(i - di, j - dj) + at(i + di, j - dj) + at(i - di, j + dj) + at(i + di, j + dj)) / 8;
    const reach = (X[clamp(i + di, 0, cx - 1)] - X[clamp(i - di, 0, cx - 1)] + Z[clamp(j + dj, 0, cz - 1)] - Z[clamp(j - dj, 0, cz - 1)]) / 4;
    return (ring - at(i, j)) / Math.max(reach, 0.5);
  };
  const m = meshFrom(X, Z, H, (i, j, _k, out) => {
    const x = X[i], z = Z[j];
    out[0] = rockAt(x, z);                                                                                               // where rock may break through
    out[1] = clamp(1 - Math.max(0, hollow(i, j, 3, 2)) * 2.4 - Math.max(0, hollow(i, j, 14, 9)) * 1.6, 0.45, 1);         // sky hidden by the land around
    out[2] = Math.min(1 - 0.5 * groomed(x, z), 1 - 0.25 * packed(x, z));                                                                                 // 1 deep snow, 0.5 where the piste machine has been
  });
  const group = new THREE.Group(); group.name = "terrain";
  // the land's own long shadows come from bakeHorizon(); only things standing on the snow go in the shadow map
  strips(m, 44, material, group, (mesh) => { mesh.receiveShadow = true; mesh.castShadow = false; });
  return { group, tris: (cx - 1) * (cz - 1) * 2 };
}

// The country beyond the mountain (the valley floor, the ranges, the volcano) lives in far.js.

// ---------- shade from far ridgelines ----------
// For each spot: how high the land stands in the direction of the sun. One bake serves every sun height,
// because the sun in this story climbs and sinks along one bearing.
export function bakeHorizon() {
  const step = 4, W = Math.round(2 * X_HALF / step) + 1, D = Math.round((Z_MAX - Z_MIN) / step) + 1;
  const Hg = new Float32Array(W * D);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) Hg[j * W + i] = smoothH(-X_HALF + i * step, Z_MIN + j * step);
  const sx = Math.sin(SUN_AZ) / step, sz = Math.cos(SUN_AZ) / step, out = new Uint16Array(W * D * 2), half = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const h0 = Hg[j * W + i] + 0.4; let best = 0;
    for (let d = 10; d < 1500; d *= 1.14) {
      const fx = i + sx * d, fz = j + sz * d;
      if (fx < 0 || fz < 0 || fx > W - 1.001 || fz > D - 1.001) break;
      const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, p = iz * W + ix;
      const h = (Hg[p] * (1 - tx) + Hg[p + 1] * tx) * (1 - tz) + (Hg[p + W] * (1 - tx) + Hg[p + W + 1] * tx) * tz;
      const tan = (h - h0) / d; if (tan > best) best = tan;
    }
    out[(j * W + i) * 2] = half(best); out[(j * W + i) * 2 + 1] = half(Hg[j * W + i]);
  }
  const t = new THREE.DataTexture(out, W, D, THREE.RGFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  G.uHorizon.value = t;
  return t;
}
