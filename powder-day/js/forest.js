// The forest: thousands of snow-loaded spruce and birch drawn from one small pack of models,
// each at the level of detail its distance deserves, plus the shade they throw on the snow.
// Past about 300 m a tree is a flat card that turns to face you (cards.js), and so is every tree beyond the home mountain.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clamp, lerp, smooth, fbm, rng, axisX, nearLift, X_HALF, Z_MIN, Z_MAX } from "./land.js";
import { clearance, glade as gladeAt, RUNS } from "./course.js";
import { blocked, packed, VILLAGE_TREES } from "./places.js";
import { G, hook, SUN_AZ } from "./atmos.js";
import { bakeSheet, cardLayer, cardMaterial, plantFar, NAMES, VIEWS } from "./cards.js";

const RAD = Math.PI / 180;

// ---------- how each surface of a tree takes the light ----------
// The models carry baked occlusion in their vertex colour: it darkens the crevices and holds back skylight there.
const OCC = /* glsl */`
	float lopAO = vColor.r;
	diffuseColor.rgb *= mix( 1.0, lopAO, 0.4 );
`;
const BIRCH_PARS = /* glsl */`
float lopBkHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float lopBkVal( vec2 p ) {
	vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( lopBkHash( i ), lopBkHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( lopBkHash( i + vec2( 0.0, 1.0 ) ), lopBkHash( i + 1.0 ), f.x ), f.y );
}
`;
// the dark lens-shaped marks that make a birch a birch
const BIRCH = /* glsl */`
	vec3 lopBw = lopWorld();
	float lopBm = lopBkVal( vec2( ( lopBw.x + lopBw.z ) * 2.3, lopBw.y * 13.0 ) ) * 0.65 + lopBkVal( vec2( ( lopBw.x - lopBw.z ) * 5.1, lopBw.y * 31.0 ) ) * 0.35;
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.024, 0.022, 0.021 ), smoothstep( 0.62, 0.73, lopBm ) * 0.9 );
`;

function treeMaterial(name, color, rough, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, vertexColors: true, side: o.two ? THREE.DoubleSide : THREE.FrontSide });
  m.name = name;
  return hook(m, {
    key: "tree:" + name, defines: { LOP_NO_FLOOR: "" },
    patch(sh) {
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <clipping_planes_pars_fragment>", "#include <clipping_planes_pars_fragment>\n" + (o.pars || ""))
        .replace("#include <color_fragment>", OCC + (o.extra || ""))
        .replace("#include <aomap_fragment>", `reflectedLight.indirectDiffuse *= lopAO${o.snow ? " * uShade" : ""};\n\treflectedLight.indirectSpecular *= lopAO;`);
    }
  });
}

export function treeMaterials() {
  return {
    snow: treeMaterial("snow", new THREE.Color().setRGB(0.9, 0.925, 0.955), 0.62, { snow: true }),
    needles: treeMaterial("needles", new THREE.Color("#1a3226"), 0.82, { two: true }),
    bark_dark: treeMaterial("bark_dark", new THREE.Color("#2b2622"), 0.9, { two: true }),
    bark_birch: treeMaterial("bark_birch", new THREE.Color("#dcd8ce"), 0.72, { pars: BIRCH_PARS, extra: BIRCH })
  };
}

// ---------- read the pack: models, their levels, their size ----------
function readPack(root, mats) {
  const models = new Map();
  for (const node of root.children) {
    const m = /^(.+?)(?:_LOD(\d))?$/.exec(node.name);
    const prims = (node.isMesh ? [node] : node.children.filter((c) => c.isMesh)).map((c) => ({ geo: c.geometry, mat: mats[c.material.name] || mats.bark_dark }));
    if (!prims.length) continue;
    let rec = models.get(m[1]); if (!rec) models.set(m[1], rec = { name: m[1], lods: [], h: 1, crown: 1 });
    rec.lods[+(m[2] || 0)] = prims;
  }
  for (const rec of models.values()) {
    rec.lods = rec.lods.filter(Boolean);
    let h = 0, c = 0;
    for (const p of rec.lods[0]) { p.geo.computeBoundingBox(); const b = p.geo.boundingBox; h = Math.max(h, b.max.y); c = Math.max(c, -b.min.x, b.max.x, -b.min.z, b.max.z); }
    rec.h = h; rec.crown = c * 0.85;
    rec.conifer = /^(spruce|sapling)/.test(rec.name); rec.small = rec.h < 3;
  }
  return models;
}

// ---------- decide where every tree stands ----------
function plant(models, ctx) {
  const { lite, groundAt, groundNormal } = ctx, r = rng(20181), n3 = [], out = [];
  const open = blocked; // the village, the road out of it, and anywhere a building stands
  const add = (name, x, z, s, yaw) => { const m = models.get(name); if (m) out.push({ m, x, z, s, yaw }); };
  const BIRCH = ["birch_A", "birch_B", "birch_B", "birch_C", "birch_A", "birch_C"], SPRUCE = ["spruce_A", "spruce_B", "spruce_B", "spruce_C", "spruce_A", "spruce_C"];
  const SMALL = ["sapling_A", "sapling_B", "shrub_A", "shrub_B", "pillow_A", "pillow_A", "sapling_A"];
  const CELL = lite ? 9.2 : 6.8, J = CELL * 0.9;
  // The forest follows height, as it does on a real Hokkaido mountain: thick mixed wood on the lower slopes, open birch
  // above it getting shorter as it climbs, a ragged last line of stunted trees, and a bald crown over that.
  const BENCH_R = 46, HUT_R = 16;
  for (let gz = Z_MIN + 14; gz < Z_MAX - 6; gz += CELL) {
    for (let gx = -X_HALF + 5; gx < X_HALF - 5; gx += CELL) {
      const u1 = r(), u2 = r(), u3 = r(), u4 = r(), u5 = r(), u6 = r(), x = gx + (r() - 0.5) * J, z = gz + (r() - 0.5) * J, yaw = r() * 6.2832;
      if (open(x, z)) continue;
      const off = Math.abs(x - axisX(z));
      const alt = groundAt(x, z) + (fbm(x / 140 + 9, z / 140, 2) - 0.5) * 110 + (fbm(x / 37 + 2, z / 37 + 5, 2) - 0.5) * 36;
      const wood = 1 - smooth(235, 390, alt);                          // the thick wood of the lower mountain
      const park = 0.5 * (1 - smooth(452, 512, alt));                  // open birch above it, up to the last trees
      const patchy = 0.42 + 0.58 * smooth(0.3, 0.56, fbm(x / 95 + 3, z / 95, 3));
      const upper = 1 - smooth(480, 620, z);                           // the open top half of the mountain you ski
      const bowl = upper * (1 - smooth(120, 210, off));                // ... where the view stays open between the runs
      const p = Math.max(wood, park) * patchy * lerp(1, 0.55, bowl);
      const g = gladeAt(x, z);                                        // 1 in the heart of the run beyond the gate
      const high = smooth(380, 440, alt) * (1 - smooth(505, 535, alt)) * 0.09; // the last stunted trees above the forest
      groundNormal(x, z, n3);
      if (n3[1] < 0.7) continue;                                      // too steep to hold a tree
      if (upper > 0 && (packed(x, z) > 0 || Math.hypot(x + 86, z - 26) < BENCH_R || Math.hypot(x - 40.6, z - 83.6) < HUT_R)) continue;
      const stunt = lerp(1, 0.5, smooth(290, 480, alt));               // the higher it stands, the shorter it grows
      if (u1 < p) {
        const dark = clamp(smooth(0.5, 0.64, fbm(x / 120 + 40, z / 120 + 7, 3)) * 0.8 + smooth(1340, 1430, z) * 0.3 + 0.16, 0, 1) * (1 - 0.85 * smooth(225, 370, alt));
        // beyond the gate the wood is thinned to birch you can turn between, with one sure line left clear
        if (g > 0 && ((u5 * 7.13) % 1 > lerp(1, 0.3, g) || Math.abs(x - RUNS.gate.centre(z)) < 2.7)) continue;
        const rimed = alt > 400 && u2 < 0.34 && g < 0.5;                // up high, small spruce buried to the tip in rime
        const conifer = rimed || (u2 < dark && g < 0.5), name = rimed ? "spruce_C" : (conifer ? SPRUCE : BIRCH)[Math.floor(u3 * 6)], m = models.get(name);
        const s = (conifer ? 0.8 + u4 * u4 * 0.95 : 1.05 + u4 * 0.85) * stunt, cr = m.crown * s;
        if (clearance(x, z) < (conifer ? 2 + cr : 3 + cr * 0.25) + u5 * 3 + upper * 5 || nearLift(x, z, 6.5 + cr)) continue;
        // a leaning birch leans downhill
        add(name, x, z, s, name === "birch_B" ? Math.atan2(n3[0], n3[2]) + (u6 - 0.5) * 1.1 : yaw);
      } else if (u1 < p + high) {
        const name = u3 < 0.4 ? "spruce_C" : u3 < 0.62 ? "birch_C" : SMALL[Math.floor(u4 * 7)];
        if (clearance(x, z) < 6 || g > 0.35 || nearLift(x, z, 7)) continue;
        add(name, x, z, name === "spruce_C" ? 0.4 + u5 * 0.5 : name === "birch_C" ? 0.5 + u5 * 0.35 : 0.9 + u5 * 0.8, yaw);
        continue;
      }
      // the small things you only notice close to: buried saplings, shrubs, snow pillows
      if (u6 < 0.13 * Math.max(wood, park) + high * 1.5 && off < 75) {
        if (clearance(x + 1.7, z + 1.1) < 1.5 || nearLift(x, z, 3)) continue;
        add(SMALL[Math.floor(u2 * 7)], x + 1.7, z + 1.1, 0.85 + u3 * 0.75, yaw * 1.7);
      }
    }
  }
  // above the forest: the scrub the wind has left, in huddles on the summit flat and up the dome, most of it buried
  const HIGH = ["shrub_A", "pillow_A", "sapling_A", "shrub_B", "pillow_A", "sapling_B", "spruce_C", "birch_C"];
  for (let gz = Z_MIN + 30; gz < 330; gz += CELL) {
    for (let gx = -X_HALF + 20; gx < X_HALF - 20; gx += CELL) {
      const u1 = r(), u2 = r(), u3 = r(), x = gx + (r() - 0.5) * J, z = gz + (r() - 0.5) * J, yaw = r() * 6.2832;
      const huddle = smooth(0.56, 0.7, fbm(x / 60 + 17.3, z / 60 - 8.8, 3));
      if (u1 > 0.004 + 0.3 * huddle) continue;
      if (clearance(x, z) < 9 || gladeAt(x, z) > 0.2 || nearLift(x, z, 9) || packed(x, z) > 0 || Math.hypot(x + 86, z - 26) < 46 || Math.hypot(x - 40.6, z - 83.6) < 16) continue;
      groundNormal(x, z, n3);
      if (n3[1] < 0.86) continue;
      const name = HIGH[Math.floor(u2 * 8)];
      add(name, x, z, name === "spruce_C" ? 0.35 + u3 * 0.4 : name === "birch_C" ? 0.5 + u3 * 0.3 : 0.9 + u3 * 0.9, yaw);
    }
  }
  // the few trees that stand in the village, placed by hand
  for (const [name, x, z, s] of VILLAGE_TREES) add(name, x, z, s, (x * 7.3 + z) % 6.2832);
  for (const t of out) t.y = groundAt(t.x, t.z) - 0.1 * t.s;
  return out;
}

// ---------- what the forest does to the snow under it, seen from straight above ----------
// red: how much sky the crowns hide. green and blue: the shadows they throw at high and at low sun.
function bakeFloor(trees, lite) {
  const W = lite ? 512 : 1024, H = W * 2, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"); c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
  const blob = (rgb) => {
    const b = document.createElement("canvas"); b.width = b.height = 64;
    const g = b.getContext("2d"), rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, `rgba(${rgb},1)`); rg.addColorStop(0.5, `rgba(${rgb},0.6)`); rg.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64); return b;
  };
  const R = blob("255,0,0"), SH = [[blob("0,255,0"), 24], [blob("0,0,255"), 11]];
  const sx = W / (2 * X_HALF), sz = H / (Z_MAX - Z_MIN), ang = Math.atan2(-Math.cos(SUN_AZ), -Math.sin(SUN_AZ));
  c.globalCompositeOperation = "lighter";
  for (const t of trees) {
    const cr = Math.max(t.m.crown * t.s, 0.6), h = t.m.h * t.s, con = t.m.conifer;
    c.setTransform(sx, 0, 0, sz, X_HALF * sx, -Z_MIN * sz); c.translate(t.x, t.z);
    c.globalAlpha = t.m.small ? 0.25 : con ? 0.6 : 0.34;
    c.drawImage(R, -cr * 1.5, -cr * 1.5, cr * 3, cr * 3);
    if (t.m.small) continue;
    c.rotate(ang);
    for (const [img, el] of SH) {
      const L = h / Math.tan(el * RAD), w = cr * (con ? 1.7 : 2.3);
      if (con) { c.globalAlpha = 0.9; c.drawImage(img, -cr * 0.3, -w / 2, L * 1.02 + cr * 0.3, w); }
      else { c.globalAlpha = 0.42; c.drawImage(img, L * 0.26, -w / 2, L * 0.84, w); c.globalAlpha = 0.5; c.drawImage(img, -0.4, -0.55, L * 0.5, 1.1); }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = false; tex.colorSpace = THREE.NoColorSpace; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4;
  return tex;
}

// ---------- draw them ----------
function grow(root, ctx, group) {
  const { lite, atmos } = ctx, mats = treeMaterials(), models = readPack(root, mats), trees = plant(models, ctx), N = trees.length;
  G.uFloor.value = bakeFloor(trees, lite); G.uFar.value.y = 0.85;

  // every tree's place as numbers, ready to copy
  const M = new Float32Array(N * 16), TX = new Float32Array(N), TY = new Float32Array(N), TZ = new Float32Array(N), TH = new Float32Array(N), TK = new Uint8Array(N);
  const kinds = [...models.values()], counts = kinds.map(() => 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  trees.forEach((t, i) => {
    const k = kinds.indexOf(t.m), lean = t.m.small || t.m.conifer ? 0.02 : 0.045;
    q.setFromEuler(e.set(Math.sin(i * 12.9) * lean, t.yaw, Math.cos(i * 7.7) * lean, "YXZ"));
    m4.compose(v.set(t.x, t.y, t.z), q, sc.setScalar(t.s)).toArray(M, i * 16);
    TX[i] = t.x; TY[i] = t.y; TZ[i] = t.z; TH[i] = t.m.h * t.s; TK[i] = k; counts[k]++;
  });

  // every tree big enough to see from afar also gets a card, which shows once the model is put away
  const t0 = performance.now(), sheet = bakeSheet(ctx.renderer, models, lite), homeMat = cardMaterial(sheet, lite, true), homeCards = cardLayer("trees:home", homeMat, 450);
  const SWITCH = lite ? 210 : 300, LAST = new Float32Array(N).fill(1e9);
  trees.forEach((t, i) => {
    const which = NAMES.indexOf(t.m.name); if (which < 0) return;
    const seed = (i * 0.61803) % 1, view = ((Math.round((t.yaw - Math.PI) / (Math.PI * 2 / VIEWS)) % VIEWS) + VIEWS) % VIEWS;
    LAST[i] = SWITCH * (0.88 + 0.24 * seed); homeCards.add(t.x, t.y, t.z, t.s, which * VIEWS + view, seed, 0, 1, 0, 0);
  });
  group.add(homeCards.build());
  const tHome = performance.now();
  let away = null;
  if (ctx.far && ctx.far.woodsAt) { away = plantFar(ctx.far, sheet, models, { lite, groundAt: ctx.groundAt, blocked, X_HALF, Z_MIN, Z_MAX, CELL: lite ? 9.2 : 6.8 }); group.add(away.group); ctx.far.forgetWoods(); }   // the planting is done: 17 MB of map handed back

  // one set of instanced meshes for each model at each level; the parts of a level share one list of places
  const buckets = [];
  kinds.forEach((kind, k) => {
    const top = kind.lods.length - 1; kind.at = []; kind.far2 = kind.small ? (lite ? 80 : 125) ** 2 : Infinity;
    let next = null;
    for (let L = top; L >= 0; L--) {
      const cap = Math.max(1, L === top ? counts[k] : Math.min(counts[k], L === 0 ? 150 : 1500));
      const arr = new Float32Array(cap * 16), attr = new THREE.InstancedBufferAttribute(arr, 16); attr.setUsage(THREE.DynamicDrawUsage);
      const b = { arr, attr, cap, n: 0, next, meshes: [] };
      for (const p of kind.lods[L]) {
        const im = new THREE.InstancedMesh(p.geo, p.mat, 0);
        im.instanceMatrix = attr; im.count = 0; im.visible = false; im.frustumCulled = false; im.matrixAutoUpdate = false;
        const close = kind.small ? L === 0 && kind.lods.length > 1 : L < 2;
        im.castShadow = close || (kind.small && kind.lods.length === 1); im.receiveShadow = close || kind.small;
        im.name = kind.name + ":" + L; group.add(im); b.meshes.push(im);
      }
      kind.at[L] = b; buckets.push(b); next = b;
    }
    kind.at[1] = kind.at[1] || kind.at[0]; kind.at[2] = kind.at[2] || kind.at[1];
  });

  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), P = new Float32Array(24), last = new Float32Array(20).fill(NaN);
  const D0 = lite ? 22 : 36, D1 = lite ? 85 : 135;
  const stats = { trees: N, drawn: 0, homeCards: homeCards.count, farTrees: away ? away.singles : 0, farRows: away ? away.rows : 0, msSheet: sheet.ms, msHomeCards: Math.round(tHome - t0 - sheet.ms), msFar: away ? away.ms : 0 };

  function update(E, camera) {
    const cm = camera.matrixWorld.elements, sunny = E.sunI > 0.01, f = G.uFocus.value;
    let same = last[16] === camera.fov && last[17] === camera.aspect && last[18] === (sunny ? E.sunEl : 0) && last[19] === f.x + f.z;
    for (let i = 0; same && i < 16; i++) if (last[i] !== cm[i]) same = false;
    if (same) return;
    last.set(cm); last[16] = camera.fov; last[17] = camera.aspect; last[18] = sunny ? E.sunEl : 0; last[19] = f.x + f.z;

    fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let i = 0; i < 6; i++) { const pl = fr.planes[i]; P[i * 4] = pl.normal.x; P[i * 4 + 1] = pl.normal.y; P[i * 4 + 2] = pl.normal.z; P[i * 4 + 3] = pl.constant; }
    const cx = cm[12], cy = cm[13], cz = cm[14], lodK = Math.tan(camera.fov * RAD / 2) / Math.tan(29 * RAD);
    const pad = sunny ? Math.min(5.2, 1 / Math.tan(Math.max(E.sunEl, 4) * RAD)) : 0, reach2 = (atmos.shadowR * 1.45) ** 2;
    homeMat.userData.U.uSwitch.value.set(SWITCH, lodK);
    for (const b of buckets) b.n = 0;
    let drawn = 0;
    for (let i = 0; i < N; i++) {
      const x = TX[i], z = TZ[i], h = TH[i], y = TY[i] + h * 0.5, dx = x - cx, dy = y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz, kind = kinds[TK[i]];
      if (d2 > kind.far2) continue;
      if (d2 > 1600) {
        // keep a tree that is out of view if its shadow can still fall into view
        const fx = x - f.x, fz = z - f.z, rad = h * 0.62 + (pad && fx * fx + fz * fz < reach2 ? Math.min(60, h * pad) : 0);
        let out = false;
        for (let k = 0; k < 24; k += 4) if (P[k] * x + P[k + 1] * y + P[k + 2] * z + P[k + 3] < -rad) { out = true; break; }
        if (out) continue;
      }
      const de = Math.sqrt(d2) * lodK;
      if (de > LAST[i]) continue;                                    // its card has taken over
      let b = kind.at[de < D0 ? 0 : de < D1 ? 1 : 2];
      while (b.n >= b.cap && b.next) b = b.next;
      if (b.n >= b.cap) continue;
      const o = b.n++ * 16, s = i * 16, a = b.arr;
      for (let c = 0; c < 16; c++) a[o + c] = M[s + c];
      drawn++;
    }
    for (const b of buckets) {
      for (const im of b.meshes) { im.count = b.n; im.visible = b.n > 0; }
      if (b.n) { b.attr.clearUpdateRanges(); b.attr.addUpdateRange(0, b.n * 16); b.attr.needsUpdate = true; }
    }
    stats.drawn = drawn;
  }
  // what a skier can hit: trunks, and the snow-heavy skirts of the spruce. Saplings and shrubs are let through.
  const trunks = trees.filter((t) => !t.m.small).map((t) => ({ x: t.x, z: t.z, r: t.m.conifer ? Math.max(0.5, 0.3 * t.m.crown * t.s) : 0.24 * t.s, kind: "tree" }));
  return { update, stats, models, mats, trunks };
}

export function forest(ctx) {
  const group = new THREE.Group(); group.name = "forest"; ctx.scene.add(group);
  let live = null;
  const part = {
    name: "forest", stats: null, trunks: [],
    ready: new GLTFLoader().loadAsync(new URL("../assets/trees.glb", import.meta.url).href).then((gltf) => { live = grow(gltf.scene, ctx, group); part.stats = live.stats; part.trunks = live.trunks; }),
    update(state, E, camera) { if (live) live.update(E, camera); }
  };
  return part;
}
