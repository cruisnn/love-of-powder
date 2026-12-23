// The mountain itself: the renderer, the light, the snow and everything that stands on it.
// It knows nothing about the game. Tell it where to stand and what hour it is, and it draws that frame.
import * as THREE from "three";
import { lerp } from "./land.js";
import { G, createAtmos } from "./atmos.js";
import { groundAt, groundNormal, buildTerrain, bakeHorizon } from "./terrain.js";
import { createFar } from "./far.js";
import { createSnow } from "./snow.js";
import { createPost } from "./post.js";

const on = (x, z, h = 0) => groundAt(x, z) + h;

export function createWorld(canvas, opts = {}) {
  const lite = !!opts.lite;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.keep });
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.25, 26000);
  const atmos = createAtmos(renderer, scene, camera, { lite });
  const post = createPost(renderer, { lite });
  const snow = createSnow();
  bakeHorizon();
  const terrain = buildTerrain(snow.material, { lite });
  const far = createFar({ lite, renderer });
  scene.add(terrain.group, far.group);

  // things that join the scene as they arrive: each may have update(S, E, camera, time, dt) and resize(w, h)
  const parts = [far];
  const loading = [];
  const ctx = { THREE, scene, camera, renderer, atmos, snow, post, far, lite, on, groundAt, groundNormal };
  let done = 0;
  for (const make of opts.parts || []) {
    const p = make(ctx);
    if (!p) continue;
    parts.push(p);
    if (p.ready) loading.push(p.ready.then(() => { done++; if (opts.onLoad) opts.onLoad(done / loading.length); }));
  }
  const ready = Promise.all(loading).then(() => undefined, (e) => { console.error("asset failed: " + (e && e.message || e)); });
  let clouds = null;
  for (const p of parts) if (p.clouds) clouds = p.clouds;
  const part = (name) => parts.find((p) => p.name === name);

  let aspect = 1, pixH = 800, fovNow = 58, last = 0;
  const NONE = {};

  // view: { pos: [x, y, z], yaw, pitch } or { pos, look: [x, y, z] }, plus roll, fov, hour, veil (0..1) and free.
  // A yaw of 0 looks straight down the fall line. Unless free, the camera is kept above the snow.
  function frame(view, time, S = NONE) {
    const p = view.pos;
    let fov = view.fov || 58;
    if (aspect < 1) fov = Math.min(88, fov * lerp(1.42, 1, aspect));
    camera.position.set(p[0], view.free ? p[1] : Math.max(p[1], on(p[0], p[2], 0.9)), p[2]);
    camera.up.set(0, 1, 0);
    if (view.look) camera.lookAt(view.look[0], view.look[1], view.look[2]);
    else {
      const cp = Math.cos(view.pitch || 0);
      camera.lookAt(camera.position.x + Math.sin(view.yaw) * cp, camera.position.y + Math.sin(view.pitch || 0), camera.position.z + Math.cos(view.yaw) * cp);
    }
    if (view.roll) camera.rotateZ(view.roll);
    if (Math.abs(fov - fovNow) > 0.01) { fovNow = fov; camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    G.uPix.value = 2 * Math.tan(fov * Math.PI / 360) / pixH;

    const E = atmos.apply(view.hour, time, groundAt);
    atmos.light();
    const dt = last ? Math.min(0.1, Math.max(0, time - last)) : 0; last = time;
    for (const q of parts) if (q.update) q.update(S, E, camera, time, dt);
    snow.line.flush();

    const u = post.final.uniforms;
    u.uVeil.value = view.veil || 0;
    if (view.veil) u.uVeilCol.value.copy(E.fog).lerp(E.hor, 0.35);
    renderer.info.reset();
    post.render(scene, camera, E, clouds);
    return E;
  }

  function resize(w, h, dpr) {
    aspect = w / h; pixH = h * dpr;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    post.resize(w * dpr, h * dpr);
    camera.aspect = aspect; camera.updateProjectionMatrix();
    for (const p of parts) if (p.resize) p.resize(w * dpr, h * dpr);
  }
  return { frame, resize, renderer, ready, scene, camera, atmos, snow, parts, part, post, lite, groundAt, groundNormal };
}
