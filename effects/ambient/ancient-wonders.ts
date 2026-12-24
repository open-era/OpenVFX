import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Role, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { courseWall, earthRamp, stoneBlock, wallShadow } from '../../shapes/ambient-ramp.ts';

// One lift: the block grows at the foot of the ramp, the crew takes up the slack and drags it up on rollers, it seats
// on the wall with a thud, and the finished course sinks into the wall as the next block is brought to the foot.
// 3 s is a whole number of frames at both 12 fps (pixel) and 15 fps (toon), so the stepped themes loop exactly.
const PERIOD = 3;
const RELEASE = 0.6;
// The scene's quad is this many units from its centre to an edge; the scene is drawn in units and handed to the
// shapes as fractions of it.
const S = 3;
// The ground sits at its original y = -1.3 so the play point stays at the effect origin.
const GROUND = -1.3;
const FOOT = -2.7;
const CREST = 0.1;
const WALL_END = 2.7;
const START_X = -2.15;
// Seconds into the period: the block is grown by GROWN, the crew starts to pull at PULL, the finished course starts to
// sink at SINK and is gone by GONE.
const GROWN = 0.3;
const PULL = 0.5;
const SINK = 2.78;
const GONE = 2.98;
const CAP_X = 2.35;
// Depth of the ramp and wall solids (effect units, towards and away from the viewer).
const WALL_DEPTH = 1.2;
// Flat hosts draw ground solids from 30 degrees above (height cos 30, depth half); Z_SLIP aligns their 2D projection.
const Z_SLIP = 2 - Math.sqrt(3);
// The block's solid: a chamfered stone box, cut from an outline and extruded in depth. Its half-length is 1 unit before
// the block scale, so every ratio below is independent of the block's weight.
const BLOCK_K = 0.38 / 0.6;
const BLOCK_CHAMFER = 0.08;

type Param = 'slope' | 'weight' | 'pace' | 'pulls' | 'rollers' | 'dust' | 'shadow' | 'thud';

const sm = (d: number, r: number): number => (d >= r ? d : d <= -r ? 0 : ((d + r) * (d + r)) / (4 * r));
const smd = (d: number, r: number): number => (d >= r ? 1 : d <= -r ? 0 : (d + r) / (2 * r));

export default defineEffect<Param>({
  id: 'ambient.ancient-wonders',
  title: 'Rope ramp lift',
  category: 'ambient',
  use: 'A building site of an ancient wonder: a huge stone block is dragged up an earth ramp on rollers and seated on the new course with a heavy thud, again and again. Place it at the middle of a scene; stop it when the work ends.',
  find: {
    en: ['ramp', 'rope ramp', 'stone block', 'pyramid building', 'ancient wonder', 'lost city', 'construction', 'dragging stone', 'rollers', 'masonry', 'monument'],
    zh: ['斜坡', '拖石', '金字塔建造', '古代奇迹', '石块', '滚木', '古城', '施工'],
  },
  events: ['ambient.dust'],
  kind: 'debris',
  objects: ['ramp', 'wall', 'block', 'rope'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  // No global attack fade: in flat themes a looping mesh would show it as a grey ghost, and the block already grows in.
  attack: 0,
  extent: S,
  // The heaviest block (weight 1.5) with the widest ring of force and the cloud it throws.
  extentMax: 4,
  params: {
    slope: { default: 0.3, min: 0.15, max: 0.5, about: 'How steep the earth ramp is, as rise over run: 0.15 a gentle slope, 0.5 a steep one that lifts the wall higher.' },
    weight: { default: 1, min: 0.6, max: 1.5, about: 'How big and heavy the stone block is: its size, its shadow, the dust and the thud it makes.' },
    pace: { default: 1, min: 0.7, max: 1.5, about: 'How fast the crew drags it: 0.7 a slow haul that fills the lift, 1.5 a brisk one that leaves a pause at the top.' },
    pulls: { default: 5, min: 3, max: 9, about: 'How many heaves the crew makes on the way up: each is a surge of the block. Rounded to a whole number.' },
    rollers: { default: 3, min: 2, max: 5, about: 'How many wooden rollers carry the block. Rounded to a whole number.' },
    dust: { default: 1, min: 0, max: 2, about: 'How much dust the rollers and the seating raise; 0 for none.' },
    shadow: { default: 1, min: 0.4, max: 1.4, about: 'How far the block\'s shadow stretches across the courses of the wall.' },
    thud: { default: 1, min: 0.4, max: 2, about: 'How hard the block seats: the ring of force, the shake and the cloud it throws.' },
  },
  variants: {
    sandstone: {
      about: 'Warm desert stone and pale earth, for a monument in the dunes.',
      colors: ['#d9b36c', '#9a6a36', '#f1dcae', '#fff3d1'],
    },
    colossus: {
      about: 'A colossal block on a long gentle ramp: slow, heavy and dusty, with a deep thud.',
      params: { weight: 1.5, slope: 0.2, pace: 0.75, dust: 1.6, thud: 1.8, shadow: 1.4 }, scale: 0.9,
    },
    mini: {
      about: 'A small block on a steep ramp, hauled briskly by a keen crew with little dust.',
      params: { weight: 0.65, slope: 0.45, pace: 1.4, pulls: 8, rollers: 4, dust: 0.5, thud: 0.6, shadow: 0.6 },
    },
    moonlit: {
      about: 'Blue-white stone under a night sky: the shadow reaches far and the dust is faint.',
      colors: ['#7fa6ff', '#3b4a99', '#c7d6ff', '#eaf1ff'], params: { shadow: 1.4, dust: 0.5 },
    },
    quiet: {
      about: 'Only the block, its rollers and the wall: no dust, no rope and no shadow.',
      parts: { dust: { off: true }, rope: { off: true }, shadow: { off: true } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const w = fx.p.weight;
    const slope = fx.p.slope;
    const flat = fx.look.solid > 0;
    const chunk = fx.look.chunk;
    const pix = fx.look.theme.pixel > 0;
    const pulls = Math.round(fx.p.pulls);
    const rollN = Math.round(fx.p.rollers);

    // The slope's top: the ramp meets the wall's top surface here. Its foot stays where it is, so a steeper ramp is a
    // taller wall.
    const run = CREST - FOOT;
    const top = GROUND + slope * run;
    // The block (half length and height) and the rollers under it.
    const hx = 0.6 * w;
    const hy = 0.38 * w;
    const rr = 0.17 * (0.8 + 0.2 * w);
    const seatX = CREST + hx + 0.1;
    // Seconds the haul takes: a brisker crew leaves the block seated longer.
    const pace = fx.p.pace;
    const haul = 1.95 - 0.85 * clamp01((pace - 0.7) / 0.8);
    const seatT = PULL + haul;
    // The block's quad: half-size Q, centred on the middle of the block and rollers.
    const Q = hx + 1.3 * rr + 0.1;
    const u = (units: number): number => units / S;
    const uq = (units: number): number => units / Q;

    // Where the block is at second t: the centre x of its base, how far the rollers have been removed and how grown.
    const heave = (t: number): number => {
      const k = clamp01((t - PULL) / haul);
      // The crew's heaves: always forward, surging between pulls.
      const surge = k - (0.62 / (2 * Math.PI * pulls)) * Math.sin(2 * Math.PI * pulls * k);
      return ease.smooth(k) * 0.3 + surge * 0.7;
    };
    const xAt = (t: number): number => START_X + (seatX - START_X) * heave(t);
    const surface = (x: number): number => top - slope * sm(CREST - 0.1 - x, 0.3);
    const tilt = (x: number): number => Math.atan(slope * smd(CREST - 0.1 - x, 0.3));
    const scaleAt = (t: number): number => {
      if (t < GROWN) return ease.outCubic(t / GROWN);
      if (t >= SINK) return Math.max(0.0001, 1 - ease.in(clamp01((t - SINK) / (GONE - SINK))));
      return 1;
    };
    // The rollers are taken out from under the block as it reaches its place, and it drops on to the wall.
    const rollerAt = (t: number): number => 1 - ease.smooth(clamp01((heave(t) - 0.86) / 0.14));
    interface Pose { c: Vec2; rot: number; g: number; rs: number; slide: number }
    const pose = (t: number): Pose => {
      const x = xAt(t);
      const g = scaleAt(t);
      const rs = rollerAt(t);
      const a = tilt(x);
      const lift = (hy + rr * rs) * g;
      return { c: [x - Math.sin(a) * lift, surface(x) + Math.cos(a) * lift], rot: a, g, rs, slide: (x - START_X) * 1.04 };
    };
    const at = (um: number): Pose => pose(um * PERIOD);

    // Soft-light themes lay a shadow and a glow; flat themes draw every part solid.
    // Roles: the block is the main colour, the wall its deeper shade, the earth the accent and the pale crust and lit
    // faces the hot core. Rope and dust take those too, so every colour of a list shows.
    const earth: Role = 'accent';
    const stone: Role = 'secondary';
    // Every standing part draws itself shut over the release: it shrinks, which no theme turns into a ghost.
    const shut = { size: (e: number) => 1 - ease.in(e) };

    // ---- the solids in space: the ramp and the wall extruded in depth from their side outlines.
    const zShift = -Z_SLIP * top;
    const wallFront = zShift + WALL_DEPTH / 2;
    // The block is always a little deeper than the wall, so its drawn face stays in front of the wall and ramp faces.
    const blockDepth = Math.max(1.4 * w, WALL_DEPTH + 0.1);
    const blockFront = zShift + blockDepth / 2;
    const blockGeo = {
      kind: 'extrude' as const,
      outline: [
        [-1 + BLOCK_CHAMFER, -BLOCK_K], [1 - BLOCK_CHAMFER, -BLOCK_K],
        [1, -BLOCK_K + BLOCK_CHAMFER], [1, BLOCK_K - BLOCK_CHAMFER],
        [1 - BLOCK_CHAMFER, BLOCK_K], [-1 + BLOCK_CHAMFER, BLOCK_K],
        [-1, BLOCK_K - BLOCK_CHAMFER], [-1, -BLOCK_K + BLOCK_CHAMFER],
      ] as readonly Vec2[],
      depth: blockDepth / hx,
      bevel: 0.05,
    };
    const rampOutline: Vec2[] = [[FOOT, GROUND], [CREST, GROUND], [CREST, top]];
    const wallOutline: Vec2[] = [[CREST, GROUND], [WALL_END, GROUND], [WALL_END, top], [CREST, top]];
    fx.mesh({
      name: 'ramp', geometry: { kind: 'extrude', outline: rampOutline, depth: WALL_DEPTH, bevel: 0.015 },
      size: 1, count: 1, variation: 0, pos: [0, -zShift, 0],
      color: earth, color2: stone, color3: 'core', rim: 0.35, emissive: 0.1,
      close: shut, fallback: 'none',
    });
    fx.mesh({
      name: 'wall', geometry: { kind: 'extrude', outline: wallOutline, depth: WALL_DEPTH, bevel: 0.015 },
      size: 1, count: 1, variation: 0, pos: [0, -zShift, 0],
      color: stone, color2: 'primary', color3: 'core', rim: 0.35, emissive: 0.12,
      close: shut, fallback: 'none',
    });

    // ---- the ground and the ramp (the drawn detail on the ramp's front face)
    const foot = u(FOOT);
    fx.shape(earthRamp, {
      name: 'ramp', size: S, pos: [0, 0, wallFront + 0.02], facing: [0, 0, 1],
      color: earth, color2: stone, color3: 'core', close: shut,
      p: { x0: foot, x1: u(CREST), y0: u(GROUND), y1: u(top), strip: u(0.3), line: Math.max(0.012, 0.012 * chunk) },
    });

    // ---- the wall of finished courses, and the shadow the block throws across it
    const course = 2 * hy;
    fx.shape(courseWall, {
      name: 'wall', size: S, pos: [0, 0, wallFront + 0.02], facing: [0, 0, 1],
      color: stone, color2: 'primary', color3: 'core', close: shut,
      p: { x1: u(CREST), x2: u(WALL_END), ybot: u(GROUND - 0.3), ytop: u(top), hc: u(course), bw: u(course * 1.8), joint: Math.max(0.01, 0.009 * chunk) },
    });
    const shadowLen = fx.p.shadow * (0.5 + 0.9 * w);
    const near = (um: number): number => clamp01((xAt(um * PERIOD) - (CREST - 2.3)) / 2.3);
    fx.shape(wallShadow, {
      name: 'shadow', size: S, pos: [0, 0, wallFront + 0.04], facing: [0, 0, 1],
      color: 'dark', alpha: flat ? 0.6 : 0.42, close: shut,
      p: {
        x1: u(CREST), x2: u(WALL_END), ytop: u(top),
        len: (um) => u(shadowLen * ease.smooth(near(um)) * at(um).g * 0.75),
        drop: (um) => u(Math.min(top - GROUND + 0.1, course * (1.2 + 0.5 * fx.p.shadow)) * Math.max(0.001, at(um).g)),
        lean: (um) => u(shadowLen * 0.55 * near(um)),
      },
    });

    // ---- the block on its rollers: a solid chamfered stone box in space, following the haul in phases (a mesh
    // places its height by a quadratic over the layer; each phase fits the climb, the drop as the rollers are taken
    // out, the seat and the sink). The drawn block and its rollers stay on its front face.
    const blockCentre = (t: number): Vec2 => {
      const p = pose(t);
      const k = rr * p.rs * p.g;
      return [p.c[0] - Math.sin(p.rot) * k, p.c[1] + Math.cos(p.rot) * k];
    };
    let rollLo = PULL;
    let rollHi = seatT;
    for (let i = 0; i < 36; i += 1) {
      const mid = (rollLo + rollHi) / 2;
      if (heave(mid) < 0.86) rollLo = mid; else rollHi = mid;
    }
    const tRoll = (rollLo + rollHi) / 2;
    const tMid = PULL + (tRoll - PULL) * 0.5;
    const phases: readonly (readonly [number, number])[] = [
      [0, GROWN], [GROWN, tMid], [tMid, tRoll], [tRoll, seatT], [seatT, SINK], [SINK, GONE],
    ];
    for (const [t0, t1] of phases) {
      const dur = t1 - t0;
      if (dur > 1e-4) {
        const y0 = blockCentre(t0)[1];
        const y1 = blockCentre(t1)[1];
        // Quadratic in t through the phase's two end heights, least-square matched in between:
        // q(t) = y0 + (y1 - y0) * (t - t0) / dur + k * (t - t0) * (t1 - t).
        let num = 0;
        let den = 0;
        const steps = 12;
        for (let j = 1; j < steps; j += 1) {
          const s = j / steps;
          const y = blockCentre(t0 + s * dur)[1];
          const base = y0 + (y1 - y0) * s;
          const w2 = s * (1 - s);
          num += (y - base) * w2;
          den += w2 * w2;
        }
        const kk = den > 1e-9 ? num / den : 0;
        const c0 = y0 - ((y1 - y0) * t0) / dur - kk * t0 * t1;
        const c1 = (y1 - y0) / dur + kk * (t0 + t1);
        const x0 = blockCentre(t0)[0];
        fx.mesh({
          name: 'block', geometry: blockGeo,
          size: (um: number): number => {
            const t = um * PERIOD;
            return t < t0 - 1e-6 || t > t1 + 1e-6 ? 0 : hx * pose(t).g;
          },
          pos: [x0, -zShift, c0],
          radius: (um: number): number => blockCentre(um * PERIOD)[0] - x0,
          tilt: (um: number): number => -pose(um * PERIOD).rot,
          speed: 0, lift: c1, gravity: 2 * kk, drag: 0, spin: 0, count: 1, variation: 0, alpha: 1,
          color: 'primary', color2: 'core', color3: earth, rim: 0.4, emissive: 0.12,
          close: shut, fallback: 'none',
        });
      }
    }
    const rollRadius = (um: number): number => uq(rr * at(um).rs);
    fx.shape(stoneBlock, {
      name: 'block', size: (um) => Q * at(um).g,
      pos: (um): Vec3 => { const p = at(um); return [p.c[0], p.c[1], blockFront + 0.02]; },
      facing: [0, 0, 1], rot: (um) => at(um).rot, color: 'primary', color2: 'core', color3: earth, close: shut,
      p: {
        bx: uq(hx), by: uq(hy), blockY: (um) => uq(rr * at(um).rs), roll: rollRadius, rollY: uq(-hy), slide: (um) => uq(at(um).slide), rn: rollN,
        chip: Math.max(0.012, 0.01 * chunk),
      },
    });

    // ---- the rope from the block's front to the capstan on the wall (a band in space, sagging in height and depth)
    const capPos: Vec2 = [CAP_X, top + 0.35];
    const capZ = wallFront + 0.06;
    const lug = (um: number): Vec2 => {
      const p = at(um);
      return [p.c[0] + Math.cos(p.rot) * hx * p.g, p.c[1] + Math.sin(p.rot) * hx * p.g];
    };
    fx.shape(ring, {
      name: 'rope', pos: [capPos[0], capPos[1], capZ], facing: [0, 0, 1], size: 0.3, color: 'accent', color2: 'core', glow: 0, close: shut,
      p: { radius: 0.62, width: 0.5, bloom: 0 },
    });
    fx.ribbon({
      name: 'rope', segments: 18, color: ['accent', 'core'], width: (um) => 0.07 * Math.sqrt(chunk) * keys([0, 0], [(GROWN - 0.1) / PERIOD, 0], [(PULL) / PERIOD, 1], [(SINK - 0.15) / PERIOD, 1], [SINK / PERIOD, 0])(um), glow: 0, close: { size: shut.size, alpha: (e) => 1 - ease.in(e) },
      path: (s, um): Vec3 => {
        const a = lug(um);
        const k = clamp01((um * PERIOD - PULL) / haul);
        // Slack before the crew pulls, taut while it does, with a small give at every heave.
        const sag = 0.28 * (1 - ease.out(Math.min(1, k * 6))) + 0.05 * (1 - Math.abs(Math.sin(Math.PI * pulls * k)));
        const arc = Math.sin(Math.PI * s);
        const zA = blockFront + 0.03;
        return [a[0] + (capPos[0] - a[0]) * s, a[1] + (capPos[1] - a[1]) * s - sag * arc, zA + (capZ - zA) * s + 0.3 * sag * arc];
      },
    });

    // ---- dust the rollers raise on the way up
    const dust = fx.p.dust;
    if (dust > 0) {
      const steps = 6;
      for (let k = 0; k < steps; k += 1) {
        const t = PULL + haul * (0.1 + 0.8 * (k / (steps - 1)));
        const p = pose(t);
        const rear: Vec2 = [p.c[0] - Math.cos(p.rot) * hx * 0.9, p.c[1] - Math.sin(p.rot) * hx * 0.9 - Math.cos(p.rot) * hy * p.g];
        fx.sprites({
          name: 'dust', sprite: 'puff', at: t, count: 3.2 * dust * w * n, emit: 0.12, life: [0.5, 0.9],
          from: { shape: 'disc', r: 0.1, at: rear }, dir: Math.PI * 0.62, spread: 1.0, speed: [0.2, 0.7], gravity: -0.35, drag: 1.5,
          depthOffset: (p) => (p.r[3] - 0.5) * 1.3 * w * (0.35 + 0.65 * p.u),
          size: [0.14 * w, 0.24 * w], sizeOver: keys([0, 0.35], [0.3, 1], [1, 0]), alphaOver: pix ? undefined : fade(0.1, 0.5), color: [earth, earth, stone], glow: 0.3,
          close: { size: keys([0, 1], [0.35, 0]) },
        });
      }
    }

    // ---- the seating: a squashed ring of force along the wall top, a cloud thrown both ways and a flash of light
    const thud = fx.p.thud;
    const seatPoint: Vec2 = [seatX, top];
    const reach = (0.5 + 0.55 * w) * thud;
    const squash = 0.28;
    if (flat) {
      fx.shape(solidRing, {
        name: 'thud', at: seatT, dur: 0.5, pos: [seatPoint[0], seatPoint[1], blockFront + 0.05], facing: [0, 0, 1], size: [reach, reach * squash], color: 'core', color2: 'accent', glow: 0,
        p: { radius: ramp(0.3, 0.95, ease.outCubic), width: keys([0, 0.2 * chunk], [0.8, 0.1 * chunk], [1, 0]) }, close: shut,
      });
    } else {
      fx.shape(ring, {
        name: 'thud', at: seatT, dur: 0.5, pos: [seatPoint[0], seatPoint[1], blockFront + 0.05], facing: [0, 0, 1], size: [reach, reach * squash], color: 'core', color2: 'accent', glow: 0.7,
        alpha: keys([0, 0.8], [1, 0]), p: { radius: ramp(0.3, 0.95, ease.outCubic), width: ramp(0.2, 0.04, ease.out), bloom: 0.6 }, close: shut,
      });
    }
    if (dust > 0) {
      const burst = 11 * dust * w * n;
      for (const side of [1, -1]) {
        fx.sprites({
          name: 'dust', sprite: 'puff', at: seatT, count: burst * 0.5, emit: 0.06, life: [0.6, 1.1],
          from: { shape: 'line', from: [seatX - hx * 0.4, top], to: [seatX + hx * 0.8, top] }, dir: side > 0 ? 0.25 : Math.PI - 0.25, spread: 0.5,
          speed: [1.2 * thud, 2.6 * thud], gravity: -0.3, drag: 2.2,
          depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * w * (0.35 + 0.65 * p.u),
          size: [0.16 * w, 0.3 * w], sizeOver: keys([0, 0.4], [0.25, 1], [1, 0]), alphaOver: pix ? undefined : fade(0.05, 0.5), color: [earth, stone, 'core'], glow: 0.3,
          close: { size: keys([0, 1], [0.35, 0]) },
        });
      }
      fx.sprites({
        name: 'dust', sprite: 'puff', at: seatT, count: 7 * dust * w * n, emit: 0.1, life: [0.8, 1.3],
        from: { shape: 'line', from: [seatX - hx, top], to: [seatX + hx, top] }, dir: Math.PI / 2, spread: 0.7, speed: [0.5, 1.2 * thud], gravity: -0.4, drag: 1.2,
        depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * w * (0.35 + 0.65 * p.u),
        size: [0.14 * w, 0.26 * w], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0]), alphaOver: pix ? undefined : fade(0.05, 0.55), color: [earth, 'core', stone], glow: 0.3,
        close: { size: keys([0, 1], [0.35, 0]) },
      });
    }
    fx.light({ name: 'thud', at: seatT, dur: 0.4, pos: seatPoint, color: 'accent', intensity: keys([0, 0], [0.1, 0.8 * thud], [1, 0]), radius: 3 * w + 1 });

    // Sounds and the shake are timed once per play, not per period: the block seats again every period, so a heavy thud
    // is laid at each of the first twelve.
    for (let k = 0; k < 12; k += 1) {
      fx.sound('heavy', { at: seatT + k * PERIOD, volume: Math.min(1, 0.35 * thud * (0.6 + 0.4 * w)), pitch: 0.7 });
      fx.feel({ at: seatT + k * PERIOD, shake: Math.min(0.5, 0.07 * thud * w), zoom: 0.004 * thud });
    }
  },
});
