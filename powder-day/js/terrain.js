// The snow surface. land.js holds the mountain's shape on a coarse grid; this turns it into a smooth,
// finely meshed surface, adds wind drifts, and answers "how high is the snow here?" for everything that stands on it.
import * as THREE from "three";
import { clamp, lerp, smooth, fbm, grid, rockAt, Z_MIN, Z_MAX, X_HALF } from "./land.js";
import { G, SUN_AZ } from "./atmos.js";
import { groomed } from "./course.js";
import { packed } from "./places.js";
import { lift, PATCHES } from "./park.js";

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
// The slopestyle course is snow pushed into shape on top of all that: park.js says how high.
export const groundAt = (x, z) => smoothH(x, z) + drift(x, z) * (1 - 0.75 * Math.max(groomed(x, z), packed(x, z))) + lift(x, z);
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
    const mesh = new THREE.Mesh(snowGeo(pos.slice(a, b), nor.slice(a, b), colr.slice(a, b), idx), material); setup(mesh); group.add(mesh);
  }
}
function snowGeo(pos, nor, colr, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3, true));
  g.setAttribute("color", new THREE.BufferAttribute(colr, 3, true));
  g.setIndex(new THREE.BufferAttribute(pos.length / 3 > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx), 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// ---------- the course's shaped snow ----------
// A lip is a crease and the ramp onto a rail is a metre wide: finer than the mountain's mesh can carry. So each shaped
// stretch takes over whole cells of the mountain and is meshed finely. Round its rim it is the mountain's own surface,
// shade and colour, so the two meet without a seam, and a short skirt hangs from the rim so no gap can show sky.
const RIM = 2;
function shaped(m, X, Z, H, c, fine, material, group, setup) {
  const cx = X.length;
  const rules = (C, a, b, more) => {
    const out = Array.from(C.subarray(a, b + 1)), tight = (v) => out.some((o) => Math.abs(o - v) < fine * 0.3);
    for (const v of more) if (v > C[a] && v < C[b] && !tight(v)) out.push(v);
    for (let v = Math.ceil(C[a] / fine) * fine; v < C[b]; v += fine) if (!tight(v)) out.push(v);
    return Float32Array.from(out).sort();
  };
  // which cell of the mountain each of the fine lines falls in, and how far across it
  const within = (C, P, a, b) => {
    const at = new Uint16Array(P.length), f = new Float32Array(P.length);
    for (let n = 0, k = a; n < P.length; n++) { while (k < b - 1 && C[k + 1] <= P[n]) k++; at[n] = k; f[n] = (P[n] - C[k]) / (C[k + 1] - C[k]); }
    return { at, f };
  };
  const Xp = rules(X, c.i0, c.i1, []), Zp = rules(Z, c.j0, c.j1, c.zs), px = Xp.length, pz = Zp.length, nv = px * pz;
  const ax = within(X, Xp, c.i0, c.i1), az = within(Z, Zp, c.j0, c.j1);
  let P = 0, w0 = 0, w1 = 0, w2 = 0, w3 = 0;
  const cell = (a, b) => { const fx = ax.f[a], fz = az.f[b]; P = az.at[b] * cx + ax.at[a]; w0 = (1 - fx) * (1 - fz); w1 = fx * (1 - fz); w2 = (1 - fx) * fz; w3 = fx * fz; };
  const read = (arr, n, o) => arr[P * n + o] * w0 + arr[(P + 1) * n + o] * w1 + arr[(P + cx) * n + o] * w2 + arr[(P + cx + 1) * n + o] * w3;
  const Hp = new Float32Array(nv), W = new Float32Array(nv);
  for (let b = 0; b < pz; b++) for (let a = 0; a < px; a++) {
    const x = Xp[a], z = Zp[b], n = b * px + a;
    cell(a, b);
    W[n] = smooth(0, RIM, Math.min(x - Xp[0], Xp[px - 1] - x, z - Zp[0], Zp[pz - 1] - z));
    Hp[n] = lerp(read(H, 1, 0), groundAt(x, z), W[n]);
  }
  const pm = meshFrom(Xp, Zp, Hp, (a, b, _n, out) => { cell(a, b); for (let o = 0; o < 3; o++) out[o] = read(m.colr, 3, o) / 255; });
  for (let b = 0; b < pz; b++) for (let a = 0; a < px; a++) {
    const n = (b * px + a) * 3, w = W[b * px + a];
    if (w >= 1) continue;
    cell(a, b);
    const nx = lerp(read(m.nor, 3, 0), pm.nor[n], w), ny = lerp(read(m.nor, 3, 1), pm.nor[n + 1], w), nz = lerp(read(m.nor, 3, 2), pm.nor[n + 2], w), l = Math.hypot(nx, ny, nz) / 127;
    pm.nor[n] = Math.round(nx / l); pm.nor[n + 1] = Math.round(ny / l); pm.nor[n + 2] = Math.round(nz / l);
  }
  const rim = [];
  for (let a = 0; a < px; a++) rim.push(a);
  for (let b = 1; b < pz; b++) rim.push(b * px + px - 1);
  for (let a = px - 2; a >= 0; a--) rim.push((pz - 1) * px + a);
  for (let b = pz - 2; b > 0; b--) rim.push(b * px);
  const all = nv + rim.length, pos = new Float32Array(all * 3), nor = new Int8Array(all * 3), colr = new Uint8Array(all * 3), idx = [];
  pos.set(pm.pos); nor.set(pm.nor); colr.set(pm.colr);
  for (let b = 0; b < pz - 1; b++) for (let a = 0; a < px - 1; a++) { const p = b * px + a, q = p + 1, s = p + px, t = s + 1; idx.push(p, s, q, q, s, t); }
  rim.forEach((v, r) => {
    const d = nv + r, r2 = (r + 1) % rim.length, v2 = rim[r2], d2 = nv + r2;
    pos[d * 3] = pos[v * 3]; pos[d * 3 + 1] = pos[v * 3 + 1] - 0.5; pos[d * 3 + 2] = pos[v * 3 + 2];
    for (let o = 0; o < 3; o++) { nor[d * 3 + o] = nor[v * 3 + o]; colr[d * 3 + o] = colr[v * 3 + o]; }
    idx.push(v, v2, d, v2, d2, d, v, d, v2, v2, d, d2);
  });
  const mesh = new THREE.Mesh(snowGeo(pos, nor, colr, idx), material); setup(mesh); mesh.name = "shaped snow"; group.add(mesh);
  return idx.length / 3;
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
  // the stretches of the course that are meshed finely, as whole cells of this mesh
  const fine = opts.lite ? 0.9 : 0.5, cuts = [];
  const below = (C, v) => { let i = 0; while (i < C.length - 2 && C[i + 1] <= v) i++; return i; };
  const above = (C, v) => { let i = C.length - 1; while (i > 1 && C[i - 1] >= v) i--; return i; };
  for (const p of [...PATCHES].sort((a, b) => a.z0 - b.z0)) {
    const last = cuts[cuts.length - 1];
    cuts.push({ i0: below(X, p.x0 - RIM), i1: above(X, p.x1 + RIM), j0: Math.max(last ? last.j1 : 0, below(Z, p.z0 - RIM)), j1: above(Z, p.z1 + RIM), zs: p.zs || [] });
  }
  const whole = (i, j) => { for (const c of cuts) if (i >= c.i0 && i < c.i1 && j >= c.j0 && j < c.j1) return false; return true; };
  const m = meshFrom(X, Z, H, (i, j, _k, out) => {
    const x = X[i], z = Z[j];
    out[0] = rockAt(x, z);                                                                                               // where rock may break through
    out[1] = clamp(1 - Math.max(0, hollow(i, j, 3, 2)) * 2.4 - Math.max(0, hollow(i, j, 14, 9)) * 1.6, 0.45, 1);         // sky hidden by the land around
    out[2] = Math.min(1 - 0.5 * groomed(x, z), 1 - 0.25 * packed(x, z));                                                                                 // 1 deep snow, 0.5 where the piste machine has been
  }, whole);
  const group = new THREE.Group(); group.name = "terrain";
  // the land's own long shadows come from bakeHorizon(); only things standing on the snow go in the shadow map
  const setup = (mesh) => { mesh.receiveShadow = true; mesh.castShadow = false; };
  strips(m, 44, material, group, setup);
  let tris = (cx - 1) * (cz - 1) * 2;
  for (const c of cuts) tris += shaped(m, X, Z, H, c, fine, material, group, setup) - (c.i1 - c.i0) * (c.j1 - c.j0) * 2;
  return { group, tris };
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
