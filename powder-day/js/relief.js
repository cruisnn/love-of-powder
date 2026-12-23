// The wear on the land: how far water and slumping snow have cut each spot down or filled it in.
// tools/bake-relief.mjs works it out and saves it; this reads it once, before anything asks the land for a height.
// Ground people ski, ride or stand on has no wear at all, so the map of the runs is the same with or without this file.
const grids = [];
if (!globalThis.LOP_NO_RELIEF) {
  try {
    const url = new URL("../assets/land/relief.bin", import.meta.url);
    let buf;
    if (typeof window === "undefined" && typeof process !== "undefined") {
      const { readFileSync } = await import("node:fs"), b = readFileSync(url);
      buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    } else {
      const r = await fetch(url);
      if (!r.ok) throw new Error("relief.bin " + r.status);
      buf = await r.arrayBuffer();
    }
    const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    let at = 4 + n;
    for (const g of head.grids) {
      g.D = new Int16Array(buf, at, g.nx * g.nz); g.q = head.q; at += g.nx * g.nz * 2;
      g.x1 = g.x0 + (g.nx - 1) * g.step; g.z1 = g.z0 + (g.nz - 1) * g.step;
      grids.push(g);
    }
  } catch (e) {
    grids.length = 0;
    console.warn("The land's wear did not load, so the hills stay smooth.", e);
  }
}

// metres to add to the land at this spot. Each finer survey takes over from the coarser one inside its own border.
export function reliefAt(x, z) {
  let v = 0;
  for (const g of grids) {
    const m = Math.min(x - g.x0, g.x1 - x, z - g.z0, g.z1 - z);
    if (m <= 0) continue;
    const fx = Math.min((x - g.x0) / g.step, g.nx - 1.001), fz = Math.min((z - g.z0) / g.step, g.nz - 1.001), i = fx | 0, j = fz | 0, u = fx - i, t = fz - j, k = j * g.nx + i, D = g.D;
    const s = ((D[k] * (1 - u) + D[k + 1] * u) * (1 - t) + (D[k + g.nx] * (1 - u) + D[k + g.nx + 1] * u) * t) * g.q;
    if (m >= g.edge) v = s; else { const w = m / g.edge, e = w * w * (3 - 2 * w); v += (s - v) * e; }
  }
  return v;
}
export const hasRelief = () => grids.length > 0;
