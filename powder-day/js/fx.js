// What hangs in the air: powder thrown off the skis, snow coming down, and ice crystals glinting on a clear cold morning.
// All three read their light from the same numbers as the rest of the mountain.
import * as THREE from "three";
import { G, GLSL_UNIFORMS, GLSL_FOG, MAX_LAMPS } from "./atmos.js";
import { clamp, lerp, smooth } from "./land.js";
import { groomed } from "./course.js";

// light from the lamps on something small and white hanging in the air, and how much air is in front of it
const GLSL_AIR = /* glsl */`
vec3 lopLampGlow( vec3 p ) {
	vec3 sum = vec3( 0.0 );
	if ( uLampAmt > 0.002 ) for ( int k = 0; k < ${MAX_LAMPS}; k ++ ) {
		vec4 lamp = uLamps[ k ];
		vec3 toL = lamp.xyz - p;
		float d2 = dot( toL, toL ), r2 = lamp.w * 30.0;
		if ( d2 < r2 ) { float f = 1.0 - d2 / r2; sum += uLampCol * ( uLampAmt * lamp.w * f * f / max( d2, 0.3 ) ); }
	}
	return sum * 0.3;
}
vec4 lopBehindAir( vec3 p ) {
	vec3 d = p - cameraPosition; float dist = length( d ); d /= max( dist, 0.0001 );
	return vec4( lopAirCol( d ), exp( - lopAir( cameraPosition, d, dist ) ) );
}
`;
const HEAD = GLSL_UNIFORMS + GLSL_FOG + GLSL_AIR;

// ---------- powder off the skis ----------
const SPRAY_VS = /* glsl */`
${HEAD}
attribute float aSize; attribute float aAlpha;
varying float vA; varying vec3 vGlow; varying vec4 vAir; varying float vSun;
void main() {
	vec4 mv = viewMatrix * vec4( position, 1.0 );
	gl_Position = projectionMatrix * mv;
	gl_PointSize = clamp( aSize / ( max( 0.6, - mv.z ) * uPix ), 1.0, 280.0 );
	if ( aAlpha <= 0.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
	vA = aAlpha; vGlow = lopLampGlow( position ); vAir = lopBehindAir( position );
	float s = max( dot( normalize( position - cameraPosition ), uSunDir ), 0.0 );
	vSun = s * s * s * s;
}`;
const SPRAY_FS = /* glsl */`
precision highp float;
uniform vec3 uLit; uniform vec3 uDim; uniform vec3 uSunCol;
varying float vA; varying vec3 vGlow; varying vec4 vAir; varying float vSun;
void main() {
	vec2 c = gl_PointCoord - 0.5; float r = length( c );
	float disc = smoothstep( 0.5, 0.1, r );
	if ( disc * vA < 0.004 ) discard;
	// a puff with a lit top and a blue belly, like the rest of the hill, and a glow when the sun is behind it
	float top = smoothstep( 0.24, -0.22, c.y + c.x * c.x * 0.9 );
	vec3 col = mix( uDim, uLit, 0.5 + 0.5 * top ) + uSunCol * ( 0.12 * vSun ) + vGlow;
	gl_FragColor = vec4( mix( vAir.rgb, col, vAir.a ), disc * vA );
}`;

function createSpray(lite, groundAt) {
  const N = lite ? 420 : 1100;
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), age = new Float32Array(N), life = new Float32Array(N), big = new Float32Array(N);
  const size = new Float32Array(N), alpha = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3), aSize = new THREE.BufferAttribute(size, 1), aAlpha = new THREE.BufferAttribute(alpha, 1);
  for (const a of [aPos, aSize, aAlpha]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", aPos); geo.setAttribute("aSize", aSize); geo.setAttribute("aAlpha", aAlpha);
  const U = { ...G, uLit: { value: new THREE.Color() }, uDim: { value: new THREE.Color() } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: SPRAY_VS, fragmentShader: SPRAY_FS, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.renderOrder = 19; points.visible = false;

  let next = 0, live = 0, owed = 0, wasAir = false, wasStun = 0, seen = false;
  const rnd = Math.random;
  // one puff: where, which way, how big it ends up, how long it hangs, and how old it already is
  function puff(x, y, z, vx, vy, vz, s, secs, old = 0) {
    const i = next; next = (next + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    big[i] = s; life[i] = secs; age[i] = 0;
    if (old > 0) move(i, old);
  }
  function move(i, dt) {
    const drag = Math.exp(-dt * 2.1), j = i * 3;
    vel[j] *= drag; vel[j + 2] *= drag; vel[j + 1] = vel[j + 1] * drag - 2.6 * dt;
    pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
    age[i] += dt;
  }
  // what the skis throw right now: more with speed, with the edge set, in a skid and in deep snow
  function rate(k, deep) {
    if (k.air || k.steel || k.v < 2.2) return 0;
    const edge = Math.abs(clamp(k.lean, -1, 1));
    return Math.min(N / 1.3, k.v * (1.5 + deep * 7 + edge * edge * 24 * lerp(0.5, 1, deep) + (k.slide ? 26 : 0)));
  }
  function throwFrom(k, deep, back, old) {
    const fx = Math.sin(k.a), fz = Math.cos(k.a), lx = fz, lz = -fx;        // forward, and the rider's left
    const lean = clamp(k.lean, -1, 1), out = k.slide ? (rnd() < 0.5 ? -1 : 1) : -Math.sign(lean || (rnd() - 0.5));
    const edge = Math.abs(lean), push = k.v * (0.1 + 0.26 * edge) * (0.5 + rnd());
    const side = out * (0.25 + rnd() * 0.3), along = -0.7 + rnd() * 1.1 - back;
    const x = k.x + fx * along + lx * side, z = k.z + fz * along + lz * side;
    const fwd = k.v * (k.slide ? 0.55 : 0.3) * (0.6 + rnd() * 0.6);
    puff(x, (back > 0 ? groundAt(x, z) : k.y) + 0.12 + rnd() * 0.2, z,
      lx * out * push + fx * fwd + (rnd() - 0.5) * 1.2, 0.9 + rnd() * (1.2 + edge * 2.4 + k.v * 0.07) * lerp(0.6, 1, deep), lz * out * push + fz * fwd + (rnd() - 0.5) * 1.2,
      (0.6 + rnd() * 1.0 + edge * 0.7) * lerp(0.6, 1, deep), 0.7 + rnd() * 1.0, old);
  }
  function burst(k, n, power) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.2832, r = rnd() * 0.8, sp = power * (0.3 + rnd());
      puff(k.x + Math.cos(a) * r, k.y + 0.15, k.z + Math.sin(a) * r, Math.cos(a) * sp + Math.sin(k.a) * k.v * 0.3, 1 + rnd() * power * 0.7, Math.sin(a) * sp + Math.cos(k.a) * k.v * 0.3, 0.8 + rnd() * 1.2, 0.7 + rnd() * 0.9);
    }
  }

  function update(S, E, dt) {
    const k = S && S.skier;
    if (!k || !k.show) { if (live === 0) { points.visible = false; seen = false; return; } }
    else {
      const deep = 1 - groomed(k.x, k.z), per = rate(k, deep);
      if (!seen && per > 0 && k.v > 8) {
        // first sight of someone already at speed: lay down the last second of spray behind them
        for (let i = 0, n = Math.min(N, per * 0.9); i < n; i++) { const old = rnd() * 0.95; throwFrom(k, deep, k.v * old, old); }
      }
      seen = true;
      owed += per * dt;
      while (owed >= 1) { owed -= 1; throwFrom(k, deep, 0, rnd() * dt); }
      if (wasAir && !k.air && k.v > 3) burst(k, lite ? 22 : 46, 2.2 + k.v * 0.12);
      if (k.stun > 0 && wasStun <= 0) burst(k, lite ? 40 : 90, 4.5);
      wasAir = k.air; wasStun = k.stun;
    }
    live = 0;
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) { alpha[i] = 0; continue; }
      if (dt > 0) move(i, dt);
      const t = age[i] / life[i];
      if (t >= 1) { life[i] = 0; alpha[i] = 0; continue; }
      live++;
      size[i] = big[i] * (0.3 + 0.7 * Math.sqrt(t));
      alpha[i] = 0.9 * smooth(0, 0.06, t) * Math.pow(1 - t, 1.5);
    }
    aPos.needsUpdate = aSize.needsUpdate = aAlpha.needsUpdate = true;
    points.visible = live > 0;
    // the sky's share and the sun's share of the light on a cloud of snow
    U.uDim.value.copy(E.zen).lerp(E.hor, 0.55).multiplyScalar(E.skyI * E.amb * 0.9).multiply(E.shade);
    U.uLit.value.copy(E.sunCol).multiplyScalar(E.sunI * 0.23).add(U.uDim.value);
  }
  return { points, update, count: () => live };
}

// ---------- snow coming down: a box of flakes that follows the camera but stays put in the world ----------
const FLAKE_VS = /* glsl */`
${HEAD}
attribute float aSize; attribute float aRnd;
uniform float uSnow; uniform vec3 uBox; uniform vec3 uWind; uniform vec3 uFlake;
varying float vA; varying vec3 vCol;
void main() {
	vec3 p = position * uBox;
	p.y -= uTime * ( 0.9 + aSize * 0.7 );
	p.xz += uWind.xz * uTime * ( 0.5 + aRnd );
	p.x += sin( uTime * 0.6 + aRnd * 40.0 ) * 0.4; p.z += cos( uTime * 0.47 + aRnd * 31.0 ) * 0.4;
	p = mod( p - cameraPosition, uBox ) - uBox * 0.5 + cameraPosition;
	vec4 mv = viewMatrix * vec4( p, 1.0 );
	gl_Position = projectionMatrix * mv;
	float dist = max( 0.5, - mv.z );
	gl_PointSize = clamp( aSize * 0.05 / ( dist * uPix ), 1.3, 30.0 );
	vec3 q = abs( p - cameraPosition ) / ( uBox * 0.5 );
	float edge = 1.0 - smoothstep( 0.7, 1.0, max( q.x, max( q.y, q.z ) ) );
	vec4 air = lopBehindAir( p );
	vCol = mix( air.rgb, uFlake + lopLampGlow( p ) * 3.0, air.a );
	vA = edge * step( aRnd, uSnow ) * smoothstep( 0.4, 1.6, dist ) * mix( 0.35, 1.0, air.a );
	if ( vA <= 0.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}`;
const FLAKE_FS = /* glsl */`
precision highp float;
varying float vA; varying vec3 vCol;
void main() {
	float disc = smoothstep( 0.5, 0.16, length( gl_PointCoord - 0.5 ) );
	gl_FragColor = vec4( vCol, disc * vA * 0.85 );
}`;

// ---------- diamond dust: ice crystals hanging in cold sunlit air, each one catching the sun for a moment ----------
const DUST_VS = /* glsl */`
${HEAD}
attribute float aRnd;
uniform float uDust; uniform vec3 uBox;
varying float vA;
void main() {
	vec3 p = position * uBox;
	p.y -= uTime * ( 0.05 + aRnd * 0.1 ); p.x += uTime * 0.12 + sin( uTime * 0.3 + aRnd * 50.0 ) * 0.3;
	p = mod( p - cameraPosition, uBox ) - uBox * 0.5 + cameraPosition;
	vec4 mv = viewMatrix * vec4( p, 1.0 );
	gl_Position = projectionMatrix * mv;
	float dist = max( 0.5, - mv.z );
	gl_PointSize = clamp( ( 0.05 + aRnd * 0.05 ) / ( dist * uPix ), 2.0, 9.0 );
	vec3 q = abs( p - cameraPosition ) / ( uBox * 0.5 );
	float glint = pow( max( 0.0, sin( uTime * ( 0.9 + aRnd * 1.6 ) + aRnd * 190.0 ) ), 14.0 );
	vA = glint * uDust * ( 1.0 - smoothstep( 0.7, 1.0, max( q.x, max( q.y, q.z ) ) ) ) * smoothstep( 0.8, 2.5, dist );
	if ( vA <= 0.003 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}`;
const DUST_FS = /* glsl */`
precision highp float;
uniform vec3 uSunCol;
varying float vA;
void main() {
	vec2 c = abs( gl_PointCoord - 0.5 );
	float star = max( 1.0 - ( c.x * 9.0 + c.y * 2.2 ), 1.0 - ( c.y * 9.0 + c.x * 2.2 ) );
	gl_FragColor = vec4( uSunCol * 0.42, clamp( star, 0.0, 1.0 ) * vA );
}`;

function cloud(count, box, vs, fs, extra, order, blending) {
  const seed = new Float32Array(count * 3), size = new Float32Array(count), rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    seed[i * 3] = Math.random(); seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = Math.random();
    size[i] = 0.5 + Math.pow(Math.random(), 2.2) * 1.5; rnd[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(seed, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 1));
  const uniforms = { ...G, uBox: { value: new THREE.Vector3(box[0], box[1], box[2]) }, ...extra };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: blending || THREE.NormalBlending });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.renderOrder = order; pts.visible = false;
  return pts;
}

const _c = new THREE.Color();
// A part for the world: fx(ctx) → { name, update }.
export function fx(ctx) {
  const lite = !!ctx.lite;
  const spray = createSpray(lite, ctx.groundAt);
  const flakes = cloud(lite ? 3200 : 9000, [56, 36, 56], FLAKE_VS, FLAKE_FS, { uSnow: { value: 0 }, uWind: { value: new THREE.Vector3(0.9, 0, 0.35) }, uFlake: { value: new THREE.Color() } }, 20);
  const dust = cloud(lite ? 500 : 1300, [40, 24, 40], DUST_VS, DUST_FS, { uDust: { value: 0 } }, 21, THREE.AdditiveBlending);
  ctx.scene.add(spray.points, flakes, dust);
  const FU = flakes.material.uniforms, DU = dust.material.uniforms;
  // &spray=0.8 in the address pretends the skier is that far on edge, so a still picture can show a turn
  const pretend = typeof location === "undefined" ? NaN : parseFloat(new URLSearchParams(location.search).get("spray"));
  const part = {
    name: "fx", stats: null,
    update(S, E, camera, time, dt) {
      spray.update(pretend === pretend && S.skier ? { skier: { ...S.skier, lean: pretend } } : S, E, dt);
      FU.uSnow.value = E.snow; flakes.visible = E.snow > 0.004;
      // a flake is lit by the whole sky, and a little by the sun when there is one
      FU.uFlake.value.copy(E.zen).lerp(E.hor, 0.6).multiplyScalar(E.skyI * E.amb * 1.5).add(_c.copy(E.sunCol).multiplyScalar(E.sunI * 0.12));
      DU.uDust.value = E.dust * E.sunAmt; dust.visible = DU.uDust.value > 0.01;
      part.stats = { spray: spray.count() };
    }
  };
  return part;
}
