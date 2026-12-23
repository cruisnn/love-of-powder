// One light system for the whole mountain: the sky you see is the sky that lights the snow,
// the air between you and a ridge is the same air that fills the valley, and the lamps are real lamps.
// Everything else in the scene reads its light from the numbers in G.
import * as THREE from "three";
import { clamp, lerp, smooth, X_HALF, Z_MIN, Z_MAX } from "./land.js";

export const MAX_LAMPS = 12;
export const DEV = { ex: 1, sun: 1, amb: 1, sky: 1 };   // trial multipliers from the address bar
export const SUN_AZ = 1.05; // radians east of straight down the fall line

const blank = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); t.needsUpdate = true; return t; })();

// Shared by every material. Values are scene-linear.
export const G = {
  uTime: { value: 0 },
  uPix: { value: 0.002 },                                   // radians one pixel covers
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color(0, 0, 0) },             // sunlight as it arrives, after cloud and dusk
  uFogCol: { value: new THREE.Color() },
  uFogSun: { value: new THREE.Color() },
  uFog: { value: new THREE.Vector4(0.0003, 0, 1 / 480, 0) }, // density at height 0, base height, 1 / scale height, slab density
  uSlab: { value: new THREE.Vector2(110, 280) },
  uHorizon: { value: blank }, uFloor: { value: blank },
  uDomain: { value: new THREE.Vector4(-X_HALF, Z_MIN, 1 / (2 * X_HALF), 1 / (Z_MAX - Z_MIN)) },
  uFar: { value: new THREE.Vector4(0.44, 1, 80, 0) },        // tan(sun elevation), tree shade strength, reach of the real shadow map, low-sun mix
  uFocus: { value: new THREE.Vector3() },
  uLamps: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4(0, -9999, 0, 0)) }, // xyz, power
  uLampCol: { value: new THREE.Color("#ffe9c8") },
  uLampAmt: { value: 0 },
  uShade: { value: new THREE.Color(1, 1, 1) },              // tint on skylight where snow is in shade
};

export const GLSL_UNIFORMS = /* glsl */`
uniform float uTime; uniform float uPix;
uniform vec3 uSunDir; uniform vec3 uSunCol;
uniform vec3 uFogCol; uniform vec3 uFogSun; uniform vec4 uFog; uniform vec2 uSlab;
uniform sampler2D uHorizon; uniform sampler2D uFloor; uniform vec4 uDomain; uniform vec4 uFar; uniform vec3 uFocus;
uniform vec4 uLamps[ ${MAX_LAMPS} ]; uniform vec3 uLampCol; uniform float uLampAmt; uniform vec3 uShade;
`;

// Air: thinner with height, brighter towards the sun, and a cloud slab for machines that skip the cloud pass.
export const GLSL_FOG = /* glsl */`
float lopAir( vec3 ro, vec3 d, float dist ) {
	float a = exp( - max( ro.y - uFog.y, -200.0 ) * uFog.z );
	float dy = d.y * dist * uFog.z;
	float od = uFog.x * dist * a * ( abs( dy ) > 0.001 ? ( 1.0 - exp( - dy ) ) / dy : 1.0 );
	if ( uFog.w > 0.0 ) {
		float y1 = ro.y + d.y * dist, lo = min( ro.y, y1 ), hi = max( ro.y, y1 );
		od += uFog.w * dist * max( 0.0, min( hi, uSlab.y ) - max( lo, uSlab.x ) ) / max( hi - lo, 0.001 );
	}
	return od;
}
vec3 lopAirCol( vec3 d ) {
	float s = max( dot( d, uSunDir ), 0.0 );
	return mix( uFogCol, uFogSun, s * s * s * s * s * s );
}
vec3 lopFog( vec3 col, vec3 wp ) {
	vec3 d = wp - cameraPosition; float dist = length( d ); d /= max( dist, 0.0001 );
	return mix( lopAirCol( d ), col, exp( - lopAir( cameraPosition, d, dist ) ) );
}
`;

const GLSL_STD = /* glsl */`
vec3 lopWorld() { return cameraPosition + ( - vViewPosition ) * mat3( viewMatrix ); }
// Shade the real shadow map cannot reach: ridgelines far up-sun, and the forest floor beyond its range.
// The forest floor from above: r how much sky the trees hide, g and b their shadows at high and low sun.
vec4 lopFloor( vec3 wp ) {
	vec2 uv = ( wp.xz - uDomain.xy ) * uDomain.zw;
	return ( uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 ) ? vec4( 0.0 ) : texture2D( uFloor, uv );
}
float lopFarShadow( vec3 wp ) {
	vec2 uv = ( wp.xz - uDomain.xy ) * uDomain.zw;
	if ( uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 ) return 1.0;
	float s = smoothstep( -0.03, 0.035, uFar.x - texture2D( uHorizon, uv ).r );
	#ifdef LOP_NO_FLOOR
	return s;
	#endif
	vec4 fl = texture2D( uFloor, uv );
	float beyond = smoothstep( uFar.z * 0.72, uFar.z, distance( wp.xz, uFocus.xz ) );
	return s * ( 1.0 - mix( fl.g, fl.b, uFar.w ) * beyond * uFar.y );
}
`;

// ---------- patch three.js once, so every standard material shares the same air, far shade and lamps ----------
const C = THREE.ShaderChunk;
if (!C.lopPatched) {
  C.lopPatched = true;
  C.fog_pars_fragment += `\n#ifdef LOP\n${GLSL_UNIFORMS}\n${GLSL_FOG}\n${GLSL_STD}\n#endif\n`;
  C.fog_fragment = `#ifdef LOP\n\tgl_FragColor.rgb = lopFog( gl_FragColor.rgb, lopWorld() );\n#else\n${C.fog_fragment}\n#endif`;
  let L = C.lights_fragment_begin;
  const a = L.indexOf("getDirectionalLightInfo( directionalLight, directLight );"), b = L.indexOf("RE_Direct(", a), e = L.indexOf(";", b) + 1;
  const r = L.indexOf("#if ( NUM_RECT_AREA_LIGHTS > 0 )");
  if (a < 0 || b < 0 || r < e) throw new Error("three.js light code is not the version this was written for");
  const after = "\n\t\t#ifdef LOP_AFTER_DIRECT\n\t\tLOP_AFTER_DIRECT\n\t\t#endif\n";
  const lamps = /* glsl */`
#if defined( LOP ) && defined( RE_Direct )
	if ( uLampAmt > 0.002 ) {
		vec3 lopP = lopWorld();
		for ( int k = 0; k < ${MAX_LAMPS}; k ++ ) {
			vec4 lamp = uLamps[ k ];
			vec3 toL = lamp.xyz - lopP;
			float d2 = dot( toL, toL ), r2 = lamp.w * 30.0;
			if ( d2 < r2 ) {
				float f = 1.0 - d2 / r2;
				directLight.direction = normalize( mat3( viewMatrix ) * toL );
				directLight.color = uLampCol * ( uLampAmt * lamp.w * f * f / max( d2, 0.3 ) );
				directLight.visible = true;
				RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );${after}
			}
		}
	}
#endif
`;
  L = L.slice(0, b) + "#ifdef LOP\n\t\tdirectLight.color *= lopFarShadow( lopWorld() );\n\t\t#endif\n\t\t" + L.slice(b, e) + after + L.slice(e, r) + lamps + L.slice(r);
  C.lights_fragment_begin = L;
}

// Give a standard material the shared light. opts.patch(shader) may add more; opts.key must name each different patch.
export function hook(mat, opts = {}) {
  mat.defines = Object.assign(mat.defines || {}, { LOP: "" }, opts.defines || {});
  const extra = opts.uniforms || {};
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, G, extra); if (opts.patch) opts.patch(sh); };
  mat.customProgramCacheKey = () => "lop:" + (opts.key || "");
  return mat;
}

// ---------- the light, hour by hour ----------
// Colours are written as sRGB hex and used as scene-linear light. No orange anywhere: low sun is a pale warm white.
const NIGHT = { zen: "#060c16", hor: "#101c2c", skyI: 1, amb: 2.2, sunCol: "#fff1dc", sunI: 0, sunEl: 24, fog: "#0d1826", fogSun: "#0d1826", fogDen: 0.0042, fogH: 2000, cloudBase: 110, cloudTop: 300, cloudDen: 0.05, shade: "#dfe9ff", stars: 0, snow: 1, lamp: 1, dust: 0, exposure: 1.25 };
// The first thing a new visitor sees. Light enough to read the village and the mountain behind it, with the lamps still on.
const BLUE_HOUR = { ...NIGHT, zen: "#24436c", hor: "#93adc6", amb: 2.1, fog: "#7691ad", fogSun: "#9db4ca", fogDen: 0.00075, fogH: 1200, stars: 0.45, snow: 0.55, lamp: 0.85, exposure: 1.4 };
const IN_CLOUD = { ...BLUE_HOUR, zen: "#7ea3c8", hor: "#a9c2da", amb: 1.0, fog: "#9fb6cc", fogSun: "#c9d8e6", fogDen: 0.0012, fogH: 2000, stars: 0, snow: 0.4, lamp: 0.1, exposure: 1.1 };
const BLUEBIRD = { zen: "#0b4496", hor: "#9ccbee", skyI: 1.15, amb: 1, sunCol: "#fff1dc", sunI: 5.6, sunEl: 24, fog: "#a6cfee", fogSun: "#ffffff", fogDen: 0.00014, fogH: 520, cloudBase: 110, cloudTop: 262, cloudDen: 0.05, shade: "#d6e6ff", stars: 0, snow: 0, lamp: 0, dust: 1, exposure: 0.92 };
const LATE = { ...BLUEBIRD, zen: "#0a3a84", hor: "#a9c9e6", skyI: 1.0, sunCol: "#ffecd0", sunI: 5.0, sunEl: 11, fog: "#a9c6e0", fogSun: "#fff6e6", fogDen: 0.00022, cloudDen: 0, dust: 0.4, exposure: 0.98 };
const DUSK = { ...NIGHT, zen: "#0a2446", hor: "#6f93bb", skyI: 1, amb: 1.25, sunEl: 6, fog: "#54789f", fogSun: "#7c9cbd", fogDen: 0.00035, fogH: 900, cloudDen: 0, stars: 0.6, snow: 0.2, lamp: 0.9, exposure: 1.25 };
const ENV = [
  [0.0, NIGHT], [0.82, NIGHT], [1.12, BLUE_HOUR], [1.34, BLUE_HOUR],
  [1.5, { ...BLUE_HOUR, zen: "#3d6592", hor: "#9db8d1", amb: 1.6, fog: "#8ba5bd", fogSun: "#a9bfd3", fogDen: 0.001, fogH: 2000, stars: 0.1, lamp: 0.3, snow: 0.5, exposure: 1.25 }],
  [1.62, IN_CLOUD], [1.72, { ...IN_CLOUD, zen: "#2f7fc9", hor: "#cfe2f2", fog: "#d6e4f0", fogSun: "#ffffff", snow: 0.15, sunI: 3.4 }],
  [1.8, { ...BLUEBIRD, cloudTop: 296 }], [2.25, BLUEBIRD], [3.03, BLUEBIRD], [3.3, { ...BLUEBIRD, cloudDen: 0, fogDen: 0.00016 }],
  [3.62, LATE], [3.93, DUSK], [4.3, NIGHT], [5.0, NIGHT]
];
const COLOURS = ["zen", "hor", "sunCol", "fog", "fogSun", "shade"];
const NUMBERS = ["skyI", "amb", "sunI", "sunEl", "fogH", "cloudBase", "cloudTop", "cloudDen", "stars", "snow", "lamp", "dust", "exposure"];
for (const [, e] of ENV) for (const k of COLOURS) if (typeof e[k] === "string") e[k] = new THREE.Color(e[k]);

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_Position.z = gl_Position.w; }`;
const SKY_FRAG = /* glsl */`
uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uGround; uniform float uSkyI; uniform float uStars; uniform float uBake;
${GLSL_UNIFORMS}
varying vec3 vDir;
vec3 h33( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }
void main() {
	vec3 d = normalize( vDir );
	float up = clamp( d.y, 0.0, 1.0 ), mu = max( dot( d, uSunDir ), 0.0 );
	vec3 c = mix( uHor, uZen, pow( up, 0.46 ) ) * uSkyI;
	vec3 air = mix( uFogCol, uFogSun, mu * mu * mu * mu * mu * mu );
	c = mix( c, air, exp( - up * 11.0 ) );
	float m2 = mu * mu, m8 = m2 * m2 * m2 * m2, m64 = m8 * m8 * m8 * m8 * m8 * m8 * m8 * m8;
	c += uSunCol * ( 0.011 * m8 + 0.047 * m64 ) * mix( 1.0, 0.35, uBake );
	if ( uBake < 0.5 ) {
		c += uSunCol * ( 0.9 * pow( m64, 14.0 ) + 14.0 * smoothstep( 0.99991, 0.99996, dot( d, uSunDir ) ) );
		if ( uStars > 0.001 && d.y > 0.0 ) {
			vec3 p = d * 190.0, id = floor( p ), r = h33( id );
			float tw = 0.75 + 0.25 * sin( uTime * ( 1.5 + r.z * 3.0 ) + r.y * 40.0 );
			c += vec3( 0.75, 0.86, 1.0 ) * ( uStars * tw * step( 0.986, r.x ) * ( 0.4 + 2.6 * r.y * r.y ) * smoothstep( 0.42, 0.05, length( fract( p ) - 0.5 ) ) * smoothstep( 0.0, 0.2, d.y ) );
		}
	}
	if ( d.y < 0.0 ) c = mix( c, uBake > 0.5 ? uGround : air, smoothstep( 0.0, -0.05, d.y ) );
	gl_FragColor = vec4( c, 1.0 );
}`;

export function createAtmos(renderer, scene, camera, opts = {}) {
  const lite = !!opts.lite;
  const E = { J: -1, sunAmt: 0 };                // the light right now, for anything that wants to ask
  for (const k of COLOURS) E[k] = new THREE.Color();

  // ----- sky -----
  const SU = { uZen: { value: E.zen }, uHor: { value: E.hor }, uGround: { value: new THREE.Color() }, uSkyI: { value: 1 }, uStars: { value: 0 }, uBake: { value: 0 } };
  const skyMat = (bake) => new THREE.ShaderMaterial({ uniforms: { ...G, ...SU, uBake: { value: bake } }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: !bake, fog: false, toneMapped: false });
  const sky = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), skyMat(0));
  sky.frustumCulled = false; sky.renderOrder = -100; sky.scale.setScalar(5000); scene.add(sky);
  const bakeScene = new THREE.Scene(), bakeSky = new THREE.Mesh(new THREE.IcosahedronGeometry(40, 4), skyMat(1));
  bakeScene.add(bakeSky);
  let pmrem = null, envRT = null, bakedKey = "", bakedAt = -1e9;

  // ----- sun -----
  const sun = new THREE.DirectionalLight(0xffffff, 0);
  const SIZE = opts.shadowSize || (lite ? 1024 : 2048), R = opts.shadowR || (lite ? 55 : 85);
  sun.castShadow = true; sun.shadow.mapSize.set(SIZE, SIZE);
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 1100 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00012; sun.shadow.normalBias = 0.07;
  scene.add(sun, sun.target);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  G.uFar.value.z = R;
  const ax = new THREE.Vector3(), ay = new THREE.Vector3(), f = new THREE.Vector3(), fwd = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  function apply(J, time, groundAt) {
    let i = 0; while (i < ENV.length - 2 && ENV[i + 1][0] < J) i++;
    const [j0, a] = ENV[i], [j1, b] = ENV[i + 1], t = smooth(j0, j1, J);
    for (const k of COLOURS) E[k].lerpColors(a[k], b[k], t);
    for (const k of NUMBERS) E[k] = lerp(a[k], b[k], t);
    E.fogDen = Math.exp(lerp(Math.log(a.fogDen), Math.log(b.fogDen), t));
    E.exposure *= DEV.ex; E.sunI *= DEV.sun; E.amb *= DEV.amb; E.skyI *= DEV.sky;
    E.J = J; E.time = time;
    const el = E.sunEl * Math.PI / 180, dir = G.uSunDir.value;
    dir.set(Math.sin(SUN_AZ) * Math.cos(el), Math.sin(el), Math.cos(SUN_AZ) * Math.cos(el));
    G.uTime.value = time;
    G.uSunCol.value.copy(E.sunCol).multiplyScalar(E.sunI);
    G.uFogCol.value.copy(E.fog); G.uFogSun.value.copy(E.fogSun);
    G.uFog.value.set(E.fogDen, 0, 1 / E.fogH, opts.cloudPass ? 0 : E.cloudDen);
    G.uSlab.value.set(E.cloudBase, E.cloudTop);
    G.uFar.value.x = Math.tan(el); G.uFar.value.w = smooth(22, 12, E.sunEl);
    G.uLampAmt.value = E.lamp; G.uShade.value.copy(E.shade);
    SU.uSkyI.value = E.skyI; SU.uStars.value = E.stars;
    // what the snow all around throws back up: it lights the underside of every bough and roof
    const g = SU.uGround.value;
    g.copy(E.zen).lerp(E.hor, 0.35).multiplyScalar(E.skyI * 0.8);
    g.r += E.sunCol.r * E.sunI * Math.sin(el) * 0.17; g.g += E.sunCol.g * E.sunI * Math.sin(el) * 0.17; g.b += E.sunCol.b * E.sunI * Math.sin(el) * 0.17;
    g.multiplyScalar(0.85);
    scene.environmentIntensity = E.amb;
    sun.color.copy(E.sunCol); sun.intensity = E.sunI;
    renderer.toneMappingExposure = E.exposure;
    E.sunAmt = clamp(E.sunI / 5.6, 0, 1);

    // the shadow map follows what the camera is looking at, in whole texels so it never swims
    sky.position.copy(camera.position);
    camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1); fwd.normalize();
    f.copy(camera.position).addScaledVector(fwd, R * 0.62);
    if (groundAt) f.y = groundAt(f.x, f.z);
    ax.crossVectors(UP, dir).normalize(); ay.crossVectors(dir, ax);
    const tex = 2 * R / SIZE, sx = f.dot(ax), sy = f.dot(ay);
    f.addScaledVector(ax, Math.round(sx / tex) * tex - sx).addScaledVector(ay, Math.round(sy / tex) * tex - sy);
    sun.target.position.copy(f); sun.position.copy(f).addScaledVector(dir, 420);
    G.uFocus.value.copy(f);
    renderer.shadowMap.autoUpdate = E.sunI > 0.01;
    return E;
  }

  // Bake the sky into the light every surface receives. Only when the hour has changed.
  function light(force) {
    const key = [E.zen.getHex(), E.hor.getHex(), E.fog.getHex(), Math.round(E.sunI * 26), Math.round(E.sunEl * 2), Math.round(E.skyI * 50)].join(":");
    const now = performance.now();
    if (key === bakedKey || (!force && now - bakedAt < 160)) return false;
    bakedKey = key; bakedAt = now;
    if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromScene(bakeScene, 0, 0.1, 100);
    if (envRT) envRT.dispose();
    envRT = rt; scene.environment = rt.texture;
    return true;
  }

  function setLamp(i, x, y, z, power) { if (i < MAX_LAMPS) G.uLamps.value[i].set(x, y, z, power); }
  return { E, apply, light, sun, sky, setLamp, shadowR: R };
}
