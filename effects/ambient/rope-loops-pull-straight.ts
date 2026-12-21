import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

type Params =
  | 'length'
  | 'loops'
  | 'loopSize'
  | 'thickness'
  | 'pull'
  | 'whip'
  | 'sparks'
  | 'tilt';

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Shared builder for the full and reduced-motion plays. */
function haulTaut(fx: Fx<Params>, calm: boolean): void {
  const { length, loops, loopSize, thickness, pull, whip, sparks, tilt } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const turns = Math.max(2, Math.round(loops));

  // Timing shares of the play: the loops settle, a pull front runs inward from both ends, and the last loop
  // snaps out at the middle at pullEnd.
  const pullStart = 0.08;
  const front = 0.11;
  const pullEnd = pullStart + pull;
  const snapT = pullEnd * D;
  const rem = Math.max(0.08, D - snapT);
  const snapDur = Math.min(0.34, rem);
  const pulseDur = Math.min(0.34, rem);

  // Per-play seeded choices, so two plays never draw the same hank of loops.
  const phase0 = fx.rand.range(0, TAU);
  const bulk = fx.rand.range(0, TAU);
  const twist0 = fx.rand.range(0, TAU);
  const tiltJit = fx.rand.range(0.86, 1.14);
  const leanJit = fx.rand.range(0.94, 1.06);

  const L = length;
  const span0 = Math.max(L * 0.32, L - turns * loopSize * 1.9);
  const whipAmp = calm ? whip * 0.1 : whip;

  // Camera for the 3D rope: slight yaw and downward pitch, perspective scale on depth z.
  const PERSP = 0.3;
  const YAW = 0.2;
  const PITCH = 0.14;
  const project = (x: number, y: number, z: number): Vec2 => {
    const px = x * k;
    const py = y * k;
    const pz = z * k;
    const sc = 1 / (1 + pz * PERSP);
    return [(px + pz * YAW) * sc, (py + pz * PITCH) * sc];
  };

  const spanAt = (u: number): number => {
    const t = clamp01((u - pullStart) / pull);
    return span0 + (L - span0) * smooth(t);
  };

  // Local loop radius: each loop is released once the pull front (running inward from both ends) reaches it.
  const ampAt = (s: number, u: number): number => {
    const d = Math.abs(2 * s - 1);
    const tr = pullStart + Math.max(0.02, pull - front) * (1 - d);
    const rel = smooth((u - tr) / front);
    const env = smooth(s / 0.06) * smooth((1 - s) / 0.06);
    return loopSize * env * (1 - rel);
  };

  // The rope in 3D: a chain of loops leaning into depth, flattening into a straight taut line, then shivering.
  const rope3D = (s: number, u: number): [number, number, number] => {
    const a = ampAt(s, u);
    const th = TAU * turns * s + phase0;
    const psi = tilt * tiltJit * (0.88 + 0.12 * Math.sin(th * 0.5 + bulk));
    let x = (s - 0.5) * spanAt(u) * leanJit + a * Math.cos(psi) * Math.sin(th);
    let y = a * Math.cos(th);
    let z = a * Math.sin(psi) * Math.sin(th) + a * 0.3 * Math.sin(th * 0.5 + bulk);
    const t = u * D - snapT;
    if (t > 0 && whipAmp > 0) {
      const mode = 0.8 * Math.sin(Math.PI * s) - 0.2 * Math.sin(3 * Math.PI * s);
      const env = whipAmp * Math.exp(-t * 8.5) * smooth(t / 0.03);
      y += env * mode * Math.sin(t * 33 + phase0);
      z += env * 0.5 * mode * Math.sin(t * 26 + phase0 + 1.2);
    }
    return [x, y, z];
  };
  const ropePoint = (s: number, u: number): Vec2 => {
    const [x, y, z] = rope3D(s, u);
    return project(x, y, z);
  };
  const twistTurns = Math.max(8, Math.round(L * 3.2));
  const braidPoint = (s: number, u: number): Vec2 => {
    const [x, y, z] = rope3D(s, u);
    const tw = twistTurns * TAU * s + twist0;
    const r = thickness * 0.24;
    return project(x, y + r * Math.cos(tw), z + r * Math.sin(tw));
  };
  const strandPoint = (s: number, u: number): Vec2 => {
    const [x, y, z] = rope3D(s, u);
    return project(x, y, z + thickness * 0.06);
  };

  // Ends swell in quickly, hold, and shrink shut so no flat theme leaves a ghost.
  const endFade = (u: number): number => smooth((1 - u) / 0.14);
  const envW = (u: number): number => smooth(u / 0.05) * endFade(u);
  const thick = thickness * k;
  const widthRope = (u: number): number => thick * envW(u);
  const widthStrand = (u: number): number => thick * 0.66 * envW(u);
  const widthBraid = (u: number): number => thick * 0.5 * envW(u);
  const widthCuff = (u: number): number => thick * 1.4 * envW(u);

  // ---- The rope: outer jacket, inner strand and a spiralling braid laid around the same 3D curve.
  const segments = 28 * turns;
  const full = { segments, head: 1, tail: 0, taper: () => 1, glow: soft ? 0.32 : 0, alpha: endFade };
  fx.ribbon({ ...full, name: 'rope', path: ropePoint, width: widthRope, color: 'secondary' });
  fx.ribbon({ ...full, name: 'strand', path: strandPoint, width: widthStrand, color: 'primary' });
  fx.ribbon({
    ...full, name: 'braid', path: braidPoint, width: widthBraid, color: 'accent',
    taper: s => 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(twistTurns * TAU * s + twist0)),
  });

  // Whipped bindings at the two rope ends.
  const cuffTaper = (q: number): number => 0.78 + 0.22 * Math.sin(Math.PI * q);
  for (const [tail, head] of [[0, 0.03], [0.97, 1]] as const) {
    fx.ribbon({
      name: 'cuffs', path: ropePoint, tail, head, segments: 4, taper: cuffTaper,
      width: widthCuff, color: ['accent', 'core', 'accent'], glow: soft ? 0.5 : 0, alpha: endFade,
    });
  }

  // ---- Snap at the middle where the last loop pulls out.
  const snapSizeCurve = keys([0, 0.18], [0.14, 1], [0.46, 0.62], [0.72, 0], [1, 0]);
  fx.shape(burst, {
    name: 'snap', at: snapT, dur: snapDur, pos: [0, 0],
    size: u => 0.95 * k * snapSizeCurve(u),
    rot: u => 0.25 + 0.5 * u,
    color: 'core', color2: 'accent', glow: soft ? 0.9 : 0.1,
    p: { radius: 0.92, spikes: 8, sharp: 2.1, inner: 0.1, jitter: 0.45 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'snap', at: snapT, dur: snapDur, pos: [0, 0],
      size: u => 1.35 * k * keys([0, 0.4], [0.14, 1], [1, 0])(u),
      color: 'core', color2: 'accent', glow: 1,
      alpha: u => keys([0, 0.7], [0.16, 0.85], [0.5, 0.35], [0.92, 0])(u),
      p: { radius: 0.92, power: 2.1 },
    });
  }

  // Two bright pulses race from the middle out to the ends along the taut line.
  const snapGu = (u: number): number => clamp01((snapT + u * pulseDur) / D);
  const pulsePath = (s: number, u: number): Vec2 => ropePoint(s, snapGu(u));
  const pulseWidth = (u: number): number => thick * 1.35 * (1 - smooth((u - 0.45) / 0.55));
  const spread = (u: number): number => 0.5 * ease.outCubic(clamp01(u * 1.2));
  const bw = 0.045;
  for (const side of [-1, 1] as const) {
    const center = (u: number): number => 0.5 + side * spread(u);
    fx.ribbon({
      name: 'snap', at: snapT, dur: pulseDur, segments: 28, path: pulsePath, width: pulseWidth,
      tail: u => clamp01(center(u) - bw), head: u => clamp01(center(u) + bw),
      color: ['accent', 'core', 'accent'], glow: soft ? 0.85 : 0.15,
    });
  }

  // Fibres kicked off the rope in 3D where the loops cinch out.
  const fiberLife = Math.max(0.12, rem * 0.9);
  fx.sprites({
    name: 'fibers', at: snapT, sprite: 'spark',
    count: Math.max(2, Math.round(sparks * fx.intensity)),
    life: [0.3 * fiberLife, fiberLife],
    from: { shape: 'disc', r: 0.06 * k, at: [0, 0] },
    flight: { from3d: { shape: 'sphere', r: 0.07 * k, at: [0, 0, 0] } },
    speed: [1.8 * k, 5.2 * k],
    drag: 4.8,
    gravity: 3.4,
    size: [0.042 * k, 0.088 * k],
    aspect: [2, 4.4],
    rot: 'velocity',
    sizeOver: fall(0.3, ease.out),
    alphaOver: fall(0.25, ease.out),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.25,
  });

  // Floor shadow that stretches as the hank pulls out, grounding the rope in the scene.
  const shadowEnv = (u: number): number => smooth(u / 0.07) * smooth((1 - u) / 0.13);
  const shadowHalfW = (u: number): number => (spanAt(u) * 0.5 + loopSize * 0.55 + 0.1) * k * shadowEnv(u);
  if (soft) {
    fx.shape(glow, {
      name: 'shadow', space: 'ground', pos: [0, -0.58 * k],
      size: [
        u => shadowHalfW(u),
        u => (0.24 + loopSize * 0.22 + thickness * 0.45) * k * shadowEnv(u) * 1.35,
      ],
      color: 'dark', color2: 'dark', glow: 0,
      alpha: u => 0.34 * shadowEnv(u),
      p: { radius: 0.96, power: 1.7 },
    });
  } else {
    fx.shape(disc, {
      name: 'shadow', space: 'ground', pos: [0, -0.52 * k],
      size: [
        u => shadowHalfW(u) * 0.96,
        u => (0.09 + thickness * 0.35) * k * shadowEnv(u),
      ],
      color: 'dark', color2: 'dark', glow: 0,
      p: { radius: 0.88, hole: -0.12, bloom: 0.3 },
    });
  }

  fx.sound('whoosh', { at: 0, volume: 0.24, pitch: 0.7 });
  fx.sound('sweep', { at: snapT, volume: 0.16, pitch: 1.15 });
  fx.sound('hit', { at: snapT, volume: 0.24, pitch: 1.1 });
  fx.feel({ at: snapT, shake: 0.14, zoom: 0.02 });
}

export default defineEffect({
  id: 'ambient.rope-loops-pull-straight',
  title: 'Rope loops pulled straight',
  category: 'ambient',
  use: 'Play at the centre of a slack rope or tether as it is hauled taut, so its loose loops pull out into a straight line.',
  find: {
    en: ['rope loops pulling straight', 'slack rope pulled taut', 'coiled rope snapping straight', 'rope loops cinching out', 'cord pulled tight straight line'],
    zh: ['绳圈拉直', '松绳拉紧', '盘绳拉直', '绳索绷直'],
  },
  events: ['charge.release'],
  timing: 'once',
  duration: 1.5,
  extent: 2.6,
  extentMax: 3.3,
  kind: 'cord',
  objects: [],
  params: {
    length: { default: 4.4, min: 3.2, max: 5.6, about: 'Length of the rope once it is pulled straight.' },
    loops: { default: 3, min: 2, max: 4, about: 'Number of loose loops along the slack rope.' },
    loopSize: { default: 0.42, min: 0.28, max: 0.56, about: 'Radius of each loose loop before the pull.' },
    thickness: { default: 0.2, min: 0.12, max: 0.28, about: 'Diameter of the rope.' },
    pull: { default: 0.46, min: 0.28, max: 0.62, about: 'Share of the play spent pulling the loops straight.' },
    whip: { default: 0.16, min: 0.04, max: 0.28, about: 'How hard the taut line shivers after it snaps straight.' },
    sparks: { default: 20, min: 4, max: 36, about: 'Fibres kicked off the rope where the last loop snaps out.' },
    tilt: { default: 0.46, min: 0.24, max: 0.78, about: 'How far each loop leans into depth.' },
  },
  variants: {
    dockLine: {
      about: 'A heavy, short hawser that snaps straight with few stray fibres.',
      params: { thickness: 0.24, length: 3.8, loops: 2, loopSize: 0.5, sparks: 8, whip: 0.22 },
      colors: ['#c98a4b', '#6b3f24', '#ffe2a8'],
    },
    ropeTrick: {
      about: 'A light show cord with four tight overlapping loops that whips straight with a sharp shiver.',
      params: { loops: 4, loopSize: 0.34, thickness: 0.13, whip: 0.28, sparks: 30, pull: 0.36 },
      colors: ['#3cf0ff', '#1557c8', '#ffffff'],
    },
    lazyPull: {
      about: 'A slow, gentle haul that opens the loops with a quiet settle and almost no fibres.',
      params: { pull: 0.62, whip: 0.05, sparks: 4, loopSize: 0.5, loops: 2, tilt: 0.7 },
      speed: 0.85,
    },
    waterRescue: {
      about: 'A bright high-visibility orange rescue line with foam-white fibres that unfurls long and straight over a deep blue water shadow.',
      params: { length: 5.6, loops: 2, loopSize: 0.34, thickness: 0.17, pull: 0.4, whip: 0.12, sparks: 28, tilt: 0.58 },
      colors: ['#ff8a1f', '#c24a12', '#fff3d0'],
      speed: 1.12,
      scale: 1.06,
      glow: 1.3,
      parts: { shadow: { colors: ['#1a6f9e'], opacity: 0.6 } },
    },
  },
  build(fx) { haulTaut(fx, false); },
  reduced(fx) { haulTaut(fx, true); },
});
