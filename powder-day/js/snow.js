// Snow and rock: one surface for the whole mountain, near and far.
// The mesh carries the big shapes. This adds what the mesh is too coarse for: wind ridges, soft lumps, grain,
// the glitter of single crystals, rock breaking through where it is too steep to hold snow, and the two ski tracks.
import * as THREE from "three";
import { hook } from "./atmos.js";

const TRACK_N = 2048, TRACK_Z0 = 40, TRACK_Z1 = 1420;

const PARS = /* glsl */`
uniform sampler2D uTrack; uniform vec2 uTrackZ; uniform float uReveal; uniform float uTrackAmt; uniform float uBoard;
vec3 lopFacetA; vec3 lopFacetB; float lopDotA; float lopDotB; float lopFacetMix; float lopGlintAmt; float lopAO; float lopSnow;
float lopH1( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec3 lopH3( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }
// smooth noise that also reports its slope: x is the value, yz the slope
vec3 lopNoise( vec2 x ) {
	vec2 i = floor( x ), f = fract( x );
	vec2 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ), du = 30.0 * f * f * ( f * ( f - 2.0 ) + 1.0 );
	float a = lopH1( i ), b = lopH1( i + vec2( 1.0, 0.0 ) ), c = lopH1( i + vec2( 0.0, 1.0 ) ), d = lopH1( i + vec2( 1.0, 1.0 ) ), k = a - b - c + d;
	return vec3( a + ( b - a ) * u.x + ( c - a ) * u.y + k * u.x * u.y, du * vec2( b - a + k * u.y, c - a + k * u.x ) );
}
// the same in three dimensions, for rock: x is the value, yzw the slope
float lopH13( vec3 p ) { p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
vec4 lopNoise3( vec3 x ) {
	vec3 i = floor( x ), f = fract( x );
	vec3 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ), du = 30.0 * f * f * ( f * ( f - 2.0 ) + 1.0 );
	float a = lopH13( i ), b = lopH13( i + vec3( 1.0, 0.0, 0.0 ) ), c = lopH13( i + vec3( 0.0, 1.0, 0.0 ) ), d = lopH13( i + vec3( 1.0, 1.0, 0.0 ) );
	float e = lopH13( i + vec3( 0.0, 0.0, 1.0 ) ), f1 = lopH13( i + vec3( 1.0, 0.0, 1.0 ) ), g = lopH13( i + vec3( 0.0, 1.0, 1.0 ) ), h = lopH13( i + vec3( 1.0 ) );
	float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f1, k7 = - a + b + c - d + e - f1 - g + h;
	return vec4( a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
		du * vec3( k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y ) );
}
// a crystal flashes when it happens to mirror the light straight at you
float lopGlint( vec3 l, vec3 v ) {
	vec3 h = normalize( l + v );
	return mix( smoothstep( 0.9955, 0.9995, dot( lopFacetA, h ) ) * lopDotA, smoothstep( 0.9955, 0.9995, dot( lopFacetB, h ) ) * lopDotB, lopFacetMix ) * lopGlintAmt;
}
`;

const SURFACE = /* glsl */`
{
	vec3 wp = lopWorld();
	mat3 toView = mat3( viewMatrix );
	vec3 Ng = normalize( normal * toView );
	vec3 toEye = cameraPosition - wp; float dist = length( toEye ); toEye /= dist;
	float fp = uPix * dist / max( dot( toEye, Ng ), 0.1 );   // metres of ground under one pixel
	float near = step( 0.25, vColor.b );                       // 1 on the mountain you ski, 0 on the far ranges
	float groom = near * clamp( ( 1.0 - vColor.b ) * 2.0, 0.0, 1.0 );   // 1 where the piste machine has been, 0.5 where boots and ploughs have packed it
	float ironed = min( 1.0, groom * 2.0 ), comb = clamp( groom * 2.0 - 1.0, 0.0, 1.0 );
	vec2 g = vec2( 0.0 );                                      // extra slope from things smaller than the mesh
	float rough = 0.0;

	// --- rock where it is too steep to hold snow ---
	// The mesh is smooth, so the crags are a field of lumps laid over it in thin beds, and snow lies wherever that finer ground
	// is flat enough to hold it. Ledges stay white, the edge of the rock is ragged at every size, and the stone is lit by its own corners.
	vec3 nA = lopNoise( wp.xz * mix( 0.0031, 0.021, near ) ), nB = lopNoise( wp.xz * mix( 0.011, 0.31, near ) + 17.3 );
	float pitch = 1.0 - Ng.y, rock = 0.0, proud = 0.5, hold = 1.0, holdAt = mix( 0.15, 0.67, vColor.r );
	vec3 rockCol = vec3( 0.1 ), Nr = Ng, drape = vec3( 0.0 );
	if ( pitch > 0.07 && vColor.r > 0.0 ) {
		const vec3 BEDS = vec3( 1.0, 1.5, 1.0 );
		vec3 dh = vec3( 0.0 ); float h = 0.0, amp = 1.0, a = 8.0, f = 0.024;
		for ( int k = 0; k < 5; k ++ ) {
			float keep = 1.0 - smoothstep( 0.22, 0.5, fp * f );
			if ( keep <= 0.0 ) break;
			vec4 n = lopNoise3( wp * BEDS * f + float( k ) * 19.1 );
			vec3 d = n.yzw * BEDS * ( a * f * keep );
			h += ( n.x - 0.5 ) * amp * keep; dh += d; if ( k < 2 ) drape += d;
			amp *= 0.5; a *= 0.52; f *= 2.13;
		}
		Nr = normalize( Ng - ( dh - Ng * dot( dh, Ng ) ) );
		drape -= Ng * dot( drape, Ng );
		proud = clamp( 0.5 + h * 1.1, 0.0, 1.0 );
		hold = Nr.y - ( proud - 0.5 ) * 0.1;
		// warm grey volcanic stone, paler where it stands proud, with a little frost wherever it nearly holds snow
		float bed = lopNoise( vec2( wp.y * 0.55 + h * 4.0, dot( wp.xz, vec2( 0.03, 0.021 ) ) ) ).x;
		rockCol = mix( vec3( 0.062, 0.06, 0.064 ), vec3( 0.2, 0.185, 0.172 ), proud * ( 0.55 + 0.45 * bed ) );
		rockCol = mix( rockCol, vec3( 0.62, 0.65, 0.7 ), 0.3 * smoothstep( holdAt - 0.16, holdAt, hold ) );
	}
	float edge = max( fwidth( hold ) * 0.8, 0.006 );
	rock = 1.0 - smoothstep( holdAt - edge, holdAt + edge, hold );	// forest on the far hills, below the height where trees give up
	if ( near < 0.5 ) {
		float wood = smoothstep( 0.42, 0.6, nA.x * 0.6 + nB.x * 0.4 + 0.12 ) * ( 1.0 - smoothstep( 150.0, 330.0, wp.y + ( nA.x - 0.5 ) * 160.0 ) ) * ( 1.0 - smoothstep( 0.1, 0.3, 1.0 - Ng.y ) );
		float speck = lopNoise( wp.xz * 0.045 ).x;
		rock = max( rock, wood * ( 0.5 + 0.45 * speck ) );
		rockCol = mix( rockCol, vec3( 0.03, 0.045, 0.05 ), wood );
	}

	// --- snow detail, each scale fading out before it can shimmer ---
	if ( near > 0.5 ) {
		float w0 = 1.0 - smoothstep( 2.0, 6.0, fp ), w1 = 1.0 - smoothstep( 0.5, 1.7, fp ), w2 = 1.0 - smoothstep( 0.07, 0.22, fp ), w3 = 1.0 - smoothstep( 0.008, 0.026, fp );
		if ( w0 > 0.0 ) {   // drifts the wind has laid across the slope, ten or twenty metres apart
			vec2 a = vec2( 0.085, 0.02 ), b = vec2( -0.012, 0.047 );
			vec3 n = lopNoise( vec2( dot( wp.xz, a ), dot( wp.xz, b ) ) + 3.1 );
			g += ( a * n.y + b * n.z ) * ( 0.75 * w0 );
		}
		if ( w1 > 0.0 ) {   // wind ridges, a couple of metres across and several long
			vec2 a = vec2( 0.4, 0.13 ), b = vec2( -0.05, 0.15 );
			vec3 n = lopNoise( vec2( dot( wp.xz, a ), dot( wp.xz, b ) ) );
			g += ( a * n.y + b * n.z ) * ( 0.26 * w1 );
		}
		if ( w2 > 0.0 ) { vec3 n = lopNoise( wp.xz * 2.9 + 5.0 ); g += n.yz * ( 0.036 * w2 ); rough += ( n.x - 0.5 ) * 0.16 * w2; }
		if ( w3 > 0.0 ) { vec3 n = lopNoise( wp.xz * 26.0 ); g += n.yz * ( 0.03 * w3 ); }
		if ( groom > 0.0 ) {
			// groomed snow: the wind's work ironed flat, then combed into corduroy straight down the hill
			g *= 1.0 - 0.82 * ironed; rough *= 1.0 - 0.6 * ironed;
			float wc = 1.0 - smoothstep( 0.014, 0.055, fp );
			if ( wc > 0.0 ) g.x += cos( wp.x * 64.0 ) * ( 0.21 * wc * comb );
			// each pass of the machine leans its comb a little differently, which is why a piste shows stripes in low sun
			float wl = 1.0 - smoothstep( 1.0, 3.2, fp );
			if ( wl > 0.0 ) {
				float lane = wp.x / 4.6, lf = fract( lane );
				float tone = lopH1( vec2( floor( lane ), 7.0 ) ) - 0.5;
				g.x += ( tone * 0.09 + ( smoothstep( 0.05, 0.0, lf ) - smoothstep( 0.95, 1.0, lf ) ) * 0.12 ) * wl * comb;
				rough += tone * 0.07 * wl * comb;
			}
		}
	}

	// stone has no drifts on it: it has corners
	// and snow lying on a crag takes the shape of what is under it
	g = g * ( 1.0 - rock ) + drape.xz * 0.45;

	// --- two ski tracks: never touching, never crossing ---
	float cut = 0.0, churn = 0.0;
	if ( near > 0.5 && uTrackAmt > 0.0 && wp.z > uTrackZ.x && wp.z < uReveal ) {
		float f = clamp( ( wp.z - uTrackZ.x ) * uTrackZ.y, 0.0, 1.0 ) * float( ${TRACK_N - 1} );
		int i = int( f );
		vec4 t = mix( texelFetch( uTrack, ivec2( i, 0 ), 0 ), texelFetch( uTrack, ivec2( min( i + 1, ${TRACK_N - 1} ), 0 ), 0 ), f - float( i ) );
		float inv = inversesqrt( 1.0 + t.y * t.y ), d = ( wp.x - t.x ) * inv;
		if ( abs( d ) < 4.0 ) {
			float turn = abs( t.z ), start = t.a * ( 1.0 - 0.78 * groom ) * smoothstep( uReveal, uReveal - 1.5, wp.z );
			// two skis leave two grooves, a board leaves one wider band
			float gap = ( 0.34 + 0.3 * turn ) * ( 1.0 - uBoard ), hw = 0.5 * mix( 0.12 + 0.3 * pow( turn, 1.2 ), 0.27 + 0.22 * turn, uBoard );
			float e = abs( abs( d ) - gap * 0.5 ), q = e / hw, soft = max( fp * 0.7, 0.012 );
			cut = ( 1.0 - smoothstep( hw - soft, hw + soft, e ) ) * min( 1.0, hw / soft ) * start * uTrackAmt;
			// the groove and the little wall of snow pushed up beside it
			float depth = ( 0.03 + 0.1 * turn ) * start * uTrackAmt * ( 1.0 - smoothstep( hw * 0.5, hw * 2.5, fp ) );
			float dq = q < 1.0 ? 6.0 * q * ( 1.0 - q ) : ( q < 2.0 ? 0.9 * cos( 3.14159 * ( q - 1.0 ) ) * ( 2.0 - q ) : 0.0 );
			float along = dq * depth / hw * sign( abs( d ) - gap * 0.5 ) * sign( d );
			g += vec2( 1.0, - t.y ) * ( inv * along );
			// snow thrown to the outside of each turn
			float outside = d * sign( t.z );
			churn = smoothstep( 0.0, 0.5, outside ) * ( 1.0 - smoothstep( 0.8, 0.8 + 2.4 * turn, outside ) ) * turn * start * uTrackAmt;
			vec3 n = lopNoise( wp.xz * 7.0 ); g += n.yz * ( 0.1 * churn * ( 1.0 - smoothstep( 0.05, 0.3, fp ) ) );
		}
	}

	// --- other people's tracks where the snow is packed: in pairs, on three bearings, each wandering a little and none of them endless ---
	float trodden = ironed - comb, rut = 0.0;
	if ( trodden > 0.0 ) {
		float wt = ( 1.0 - smoothstep( 0.035, 0.16, fp ) ) * trodden;
		if ( wt > 0.0 ) {
			for ( int k = 0; k < 3; k ++ ) {
				float ang = 0.3 + float( k ) * 1.21;
				vec2 dir = vec2( cos( ang ), sin( ang ) ), across = vec2( - dir.y, dir.x );
				float u = dot( wp.xz, dir ), v = dot( wp.xz, across ) + 4.0 * lopNoise( vec2( u * 0.045, float( k ) * 7.3 ) ).x + 0.7 * lopNoise( vec2( u * 0.33, float( k ) * 5.1 + 2.0 ) ).x;
				float lane = floor( v / 1.9 ), l = v - lane * 1.9;
				float h = lopH1( vec2( lane, float( k ) * 3.1 + 1.0 ) );
				float there = step( 0.5, h ) * smoothstep( 0.5, 0.62, lopNoise( vec2( u * 0.035 + h * 40.0, lane * 0.7 ) ).x ) * wt;
				if ( there > 0.0 ) {
					float dd = l - ( 0.6 + 0.7 * fract( h * 7.0 ) ), e = abs( abs( dd ) - 0.17 ), hw = 0.05, q = e / hw, soft = max( fp * 0.7, 0.01 );
					rut = max( rut, ( 1.0 - smoothstep( hw - soft, hw + soft, e ) ) * min( 1.0, hw / soft ) * there );
					float dq = q < 1.0 ? 6.0 * q * ( 1.0 - q ) : 0.0;
					g += across * ( dq * 0.2 * sign( abs( dd ) - 0.17 ) * sign( dd ) * there * ( 1.0 - smoothstep( hw * 0.5, hw * 2.5, fp ) ) );
				}
			}
		}
	}

	vec3 Nw = normalize( Ng / max( Ng.y, 0.25 ) - vec3( g.x, 0.0, g.y ) );
	lopSnow = 1.0 - rock;
	// packed snow is a shade greyer, and scuffed where people have walked
	float trod = trodden * ( 0.045 + 0.05 * nB.x );
	vec3 snowCol = vec3( 0.9, 0.925, 0.955 ) * ( 1.0 - 0.14 * cut ) * ( 1.0 - 0.07 * churn ) * ( 1.0 - trod ) * ( 1.0 - 0.1 * rut );
	diffuseColor.rgb = mix( snowCol, rockCol, rock );
	roughnessFactor = mix( clamp( 0.56 + rough + 0.2 * churn, 0.3, 1.0 ), 0.92, rock );
	normal = normalize( toView * normalize( mix( Nw, Nr, rock ) ) );
	lopAO = vColor.g * mix( 1.0, 0.55 + 0.45 * proud, rock ) * ( 1.0 - 0.24 * cut ) * ( 1.0 - 0.14 * rut ) * ( 1.0 - 0.5 * near * lopFloor( wp ).r );

	// --- crystals: one facet per speck of snow about a pixel and a half across, wherever you stand ---
	float cell = max( uPix * dist * 1.6, 0.003 ), lvl = log2( cell ), l0 = floor( lvl ), s0 = exp2( l0 );
	vec3 qa = wp / s0, qb = wp / ( s0 * 2.0 );
	lopFacetMix = lvl - l0;
	lopFacetA = normalize( normal + toView * ( lopH3( floor( qa ) ) * 2.0 - 1.0 ) * 0.72 );
	lopFacetB = normalize( normal + toView * ( lopH3( floor( qb ) + 31.7 ) * 2.0 - 1.0 ) * 0.72 );
	lopDotA = smoothstep( 0.5, 0.22, length( fract( qa ) - 0.5 ) ); lopDotB = smoothstep( 0.5, 0.22, length( fract( qb ) - 0.5 ) );
	lopGlintAmt = lopSnow * 4.5 * ( 1.0 - smoothstep( 60.0, 240.0, dist ) ) * near * smoothstep( 0.03, 0.14, dot( toEye, Ng ) );
}
`;

export function createSnow() {
  // the skier's line as a strip of numbers the snow can read, one set per step down the hill:
  // where the line runs, which way it is heading, how hard the turn is, and whether the skis were on the snow at all
  const data = new Float32Array(TRACK_N * 4);
  const track = new THREE.DataTexture(data, TRACK_N, 1, THREE.RGBAFormat, THREE.FloatType);
  track.minFilter = track.magFilter = THREE.NearestFilter; track.needsUpdate = true;
  const U = { uTrack: { value: track }, uTrackZ: { value: new THREE.Vector2(TRACK_Z0, 1 / (TRACK_Z1 - TRACK_Z0)) }, uReveal: { value: TRACK_Z0 }, uTrackAmt: { value: 1 }, uBoard: { value: 0 } };
  // the game draws the line as the skier makes it
  const SCALE = (TRACK_N - 1) / (TRACK_Z1 - TRACK_Z0);
  let dirty = false, lf = -1, lx = 0, ls = 0, lt = 0, la = 0;
  const set = (i, x, s, t, a) => { data[i * 4] = x; data[i * 4 + 1] = s; data[i * 4 + 2] = t; data[i * 4 + 3] = a; };
  const line = {
    z0: TRACK_Z0, z1: TRACK_Z1,
    clear() { for (let i = 0; i < TRACK_N; i++) data[i * 4 + 3] = 0; lf = -1; dirty = true; U.uReveal.value = TRACK_Z0; },
    // x: where the skier is, slope: sideways metres per metre downhill, turn: -1..1, a: 1 on the snow, 0 in the air
    put(z, x, slope, turn, a) {
      const f = (z - TRACK_Z0) * SCALE;
      if (f < 0 || f > TRACK_N - 1) return;
      if (lf < 0 || f < lf) { const i = Math.floor(f); set(i, x, slope, turn, 0); if (i + 1 < TRACK_N) set(i + 1, x, slope, turn, 0); lf = f; lx = x; ls = slope; lt = turn; la = 0; dirty = true; return; }
      for (let i = Math.floor(lf) + 1; i <= f; i++) {
        const k = (i - lf) / (f - lf);
        set(i, lx + (x - lx) * k, ls + (slope - ls) * k, lt + (turn - lt) * k, la + (a - la) * k); dirty = true;
      }
      lf = f; lx = x; ls = slope; lt = turn; la = a;
      U.uReveal.value = z;
    },
    flush() { if (dirty) { track.needsUpdate = true; dirty = false; } }
  };
  const material = hook(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, vertexColors: true }), {
    key: "snow", uniforms: U,
    defines: { LOP_AFTER_DIRECT: "reflectedLight.directSpecular += directLight.color * lopGlint( directLight.direction, geometryViewDir );" },
    patch(sh) {
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <clipping_planes_pars_fragment>", "#include <clipping_planes_pars_fragment>\n" + PARS)
        .replace("#include <color_fragment>", "")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + SURFACE)
        .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= lopAO * mix( vec3( 1.0 ), uShade, lopSnow );\n\treflectedLight.indirectSpecular *= lopAO;");
    }
  });
  return { material, U, line };
}
