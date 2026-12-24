// How a skier moves on this mountain. Pure maths: hand it the height of the snow and it can ski a whole run in Node.
// Facing downhill (+z), +x is the rider's left. steer runs from -1 to 1, and 1 turns towards +x.
// Four things to do with your hands: steer, tuck, brake and pop. A turn held on its edge gives its speed back when you let it go.
// On the slopestyle course the same four do the tricks: steer spins you in the air and turns you sideways on steel, and pop held in the air is a grab.
import { clamp, lerp, smooth } from "./land.js";
import { RUNS, GATE_Z, finishZ, bounds, groomed } from "./course.js";
import { inPark, steelAt, steelTop, jumpAt, landedAt, zoneAt } from "./park.js";

const GRAV = 9.81;
const BODY = 0.45;        // metres from the middle of the skier to where they touch a tree
const SWING = 0.86;       // how far off the hill's own line a full turn takes you, in radians
const TURN = 4.8, RATE = 3.0;   // how hard the skis come round to where you point them, and the fastest they can
const DRAG = 0.0050, TUCK = 0.0036;   // the air on a skier standing tall, and folded up small
const SPRING = 2.1;       // metres a second a full carve gives back when the edge lets go
const POP = 2.7;          // metres a second upward from a pop off flat snow
const SKI = 0.85;         // half a ski: the snow is read over the length of the skis, so ripples do not launch you
const CELL = 8;
const SPIN = 7.6;         // radians a second: the fastest a spin goes round, a little over a turn a second
const _w = { over: 0, back: 0 }, _zn = { v: 0, help: false };

export function createSkier({ groundAt, emit = () => {} }) {
  // a: heading, v: speed along the snow, vh and vy: speed across the ground and upward while in the air
  const k = {
    run: "groomed", x: 0, y: 0, z: 0, a: 0, v: 0, vh: 0, vy: 0, lean: 0, slope: 0, deep: 0,
    air: false, airT: 0, high: 0, slide: false, stun: 0, t: 0, top: 0, jumps: 0, y0: 0, done: false, stopped: false,
    tuck: false, load: 0, give: 0,     // folded up, the spring stored in the edge (signed like lean), and how hard it is giving back right now (0 to 1)
    // on the course. spin: how far round you have turned since you last rode straight (+ to your left). twist: what is left of it to shake out after landing.
    // sw: riding switch (tails first). grab: a hand is on the ski or the board. check: the course is scrubbing your speed for the next feature
    spin: 0, twist: 0, sw: false, grab: false, check: false
  };
  let cells = new Map(), wallCool = 0, carry = 0, popT = 0;
  let rail = null, slid = null, slidFrom = 0, slidSide = 0, trick = false, from = null, sw0 = false, spinV = 0, grabT = 0;

  // the snow, read over the length of the skis, or the steel you are on
  function H(x, z, sx, sz) {
    if (rail) { const t = steelTop(rail, z); if (t >= 0) return groundAt(x, z) + t; }
    return (groundAt(x - sx * SKI, z - sz * SKI) + groundAt(x, z) + groundAt(x + sx * SKI, z + sz * SKI)) / 3;
  }
  // which box or rail has you: you ride on from its snow ramp, or come down on top of it
  function hold() {
    const j = steelAt(k.x, k.z), u = j ? Math.abs(k.x - j.x) : 0;
    const now = j && (rail === j || u < j.hw + 0.3 || (!k.air && k.z < j.z + 1.5)) ? j : null;
    if (now && now !== slid && !k.air) { slid = now; slidFrom = k.z; slidSide = 0; }
    rail = now;
  }
  // you have left the steel: say what you did on it
  function letGo() {
    if (!slid) return;
    const part = clamp((k.z - slidFrom) / slid.len, 0, 1);
    if (part > 0.2) emit("trick", { kind: "slide", section: slid.section, size: slid.size, part, side: slidSide > 1, sw: k.sw });
    slid = null;
  }
  // off the snow: on the course, what you do in the air now counts
  function takeOff() {
    rail = null; letGo();
    trick = inPark(k.x, k.z); from = trick ? jumpAt(k.x, k.z) : null; sw0 = k.sw; spinV = 0; grabT = 0;
  }
  const lead = (z) => { const off = RUNS[k.run].off; return Math.atan((off(z + 3) - off(z - 3)) / 6); };

  function obstacles(list) {
    cells = new Map();
    for (const o of list) {
      const key = (Math.floor(o.x / CELL) + 512) * 1024 + Math.floor(o.z / CELL) + 512;
      let c = cells.get(key); if (!c) cells.set(key, c = []);
      c.push(o);
    }
  }

  function begin(run, at) {
    const s = at || RUNS[run].start;
    Object.assign(k, { run, x: s.x, z: s.z, a: s.a, v: at && at.v !== undefined ? at.v : 2.5, vh: 0, vy: 0, lean: 0, air: false, airT: 0, high: 0, slide: false, stun: 0, t: 0, top: 0, jumps: 0, done: false, stopped: false, tuck: false, load: 0, give: 0, spin: 0, twist: 0, sw: false, grab: false, check: false });
    rail = null; slid = null; trick = false; from = null; spinV = 0; grabT = 0;
    const sx = Math.sin(k.a), sz = Math.cos(k.a);
    k.y = H(k.x, k.z, sx, sz); k.y0 = k.y; wallCool = 0; carry = 0; popT = 0;
    // already moving when you are set down: moving with the slope, not launched off it
    k.slope = (H(k.x + sx * 0.7, k.z + sz * 0.7, sx, sz) - k.y) / 0.7;
    k.vy = k.v * k.slope / Math.sqrt(1 + k.slope * k.slope);
  }

  function trees() {
    const cx = Math.floor(k.x / CELL) + 512, cz = Math.floor(k.z / CELL) + 512;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const c = cells.get((cx + i) * 1024 + cz + j);
      if (!c) continue;
      for (const o of c) {
        const dx = k.x - o.x, dz = k.z - o.z, rr = o.r + BODY, d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 0.001, nx = dx / d, nz = dz / d, sx = Math.sin(k.a), sz = Math.cos(k.a);
        k.x = o.x + nx * rr; k.z = o.z + nz * rr;
        const into = -(sx * nx + sz * nz) * k.v;
        if (into > 3.5 && k.stun <= 0) {
          // straight into it: you stop, shake the snow off and set off again round the side you were nearest
          k.v *= 0.18; k.stun = 0.9; k.a += (sx * nz - sz * nx > 0 ? 1 : -1) * 0.55;
          emit("bump", { kind: o.kind || "tree" });
        } else if (into > 0) k.v = Math.max(0, k.v - into * 0.5);
      }
    }
  }

  function sub(dt, steer, brake, tuck, grab) {
    if (k.stopped) return;
    if (!k.done) k.t += dt;
    if (wallCool > 0) wallCool -= dt;
    if (popT > 0) popT -= dt;
    if (k.stun > 0) { k.stun -= dt; steer = 0; tuck = false; popT = 0; grab = false; }
    if (k.done) { steer = 0; brake = true; tuck = false; popT = 0; grab = false; }
    if (brake) tuck = false;
    k.tuck = tuck;
    // you are set down pointing through the gate: the skis are yours once you are through it
    if (k.run === "gate") steer *= smooth(GATE_Z + 1, GATE_Z + 10, k.z);
    const sx = Math.sin(k.a), sz = Math.cos(k.a);

    if (k.air) {
      k.airT += dt;
      k.vh -= DRAG * k.vh * k.vh * dt;                       // the air still pushes back: time off the snow is not free speed
      k.x += sx * k.vh * dt; k.z += sz * k.vh * dt;
      k.y += k.vy * dt - 0.5 * GRAV * dt * dt; k.vy -= GRAV * dt;
      bounds(k.run, k.x, k.z, _w); if (_w.over > 0) k.x += _w.back * _w.over;   // the nets catch you in the air as well
      if (trick) {
        // steer spins you. Let go and you come round to the nearest half turn, the way you were already going
        if (steer) spinV += clamp(steer * SPIN - spinV, -dt * 40, dt * 40);
        else {
          const d = Math.sign(spinV) || Math.sign(k.spin) || 1, h = k.spin * d / Math.PI, n = Math.floor(h + 1e-4);
          spinV = clamp(((n + (h - n > (from ? 0.3 : 0.55) ? 1 : 0)) * d * Math.PI - k.spin) * 9, -SPIN, SPIN);
        }
        k.spin += spinV * dt;
        k.grab = !!grab; if (grab) grabT += dt;
      }
      hold();
      const h = H(k.x, k.z, sx, sz);
      k.high = Math.max(0, k.y - h);
      if (k.y <= h) {
        const s = (H(k.x + sx * 0.7, k.z + sz * 0.7, sx, sz) - h) / 0.7, inv = 1 / Math.sqrt(1 + s * s);
        const thump = (s * k.vh - k.vy) * inv;                 // how hard the snow comes up to meet you
        k.v = Math.max(k.vh * 0.6, (k.vh + k.vy * s) * inv);
        k.y = h; k.air = false; k.high = 0; k.vy = k.v * inv * s; k.slope = s;
        const air = Math.round(k.airT * 10) / 10;
        if (k.airT > 0.35) { k.jumps++; emit("jump", { air }); }
        // packed snow is harder than powder: on the course a flat landing puts you down sooner
        let fell = thump > (trick ? 7.7 : 12.5);
        if (trick) {
          // a hop off the end of a box is forgiven: a real jump has to be landed straight
          const n = Math.round(k.spin / Math.PI), off = k.airT > 0.5 ? Math.abs(k.spin - n * Math.PI) : 0;
          if (off > 1.05) fell = true;                         // more than 60 degrees from straight: nothing to land on
          const rough = !fell && (off > 0.45 || thump > 5.4);
          if (k.airT > 0.35 || n) emit("trick", { kind: "air", section: from ? from.id : "", size: from ? from.size : "", half: n, grab: grabT > 0.25, sw: sw0, at: from ? landedAt(from, k.z) : "", air, clean: !rough && !fell, fell, thump: Math.round(thump * 10) / 10 });
          if (fell) k.sw = false; else if (n % 2) k.sw = !k.sw;   // an odd half turn lands you facing the other way
          k.twist = fell ? 0 : k.spin - n * Math.PI; k.spin = 0;
          if (rough) k.v *= 0.86;
        }
        if (fell) { k.v *= 0.4; k.stun = 1.0; emit("bump", { kind: "fall" }); }
        k.airT = 0; k.grab = false; trick = false; spinV = 0;
      }
    } else {
      const hill = lead(k.z);
      const want = clamp(hill + steer * SWING * (tuck ? 0.6 : 1), -1.35, 1.35);
      hold();
      const rate = rail ? 0 : clamp((want - k.a) * TURN, -RATE, RATE);
      k.a += rate * dt;
      if (rail) {
        // steel draws you onto its line and holds you straight. Steer turns you sideways across it
        const e = Math.min(1, dt * 7);
        k.x += (rail.x - k.x) * e; k.a += (hill - k.a) * e;
        k.spin += (steer * 1.5708 - k.spin) * Math.min(1, dt * 6);
        slidSide = Math.max(slidSide, Math.abs(k.spin));
      } else {
        letGo();
        if (k.spin) k.spin = Math.abs(k.spin) < 0.01 ? 0 : k.spin * (1 - Math.min(1, dt * 8));
      }
      if (k.twist) k.twist = Math.abs(k.twist) < 0.01 ? 0 : k.twist * (1 - Math.min(1, dt * 9));
      k.lean += (clamp(rate / RATE * 0.8 + (k.a - hill) / SWING * 0.42, -1, 1) - k.lean) * Math.min(1, dt * 9);

      const h0 = H(k.x, k.z, sx, sz); k.slide = !!rail; k.y = h0;
      const s = (H(k.x + sx * 0.7, k.z + sz * 0.7, sx, sz) - h0) / 0.7, inv = 1 / Math.sqrt(1 + s * s);
      k.slope = s; k.deep = 1 - groomed(k.x, k.z);
      const grip = k.slide ? 0.02 : lerp(0.034, 0.066, k.deep);
      let acc = -GRAV * s * inv - grip * GRAV * inv - ((tuck ? TUCK : DRAG) + 0.0006 * Math.abs(k.lean) + 0.0011 * k.deep) * k.v * k.v;
      // the carve: an edge held hard bends the ski, and the ski gives that back as speed when you let it go or roll onto the other edge
      const edge = Math.abs(k.lean), with_ = k.lean * k.load >= 0;
      k.give = 0;
      if (k.slide || brake || k.stun > 0) k.load = 0;
      else if (edge > 0.45 && with_ && k.v > 6) k.load = clamp(k.load + Math.sign(k.lean) * dt * 1.5, -1, 1);
      else if (k.load !== 0 && (edge < 0.3 || !with_)) {
        const out = Math.min(Math.abs(k.load), dt * 3.2);
        k.load -= Math.sign(k.load) * out; k.give = 1;
        acc += out / dt * SPRING;
      }
      // the course is built for one speed at each feature. It scrubs what is over (tuck to keep it) and, on a jump's in-run, makes up what is short
      k.check = false;
      if (!k.done && zoneAt(k.x, k.z, _zn).v) {
        const d = k.v - _zn.v;
        if (d > 0 && !tuck) { acc -= Math.min(5, 0.4 + d * 2.5); k.check = d > 0.8; }
        else if (d < -0.4 && _zn.help && !brake && k.stun <= 0) acc += Math.min(2.4, -d * 1.5);
      }
      if (brake) acc -= 7;
      if (k.stun > 0) acc -= 5;
      else if (!brake && k.v < 3.2) acc = Math.max(acc + 1.8, 1.2);   // a push with the poles, and a step up anything that climbs: nothing strands you
      k.v = Math.max(0, k.v + acc * dt);
      if (k.done && k.v < 0.5) { k.v = 0; k.stopped = true; return; }

      const vh = k.v * inv, nx = k.x + sx * vh * dt, nz = k.z + sz * vh * dt, hn = H(nx, nz, sx, sz);
      const follow = (hn - k.y) / dt;                           // how fast you would have to drop to stay on the snow
      const bare = (groundAt(k.x + sx * 0.7, k.z + sz * 0.7) - groundAt(k.x, k.z)) / 0.7;
      if (popT > 0 && k.v > 2.5 && k.stun <= 0) {
        // a pop: you spring off the snow, and off a lip you spring off whatever the lip was already giving you
        popT = 0;
        k.vy = Math.min(follow, vh * (bare + 0.42)) + POP + Math.min(0.9, k.v * 0.03);
        k.air = true; k.airT = 0; k.vh = vh; k.slide = false; k.load = 0; takeOff();
        k.y += k.vy * dt; k.high = Math.max(0, k.y - hn);       // up from where you stood, not from the snow ahead: on a slope that snow is already lower
      } else if (follow < k.vy - GRAV * dt - Math.max(0.3, k.v * 0.03) && k.v > 5 && !(rail && steelTop(rail, nz) >= 0)) {   // steel holds you until it ends
        // the snow falls away faster than you can: you are in the air
        k.air = true; k.airT = 0; k.vh = vh; k.slide = false; takeOff();
        k.y += k.vy * dt - 0.5 * GRAV * dt * dt; k.vy -= GRAV * dt;
        k.high = Math.max(0, k.y - hn);
      } else {
        // a lip can only throw you as steeply as it is built: steel met side-on lifts you onto it, it does not fire you into the sky
        k.vy = Math.min(follow, vh * (bare + 0.42)); k.y = hn;
      }
      k.x = nx; k.z = nz;
      const px = k.x, pz = k.z;

      bounds(k.run, k.x, k.z, _w);
      if (_w.over > 0) {
        k.x += _w.back * _w.over;
        const into = -Math.sin(k.a) * k.v * _w.back;            // how fast you were heading out of bounds
        if (into > 0) {
          k.a = hill + _w.back * Math.min(0.4, Math.abs(k.a - hill) * 0.5 + 0.08);
          if (into > 3 && wallCool <= 0) { k.v *= 0.72; wallCool = 1; emit("bump", { kind: "fence" }); } else k.v *= 1 - 0.5 * dt;
        }
      }
      if (k.high < 1.5) trees();
      if (!k.air && (k.x !== px || k.z !== pz)) k.y = H(k.x, k.z, sx, sz);   // pushed aside by a fence or a tree: stay on the snow
    }
    if (k.v > k.top) k.top = k.v;
    if (!k.done && k.z >= finishZ(k.run)) k.done = true;
  }

  // dt can be any length: the motion is worked out in small even steps
  function step(dt, steer, brake, tuck = false, grab = false) {
    carry += Math.min(dt, 0.1);
    while (carry >= 1 / 120) { carry -= 1 / 120; sub(1 / 120, steer, brake, tuck, grab); }
  }
  // ask for a pop. Asked a moment early, or in the last of the air, it still goes off when the skis are next on the snow
  function pop() { popT = 0.14; }
  return { k, begin, step, pop, obstacles };
}
