// Trees too far off to need a model.
// Each one is a flat card that always turns to face you, carrying a small picture of one of our own tree models.
// The pictures are taken once, while the game loads: the colour of the tree in one sheet, and which way every bit of its
// surface faces in another, so a card catches the sun on its lit side and falls into shade on the other as the model does.
// Further off still, one wider card carries a whole row of true-size trees. Nothing here is ever scaled up.
import * as THREE from "three";
import { clamp, lerp, smooth, rng } from "./land.js";
import { hook } from "./atmos.js";

const TAU = Math.PI * 2;
export const NAMES = ["birch_A", "birch_B", "birch_C", "spruce_A", "spruce_B", "spruce_C"];
export const VIEWS = 4;                 // each tree is pictured from four sides
const ONE = NAMES.length * VIEWS;       // how many single-tree pictures there are
export const CLUMPS = 16;               // rows of trees: 0 to 5 mostly spruce, 6 to 10 mixed, 11 to 15 birch
const PX = 128, ROW = 64, MARGIN = 7, SHEET = 2048;
export const CLUMP_W = 40, CLUMP_H = 20; // metres of forest on one row card
const CLUMP_SINK = 1.6;                 // how much of that height sits below the snow line, so a row never floats

// ---------- take the pictures ----------
const BAKE_VS = /* glsl */`
attribute vec3 color;
varying vec3 vN; varying float vAO; varying vec3 vP; varying float vLow;
void main() {
	vN = normalize( mat3( modelMatrix ) * normal ); vAO = color.r; vP = position;
	// look at the tree from a little above, as nearly every view in the game does, so the snow lying on it shows
	vec3 at = modelMatrix[ 3 ].xyz, off = ( modelMatrix * vec4( position, 1.0 ) ).xyz - at;
	off = vec3( off.x, off.y * 0.966 - off.z * 0.259, off.z * 0.966 + off.y * 0.259 );
	// trunks reach down below the snow: note how far each dot is above the foot of its own picture, so nothing spills into the next one
	const float ROWS = ${Math.ceil(ONE * PX / SHEET) * PX}.0;
	vLow = at.y + off.y - ( at.y > ROWS ? ROWS + 0.5 : floor( at.y / ${PX}.0 ) * ${PX}.0 + 4.0 );
	gl_Position = projectionMatrix * viewMatrix * vec4( at + off, 1.0 );
}`;
const BAKE_FS = /* glsl */`
uniform vec3 uCol; uniform float uBirch; uniform float uSide;
varying vec3 vN; varying float vAO; varying vec3 vP; varying float vLow;
float h1( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float v1( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h1( i + vec2( 0.0, 1.0 ) ), h1( i + 1.0 ), f.x ), f.y ); }
void main() {
	if ( vLow < 0.0 ) discard;
	#ifdef FACING
	vec3 n = normalize( vN ) * ( gl_FrontFacing ? 1.0 : -1.0 );
	gl_FragColor = vec4( n * 0.5 + 0.5, vAO );
	#else
	vec3 c = uCol * mix( 1.0, vAO, 0.4 );
	float m = v1( vec2( ( vP.x + vP.z ) * 2.3, vP.y * 13.0 ) ) * 0.65 + v1( vec2( ( vP.x - vP.z ) * 5.1, vP.y * 31.0 ) ) * 0.35;
	c = mix( c, vec3( 0.024, 0.022, 0.021 ), smoothstep( 0.62, 0.73, m ) * 0.9 * uBirch );
	gl_FragColor = vec4( c, 1.0 );
	#endif
}`;

export function bakeSheet(renderer, models, lite) {
  const t0 = performance.now(), k = lite ? 0.5 : 1;
  const singleRows = Math.ceil(ONE * PX / SHEET), H = singleRows * PX + ROW, scene = new THREE.Scene();
  const cell = [], size = [];           // for each picture: where it is on the sheet, and how many metres it covers
  const inkOf = new Map();
  const ink = (mat, facing) => {
    const key = mat.name + facing; let m = inkOf.get(key);
    if (!m) inkOf.set(key, m = new THREE.ShaderMaterial({ vertexShader: BAKE_VS, fragmentShader: BAKE_FS, side: mat.side, defines: facing ? { FACING: "" } : {}, uniforms: { uCol: { value: mat.color }, uBirch: { value: mat.name === "bark_birch" ? 1 : 0 } } }));
    return m;
  };
  const meshes = [];
  const put = (rec, x, y, s, yaw, level, lean = 0, z = 0) => {
    for (const p of rec.lods[Math.min(level, rec.lods.length - 1)]) {
      const mesh = new THREE.Mesh(p.geo, ink(p.mat, false)); mesh.userData.mat = p.mat;
      mesh.position.set(x, y, z); mesh.rotation.set(0, yaw, lean, "ZYX"); mesh.scale.setScalar(s); mesh.frustumCulled = false;
      scene.add(mesh); meshes.push(mesh);
    }
  };
  let n = 0;
  for (const name of NAMES) {
    const rec = models.get(name), wide = rec.crown / 0.85, s = Math.min((PX - 2 * MARGIN) / rec.h, (PX - 2 * MARGIN) / (2.1 * wide));
    for (let v = 0; v < VIEWS; v++, n++) {
      const u0 = (n * PX) % SHEET, v0 = Math.floor(n * PX / SHEET) * PX;
      cell.push(new THREE.Vector4(u0 / SHEET, v0 / H, PX / SHEET, PX / H));
      size.push(new THREE.Vector3(PX / s, PX / s, MARGIN / s));
      put(rec, u0 + PX / 2, v0 + MARGIN, s, v * TAU / VIEWS, name[0] === "b" ? 1 : 2);     // birches need their fine twigs; the plainer spruce shows its snow better
    }
  }
  // the rows: true-size trees at every depth, so the nearer ones stand a little lower on the card, as they would on a slope
  const r = rng(4711), CW = SHEET / CLUMPS, pm = CW / CLUMP_W;
  for (let c = 0; c < CLUMPS; c++) {
    const spruce = c < 6 ? 0.82 : c < 11 ? 0.45 : 0.06, u0 = c * CW, v0 = singleRows * PX, trees = 9 + (c % 3);
    cell.push(new THREE.Vector4(u0 / SHEET, v0 / H, CW / SHEET, ROW / H)); size.push(new THREE.Vector3(CLUMP_W, CLUMP_H, CLUMP_SINK));
    for (let i = 0; i < trees; i++) {
      const con = r() < spruce, u3 = r(), u4 = r(), which = [0, 1, 1, 2, 0, 2][Math.floor(u3 * 6)], rec = models.get(NAMES[(con ? 3 : 0) + which]);
      const s = Math.min(con ? 0.8 + u4 * u4 * 0.95 : 1.05 + u4 * 0.85, (CLUMP_H - CLUMP_SINK - 0.4) / rec.h), half = rec.crown * s, near = r();
      const x = clamp((i + 0.5 + (r() - 0.5) * 1.3) / trees * CLUMP_W, half + 0.6, CLUMP_W - half - 0.6);
      put(rec, u0 + x * pm, v0 + (CLUMP_SINK * (1 - near * 0.8)) * pm, s * pm, r() * TAU, 2, (r() - 0.5) * 0.06, near * 60);
    }
  }
  const cam = new THREE.OrthographicCamera(0, SHEET, H, 0, -4000, 4000); cam.position.z = 100; cam.updateMatrixWorld();
  // draw with smooth edges, which takes a working picture four times the size, then keep a plain copy and hand the big one back
  const copy = new THREE.ShaderMaterial({ blending: THREE.NoBlending, depthTest: false, depthWrite: false, uniforms: { tPic: { value: null } }, vertexShader: "void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }", fragmentShader: "uniform sampler2D tPic; void main() { gl_FragColor = texelFetch( tPic, ivec2( gl_FragCoord.xy ), 0 ); }" });
  const sheetFace = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copy), copyScene = new THREE.Scene(); sheetFace.frustumCulled = false; copyScene.add(sheetFace);
  const picture = (type) => {
    const same = { type, format: THREE.RGBAFormat, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace, anisotropy: 1 };
    const big = new THREE.WebGLRenderTarget(SHEET * k, H * k, { ...same, samples: 4, depthBuffer: true, minFilter: THREE.LinearFilter });
    const kept = new THREE.WebGLRenderTarget(SHEET * k, H * k, { ...same, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    renderer.setRenderTarget(big); renderer.clear(); renderer.render(scene, cam);
    copy.uniforms.tPic.value = big.texture; renderer.setRenderTarget(kept); renderer.render(copyScene, cam); big.dispose();
    return kept;
  };
  const old = new THREE.Color(), oldA = renderer.getClearAlpha(), was = renderer.getRenderTarget(); renderer.getClearColor(old);
  renderer.setClearColor(0x000000, 0);
  const A = picture(THREE.HalfFloatType);
  for (const m of meshes) m.material = ink(m.userData.mat, true);
  const B = picture(THREE.UnsignedByteType);
  renderer.setRenderTarget(was); renderer.setClearColor(old, oldA); copy.dispose(); sheetFace.geometry.dispose();
  for (const m of inkOf.values()) m.dispose();
  return { A, B, cell, size, wh: new THREE.Vector2(SHEET * k, H * k), ms: Math.round(performance.now() - t0) };
}

// ---------- the material every card shares ----------
const CARD_VS = /* glsl */`
attribute vec4 aAt;      // where it stands, and its scale
attribute vec4 aIs;      // which picture, a number of its own, far shade, how light or dark it is
attribute vec2 aTilt;    // how the ground leans under it
uniform vec4 uCell[ ${ONE + CLUMPS} ]; uniform vec3 uSize[ ${ONE + CLUMPS} ]; uniform vec2 uSwitch;
varying vec2 vCardUv; varying vec2 vToward; varying float vTop; flat varying vec3 vIs;
`;
const CARD_PLACE = /* glsl */`
	int pic = int( aIs.x + 0.5 );
	vec4 cell = uCell[ pic ]; vec3 dim = uSize[ pic ] * aAt.w;
	vec3 toCam = cameraPosition - aAt.xyz; float flatD = max( length( toCam.xz ), 0.01 ); vec2 fw = toCam.xz / flatD;
	vec3 side = vec3( fw.y, 0.0, - fw.x );
	// seen from above, lean the card back part of the way, or it would thin out to a line
	float el = atan( toCam.y - dim.y * 0.4, flatD ) * 0.6;
	vec3 upw = vec3( - fw.x * sin( el ), cos( el ), - fw.y * sin( el ) );
	vec2 q = vec2( position.x - 0.5, position.y );
	vec3 transformed = aAt.xyz + side * ( q.x * dim.x ) + upw * ( q.y * dim.y - dim.z );
	transformed.y += dot( aTilt, side.xz ) * q.x * dim.x;
	#ifdef LOP_HOME
	// close to, the real model stands here instead: fold the card away to nothing
	float turn = uSwitch.x * ( 0.88 + 0.24 * aIs.y );
	if ( distance( cameraPosition, aAt.xyz + vec3( 0.0, dim.y * 0.44, 0.0 ) ) * uSwitch.y < turn * 0.985 ) transformed = vec3( 0.0, -1.0e6, 0.0 );
	#endif
	vCardUv = cell.xy + position.xy * cell.zw; vToward = fw; vTop = position.y; vIs = aIs.yzw;
`;
const CARD_FS = /* glsl */`
uniform sampler2D uSheetA; uniform sampler2D uSheetB; uniform vec2 uSheet;
varying vec2 vCardUv; varying vec2 vToward; varying float vTop; flat varying vec3 vIs;
vec4 lopCard; float lopCardAO; float lopCardLevel;
`;
// The sheet holds colour times cover, so its smaller copies blur truthfully and dividing by the cover gives the colour back.
// Far off, a thin birch covers only part of a pixel. Each tree is given its own cut-off, so a hundred of them together
// still hide as much of the hill as they should instead of fading out one and all.
// LOP_SHARP asks for a picture one size sharper than the blur-free choice: real snowy trees glint light and dark, and a
// hillside of evenly blurred ones looks like felt.
const CARD_COLOUR = /* glsl */`
	lopCard = texture2D( uSheetA, vCardUv, LOP_SHARP );
	{
		vec2 d = fwidth( vCardUv * uSheet );
		lopCardLevel = log2( max( max( d.x, d.y ), 1.0 ) );
		float cover = lopCard.a, soft = smoothstep( 0.2, 1.4, lopCardLevel );
		#ifdef ALPHA_TO_COVERAGE
		diffuseColor.a = clamp( ( cover - 0.4 ) / max( fwidth( cover ), 0.0001 ) + 0.5, 0.0, 1.0 );
		diffuseColor.a = mix( diffuseColor.a, clamp( cover * 1.12 + ( vIs.x - 0.5 ) * 0.24 * step( 0.03, cover ), 0.0, 1.0 ), soft );
		if ( diffuseColor.a < 0.1 ) discard;
		#else
		// phones draw one hard dot per pixel, so let a half-covered dot be there or not by a grain fixed to the tree
		vec2 dot2 = floor( vCardUv * uSheet * exp2( - ceil( lopCardLevel - 0.5 ) ) );
		float cut = fract( sin( dot( dot2, vec2( 127.1, 311.7 ) ) + vIs.x * 61.0 ) * 43758.5453 );
		if ( cover < 0.06 + mix( 0.4, 0.84, soft ) * mix( 0.8, cut, max( soft, 0.7 ) ) ) discard;
		diffuseColor.a = 1.0;
		#endif
		// the top strip of every picture is empty: leave it out, so a blurred copy cannot show the foot of the picture above
		if ( vTop > 0.965 ) discard;
		diffuseColor.rgb = lopCard.rgb / max( lopCard.a, 0.002 ) * vIs.z;
		#ifndef ALPHA_TO_COVERAGE
		// a hard dot of thin twigs would be nearly black: let the snow behind show through it, as smooth edges do on a computer
		diffuseColor.rgb = mix( vec3( 0.5, 0.52, 0.56 ), diffuseColor.rgb, clamp( cover * 1.1, 0.25, 1.0 ) );
		#endif
	}
`;
const CARD_NORMAL = /* glsl */`
	{
		vec4 b = texture2D( uSheetB, vCardUv, LOP_SHARP ) / max( lopCard.a, 0.002 );
		lopCardAO = clamp( b.a, 0.0, 1.0 );
		vec3 n = clamp( b.rgb, 0.0, 1.0 ) * 2.0 - 1.0; float len = min( length( n ), 1.0 );
		vec3 nw = vec3( vToward.y, 0.0, - vToward.x ) * n.x + vec3( 0.0, n.y, 0.0 ) + vec3( vToward.x, 0.0, vToward.y ) * n.z;
		// Where the picture has shrunk, one dot stands for a whole round crown. Its average facing alone would leave the
		// side away from the sun black, so work out how much sun a crown of mixed facings really catches.
		float want = dot( nw, uSunDir ), e = 1.27 * ( 1.0 - len );
		nw += uSunDir * ( 0.5 * ( want + sqrt( want * want + e * e ) ) - want ) * step( 0.02, e );
		normal = mat3( viewMatrix ) * nw;
	}
`;

export function cardMaterial(sheet, lite, home) {
  const U = {
    uCell: { value: sheet.cell }, uSize: { value: sheet.size }, uSwitch: { value: new THREE.Vector2(300, 1) },
    uSheetA: { value: sheet.A.texture }, uSheetB: { value: sheet.B.texture }, uSheet: { value: sheet.wh }
  };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, alphaToCoverage: !lite });
  m.name = home ? "cards:home" : "cards:far"; m.forceSinglePass = true;
  hook(m, {
    key: "card" + (home ? "H" : "F") + (lite ? "l" : ""), defines: { LOP_NO_FLOOR: "", LOP_SHARP: lite ? "-0.5" : "-1.0", ...(home ? { LOP_HOME: "" } : {}) }, uniforms: U,
    patch(sh) {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\n" + CARD_VS)
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3( 0.0, 1.0, 0.0 );")
        .replace("#include <begin_vertex>", CARD_PLACE);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <clipping_planes_pars_fragment>", "#include <clipping_planes_pars_fragment>\n" + CARD_FS)
        .replace("#include <color_fragment>", CARD_COLOUR)
        .replace("#include <alphatest_fragment>", "")
        .replace("#include <normal_fragment_maps>", CARD_NORMAL)
        .replace("#include <lights_fragment_begin>", home ? "#include <lights_fragment_begin>" : THREE.ShaderChunk.lights_fragment_begin.replace("lopFarShadow( lopWorld() )", "smoothstep( -0.03, 0.035, uFar.x - vIs.y * 1.6 )"))
        // soft light from the whole sky, without the mirror-like part no tree has
        .replace("#include <lights_fragment_maps>", "#if defined( RE_IndirectDiffuse ) && defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )\n\tiblIrradiance += getIBLIrradiance( geometryNormal );\n#endif")
        .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= lopCardAO * mix( vec3( 1.0 ), uShade, smoothstep( 0.08, 0.4, diffuseColor.r ) );\n\treflectedLight.indirectSpecular *= lopCardAO;");
    }
  });
  m.userData.U = U;
  return m;
}

// ---------- a layer of cards, cut into squares so only those in view are drawn ----------
const QUAD = new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]);
export function cardLayer(name, material, tile) {
  const tiles = new Map(), group = new THREE.Group(); group.name = name;
  let count = 0;
  const pos = new THREE.BufferAttribute(QUAD, 3), nor = new THREE.BufferAttribute(new Float32Array(12), 3), idx = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
  return {
    group,
    get count() { return count; },
    add(x, y, z, s, pic, seed, shade, tone, gx, gz) {
      const key = Math.floor(x / tile) + ":" + Math.floor(z / tile); let t = tiles.get(key); if (!t) tiles.set(key, t = []);
      t.push(x, y, z, s, pic, seed, shade, tone, gx, gz); count++;
    },
    build() {
      for (const t of tiles.values()) {
        const n = t.length / 10, at = new Float32Array(n * 4), is = new Float32Array(n * 4), tilt = new Float32Array(n * 2), box = new THREE.Box3(), v = new THREE.Vector3();
        for (let i = 0; i < n; i++) {
          const o = i * 10; for (let c = 0; c < 4; c++) { at[i * 4 + c] = t[o + c]; is[i * 4 + c] = t[o + 4 + c]; }
          tilt[i * 2] = t[o + 8]; tilt[i * 2 + 1] = t[o + 9]; box.expandByPoint(v.set(t[o], t[o + 1], t[o + 2]));
        }
        const g = new THREE.InstancedBufferGeometry(); g.instanceCount = n; g.setIndex(idx); g.setAttribute("position", pos); g.setAttribute("normal", nor);
        g.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute("aIs", new THREE.InstancedBufferAttribute(is, 4)); g.setAttribute("aTilt", new THREE.InstancedBufferAttribute(tilt, 2));
        g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 32;
        const mesh = new THREE.Mesh(g, material); mesh.name = name; mesh.castShadow = mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; group.add(mesh);
      }
      tiles.clear(); return group;
    }
  };
}

// ---------- plant the country beyond the mountain ----------
// The woods map (far.js) says how thick the forest is at every spot, how much of it is spruce and how stunted it grows,
// by the same rule the home forest was planted with. The planting carries on along the same rows and columns.
export function plantFar(far, sheet, models, o) {
  const { lite, groundAt, blocked, X_HALF, Z_MIN, Z_MAX, CELL } = o, t0 = performance.now(), r = rng(90210), land = far.land, w = [0, 0, 0], g = [0, 0, 0];
  const mat = cardMaterial(sheet, lite, false), singles = cardLayer("trees:far", mat, lite ? 700 : 520), rows = cardLayer("rows:far", mat, 2000);
  const R0 = far.reach.one0, R1 = far.reach.one1, C1 = far.reach.row0, C2 = far.reach.row1, J = CELL * 0.9;
  const beyond = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - X_HALF), Math.max(0, Z_MIN - z, z - Z_MAX));
  const nx = Math.ceil((2 * X_HALF - 10) / CELL), nz = Math.ceil((Z_MAX - Z_MIN - 20) / CELL), more = Math.ceil(R1 / CELL) + 2;
  const stood = [0, 1, 1, 2, 0, 2];
  for (let j = -more; j < nz + more; j++) for (let i = -more; i < nx + more; i++) {
    if (i >= 0 && i < nx && j >= 0 && j < nz) { i = nx - 1; continue; }        // the home forest stands here already
    const x = -X_HALF + 5 + i * CELL + (r() - 0.5) * J, z = Z_MIN + 14 + j * CELL + (r() - 0.5) * J, out = beyond(x, z);
    if (out > R1 || r() < smooth(R0, R1, out)) continue;
    far.woodsAt(x, z, w);
    if (r() >= w[0] || (z > 1380 && z < 2700 && blocked(x, z))) continue;
    const con = r() < w[1], u3 = r(), u4 = r(), n = (con ? 3 : 0) + stood[Math.floor(u3 * 6)], s = (con ? 0.8 + u4 * u4 * 0.95 : 1.05 + u4 * 0.85) * w[2];
    land(x, z, g);
    singles.add(x, (out <= 0 ? groundAt(x, z) : g[0]) - 0.1 * s, z, s, n * VIEWS + Math.floor(r() * VIEWS), r(), g[1], 0.93 + 0.14 * r(), 0, 0);
  }
  // single trees that have a place on the valley's own plan: shelter belts, farm yards, the river bank
  if (!lite) for (const [x, z, rad, kind] of far.plan.trees) {
    land(x, z, g); const n = kind ? Math.floor(r() * 3) : 3 + Math.floor(r() * 2), h = (kind ? 9 : 14) * rad / 4.5;
    singles.add(x, g[0] - 0.1, z, h / models.get(NAMES[n]).h, n * VIEWS + Math.floor(r() * VIEWS), r(), g[1], 0.93 + 0.14 * r(), 0, 0);
  }
  // rows of trees, for the country beyond that
  const STEP = lite ? 31 : 24, x0 = -X_HALF - C2, z0 = Z_MIN - C2, a = [0, 0, 0], b = [0, 0, 0];
  for (let z = z0; z < Z_MAX + C2; z += STEP) for (let x = x0; x < X_HALF + C2; x += STEP) {
    const px = x + (r() - 0.5) * STEP, pz = z + (r() - 0.5) * STEP, out = beyond(px, pz);
    if (out < R0 || out > C2 || r() >= smooth(R0, R1, out) * (1 - smooth(C1, C2, out))) continue;
    far.woodsAt(px, pz, w);
    if (r() >= w[0] * 1.08) continue;
    const u = r(), kind = w[1] < 0.24 ? (u < w[1] * 1.7 ? 1 : 2) : (u < w[1] * 1.1 - 0.1 ? 0 : u < w[1] * 1.1 + 0.55 ? 1 : 2);
    const pic = ONE + (kind === 0 ? Math.floor(r() * 6) : kind === 1 ? 6 + Math.floor(r() * 5) : 11 + Math.floor(r() * 5));
    land(px, pz, g); land(px + 12, pz, a); land(px, pz + 12, b);
    rows.add(px, g[0], pz, w[2] * (0.9 + 0.1 * r()), pic, r(), g[1], 0.93 + 0.14 * r(), clamp((a[0] - g[0]) / 12, -1, 1), clamp((b[0] - g[0]) / 12, -1, 1));
  }
  const group = new THREE.Group(); group.name = "far forest"; group.add(singles.build(), rows.build());
  return { group, singles: singles.count, rows: rows.count, ms: Math.round(performance.now() - t0) };
}
