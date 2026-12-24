// The made things: the skier now, the lift and the village as they are dressed in.
// Every model pack shares one small set of materials, chosen by the material names in the files.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, lerp, smooth, LIFT } from "./land.js";
import { hook, MAX_LAMPS } from "./atmos.js";
import { LIFT_DIR, LIFT_SIDE, LIFT_YAW, LINE_OFF, CHAIR_GAP, PROPS, ROPE, POLES, from } from "./places.js";
import { GATE } from "./course.js";
import { fx } from "./fx.js";
import { TOKENS, SIGNS_JA, BEYOND_THE_ROPES, STORY_LEAD, KIT } from "../../shared/content.js";
import { HONEST } from "../../shared/safety.js";

const url = (file) => new URL("../assets/" + file, import.meta.url).href;

// The packs carry baked occlusion in their vertex colour: it darkens the creases and holds back skylight there.
const OCC = /* glsl */`
	float lopAO = vColor.r;
	diffuseColor.rgb *= mix( 1.0, lopAO, 0.45 );
`;
const made = new Map();
// one material for each name (and each sidedness), built from the first copy the loader hands over
// own: a name for a set of its own, for something whose colours change (the rider), so nothing else changes with it
export function packMaterial(src, own = "") {
  const id = src.name + (src.side === THREE.DoubleSide ? "" : "|front") + (own ? "|" + own : "");
  let m = made.get(id);
  if (m) return m;
  m = new THREE.MeshStandardMaterial({
    color: src.color, roughness: src.roughness, metalness: src.metalness, emissive: src.emissive, emissiveIntensity: src.emissiveIntensity,
    vertexColors: true, side: src.side
  });
  m.name = src.name;
  if (src.emissiveIntensity > 0 && src.emissive.getHex() > 0) m.userData.glow = src.emissiveIntensity;
  hook(m, {
    key: "pack", defines: { LOP_NO_FLOOR: "" },
    patch(sh) {
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <color_fragment>", OCC)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;")
        .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= lopAO;\n\treflectedLight.indirectSpecular *= lopAO;");
    }
  });
  made.set(id, m);
  return m;
}
// windows and screens: a faint warmth by day, the brightest thing on the mountain at night
function glow(E) {
  const a = lerp(0.12, 1, clamp(E.lamp || 0, 0, 1));
  for (const m of made.values()) if (m.userData.glow) m.emissiveIntensity = m.userData.glow * a;
}
export function dress(root, { shadow = true, own = "" } = {}) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = packMaterial(o.material, own);
    o.castShadow = shadow; o.receiveShadow = true;
  });
  return root;
}

// ---------- the words on the signs ----------
// The model packs leave every board blank on purpose. The wording is painted on here, and it is only ever wording that the
// shared content and safety files already carry. The Japanese is a small label beside the English, never on its own.
const SIGN_FACE = '"Saira", "Yu Gothic UI", "Hiragino Sans", "Noto Sans JP", sans-serif';
const TEXT_FACE = '"Hanken Grotesk", "Yu Gothic UI", "Hiragino Sans", "Noto Sans JP", sans-serif';
const boards = [];
// the two brand faces have to be in before a canvas can draw with them; a slow connection gets the fallback, then a repaint
const inked = typeof document === "undefined" || !document.fonts ? Promise.resolve() : Promise.race([
  Promise.all(['700 condensed 20px "Saira"', '500 20px "Hanken Grotesk"', '700 20px "Hanken Grotesk"'].map((f) => document.fonts.load(f))),
  new Promise((done) => setTimeout(done, 3000))
]).catch(() => {});
if (typeof document !== "undefined" && document.fonts) document.fonts.addEventListener("loadingdone", () => { for (const b of boards) b.userData.paint(); });

const fontOf = (weight, narrow, size, face) => `${weight} ${narrow ? "condensed " : ""}${size}px ${face}`;
// One line, shrunk until it fits. Sizes are in centimetres on the real board. Hands back how wide it came out.
function line(g, text, x, y, { size, max = 0, weight = 700, face = SIGN_FACE, narrow = true, color = TOKENS.obsidianPeak, align = "left", track = 0 }) {
  let s = size;
  g.letterSpacing = track * size + "px";
  g.font = fontOf(weight, narrow, s, face);
  while (max && g.measureText(text).width > max && s > 3) { s -= 0.25; g.font = fontOf(weight, narrow, s, face); }
  g.fillStyle = color; g.textAlign = align; g.textBaseline = "alphabetic";
  g.fillText(text, x, y);
  const wide = g.measureText(text).width;
  g.letterSpacing = "0px";
  return wide;
}
// A paragraph, broken at the spaces and shrunk until it fits in the rows it has been given. Hands back where the next line would start.
function para(g, text, x, y, { size, max, rows = 9, lead = 1.28, weight = 500, face = TEXT_FACE, narrow = false, color = TOKENS.obsidianPeak }) {
  let s = size, rowsOut = [];
  for (; s > 3; s -= 0.25) {
    g.font = fontOf(weight, narrow, s, face);
    rowsOut = [];
    let row = "";
    for (const word of text.split(" ")) {
      const next = row ? row + " " + word : word;
      if (row && g.measureText(next).width > max) { rowsOut.push(row); row = word; } else row = next;
    }
    if (row) rowsOut.push(row);
    if (rowsOut.length <= rows) break;
  }
  g.fillStyle = color; g.textAlign = "left"; g.textBaseline = "alphabetic";
  for (const row of rowsOut) { g.fillText(row, x, y); y += s * lead; }
  return y;
}
// English large, the Japanese label small beside it. With centre set, the pair is centred on x.
function pair(g, en, ja, x, y, size, { color = TOKENS.obsidianPeak, small = color, align = "left" } = {}) {
  const EN = { size, color, track: 0.04 }, JA = { size: size * 0.44, weight: 600, face: TEXT_FACE, narrow: false, color: small }, gap = size * 0.34, up = size * 0.06;
  en = en.toUpperCase();
  if (align !== "left") {
    g.letterSpacing = EN.track * size + "px"; g.font = fontOf(700, true, size, SIGN_FACE);
    const we = g.measureText(en).width;
    g.letterSpacing = "0px"; g.font = fontOf(600, false, JA.size, TEXT_FACE);
    const all = we + gap + g.measureText(ja).width;
    x -= align === "right" ? all : all / 2;
  }
  const we = line(g, en, x, y, EN);
  line(g, ja, x + we + gap, y - up, JA);
}
// A painted face, w by h metres. Clear faces carry lettering only and let the board in the model show through.
// res: how many dots along its longer side, for the faces that are metres wide and seen from close
function board(w, h, draw, { clear = false, lit = 0, res = 1024 } = {}) {
  const k = Math.min(res / Math.max(w, h), 720), cv = document.createElement("canvas");
  cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const g = cv.getContext("2d"), map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.84, metalness: 0, transparent: clear, depthWrite: !clear, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  if (lit) { mat.emissive = new THREE.Color(0xffffff); mat.emissiveMap = map; mat.emissiveIntensity = lit; mat.userData.lit = lit; }
  hook(mat, { key: "sign", defines: { LOP_NO_FLOOR: "" } });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.receiveShadow = true; mesh.name = "sign";
  mesh.userData.paint = () => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(k / 100, 0, 0, k / 100, 0, 0);
    draw(g, w * 100, h * 100);
    map.needsUpdate = true;
  };
  mesh.userData.paint();
  boards.push(mesh);
  return mesh;
}
export { board, line, para, pair, inked };      // the course's banners are painted the same way (parkscene.js)
const FACES = {
  // on the gate: the line that matters most, largest
  gate: () => board(1.2, 0.8, (g, W, H) => {
    g.fillStyle = TOKENS.morningSnow; g.fillRect(0, 0, W, H);
    g.fillStyle = TOKENS.glacierBluebird; g.fillRect(0, 0, W, 17);
    pair(g, "Gate", SIGNS_JA.gate, 7, 12.7, 10.5);
    const y = para(g, HONEST.never, 7, 34, { size: 12.4, max: W - 14, rows: 2, lead: 1.08, weight: 700, face: SIGN_FACE, narrow: true });
    g.fillStyle = TOKENS.glacierBluebird; g.fillRect(7, y - 7.6, 22, 0.9);
    para(g, HONEST.open, 7, y + 2.6, { size: 5.4, max: W - 14, rows: 2, weight: 600, color: TOKENS.alpineSlate });
  }),
  // on the board beside it: what to do before you go through, and what this game is not
  info: () => board(1.8, 1.2, (g, W, H) => {
    const cut = BEYOND_THE_ROPES.indexOf("? ") + 1, ask = BEYOND_THE_ROPES.slice(0, cut), rest = BEYOND_THE_ROPES.slice(cut + 1);
    g.fillStyle = TOKENS.hokkaidoNight; g.fillRect(0, 0, W, H);
    line(g, ask, 11, 29, { size: 16.5, max: W - 22, color: TOKENS.powderWhite });
    g.fillStyle = TOKENS.sprayCyan; g.fillRect(11, 37, 30, 1.1);
    para(g, rest, 11, 53, { size: 9.6, max: W - 22, rows: 3, lead: 1.3, weight: 600, color: TOKENS.morningSnow });
    g.fillStyle = TOKENS.alpineSlate; g.fillRect(11, 88, W - 22, 0.5);
    line(g, HONEST.game, 11, 99, { size: 6.8, max: W - 22, face: TEXT_FACE, narrow: false, color: TOKENS.sprayCyan });
    para(g, HONEST.course, 11, 107.5, { size: 5.5, max: W - 22, rows: 2, lead: 1.25, color: TOKENS.birchFrost });
  }),
  // the film screen under the hut's porch
  screen: () => board(2.4, 1.35, (g, W, H) => {
    const fade = g.createLinearGradient(0, 0, 0, H), cut = STORY_LEAD.indexOf(". ") + 1, SMALL = { size: 8, max: W - 40, weight: 500, face: TEXT_FACE, narrow: false, color: TOKENS.birchFrost, align: "center" };
    fade.addColorStop(0, TOKENS.hokkaidoNight); fade.addColorStop(1, TOKENS.obsidianPeak);
    g.fillStyle = fade; g.fillRect(0, 0, W, H);
    line(g, "Love of Powder", W / 2, 62, { size: 27, max: W - 40, color: TOKENS.powderWhite, align: "center", narrow: false });
    g.fillStyle = TOKENS.sprayCyan; g.fillRect(W / 2 - 15, 74, 30, 1);
    line(g, STORY_LEAD.slice(0, cut), W / 2, 91, SMALL);
    line(g, STORY_LEAD.slice(cut + 1), W / 2, 102.5, SMALL);
  }, { lit: 1.5 }),
  // the arrow boards and the lift gantries keep the model's own paint and take lettering only
  arrow: (en, ja) => board(0.88, 0.22, (g, W, H) => pair(g, en, ja, W / 2, 16.2, 14.5, { align: "center" }), { clear: true }),
  ahead: (en, ja) => board(0.42, 0.52, (g, W, H) => {
    line(g, en.toUpperCase(), W / 2, 24.5, { size: 10.5, max: W - 4, align: "center", track: 0.03 });
    line(g, ja, W / 2, 36, { size: 6.4, weight: 600, face: TEXT_FACE, narrow: false, align: "center", color: TOKENS.alpineSlate });
  }, { clear: true }),
  gantry: (en, ja, w, h) => board(w, h, (g, W, H) => pair(g, en, ja, W / 2, H * 0.73, H * 0.62, { small: TOKENS.alpineSlate, align: "center" }), { clear: true })
};
// Stand a face on a blank panel. The spot and the way the panel looks are in the model's own axes; base is the height of the model's feet.
function fix(mesh, p, base, at, [nx, nz], roll = 0) {
  const w = from(p, at[0] + nx * 0.008, at[2] + nz * 0.008);
  mesh.position.set(w.x, base + at[1], w.z);
  mesh.rotation.set(0, p.yaw + Math.atan2(nx, nz), roll);
  return mesh;
}

// ---------- the rider ----------
// A jointed figure, not a skinned one. Its root sits on the snow between the feet and faces +z; the scene aims the root
// along the way it is travelling, and the "carve" clip does the rest: 0 s deepest to its right, 1 s tall, 2 s deepest to its left.
// There are two figures, on skis and on a board, wearing one set of materials that belong to the rider alone, so the
// visitor's colours change nothing else on the mountain. The board is fetched the first time someone chooses it.
// The board figure rides left foot forward. Right foot forward is the same figure mirrored, with its turns mirrored to match.
const HEX = Object.fromEntries(KIT.colours.map(([id, , hex]) => [id, hex]));
const WEARS = { jacket: "jacket", sign_blue: "jacket", pants: "pants", helmet: "helmet", ski: "deck" };   // material name: the part of the kit that colours it
const JOINT = /^(board|pelvis|spine|chest|head|arm|forearm|hand|thigh|shin|ski|pole)(_[LR])?$/;   // a part of the figure, as the model names it
export function skier(ctx, { board = false } = {}) {
  const group = new THREE.Group();
  group.visible = false;
  group.rotation.order = "YXZ";
  ctx.scene.add(group);
  const figs = { ski: null, board: null };
  let lean = 0, tall = 1, roll = 0, fold = 0, worn = "", asked = false;
  const air = fx(ctx);   // the powder they throw, and the weather around them
  const fetchFig = (name, loading) => loading.then((gltf) => {
    const body = gltf.scene;
    body.traverse((o) => {
      if (!o.isMesh) return;
      // the trouser cloth is also the gloves, the straps and the grips. Only the legs take the trouser colour, the trim stays dark.
      const joint = JOINT.test(o.name) ? o.name : o.parent.name, trim = o.material.name === "pants" && !/^(pelvis|thigh|shin)/.test(joint);
      o.material = packMaterial(o.material, trim ? "trim" : "rider");
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
    });
    body.scale.setScalar(1.15); body.visible = false;
    group.add(body);
    const mixer = new THREE.AnimationMixer(body);
    const carve = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, "carve"));
    const stand = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, "stand"));
    carve.play(); carve.paused = true; carve.time = 1;
    stand.play();
    figs[name] = { body, mixer, carve, stand };
    worn = "";
  });
  const fetchBoard = () => { if (asked) return null; asked = true; return fetchFig("board", new GLTFLoader().loadAsync(url("boarder.glb"))).catch((e) => { console.warn("The board did not arrive, so the rider stays on skis.", e); }); };
  // the colours the visitor chose, painted onto the rider's own materials
  function wear(kit) {
    const now = kit.jacket + "|" + kit.pants + "|" + kit.helmet + "|" + kit.deck;
    if (now === worn) return;
    worn = now;
    for (const [id, m] of made) { const hex = id.endsWith("|rider") && HEX[kit[WEARS[m.name]]]; if (hex) m.color.set(hex); }
  }
  const part = {
    name: "skier", stats: null,
    ready: Promise.all([fetchFig("ski", new GLTFLoader().loadAsync(url("skier.glb"))), board ? fetchBoard() : null]).then(() => { part.stats = { skier: 1 }; }),
    update(S, E, camera, time, dt) {
      const k = S.skier, kit = S.kit;
      air.update(S, E, camera, time, dt);
      if (part.stats) part.stats.spray = air.stats.spray;
      if (kit && kit.ride === "board" && !asked) fetchBoard();
      const fig = (kit && kit.ride === "board" && figs.board) || figs.ski;
      if (!k || !k.show || !fig) { group.visible = false; return; }
      group.visible = true;
      for (const f of [figs.ski, figs.board]) if (f) f.body.visible = f === fig;
      if (kit) wear(kit);
      const onBoard = fig === figs.board, flip = onBoard && kit.stance === "goofy" ? -1 : 1;
      fig.body.scale.set(1.15 * flip, 1.15, 1.15);
      const e = dt > 0 ? 1 - Math.exp(-dt * 9) : 1;
      lean += (clamp(k.lean, -1, 1) - lean) * e;
      // standing still at the top or the bottom, the figure stands; from a walking pace up it rides
      const want = k.air ? 0 : 1 - smooth(0.6, 3.2, k.v);
      tall += (want - tall) * (dt > 0 ? 1 - Math.exp(-dt * 5) : 1);
      fig.carve.time = clamp(1 + flip * lean * (k.air ? 0.35 : 1), 0.02, 1.98);
      fig.carve.setEffectiveWeight(1 - tall); fig.stand.setEffectiveWeight(tall);
      fig.mixer.update(dt);
      // a fall puts you on your side for a moment
      roll += ((k.stun > 0 ? Math.min(1, k.stun * 2.2) * 1.25 : 0) - roll) * e;
      // a tuck: folded forward and small. In the air after a pop the knees come up a little as well
      // a grab: the knees come right up and a hand goes down to the ski or the board
      fold += (((k.tuck ? 1 : 0) + (k.air && k.stun <= 0 ? (k.grab ? 1.5 : 0.35) : 0)) - fold) * (dt > 0 ? 1 - Math.exp(-dt * 8) : 1);
      group.scale.set(1, 1 - 0.2 * Math.min(1.5, fold), 1);
      group.position.set(k.x, k.y + (k.stun > 0 ? 0.12 * roll : 0), k.z);
      // spin: how far round they have turned in the air or across the steel. sw: riding the other way round after an odd half turn
      group.rotation.set(k.pitch + (onBoard ? 0 : 0.2 * Math.min(1, fold) * (k.air ? 0 : 1)), k.a + (k.spin || 0) + (k.twist || 0) + (k.sw ? Math.PI : 0), roll);   // on a board you fold down over it, not forward
    }
  };
  return part;
}

// ---------- putting a pack on the mountain ----------
const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4();
// every mesh under a node, as geometry in that node's own space, with the shared material it wears
function pieces(node, skip) {
  node.updateWorldMatrix(true, true);
  _inv.copy(node.matrixWorld).invert();
  const out = [];
  (function walk(o) {
    if (skip && o !== node && skip(o)) return;
    if (o.isMesh) out.push({ geo: o.geometry, mat: packMaterial(o.material), m: new THREE.Matrix4().multiplyMatrices(_inv, o.matrixWorld) });
    for (const c of o.children) walk(c);
  })(node);
  return out;
}
function sorted(items) {
  const by = new Map();
  for (const it of items) for (const p of pieces(it.node, it.skip)) {
    const g = p.geo.clone().applyMatrix4(it.at ? _m.multiplyMatrices(it.at, p.m) : p.m);
    if (it.drape) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) + it.drape(a.getX(i), a.getY(i), a.getZ(i))); }
    if (!by.has(p.mat)) by.set(p.mat, []);
    by.get(p.mat).push(g);
  }
  const out = [];
  for (const [mat, list] of by) {
    const one = list.length > 1 ? mergeGeometries(list) : list[0];
    if (one) out.push({ mat, geo: one }); else for (const geo of list) out.push({ mat, geo });
  }
  return out;
}
// Things that never move, drawn as one mesh for each material. items: [{ node, at (a Matrix4 in the group's space), skip, drape }]
// drape(x, y, z) is how far to lift a corner of the model so that its foot follows the ground.
export function bake(items, { shadow = true } = {}) {
  const group = new THREE.Group();
  for (const { mat, geo } of sorted(items)) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return group;
}
// Many copies of one model that move every frame: the parts share one list of places.
export function swarm(node, cap, parent, { shadow = true } = {}) {
  const arr = new Float32Array(cap * 16), attr = new THREE.InstancedBufferAttribute(arr, 16); attr.setUsage(THREE.DynamicDrawUsage);
  const meshes = sorted([{ node }]).map(({ mat, geo }) => {
    const im = new THREE.InstancedMesh(geo, mat, 0);
    im.instanceMatrix = attr; im.count = 0; im.visible = false; im.frustumCulled = false; im.matrixAutoUpdate = false;
    im.castShadow = shadow; im.receiveShadow = true;
    parent.add(im);
    return im;
  });
  return {
    arr, cap, n: 0,
    flush() {
      for (const im of meshes) { im.count = this.n; im.visible = this.n > 0; }
      if (this.n) { attr.clearUpdateRanges(); attr.addUpdateRange(0, this.n * 16); attr.needsUpdate = true; }
    }
  };
}

// ---------- the chairlift ----------
// The pack is built with the rope along its z and the line that carries you up at x = -2.2; turned by LIFT_YAW that is
// uphill and the +x side of the mountain. Chairs go round and round: up one side, round the top wheel, down, round the bottom.
const WHEEL_IN = 3.4;                                     // each bull wheel sits this far inside its station
const TURN = 2 * WHEEL_IN + Math.PI * LINE_OFF;           // metres of rope inside a station
const LOOP = 2 * (LIFT.length + TURN);
const CHAIRS = Math.round(LOOP / CHAIR_GAP), GAP = LOOP / CHAIRS;
const ROPE_SPEED = 5;                                     // metres a second
const EYE_OFF = LINE_OFF - 0.3;                           // you sit on the inside seat
const HALF = Math.PI;

// where the rope is, p metres round the loop from the bottom station
function round(d, c, s, o) {
  let a, b, yaw;
  if (d < WHEEL_IN) { a = d; b = LINE_OFF; yaw = 0; }
  else if (d < WHEEL_IN + HALF * LINE_OFF) { const phi = (d - WHEEL_IN) / LINE_OFF; a = WHEEL_IN + Math.sin(phi) * LINE_OFF; b = Math.cos(phi) * LINE_OFF; yaw = phi; }
  else { a = WHEEL_IN - (d - WHEEL_IN - HALF * LINE_OFF); b = -LINE_OFF; yaw = HALF; }
  o.x = c.x + s * (LIFT_DIR.x * a + LIFT_SIDE.x * b); o.y = c.y; o.z = c.z + s * (LIFT_DIR.z * a + LIFT_SIDE.z * b);
  o.yaw = LIFT_YAW + (s > 0 ? 0 : HALF) + yaw;
}
const ENDS = [LIFT.rope(0), LIFT.rope(1)];
export function ropeSpot(p, o) {
  const L = LIFT.length;
  if (p < L) { const r = LIFT.rope(p / L); o.x = r.x + LIFT_SIDE.x * LINE_OFF; o.y = r.y; o.z = r.z + LIFT_SIDE.z * LINE_OFF; o.yaw = LIFT_YAW; return o; }
  p -= L;
  if (p < TURN) { round(p, ENDS[1], 1, o); return o; }
  p -= TURN;
  if (p < L) { const r = LIFT.rope(1 - p / L); o.x = r.x - LIFT_SIDE.x * LINE_OFF; o.y = r.y; o.z = r.z - LIFT_SIDE.z * LINE_OFF; o.yaw = LIFT_YAW + HALF; return o; }
  round(p - L, ENDS[0], -1, o);
  return o;
}

// A cable is far thinner than a pixel for most of its length, so it is drawn as a ribbon that always faces you
// and never gets narrower than the screen can show. lines: lists of points; o: the spot the numbers are kept near.
function ribbon(lines, o, { color = 0x1a2027, thick = 0.021, px = 0.62, roughness = 0.55, metalness = 0.4 } = {}) {
  const pos = [], dir = [], side = [], nor = [], idx = [];
  for (const pts of lines) {
    const base = pos.length / 3, n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i];
      let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      for (const w of [-1, 1]) { pos.push(p.x - o.x, p.y - o.y, p.z - o.z); dir.push(dx, dy, dz); side.push(w); nor.push(0, 1, 0); }
      if (i < n - 1) { const A0 = base + i * 2; idx.push(A0, A0 + 1, A0 + 3, A0, A0 + 3, A0 + 2); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("aDir", new THREE.Float32BufferAttribute(dir, 3));
  geo.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  geo.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  hook(mat, {
    key: "ribbon" + thick + "_" + px, defines: { LOP_NO_FLOOR: "" },
    patch(sh) {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 aDir;\nattribute float aSide;\nuniform float uPix;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
	vec3 lopTo = cameraPosition - ( modelMatrix * vec4( position, 1.0 ) ).xyz;
	transformed += normalize( cross( aDir, lopTo ) ) * ( aSide * max( ${thick.toFixed(4)}, length( lopTo ) * uPix * ${px.toFixed(3)} ) );`);
    }
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(o.x, o.y, o.z); mesh.frustumCulled = false;
  return mesh;
}
// a line hung between two points: it sags in the middle
function hang(a, b, sag, seg, out = []) {
  for (let s = out.length ? 1 : 0; s <= seg; s++) { const f = s / seg; out.push({ x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) - sag * 4 * f * (1 - f), z: lerp(a.z, b.z, f) }); }
  return out;
}
function cables() {
  const SEG = 14, pts = [], T = LIFT.towers;
  for (let k = 0; k < T.length - 1; k++) for (let s = k ? 1 : 0; s <= SEG; s++) pts.push(LIFT.rope(lerp(T[k].u, T[k + 1].u, s / SEG)));
  const lines = [1, -1].map((sign) => pts.map((p) => ({ x: p.x + LIFT_SIDE.x * LINE_OFF * sign, y: p.y, z: p.z + LIFT_SIDE.z * LINE_OFF * sign })));
  const mesh = ribbon(lines, ENDS[0]);
  mesh.name = "cables";
  return mesh;
}

export function lift(ctx) {
  const { lite } = ctx;
  const group = new THREE.Group(); group.name = "lift"; ctx.scene.add(group);
  const P = {}, e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), m4 = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0), n3 = [0, 1, 0];
  let near = null, far = null, view = null, wheels = [], towers = [];
  const D0 = (lite ? 16 : 34) ** 2;

  function build(root) {
    const node = (name) => { const o = root.getObjectByName(name); if (!o) throw new Error("lift.glb has no " + name); return o; };
    const yaw = new THREE.Matrix4().makeRotationY(LIFT_YAW);

    // stations: the building stands still, its wheel turns
    for (const [name, wheel, end] of [["station_bottom", "bullwheel_bottom", ENDS[0]], ["station_top", "bullwheel_top", ENDS[1]]]) {
      const w = node(wheel), st = bake([{ node: node(name), skip: (o) => o === w }]);
      st.position.set(end.x, end.y, end.z); st.rotation.y = LIFT_YAW; st.name = name;
      const turning = bake([{ node: w }]);
      turning.position.copy(w.position);
      st.add(turning); wheels.push(turning);
      // the name over the line: the top one faces the riders coming up, the bottom one faces the skiers coming down
      const top = name === "station_top", face = top ? FACES.gantry("Summit", SIGNS_JA.summit, 2.5, 0.78) : FACES.gantry("Lift", SIGNS_JA.lift, 3.1, 0.84);
      face.position.set(0, 1.32, top ? -1.858 : 1.848); face.rotation.y = top ? Math.PI : 0;
      st.add(face);
      group.add(st);
    }

    // towers: the head leans with the rope so the wheels sit under it, the mast stands plumb, the foot lies on the snow
    const head = node("tower_head"), mast = node("tower_mast"), foot = node("tower_foot"), L = LIFT.length;
    for (const t of LIFT.towers.slice(1, -1)) {
      const a = LIFT.rope(t.u - 2.5 / L), b = LIFT.rope(t.u + 2.5 / L), pitch = Math.atan2(b.y - a.y, 5);
      const g = ctx.groundAt(t.x, t.z);
      ctx.groundNormal(t.x, t.z, n3);
      q.setFromUnitVectors(UP, v.set(n3[0], n3[1], n3[2]));
      const tw = bake([
        { node: head, at: new THREE.Matrix4().makeRotationFromEuler(e.set(-pitch, LIFT_YAW, 0, "YXZ")) },
        { node: mast, at: new THREE.Matrix4().makeTranslation(0, -0.6, 0).multiply(yaw) },
        { node: foot, at: new THREE.Matrix4().makeTranslation(0, g - t.top - 0.04, 0).multiply(m4.makeRotationFromQuaternion(q)).multiply(yaw) }
      ]);
      tw.position.set(t.x, t.top, t.z); tw.name = "tower";
      group.add(tw); towers.push(tw);
    }

    group.add(cables());

    // chairs: the full model close to you, a plain one for the rest of the line
    near = swarm(node("chair_LOD0"), 14, group);
    far = swarm(node("chair_LOD1"), CHAIRS, group);

    // what you see of yourself while you ride
    view = dress(node("rider_view"), { shadow: false });
    view.traverse((o) => { o.frustumCulled = false; });
    view.rotation.set(0, LIFT_YAW, 0); view.visible = false;
    group.add(view);
    part.stats = { chairs: CHAIRS, towers: towers.length };
  }

  const part = {
    name: "lift", stats: null,
    ready: Promise.all([new GLTFLoader().loadAsync(url("lift.glb")), inked]).then(([gltf]) => build(gltf.scene)),
    update(S, E, camera, time) {
      if (!near) return;
      glow(E);
      for (const w of wheels) w.rotation.y = time * ROPE_SPEED / LINE_OFF;
      const c = camera.position, reach = (ctx.atmos.shadowR * 1.5 + 30) ** 2;
      for (const t of towers) { const cast = (t.position.x - c.x) ** 2 + (t.position.z - c.z) ** 2 < reach; for (const m of t.children) m.castShadow = cast; }

      // riding, one chair is exactly where you are; otherwise the line just runs
      const riding = S.liftU >= 0, own = riding ? S.liftU * LIFT.length : -1;
      let inside = false;
      if (riding) {
        const r = LIFT.rope(S.liftU), ex = r.x + LIFT_SIDE.x * EYE_OFF, ey = r.y - 2.3, ez = r.z + LIFT_SIDE.z * EYE_OFF;
        inside = (c.x - ex) ** 2 + (c.y - ey) ** 2 + (c.z - ez) ** 2 < 2.25;
        view.position.set(ex, ey, ez);
      }
      view.visible = riding;
      const phase = riding ? own % GAP : (time * ROPE_SPEED) % GAP;
      near.n = far.n = 0;
      for (let k = 0; k < CHAIRS; k++) {
        const p = (phase + k * GAP) % LOOP;
        if (inside && Math.abs(p - own) < 0.05) continue;
        ropeSpot(p, P);
        const d2 = (P.x - c.x) ** 2 + (P.y - 1.6 - c.y) ** 2 + (P.z - c.z) ** 2;
        q.setFromEuler(e.set(Math.sin(time * 0.9 + k * 1.7) * 0.018, P.yaw, Math.sin(time * 1.1 + k * 2.4) * 0.012, "YXZ"));
        m4.compose(v.set(P.x, P.y, P.z), q, ONE);
        const b = d2 < D0 && near.n < near.cap ? near : far;
        m4.toArray(b.arr, b.n++ * 16);
      }
      near.flush(); far.flush();
    }
  };
  return part;
}

// ---------- the village, the summit and everything along the runs ----------
// The list in places.js says what stands where. Each part of the mountain becomes a few meshes, one for each material,
// and from far off the bigger parts are drawn from their plain models with the small things left out.
const FAR_AT = { top: 240, base: 300, road: 380 };
const FAR_KEEP = new Set(["pension_A", "pension_B", "hotel_block", "barn_silo", "torii", "utility_pole", "car_snowed", "truck_snowed", "info_board"]);
// where each thing gives off light, in its own metres, and how strongly
const LAMP_AT = {
  lamp_post: [1.108, 3.352, -0.066, 13], stone_lantern: [-0.022, 1.242, 0.33, 2.4], lodge: [-1.74, 1.87, 5.2, 10], screen_hut: [1.98, 2.163, 1.5, 8],
  hatch: [0, 1.7, 2.6, 7], vending: [0, 1.4, 1.3, 4], cabin_A: [1.05, 1.5, 3.6, 5], cabin_B: [0, 3.0, 3.5, 4], pension_A: [-2.3, 2.4, 5.4, 6], pension_B: [-0.2, 2.4, 6.9, 6]
};

export function village(ctx) {
  const group = new THREE.Group(); group.name = "village"; ctx.scene.add(group);
  const zones = [], lamps = ctx.lamps || (ctx.lamps = []), UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), q = new THREE.Quaternion(), n3 = [0, 1, 0];
  let swing = null, dots = null, open = -1, screen = null;

  function build(root) {
    const plain = (name) => root.getObjectByName(name + "_LOD1");
    const node = (name) => { const o = root.getObjectByName(name) || root.getObjectByName(name + "_LOD0"); if (!o) throw new Error("village.glb has no " + name); return o; };
    const floor = (p) => ctx.groundAt(p.x, p.z) - p.sink;
    const stand = (p, c) => {
      const m = new THREE.Matrix4().makeTranslation(p.x - c.x, floor(p) - c.y, p.z - c.z);
      if (p.tilt) { ctx.groundNormal(p.x, p.z, n3); m.multiply(new THREE.Matrix4().makeRotationFromQuaternion(q.setFromUnitVectors(UP, v.set(n3[0], n3[1], n3[2])))); }
      return m.multiply(new THREE.Matrix4().makeRotationY(p.yaw));
    };
    // The models stand on flat drifts. On a slope the drift follows the snow and everything above knee height stays plumb.
    const drape = (p, c) => {
      if (p.tilt) return null;
      const base = floor(p) - c.y, here = ctx.groundAt(p.x, p.z);
      return (x, y, z) => { const h = y - base; return h > 1.1 ? 0 : (ctx.groundAt(c.x + x, c.z + z) - here) * (1 - smooth(0.25, 1.1, h)); };
    };

    // the list, a part of the mountain at a time
    const by = new Map();
    for (const p of PROPS) { if (!by.has(p.zone)) by.set(p.zone, []); by.get(p.zone).push(p); }
    let count = 0;
    for (const [zone, list] of by) {
      const c = { x: 0, y: 0, z: 0 };
      for (const p of list) { c.x += p.x / list.length; c.z += p.z / list.length; }
      c.y = ctx.groundAt(c.x, c.z);
      const g = new THREE.Group(); g.name = zone; g.position.set(c.x, c.y, c.z); group.add(g);
      const near = bake(list.map((p) => ({ node: node(p.model), at: stand(p, c), drape: drape(p, c) })));
      g.add(near);
      let far = null;
      if (FAR_AT[zone]) {
        far = bake(list.filter((p) => plain(p.model) || FAR_KEEP.has(p.model)).map((p) => ({ node: plain(p.model) || node(p.model), at: stand(p, c), drape: drape(p, c) })), { shadow: false });
        far.visible = false; g.add(far);
      }
      zones.push({ c, near, far, at2: (FAR_AT[zone] || 0) ** 2 });
      for (const p of list) {
        const L = LAMP_AT[p.model];
        if (L) { const w = from(p, L[0], L[2]); lamps.push({ x: w.x, y: floor(p) + L[1], z: w.z, power: L[3], d: 0 }); }
      }
      count += list.length;
    }

    // the gate: its bar swings and its lamps change, so it is its own thing
    const gp = { x: GATE.x, z: GATE.z, yaw: GATE.a, sink: 0.1 }, bar = node("gate_bar");
    const gc = Math.cos(gp.yaw), gs = Math.sin(gp.yaw), gy = ctx.groundAt(gp.x, gp.z);
    const gate = bake([{
      node: node("gate"), skip: (o) => o === bar,
      drape: (x, y, z) => y > 1.1 ? 0 : (ctx.groundAt(gp.x + x * gc + z * gs, gp.z - x * gs + z * gc) - gy) * (1 - smooth(0.25, 1.1, y))
    }]);
    gate.position.set(gp.x, floor(gp), gp.z); gate.rotation.y = gp.yaw; gate.name = "gate";
    swing = bake([{ node: bar }]); swing.position.copy(bar.position); gate.add(swing);
    const disc = new THREE.CircleGeometry(0.05, 14);
    dots = [1.312, 1.182].map((y) => {
      const d = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: 0x000000 }));
      d.position.set(1.3, y, -0.274); d.rotation.y = Math.PI; gate.add(d);
      return d;
    });
    group.add(gate);

    // the wording, on the blank faces the pack leaves for it
    const words = FACES.gate(); words.position.set(0, 2.985, -0.228); words.rotation.y = Math.PI; gate.add(words);
    const prop = (key) => PROPS.find((p) => p.key === key), info = prop("board"), hut = prop("hut"), top = prop("sign-top"), fin = prop("sign-finish");
    group.add(fix(FACES.info(), info, floor(info), [0, 1.67, -0.06], [0, -1]));
    screen = fix(FACES.screen(), hut, floor(hut), [0, 1.9, 0.975], [0, 1]); group.add(screen);
    // the arrow boards, as the model has them: where the board is, the way it looks, how far it leans
    const LEFT = [[0.36, 2.035, -0.075], [0.122, -0.993], -0.042], RIGHT = [[-0.405, 1.65, -0.07], [-0.139, -0.99], -0.032], AHEAD = [[-0.04, 2.585, -0.12], [0, -1], 0];
    group.add(fix(FACES.arrow("Gate", SIGNS_JA.gate), top, floor(top), ...LEFT));
    group.add(fix(FACES.arrow("Park", SIGNS_JA.park), top, floor(top), ...RIGHT));
    group.add(fix(FACES.ahead("Groomed", SIGNS_JA.groomed), top, floor(top), ...AHEAD));
    group.add(fix(FACES.arrow("Lift", SIGNS_JA.lift), fin, floor(fin), ...RIGHT));

    // the boundary rope: a post every eight metres, and the rope tied to the gate where it meets it
    const posts = [], lines = [];
    for (const length of ROPE) {
      const pts = [];
      for (let i = 0; i < length.length; i++) {
        const p = length[i], tie = { x: p.x, y: ctx.groundAt(p.x, p.z) + (p.post ? 1.28 : 1.22), z: p.z };
        if (p.post) posts.push({ x: p.x, z: p.z, yaw: 0.4 * i, sink: 0.1 });
        if (i) hang(pts[pts.length - 1], tie, 0.09, 3, pts); else pts.push(tie);
      }
      lines.push(pts);
    }
    const c0 = { x: posts[0].x, y: ctx.groundAt(posts[0].x, posts[0].z), z: posts[0].z }, rp = node("rope_post");
    const stakes = bake(posts.map((p) => ({ node: rp, at: stand(p, c0), drape: drape(p, c0) })));
    stakes.position.set(c0.x, c0.y, c0.z); stakes.name = "rope posts"; group.add(stakes);
    const rope = ribbon(lines, c0, { color: 0xb3162b, thick: 0.014, px: 0.75, roughness: 0.8, metalness: 0 });
    rope.name = "rope"; group.add(rope);

    // the wires along the road
    const TIES = [[-0.88, 8.775, 0.17], [-0.3, 8.775, 0.17], [0.88, 8.775, 0.17], [-0.76, 7.945, 0.17], [0.76, 7.945, 0.17]], wires = [];
    for (const t of TIES) {
      const pts = [];
      for (let i = 0; i < POLES.length; i++) {
        const p = POLES[i], w = from(p, t[0], t[2]), tie = { x: w.x, y: floor(p) + t[1], z: w.z };
        if (i) hang(pts[pts.length - 1], tie, 0.85, 8, pts); else pts.push(tie);
      }
      wires.push(pts);
    }
    if (POLES.length > 1) { const w = ribbon(wires, { x: POLES[0].x, y: floor(POLES[0]), z: POLES[0].z }, { thick: 0.012, px: 0.55 }); w.name = "wires"; group.add(w); }

    part.stats = { things: count, posts: posts.length, lamps: lamps.length };
  }

  const part = {
    name: "village", stats: null,
    ready: Promise.all([new GLTFLoader().loadAsync(url("village.glb")), inked]).then(([gltf]) => build(gltf.scene)),
    update(S, E, camera, time, dt) {
      if (!swing) return;
      const c = camera.position;
      for (const z of zones) if (z.far) { const close = (c.x - z.c.x) ** 2 + (c.z - z.c.z) ** 2 < z.at2; z.near.visible = close; z.far.visible = !close; }

      // the gate: red and barred until you have earned it, and on the last ride of the day
      const want = S.gate === "open" ? 1 : 0;
      open = open < 0 || !(dt > 0) ? want : open + (want - open) * (1 - Math.exp(-dt * 2.5));
      swing.rotation.y = -open * 1.42;
      dots[0].material.color.setRGB(want ? 0.16 : 3.4, want ? 0.01 : 0.22, want ? 0.02 : 0.3);
      dots[1].material.color.setRGB(want ? 0.25 : 0.01, want ? 2.6 : 0.1, want ? 1.3 : 0.05);
      if (screen) screen.material.emissiveIntensity = screen.material.userData.lit * lerp(0.5, 1, clamp(E.lamp || 0, 0, 1));

      // the dozen lamps nearest to you are the ones that light the snow
      for (const l of lamps) l.d = (l.x - c.x) ** 2 + (l.y - c.y) ** 2 + (l.z - c.z) ** 2;
      lamps.sort((a, b) => a.d - b.d);
      for (let i = 0; i < MAX_LAMPS; i++) { const l = lamps[i]; if (l) ctx.atmos.setLamp(i, l.x, l.y, l.z, l.power); else ctx.atmos.setLamp(i, 0, -9999, 0, 0); }
    }
  };
  return part;
}