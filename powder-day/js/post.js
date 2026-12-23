// From the lit scene to the screen. The scene is drawn in real light values, far brighter than a screen can show,
// so glints and lamps can bloom before everything is rolled off gently into the picture you see.
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

const JOIN = /* glsl */`
uniform sampler2D tScene; uniform sampler2D tCloud; uniform float uCloudOn;
varying vec2 vUv;
void main() {
	vec3 c = texture2D( tScene, vUv ).rgb;
	if ( uCloudOn > 0.5 ) { vec4 k = texture2D( tCloud, vUv ); c = c * k.a + k.rgb; }
	gl_FragColor = vec4( min( c, vec3( 48.0 ) ), 1.0 );
}`;

const FINAL = /* glsl */`
#include <tonemapping_pars_fragment>
uniform sampler2D tDiffuse; uniform float uCon; uniform float uSat; uniform float uVig; uniform float uGrain; uniform float uTime; uniform float uAspect; uniform int uTM; uniform float uVeil; uniform vec3 uVeilCol;
varying vec2 vUv;
float h12( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
void main() {
	vec3 x = max( texture2D( tDiffuse, vUv ).rgb, 0.0 );
	x = mix( x, uVeilCol, uVeil );   // cloud drawn across the lens between one shot and the next
	vec3 c = uTM == 1 ? ACESFilmicToneMapping( x ) : uTM == 2 ? NeutralToneMapping( x ) : AgXToneMapping( x );
	c = pow( c, vec3( uCon ) );
	c = max( mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, uSat ), 0.0 );
	vec2 q = ( vUv - 0.5 ) * vec2( min( uAspect, 1.6 ), 1.0 );
	c *= 1.0 - uVig * smoothstep( 0.25, 1.0, dot( q, q ) * 1.6 );
	gl_FragColor = linearToOutputTexel( vec4( c, 1.0 ) );
	gl_FragColor.rgb += ( h12( gl_FragCoord.xy + fract( uTime * 7.31 ) * 97.0 ) - 0.5 ) * uGrain;
}`;

export function createPost(renderer, opts = {}) {
  const lite = !!opts.lite;
  const HDR = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false };
  // Thin twigs need smoothed edges on a phone as much as anywhere, or the forest sparkles. ?aa=0 turns it off.
  const asked = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("aa");
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { ...HDR, depthBuffer: true, samples: asked === null ? 4 : Math.max(0, Math.min(4, parseInt(asked, 10) || 0)) });
  rtScene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const rtJoin = new THREE.WebGLRenderTarget(4, 4, HDR);
  const quad = new FullScreenQuad();
  const mat = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
  const join = mat(JOIN, { tScene: { value: rtScene.texture }, tCloud: { value: null }, uCloudOn: { value: 0 } });
  const final = mat(FINAL, { tDiffuse: { value: rtJoin.texture }, toneMappingExposure: { value: 1 }, uCon: { value: 1.1 }, uSat: { value: 1.1 }, uVig: { value: 0.22 }, uGrain: { value: 0.022 }, uTime: { value: 0 }, uAspect: { value: 1 }, uTM: { value: 2 }, uVeil: { value: 0 }, uVeilCol: { value: new THREE.Color(0.8, 0.85, 0.92) } });
  const bloom = lite ? null : new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 2.4);
  let W = 4, H = 4, proven = false;

  function resize(w, h) {
    W = Math.max(2, Math.round(w)); H = Math.max(2, Math.round(h));
    rtScene.setSize(W, H); rtJoin.setSize(W, H);
    if (bloom) bloom.setSize(W, H);
    final.uniforms.uAspect.value = W / H;
  }
  // clouds(rtScene) may draw a cloud layer and return its picture, or nothing
  function render(scene, camera, E, clouds) {
    renderer.setRenderTarget(rtScene);
    if (!proven) {
      // a device that cannot smooth this kind of picture gets the plain one instead of a black screen
      proven = true; const gl = renderer.getContext();
      if (rtScene.samples > 0 && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { rtScene.samples = 0; rtScene.dispose(); renderer.setRenderTarget(rtScene); }
    }
    renderer.render(scene, camera);
    const c = clouds ? clouds(rtScene, W, H) : null;
    join.uniforms.tCloud.value = c; join.uniforms.uCloudOn.value = c ? 1 : 0;
    quad.material = join; renderer.setRenderTarget(rtJoin); quad.render(renderer);
    if (bloom) bloom.render(renderer, null, rtJoin, 0, false);
    final.uniforms.toneMappingExposure.value = E.exposure; final.uniforms.uTime.value = E.time || 0;
    quad.material = final; renderer.setRenderTarget(null); quad.render(renderer);
  }
  return { resize, render, rtScene, bloom, final };
}
