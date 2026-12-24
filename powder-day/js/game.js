// Powder Day, the game: which phase it is in, where the camera stands and what the skier is doing.
// The contract with the interface is docs/GAME-API.md. world.js draws the mountain, ski.js works out the skiing.
// Facing downhill (+z), +x is the rider's left and the left of the screen.
import { clamp, lerp, smooth, LIFT } from "./land.js";
import { RUNS, finishZ } from "./course.js";
import { POSTS, STAGE, trickName, points, judge } from "./park.js";
import { VIEWS, PROPS, LIFT_SIDE, LINE_OFF, SQUARE } from "./places.js";
import { createBus } from "./bus.js";
import { createSkier } from "./ski.js";

const BASE_ALT = 596;          // metres above the sea at the foot of the lift
const RIDE = 40;               // seconds on the chair
// The ride is three looks at the mountain, not every metre of it: from second, to second, from u, to u, looking back.
const SHOTS = [[0, 13, 0.012, 0.06, false, 12.6], [13, 25, 0.47, 0.515, true, 0], [25, 40, 0.955, 0.9965, false, 8]];   // from, to, rope from, rope to, look back, how far below the line you look
// The light. Five rides make a day: a dawn climb through the cloud, two in full sun, a late one, and last chair at dusk.
// The numbers are hours on the clock in atmos.js.
const RIDE_HOUR = [null, 3.3, 3.3, 3.62, 3.93];
const DAWN = [[1.12, 1.3], [1.55, 1.68], [1.74, 2.0]];
const BASE_HOUR = [1.12, 3.3, 3.3, 3.62, 3.93];
const LAST = 4;                // on the last ride of the day the gate is shut
const UP = 0.3, DOWN = 0.55;   // a cut: the snow-light comes up, the picture changes behind it, it clears again

const TAU = Math.PI * 2;
const wrap = (a) => a - TAU * Math.round(a / TAU);
const ease = (t) => t * t * (3 - 2 * t);
// a rider nobody is riding: standing, straight, hands at their sides
const AT_REST = { pitch: 0, lean: 0, v: 0, air: false, high: 0, stun: 0, slide: false, steel: false, tuck: false, give: 0, spin: 0, twist: 0, sw: false, grab: false, check: false };
const KEYS = { ArrowLeft: "l", a: "l", A: "l", ArrowRight: "r", d: "r", D: "r", ArrowDown: "d", s: "d", S: "d", ArrowUp: "u", w: "u", W: "u", " ": "p" };

export function createGame(world, { save, talk = [], calm = () => false, canvas = null, hour: fixedHour = null, onQuality = null } = {}) {
  const bus = createBus();
  const g = (x, z) => { const h = world.groundAt(x, z); return Number.isFinite(h) ? h : 0; };
  const state = {
    phase: "loading", loaded: 0, place: "plaza", run: null, gate: "locked",
    speed: 0, alt: BASE_ALT, drop: 0, time: 0, progress: 0, air: false, score: 0, paused: false, canSkip: false, quality: world.lite ? "lite" : "full"
  };
  // what the scenery needs to know each frame
  // kit: the visitor's rider (shared/save.js). It changes how the rider looks and the track they leave, never how they ride.
  // score: what the scoreboard at the bottom of the course is showing
  const S = { phase: "loading", gate: "locked", day: 1, liftU: -1, kit: save.data.rider, score: { run: 0, total: 0, name: "", pts: 0 }, skier: { show: false, x: 0, y: 0, z: 0, a: 0, ...AT_REST } };

  // On the course every trick is named for the way this rider rides, given its points, and added to the run the judges are keeping
  let tricks = [], practice = false;
  const ski = createSkier({
    groundAt: world.groundAt,
    emit: (type, data) => {
      if (state.phase !== "run") return;
      if (type === "trick") {
        const kit = save.data.rider, name = trickName(data, kit.ride, kit.stance === "goofy"), pts = Math.round(points(data) * 10) / 10;
        tricks.push({ section: data.section, name, pts });
        state.score = judge(tricks).total;
        Object.assign(S.score, { total: state.score, name: data.fell ? "" : name, pts });
        data = { ...data, name, pts, score: state.score };
      }
      bus.emit(type, data);
    }
  });
  const k = ski.k;
  world.ready.then(() => {
    const forest = world.part("forest");
    ski.obstacles([...(forest && forest.trunks || []), ...PROPS.filter((p) => p.solid).map((p) => ({ x: p.x, z: p.z, r: p.r, kind: "fence" })), ...POSTS.map((p) => ({ ...p, kind: "fence" })), { x: STAGE.sign.x, z: STAGE.sign.z, r: STAGE.sign.r, kind: "fence" }]);
  });

  // ---------- the camera ----------
  // a named view from places.js, as a place to stand and the way to face
  function stand(name) {
    const base = VIEWS[name], v = (innerHeight >= innerWidth && base.tall) || base;   // a view may stand somewhere else on an upright screen
    const x = v.pos[0], z = v.pos[2], y = g(x, z) + v.pos[1];
    const dx = v.look[0] - x, dz = v.look[2] - z, dy = g(v.look[0], v.look[2]) + v.look[1] - y;
    return { x, y, z, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov: v.fov, roll: 0 };
  }
  const cam = stand("title"), aim = { ...cam };
  let mode = "hold", rest = stand("title");       // hold: stand at rest. lift: ride the chair. chase: follow the skier.
  let mix = null, cut = null, veil = 0;
  let camA = 0, camY = 0, camP = 0, camLow = 0, camRush = 0;
  const blend = (a, b, e, out) => {
    out.x = lerp(a.x, b.x, e); out.y = lerp(a.y, b.y, e); out.z = lerp(a.z, b.z, e);
    out.yaw = a.yaw + wrap(b.yaw - a.yaw) * e; out.pitch = lerp(a.pitch, b.pitch, e); out.fov = lerp(a.fov, b.fov, e); out.roll = lerp(a.roll, b.roll, e);
  };
  function cutTo(change) { if (cut && !cut.did) cut.change(); cut = { t: 0, change, did: false }; mix = null; }
  // move the camera somewhere else: a glide if it is near, a cut if it is far or if movement should be calm
  function shift(change, secs) {
    if (!secs || calm()) { cutTo(change); return; }
    if (cut && !cut.did) { const first = cut.change; cut.change = () => { first(); change(); }; return; }   // a cut is already on its way: go with it
    const from = { ...cam };
    change();
    mix = { from, t: 0, secs };
  }

  const lead = (run, z) => { const off = RUNS[run].off; return Math.atan((off(z + 3) - off(z - 3)) / 6); };
  function aimChase(dt, snap) {
    const hill = lead(k.run, k.z), wantA = hill + (k.a - hill) * 0.5;
    camA = snap ? wantA : camA + wrap(wantA - camA) * (1 - Math.exp(-dt * 2.6));
    const fz = finishZ(k.run), tree = smooth(520, 720, k.z), stop = smooth(fz - 60, fz + 4, k.z);
    // folded into a tuck the camera drops in behind you, and the picture opens out as the speed comes up
    camLow = snap ? 0 : camLow + ((k.tuck && !k.air ? 1 : 0) - camLow) * (1 - Math.exp(-dt * 3));
    camRush = snap ? 0 : camRush + ((k.give > 0 ? 1 : 0) - camRush) * (1 - Math.exp(-dt * (k.give > 0 ? 9 : 2.5)));
    const back = lerp(lerp(9.5, 7.4, tree), 8.4, stop) - camLow * 1.3, up = lerp(lerp(3.0, 2.3, tree), 2.4, stop) - camLow * 0.6;
    const x = k.x - Math.sin(camA) * back, z = k.z - Math.cos(camA) * back, floor = g(x, z);
    const wantY = Math.max(floor + up, k.y + 1.9) + k.high * 0.5;
    camY = snap ? wantY : camY + (wantY - camY) * (1 - Math.exp(-dt * 7));
    if (camY < floor + 1.3) camY = floor + 1.3;
    // the skier sits a little below the middle, so the valley and the volcano stay in the picture
    const wantP = Math.atan2(k.y + 1.1 - camY, back) + lerp(0.19, 0.14, stop);
    camP = snap ? wantP : camP + (wantP - camP) * (1 - Math.exp(-dt * 5));
    aim.x = x; aim.y = camY; aim.z = z; aim.yaw = camA; aim.pitch = camP;
    aim.fov = calm() ? 60 + 6 * smooth(10, 27, k.v) : 58 + 15 * smooth(8, 34, k.v) + camLow * 3 + camRush * 1.5;
    aim.roll = calm() ? 0 : -k.lean * 0.05;
  }

  const MID_TOWERS = LIFT.towers.slice(1, -1);
  let lift = null;
  function aimLift(time) {
    const s = SHOTS[lift.show], u = Math.min(0.998, lerp(s[2], s[3], clamp((lift.t - s[0]) / (s[1] - s[0]), 0, 1.04)));
    const r = LIFT.rope(u), r2 = LIFT.rope(Math.min(1, u + 0.035));
    let clunk = 0;
    if (!calm()) for (const t of MID_TOWERS) { const d = (u - t.u) * LIFT.length; clunk += Math.exp(-d * d / 6); }
    const still = calm() ? 0 : 1;
    const ex = r.x + LIFT_SIDE.x * (LINE_OFF - 0.3), ez = r.z + LIFT_SIDE.z * (LINE_OFF - 0.3);   // the inside seat
    const ey = r.y - 2.3 - clunk * 0.05 + Math.sin(time * 0.8) * 0.02 * still;
    let dx = r2.x - r.x, dy = r2.y - r.y, dz = r2.z - r.z;
    const len = Math.hypot(dx, dy, dz) || 1; dx /= len; dy /= len; dz /= len;
    let lx, ly, lz;
    if (s[4]) { lx = ex - 7.4 + Math.sin(time * 0.31) * 1.2 * still; ly = ey - 5.5 + Math.sin(time * 0.23) * 0.5 * still; lz = ez + 60; }   // over your shoulder: the valley and the volcano
    else { lx = ex + dx * 50 + Math.sin(time * 0.31) * 1.2 * still; ly = ey + dy * 50 - s[5] + Math.sin(time * 0.23) * 0.5 * still; lz = ez + dz * 50; }
    aim.x = ex; aim.y = ey; aim.z = ez;
    aim.yaw = Math.atan2(lx - ex, lz - ez); aim.pitch = Math.atan2(ly - ey, Math.hypot(lx - ex, lz - ez));
    aim.fov = s[4] ? 62 : 66; aim.roll = (Math.sin(time * 0.8) * 0.006 + clunk * 0.012 * Math.sin(time * 9)) * still;
    S.liftU = u;
  }

  // ---------- the light ----------
  let day = 1, hour = BASE_HOUR[save.data.rides % 5], hourWant = hour, hourRate = 0.22;
  const light = (want, rate = 0.22) => { hourWant = want; hourRate = rate; };

  // ---------- things that happen a little later, on the game's own clock ----------
  let timers = [];
  const later = (secs, fn) => { const t = { secs, fn }; timers.push(t); return t; };
  const never = (t) => { timers = timers.filter((x) => x !== t); };

  // ---------- phases ----------
  const paintGate = () => { state.gate = !save.gateUnlocked() ? "locked" : day === LAST ? "closed" : "open"; };
  function to(next) {
    const from = state.phase;
    actSteer = 0; actBrake = false; actTuck = false; actGrab = false; dragSteer = 0; drag = null; keys = {};
    state.phase = next; state.paused = false; state.air = false;
    if (next === "base") { state.place = "plaza"; state.run = null; state.alt = BASE_ALT; state.speed = 0; }
    if (next === "top") { state.run = null; state.alt = Math.round(stand("top").y + BASE_ALT); state.speed = 0; state.progress = 1; paintGate(); }
    bus.emit("phase", { phase: next, from });
  }

  let placeTimer = null;
  function goBase(secs) {
    to("base");
    shift(() => { mode = "hold"; rest = stand("plaza"); lift = null; standInSquare(); S.liftU = -1; }, secs);
    light(BASE_HOUR[save.data.rides % 5]);
  }
  function beginLift() {
    day = save.data.rides % 5;
    state.canSkip = save.data.rides > 0;
    save.ride();
    Object.assign(state, { progress: 0, speed: 18, drop: 0, time: 0 });
    lift = { t: 0, show: 0, cutting: false, said: false };
    to("lift");
    cutTo(() => { mode = "lift"; S.skier.show = false; });
  }
  function arriveTop() {
    to("top");
    cutTo(() => { mode = "hold"; rest = stand("top"); lift = null; standAtTop(); S.liftU = -1; if (day === 0) hour = 2.25; });
    if (day === 0) light(3.3, 0.05); else light(RIDE_HOUR[day]);
  }
  // in the village your rider waits in the town square
  function standInSquare() {
    Object.assign(S.skier, { show: true, x: SQUARE.x, y: g(SQUARE.x, SQUARE.z), z: SQUARE.z, a: SQUARE.a, ...AT_REST });
  }
  function standAtTop() {
    const s = RUNS.groomed.start, sk = S.skier;
    Object.assign(sk, { show: true, x: s.x, y: g(s.x, s.z), z: s.z, a: s.a, ...AT_REST });
  }
  function beginRun(run, at) {
    state.run = run;
    Object.assign(state, { progress: 0, time: 0, drop: 0, speed: 0, score: 0 });
    tricks = []; practice = !!at;      // a run joined part of the way down is for looking at: it is not kept as a best
    Object.assign(S.score, { run: S.score.run + 1, total: 0, name: "", pts: 0 });
    ski.begin(run, at);
    world.snow.line.clear();
    to("run");
    const change = () => { mode = "chase"; aimChase(0, true); S.skier.show = true; };
    if (run !== "groomed" || at) cutTo(change); else shift(change, 1.3);   // the gate and the course start somewhere else on the mountain
  }
  function finishRun() {
    const time = Math.round(k.t * 10) / 10, top = Math.round(k.top * 3.6);
    const judged = state.run === "park" ? judge(tricks) : null;
    const best = practice ? { first: false, faster: false } : save.recordRun(state.run, judged ? { time, top, score: judged.total } : { time, top });
    const out = { run: state.run, time, top, drop: Math.round(k.y0 - k.y), jumps: k.jumps, ...best };
    if (judged) { out.score = judged.total; out.sections = judged.sections; }
    state.speed = Math.round(k.v * 3.6);
    to("finish");
    bus.emit("finish", out);
    light(day === LAST ? 4.3 : BASE_HOUR[save.data.rides % 5]);
  }

  // ---------- what the interface may ask for ----------
  let actSteer = 0, actBrake = false, actTuck = false, actGrab = false, dragSteer = 0, drag = null, keys = {}, steer = 0;
  const acts = {
    start() { if (state.phase === "title") goBase(2.8); },
    place({ place: p }) {
      if (state.phase !== "base" || !VIEWS[p]) return;
      if (placeTimer) never(placeTimer);
      const there = stand(p), dist = Math.hypot(rest.x - there.x, rest.z - there.z), far = dist > 110, secs = clamp(dist / 42, 0.8, 1.7);
      shift(() => { rest = there; }, far ? 0 : secs);
      placeTimer = later(calm() || far ? UP + 0.1 : secs * 0.85, () => { placeTimer = null; if (state.phase !== "base") return; state.place = p; bus.emit("place", { place: p }); });
    },
    ride() { if (state.phase === "base" || state.phase === "finish") beginLift(); },
    skip() { if (state.phase === "lift" && state.canSkip) arriveTop(); },
    choose({ run }) { if (state.phase !== "top" || !RUNS[run] || (run === "gate" && state.gate !== "open")) return; beginRun(run); },
    gate() { if (state.phase !== "top") return; to("gate"); shift(() => { rest = stand("gate"); }, 1.4); },
    leaveGate() { if (state.phase !== "gate") return; to("top"); shift(() => { rest = stand("top"); }, 1.4); },
    home() { if (["top", "finish", "run", "lift"].includes(state.phase)) goBase(0); },
    pause({ on }) { if (!["lift", "run"].includes(state.phase) || state.paused === !!on) return; state.paused = !!on; keys = {}; bus.emit("pause", { paused: state.paused }); },
    steer({ x }) { if (state.phase === "run") actSteer = -clamp(+x || 0, -1, 1); },
    brake({ on }) { if (state.phase === "run") actBrake = !!on; },
    tuck({ on }) { if (state.phase === "run") actTuck = !!on; },
    pop() { if (state.phase === "run" && !state.paused) ski.pop(); },
    grab({ on }) { if (state.phase === "run") actGrab = !!on; },      // held in the air on the course: a hand on the ski or the board
    quality({ level }) { state.quality = (onQuality && onQuality(level)) || (level === "lite" ? "lite" : "full"); }
  };

  // ---------- steering the engine reads for itself: the keys, and a drag across the picture ----------
  const typing = (e) => { const t = e.target; return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); };
  const key = (down) => (e) => {
    const c = KEYS[e.key];
    if (!c || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!down) { keys[c] = false; return; }
    if (state.phase !== "run" || state.paused || typing(e)) return;
    if (c === "p") { if (e.target && e.target.closest && e.target.closest("button, a")) return; if (!e.repeat) ski.pop(); keys.p = true; e.preventDefault(); return; }
    keys[c] = true;
    if (e.key.startsWith("Arrow")) e.preventDefault();
  };
  const kd = key(true), ku = key(false), blur = () => { keys = {}; drag = null; dragSteer = 0; };
  addEventListener("keydown", kd); addEventListener("keyup", ku); addEventListener("blur", blur);
  // turn the phone in the square and the camera steps round, so the rider stays clear of the card
  addEventListener("resize", () => { if (state.phase === "base" && state.place === "square" && mode === "hold" && !placeTimer) rest = stand("square"); });
  const pd = (e) => { if (state.phase !== "run" || state.paused || drag) return; drag = { id: e.pointerId, x: e.clientX }; };
  const pm = (e) => { if (!drag || e.pointerId !== drag.id) return; dragSteer = -clamp((e.clientX - drag.x) / clamp(innerWidth * 0.16, 56, 150), -1, 1); };
  const pu = (e) => { if (drag && e.pointerId === drag.id) { drag = null; dragSteer = 0; } };
  if (canvas) {
    canvas.addEventListener("pointerdown", pd); addEventListener("pointermove", pm); addEventListener("pointerup", pu); addEventListener("pointercancel", pu);
    canvas.style.touchAction = "none";
  }

  // ---------- one frame ----------
  let last = 0, hudClock = 0;
  const view = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, fov: 58, hour: 0, veil: 0, free: false };
  function tick(time) {
    let dt = last ? clamp(time - last, 0, 0.1) : 0; last = time;
    if (state.paused) dt = 0;

    for (const t of [...timers]) { t.secs -= dt; if (t.secs <= 0) { never(t); t.fn(); } }

    if (state.phase === "lift" && lift && mode === "lift") {
      lift.t += dt;
      state.progress = Math.min(1, lift.t / RIDE);
      if (!lift.said && lift.t > 1.4) { lift.said = true; if (talk.length) bus.emit("talk", { text: talk[save.data.rides % talk.length] }); }
      const s = SHOTS[lift.show];
      if (day === 0) { const d = DAWN[lift.show]; light(lerp(d[0], d[1], clamp((lift.t - s[0]) / (s[1] - s[0]), 0, 1)), 1); }
      else light(RIDE_HOUR[day], 1);
      if (!lift.cutting && lift.t >= s[1] - UP) {
        if (lift.show < SHOTS.length - 1) { lift.cutting = true; const ride = lift; cutTo(() => { ride.show++; ride.cutting = false; }); }
        else arriveTop();
      }
    }

    if (state.phase === "run" || (state.phase === "finish" && mode === "chase")) {
      const want = state.phase === "run" ? clamp((keys.l ? 1 : 0) - (keys.r ? 1 : 0) + actSteer + dragSteer, -1, 1) : 0;
      steer += (want - steer) * Math.min(1, dt * (Math.abs(want) > Math.abs(steer) ? 7 : 10));
      ski.step(dt, steer, state.phase === "run" && (actBrake || !!keys.d), state.phase === "run" && (actTuck || !!keys.u), state.phase === "run" && (actGrab || !!keys.p));
      const sk = S.skier;
      sk.x = k.x; sk.y = k.y; sk.z = k.z; sk.a = k.a; sk.lean = k.lean; sk.v = k.v; sk.air = k.air; sk.high = k.high; sk.stun = k.stun; sk.slide = k.check; sk.steel = k.slide; sk.tuck = k.tuck; sk.give = k.give;      // snow flies in a speed check, never off steel
      sk.spin = k.spin; sk.twist = k.twist; sk.sw = k.sw; sk.grab = k.grab; sk.check = k.check;
      sk.pitch = k.air ? Math.atan2(-k.vy, Math.max(4, k.vh)) * 0.5 : Math.atan(-k.slope);
      if (dt > 0) world.snow.line.put(k.z, k.x, Math.tan(clamp(k.a, -1.3, 1.3)), -k.lean, k.air ? 0 : 1);
      if (state.phase === "run") {
        const z0 = RUNS[k.run].start.z;
        state.speed = Math.round(k.v * 3.6); state.alt = Math.round(k.y + BASE_ALT); state.drop = Math.round(k.y0 - k.y);
        state.time = k.t; state.progress = clamp((k.z - z0) / (finishZ(k.run) - z0), 0, 1); state.air = k.air && k.high > 0.4;
        if (k.done) finishRun();
      }
    }

    // the camera
    if (cut) {
      cut.t += dt || 0.016;                               // a cut still finishes while the game is paused
      if (!cut.did && cut.t >= UP) { cut.did = true; cut.change(); }
      veil = cut.did ? 1 - (cut.t - UP) / DOWN : cut.t / UP;
      if (cut.t >= UP + DOWN) { cut = null; veil = 0; }
    }
    if (mode === "chase") aimChase(dt, false);
    else if (mode === "lift" && lift) aimLift(time);
    else {
      Object.assign(aim, rest);
      if (!calm()) { aim.yaw += Math.sin(time * 0.17) * 0.006; aim.pitch += Math.sin(time * 0.13) * 0.003; }   // nobody stands perfectly still
    }
    if (mix) {
      mix.t += dt;
      if (mix.t >= mix.secs) { mix = null; Object.assign(cam, aim); } else blend(mix.from, aim, ease(mix.t / mix.secs), cam);
    } else Object.assign(cam, aim);
    if (state.phase === "lift") state.alt = Math.round(cam.y + BASE_ALT);

    // the light
    if (fixedHour !== null) hour = fixedHour;
    else if (veil > 0.97) hour = hourWant;
    else { let d = ((hourWant - hour) % 5 + 5) % 5; if (d > 4.6) d -= 5; hour = ((hour + clamp(d, -1, hourRate * dt)) % 5 + 5) % 5; }

    if (state.phase === "lift" || state.phase === "run") { hudClock += dt; if (hudClock >= 0.1) { hudClock = 0; bus.emit("hud"); } }

    S.phase = state.phase; S.gate = state.gate; S.day = day;
    S.kit = save.data.rider; world.snow.U.uBoard.value = S.kit.ride === "board" ? 1 : 0;
    view.pos[0] = cam.x; view.pos[1] = cam.y; view.pos[2] = cam.z;
    view.yaw = cam.yaw; view.pitch = cam.pitch; view.roll = cam.roll; view.fov = cam.fov;
    view.hour = hour; view.veil = clamp(veil, 0, 1); view.free = mode === "lift";
    return view;
  }

  return {
    state, S, skier: k,
    on: bus.on,
    act(name, data = {}) { if (acts[name]) acts[name](data); else console.warn("The engine has no act called " + name); },
    tick,
    load(p) { state.loaded = clamp(p, 0, 1); bus.emit("load", { p: state.loaded }); },
    // open the game, by default on the title. Anything else is for looking at one state directly.
    begin({ phase = "title", run = "groomed", z = null, place = null, t = null } = {}) {
      state.loaded = 1; bus.emit("load", { p: 1 });
      paintGate();
      if (phase === "title") { standInSquare(); to("title"); return; }
      day = save.data.rides > 0 ? (save.data.rides - 1) % 5 : 1;
      if (phase === "base") { goBase(0); if (place && place !== "plaza") acts.place({ place }); }
      else if (phase === "lift") { beginLift(); if (t !== null) { lift.t = t; lift.show = Math.max(0, SHOTS.findIndex((s) => t < s[1])); lift.said = t > 1.4; } }
      else if (phase === "top" || phase === "gate") { arriveTop(); if (phase === "gate") acts.gate(); }
      else {
        const r = RUNS[run] ? run : "groomed", at = z === null ? null : { x: RUNS[r].centre(z), z, a: lead(r, z), v: 15 };
        state.phase = "top"; light(RIDE_HOUR[day] || 3.3);
        const end = finishZ(r) - (r === "park" ? 8 : 40);      // the course's last landing runs almost to its finish
        beginRun(r, phase === "finish" ? { x: RUNS[r].centre(end), z: end, a: 0, v: 12 } : at);
      }
      if (cut && !cut.did) { cut.did = true; cut.change(); cut.t = UP; }      // no need to fade in from a picture nobody saw
      hour = hourWant;
    },
    end() {
      removeEventListener("keydown", kd); removeEventListener("keyup", ku); removeEventListener("blur", blur);
      if (canvas) { canvas.removeEventListener("pointerdown", pd); removeEventListener("pointermove", pm); removeEventListener("pointerup", pu); removeEventListener("pointercancel", pu); }
    }
  };
}
