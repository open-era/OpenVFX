import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { woolTuft } from '../../shapes/ambient-spindle-wool-yarn.ts';

type Params = 'coilTurns' | 'twistTurns' | 'spinSpeed' | 'draftReach' | 'thickness' | 'woolCount' | 'spindleScale' | 'gleam';

/** Total play length in seconds: spin up, draft the fleece, wind the cop, settle, then put the work away. */
const DURATION = 2.6;
/** Timeline beats, in seconds. */
const STRAND_START = 0.06;
const STRAND_FULL = 0.44;
const WIND_START = 0.36;
const WIND_END = 1.94;
const FEED_START = 0.6;
const FEED_END = 1.86;
const CONSUME_START = 1.8;
const CONSUME_END = 2.06;
const EXIT_START = 2.1;
const EXIT_END = 2.44;

/**
 * A short crook of carved wood at the spindle's top, drawn as a stroked polyline in the [right, up] plane and
 * extruded through its depth. The stroke keeps a constant half width around the curved centreline.
 */
function stroked(pts: readonly Vec2[], halfW: number): Vec2[] {
  const left: Vec2[] = [];
  const right: Vec2[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i] as Vec2;
    const a = pts[Math.max(0, i - 1)] as Vec2;
    const b = pts[Math.min(pts.length - 1, i + 1)] as Vec2;
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    left.push([p[0] - (ty / len) * halfW, p[1] + (tx / len) * halfW]);
    right.push([p[0] + (ty / len) * halfW, p[1] - (tx / len) * halfW]);
  }
  return [...left, ...right.reverse()];
}

/** The spindle's top crook, in local right/up units at scale 1: tied into the shaft top and curling over. */
const HOOK_PATH: readonly Vec2[] = [
  [0.02, 1.36], [0.085, 1.375], [0.145, 1.415], [0.185, 1.48], [0.195, 1.55],
  [0.17, 1.61], [0.115, 1.642], [0.055, 1.63], [0.025, 1.59],
];
const HOOK = { kind: 'extrude' as const, outline: stroked(HOOK_PATH, 0.021), depth: 0.048, bevel: 0.007 };

/** The turned wooden shaft: a point on the floor, a slim waist and a short collar right under the hook. */
const SHAFT: { kind: 'lathe'; profile: Vec2[]; segments: number } = {
  kind: 'lathe' as const,
  profile: [[0, 0], [0.028, 0.025], [0.048, 0.09], [0.042, 0.8], [0.04, 1.36], [0.058, 1.42], [0.052, 1.46], [0, 1.5]],
  segments: 12,
};

/** The whorl: a thick turned disc just above the foot of the shaft. */
const WHORL: { kind: 'lathe'; profile: Vec2[]; segments: number } = {
  kind: 'lathe' as const,
  profile: [[0, 0.27], [0.19, 0.27], [0.3, 0.315], [0.3, 0.385], [0.19, 0.43], [0, 0.43]],
  segments: 14,
};

/** Shared builder for full and reduced-motion versions (`calm` slows the spin and softens the glint). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { coilTurns, twistTurns, spinSpeed, draftReach, thickness, woolCount, spindleScale, gleam } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  const S = spindleScale;
  const T = thickness;
  const turns = Math.max(1, Math.round(coilTurns));
  const woolN = Math.max(0, Math.round(woolCount));

  // ---- spindle and yarn dimensions, in effect units
  const yHook = 1.55 * S;
  const yWhorlMid = 0.35 * S;
  const yCopBot = 0.47 * S;
  const W = 0.105 * T * S; // wound yarn gauge
  const plyW = 0.5 * W; // one drafting ply
  const twR = 0.16 * W; // half the gap between the two twisting plies
  const yRoom = yHook - 0.1 * S - yCopBot;
  const pitch = Math.min(0.09 * T * S, yRoom / turns);
  const yCopTop = yCopBot + turns * pitch;
  const ySpan = yHook - yCopBot;
  const sL = clamp01((yHook - yCopTop) / ySpan);
  const rLead = 0.045 * S + 0.32 * W;
  const copR = (q: number): number => 0.07 * S + 0.72 * W + 0.03 * S * Math.sin(Math.PI * clamp01(q));

  // ---- timing envelopes over seconds
  const un = (t: number): number => clamp01(t / DURATION);
  const exit = (t: number): number =>
    t <= EXIT_START ? 1 : Math.max(0, 1 - ease.inCubic(clamp01((t - EXIT_START) / (EXIT_END - EXIT_START))));
  const spinTotal = (calm ? 1.15 : 3.0) * spinSpeed;
  const spin0 = fx.rand.range(0, TAU);
  const spinAngle = (t: number): number => spin0 + TAU * spinTotal * ease.inOut(un(t));
  const feed = (t: number): number => ease.inOut(clamp01((t - FEED_START) / (FEED_END - FEED_START)));
  const head = (t: number): number => ease.inOut(clamp01((t - WIND_START) / (WIND_END - WIND_START)));
  const strandHead = (t: number): number => ease.out(clamp01((t - STRAND_START) / (STRAND_FULL - STRAND_START)));
  const strandTail = (t: number): number => ease.inOut(clamp01((t - CONSUME_START) / (CONSUME_END - CONSUME_START)));
  const plyEnv = (t: number): number => clamp01((t - 0.05) / 0.1) * exit(t);
  const tuftEnv = (t: number): number => (1 - ease.inCubic(clamp01((t - 1.68) / 0.36))) * exit(t);
  const glintEnv = (t: number): number =>
    clamp01((t - 0.08) / 0.16) * (1 - ease.inCubic(clamp01((t - 1.96) / 0.18)));

  // ---- the loose wool tuft being drafted from, and the strand it feeds
  const tuftZ = 0.12;
  const tuftW = 0.36 * S * k;
  const tuftH = 0.3 * S * k;
  const tuftTilt = fx.rand.range(-0.12, 0.12);
  const tuftX = (t: number): number => draftReach * lerp(1, 0.58, feed(t));
  const tuftY = (t: number): number => 1.02 * S + 0.02 * S * Math.sin(t * 2.2 + 0.5);
  const hookTie: Vec3 = [0.09 * S, yHook, 0.02];

  // ---- floor contact shadow under the spindle: part of the spindle prop, so objects: false hides it with the wood
  fx.shape(disc, {
    name: 'spindle', space: 'ground', dur: DURATION, pos: [0.03 * S, 0.0],
    size: [(u) => 0.46 * S * k * exit(u * DURATION), (u) => 0.24 * S * k * exit(u * DURATION)],
    color: 'dark', color2: 'dark', glow: 0,
    alpha: (u) => 0.6 * keys([0, 0], [0.1, 1], [0.78, 1], [0.92, 0])(u), p: { radius: 0.9, hole: -0.1, bloom: 0.2 },
  });

  // ---- the spindle: shaft, whorl and spinning top crook (solid meshes standing on the floor)
  const spindleSize = (u: number): number => S * exit(u * DURATION);
  fx.mesh({
    name: 'spindle', geometry: SHAFT, size: spindleSize, count: 1, variation: 0, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.2, fallback: 'none',
  });
  fx.mesh({
    name: 'spindle', geometry: WHORL, size: spindleSize, count: 1, variation: 0, pos: [0, 0, 0],
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.65, emissive: 0.1, fallback: 'none',
  });
  fx.mesh({
    name: 'spindle', geometry: HOOK, size: spindleSize, count: 1, variation: 0, pos: [0, 0, 0],
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.2,
    rot: (u) => spinAngle(u * DURATION), fallback: 'none',
  });

  // ---- the yarn wound down the shaft from the hook: a helix ribbon in true 3D around the spindle
  const wrapSegs = Math.max(28, Math.ceil(12 * (turns + 0.6)));
  fx.ribbon({
    name: 'yarn', dur: DURATION, segments: wrapSegs,
    path: (s, u) => {
      const t = u * DURATION;
      const a = spinAngle(t);
      if (s < sL) {
        const q = s / Math.max(sL, 1e-4);
        const y = lerp(yHook, yCopTop, q);
        const ang = a + TAU * 0.25 * q;
        return [rLead * Math.cos(ang), y, rLead * Math.sin(ang)];
      }
      const q = clamp01((s - sL) / Math.max(1 - sL, 1e-4));
      const y = lerp(yCopTop, yCopBot, q);
      const rr = lerp(rLead, copR(q), ease.inOut(clamp01(q / 0.12)));
      const ang = a + TAU * (0.25 + turns * q);
      return [rr * Math.cos(ang), y, rr * Math.sin(ang)];
    },
    head: (u) => head(u * DURATION),
    tail: 0,
    width: (u) => {
      const t = u * DURATION;
      return W * exit(t) * clamp01(head(t) / 0.05);
    },
    taper: (q) => lerp(0.55, 1, clamp01(q / 0.06)),
    color: ['core', 'primary', 'secondary'],
    alpha: (u) => {
      const t = u * DURATION;
      return 1 - clamp01((t - 2.18) / 0.22);
    },
    glow: soft ? 0.35 : 0.1,
  });

  // ---- the drafting yarn: two plies twisting around each other from the fleece to the hook
  const plySegs = Math.max(28, Math.ceil(10 * twistTurns));
  for (const ply of [0, 1] as const) {
    fx.ribbon({
      name: 'yarn', dur: DURATION, segments: plySegs,
      path: (s, u) => {
        const t = u * DURATION;
        const g = Math.max(0, tuftEnv(t));
        const p0x = tuftX(t) - 0.78 * tuftW * g;
        const p0y = tuftY(t) + 0.26 * tuftH * g;
        const p0z = tuftZ;
        const ax = hookTie[0] - p0x, ay = hookTie[1] - p0y, az = hookTie[2] - p0z;
        const L = Math.hypot(ax, ay, az) || 1;
        const dx = ax / L, dy = ay / L, dz = az / L;
        const ux = dy, uy = -dx, uz = 0;
        const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
        const sag = 0.055 * S * Math.sin(Math.PI * s);
        const cx = p0x + ax * s;
        const cy = p0y + ay * s - sag;
        const cz = p0z + az * s;
        const sway = Math.sin(Math.PI * clamp01((s - 0.02) / 0.96)) ** 0.45;
        const phi = TAU * twistTurns * s - (spinAngle(t) - spin0) + (ply ? Math.PI : 0) + 0.6;
        const rx = twR * sway * Math.cos(phi);
        const ry = twR * sway * Math.sin(phi);
        return [cx + rx * ux + ry * vx, cy + rx * uy + ry * vy, cz + rx * uz + ry * vz];
      },
      head: (u) => strandHead(u * DURATION),
      tail: (u) => strandTail(u * DURATION),
      width: (u) => plyW * plyEnv(u * DURATION),
      taper: (q) => 0.55 + 0.45 * Math.sqrt(Math.sin(Math.PI * q)),
      color: ply ? 'accent' : 'primary',
      alpha: 1,
      glow: soft ? 0.3 : 0.1,
    });
  }

  // ---- loose fleece: the wool bunch and the fibres being drafted from it into the twisting strand
  fx.shape(woolTuft, {
    name: 'wool', dur: DURATION,
    pos: (u): Vec3 => {
      const t = u * DURATION;
      return [tuftX(t), tuftY(t), tuftZ];
    },
    size: [
      (u) => tuftW * Math.max(0, tuftEnv(u * DURATION)),
      (u) => tuftH * Math.max(0, tuftEnv(u * DURATION)),
    ],
    rot: (u) => 0.1 * Math.sin(u * 4.2 + 0.4) + tuftTilt,
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.45 : 0.12,
    p: {
      fray: 1,
      neck: (u) => 0.35 + 0.6 * feed(u * DURATION),
      bloom: soft ? 0.5 : 0.16,
    },
  });
  if (woolN > 0) {
    const puffX = 0.78 * draftReach;
    const puffY = 1.02 * S;
    fx.field({
      name: 'wool', at: 0.12, dur: 1.4, sprite: 'mote',
      count: 0, rate: woolN * fx.intensity,
      life: [0.4, 0.72],
      from3d: { shape: 'box', w: 0.4 * draftReach, h: 0.28 * S, d: 0.22 * S, at: [puffX, puffY, tuftZ] },
      dir: Math.PI - 0.35, spread: 1.15, tilt: 0.32, speed: [0.05, 0.55],
      gravity: 0.25, drag: 1, gravityZ: 0, dragZ: 0.9,
      flow: { strength: 0.3, scale: 0.18, scroll: 1.3, z: 0.12 },
      pull: { to: [0.38 * draftReach, 1.27 * S], over: (u) => ease.in(u) },
      size: [0.028 * T * k, 0.066 * T * k], aspect: [1.2, 2.4], sizeOver: (u) => 1 - 0.45 * u,
      color: ['core', 'primary', 'accent'], alphaOver: keys([0, 0], [0.1, 1], [0.55, 1], [1, 0]), glow: 0.5,
    });
  }

  // ---- the spinning glint that orbits the whorl rim, and a quick star as the cop finishes
  const glintSize = 0.135 * S * k * gleam;
  if (glintSize > 0) {
    fx.shape(burst, {
      name: 'glint', dur: DURATION,
      pos: (u): Vec3 => {
        const t = u * DURATION;
        const a = spinAngle(t) + 0.9;
        return [0.355 * S * Math.cos(a), yWhorlMid + 0.05 * S * Math.sin(a), 0.355 * S * Math.sin(a)];
      },
      size: (u) => glintSize * glintEnv(u * DURATION),
      rot: (u) => -0.4 + 0.3 * Math.sin(u * 9),
      color: 'core', color2: 'accent', glow: 0.8,
      p: { radius: 0.9, spikes: 4, sharp: 2.2, inner: 0.08, jitter: 0.22 },
    });
    const starEnv = keys([0, 0], [0.22, 1], [1, 0]);
    fx.shape(burst, {
      name: 'glint', at: WIND_END, dur: 0.32,
      pos: [0, (yCopTop + yCopBot) * 0.5, 0.1],
      size: (u) => 0.26 * S * k * gleam * starEnv(u),
      rot: (u) => u * 1.4,
      color: 'core', color2: 'accent', glow: 0.85,
      p: { radius: 1, spikes: 4, sharp: 2.4, inner: 0.06, jitter: 0.2 },
    });
  }

  fx.sound('whoosh', { at: 0.08, volume: 0.32, pitch: 1.05 });
  fx.sound('sparkle', { at: WIND_END, volume: 0.36, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.spindle-wool-yarn',
  title: 'Spindle spinning wool into yarn',
  category: 'ambient',
  use: 'Place on a workbench or beside a seated spinner to draw loose wool into a twisted strand and wind it onto a spindle.',
  find: {
    en: ['spindle twisting wool into yarn', 'drop spindle spinning', 'hand spinning wool', 'wool roving drafted into yarn', 'spinning thread on a spindle', 'spindle and fleece'],
    zh: ['纺锤捻羊毛', '羊毛纺成毛线', '手工纺纱', '纺锤绕线', '捻羊毛线'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  center: [0.38, 0.86],
  extent: 1.08,
  // With draftReach 1.4 and spindleScale 1.4 together, the fleece reaches x ~2.0 and the hook y ~2.3.
  extentMax: 1.7,
  kind: 'cord',
  objects: ['spindle'],
  params: {
    coilTurns: { default: 5, min: 3, max: 9, about: 'Number of yarn turns wound around the spindle shaft; rounded to a whole number.' },
    twistTurns: { default: 2.5, min: 1.2, max: 4.5, about: 'Turns of twist in the drafting strand between the fleece and the hook.' },
    spinSpeed: { default: 1, min: 0.5, max: 2, about: 'How briskly the spindle and its whorl glint spin.' },
    draftReach: { default: 0.85, min: 0.5, max: 1.4, about: 'How far the loose fleece is held out beside the spindle before it is drafted in.' },
    thickness: { default: 1, min: 0.6, max: 1.6, about: 'Gauge of the yarn and its twining plies.' },
    woolCount: { default: 60, min: 0, max: 110, about: 'Loose fibres drafted off the fleece each second; 0 for none.' },
    spindleScale: { default: 1, min: 0.7, max: 1.4, about: 'Overall size of the wooden spindle, shaft, whorl and hook.' },
    gleam: { default: 1, min: 0, max: 2, about: 'Size and strength of the glint spinning round the whorl rim and the finishing star; 0 for none.' },
  },
  variants: {
    homespun: {
      about: 'Thick cream homespun fleece wound on warm wooden spindle, chunky and slow.',
      colors: ['#e8d9b8', '#b89a66', '#7c5b36', '#fff7e6'],
      params: { thickness: 1.5, coilTurns: 4, twistTurns: 1.6, woolCount: 72, draftReach: 1.05 },
    },
    fineLinen: {
      about: 'Fine pale flax thread on a slim quick spindle: many thin turns and a tight twist.',
      colors: ['#e8f1ff', '#9db7d9', '#5f7fa8', '#ffffff'],
      params: { thickness: 0.62, coilTurns: 8, twistTurns: 4, spinSpeed: 1.8, woolCount: 22 },
    },
    indigo: {
      about: 'Deep indigo-dyed wool with a brighter twisting ply and a steady spindle.',
      colors: ['#5b78e8', '#2b3a8c', '#a9bfff', '#eef2ff'],
      params: { twistTurns: 3.2, thickness: 1.15, coilTurns: 6, woolCount: 58 },
    },
    mini: {
      about: 'A compact quick spin of a small spindle with a short draft and few fibres.',
      scale: 0.72,
      speed: 1.3,
      params: { draftReach: 0.55, coilTurns: 4, woolCount: 26, gleam: 0.7 },
    },
    bareSpindle: {
      about: 'The bare spindle alone drawing a plain twisted leader from a dry fleece without glint.',
      params: { woolCount: 0, gleam: 0, twistTurns: 3.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
