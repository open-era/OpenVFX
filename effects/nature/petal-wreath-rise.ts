import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';

type Param = 'count' | 'radius' | 'petalSize' | 'lift' | 'speed' | 'tilt' | 'shed' | 'glow';

/** Yaw of the ring plane about the vertical axis, in radians: it opens the wreath's depth. */
const YAW = 0.34;
/** Time in seconds the ring takes to open from a single petal. */
const OPEN = 0.42;
/** Seconds at the end over which the wreath dims and lets go. */
const LEAVE = 0.58;

function make(fx: Fx<Param>, calm: boolean): void {
  const { count, radius, petalSize, lift, speed, tilt, shed, glow: glowAmt } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const soft = fx.look.edge > 0.2;
  const R = radius * k;
  const petal = petalSize * k;
  const liftAmt = lift * k * (calm ? 0.42 : 1);
  const cosY = Math.cos(YAW);
  const sinY = Math.sin(YAW);
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const phase = fx.rand.angle();
  // The wreath rests on the floor at the start: its lowest petal just touches the ground.
  const H0 = R * cosT + petal * 0.7;
  const depart = D - LEAVE - 0.04;

  const rnd = (i: number, kk: number): number => {
    const x = Math.sin(i * 12.9898 + kk * 78.233 + phase) * 43758.5453;
    return x - Math.floor(x);
  };
  const appear = (t: number): number => ease.outCubic(clamp01(t / OPEN));
  const leave = (t: number): number => 1 - ease.inCubic(clamp01((t - depart) / LEAVE));
  const height = (t: number): number => H0 + liftAmt * ease.inOut(clamp01(t / (D * 0.82)));
  const spinT = (t: number): number => (calm ? 0 : TAU * speed * ease.inOut(clamp01(t / (D * 0.95))));
  // Point on the wreath's ring in space, [right, height, depth toward the viewer].
  const ringPos = (th: number, h: number, rr: number): [number, number, number] => {
    const c = Math.cos(th) * rr;
    const s = Math.sin(th) * rr;
    return [c * cosY, h + s * cosT, -c * sinY + s * sinT];
  };
  const radial2d = (th: number): number => Math.atan2(Math.sin(th) * cosT, Math.cos(th) * cosY);

  // ---- 1. the wreath: a ring of glowing petals turning around its hub and lifting skyward
  const loopWidth = (0.06 + 0.04 * glowAmt) * k;
  const loopPath = (s: number, u: number): [number, number, number] => ringPos(TAU * s, height(u * D), R * 1.01);
  const loopIn = (t: number): number => 0.3 + 0.7 * ease.outCubic(clamp01(t / 0.5));
  const loopOut = (t: number): number => 1 - ease.inCubic(clamp01((t - depart) / (LEAVE - 0.06)));
  const loopHead = (u: number): number => ease.outCubic(clamp01((u * D) / (OPEN + 0.08)));
  const ribbonAlpha = (u: number): number => (soft
    ? keys([0, 0], [0.015, 1], [0.86, 1], [0.965, 0])(u)
    : (u > 0.002 && u < 0.965 ? 1 : 0));

  if (soft) {
    fx.ribbon({
      name: 'wreath', dur: D, path: loopPath, head: loopHead, tail: 0, segments: 48,
      width: (u) => loopWidth * 2.6 * loopIn(u * D) * loopOut(u * D),
      taper: () => 1, color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
      alpha: (u) => 0.2 * appear(u * D) * leave(u * D) * (u < 0.965 ? 1 : 0), glow: 0.7,
    });
  }

  fx.sim<Record<string, never>>({
    name: 'wreath',
    init: () => ({}),
    step: () => {},
    draw(_state, pen, t, io) {
      if (io.density <= 0 || t >= D) return;
      const env = appear(t) * leave(t);
      if (env <= 0.002) return;
      const n = Math.max(3, Math.round(count * Math.min(1.6, k) * clamp01(io.density) * (calm ? 0.75 : 1)));
      const h = height(t);
      const turn = spinT(t);
      const breathe = 1 + 0.06 * Math.sin(TAU * 0.9 * t + phase);
      const outerCol = (i: number): Role => (i % 4 === 0 ? 'primary' : i % 4 === 1 ? 'accent' : i % 4 === 2 ? 'secondary' : 'core');
      const innerCol = (i: number): Role => (i % 4 === 0 ? 'accent' : i % 4 === 1 ? 'core' : i % 4 === 2 ? 'primary' : 'secondary');

      // Soft bloom behind each outer petal so the wreath reads as glowing light.
      if (soft) {
        for (let i = 0; i < n; i += 1) {
          const th = turn + (i * TAU) / n;
          const p = ringPos(th, h, R);
          pen.mark({
            x: p[0], y: p[1], z: p[2], size: petal * 1.7 * env * breathe, sprite: 'glow',
            color: outerCol(i), alpha: 0.26 * glowAmt * env, glow: 1,
          });
        }
      }

      // Outer ring of broad petals, pointing outward from the hoop.
      for (let i = 0; i < n; i += 1) {
        const th = turn + (i * TAU) / n + 0.03 * Math.sin(TAU * 0.6 * t + 2.4 * i);
        const p = ringPos(th, h, R);
        const flutter = 1 + 0.08 * Math.sin(TAU * 1.3 * t + i * 2.1 + phase);
        const rad = radial2d(th) + 0.07 * Math.sin(TAU * 0.9 * t + i) + (i % 2 ? 0.16 : -0.16);
        pen.mark({
          x: p[0], y: p[1], z: p[2], size: petal * env * flutter * (0.88 + 0.24 * rnd(i, 1)),
          sprite: 'petal', color: outerCol(i), rot: rad, aspect: 1.0 + 0.2 * rnd(i, 2), glow: 0.24 * glowAmt,
        });
      }

      // Inner ring of smaller petals, offset half a step to fill the gaps.
      const m = Math.max(3, Math.round(n * 0.9));
      const Rin = R * 0.74;
      for (let i = 0; i < m; i += 1) {
        const th = turn + ((i + 0.5) * TAU) / m + 0.03 * Math.sin(TAU * 0.6 * t + 2.4 * i + 1.7);
        const p = ringPos(th, h, Rin);
        const rad = radial2d(th) + 0.1 + 0.06 * Math.sin(TAU * 1.1 * t + i + phase);
        pen.mark({
          x: p[0], y: p[1], z: p[2], size: petal * 0.6 * env * breathe * (0.88 + 0.22 * rnd(i, 3)),
          sprite: 'petal', color: innerCol(i), rot: rad, aspect: 1.0, glow: 0.2 * glowAmt,
        });
      }
    },
  });

  fx.ribbon({
    name: 'wreath', dur: D, path: loopPath, head: loopHead, tail: 0, segments: 56,
    width: (u) => loopWidth * loopIn(u * D) * loopOut(u * D),
    taper: () => 1, color: ['accent', 'primary', 'secondary', 'primary', 'accent', 'primary', 'secondary', 'primary', 'accent'],
    alpha: ribbonAlpha, glow: 0.4,
  });

  // ---- 2. soft halo of light at the centre of the wreath
  if (soft) {
    fx.shape(glow, {
      name: 'halo', dur: D, pos: (u) => [0, height(u * D), 0],
      size: (u) => R * (1.1 + 0.3 * glowAmt) * (0.55 + 0.45 * appear(u * D)) * (0.65 + 0.35 * leave(u * D)),
      color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => glowAmt * 0.3 * appear(u * D) * leave(u * D) * (0.85 + 0.15 * Math.sin(TAU * 1.1 * u * D)),
      p: { radius: 0.92, power: 1.8 },
    });
  }

  // ---- 3. glowing contact marks on the floor where the wreath left the ground
  if (soft) {
    fx.shape(glow, {
      name: 'floorRing', space: 'ground', dur: D, pos: [0, 0, 0],
      size: R * 1.15, color: 'secondary', color2: 'primary', glow: 0.7,
      alpha: keys([0, 0], [0.05, 0.62], [0.32, 0.56], [0.58, 0]),
      p: { radius: 0.95, power: 1.7 },
    });
  }
  const ringFade = (u: number): number => 1 - ease.inCubic(clamp01((u * D - 0.3) / 1.15));
  fx.shape(ring, {
    name: 'floorRing', space: 'ground', dur: D, pos: [0, 0, 0],
    size: R * 1.35, color: 'accent', color2: 'primary', glow: 0.85,
    alpha: (u) => (soft ? ringFade(u) : (ringFade(u) > 0.02 ? 1 : 0)),
    p: {
      radius: (u) => 0.2 + 0.46 * ease.outCubic(clamp01((u * D) / 0.85)),
      width: (u) => (0.1 + 0.03 * glowAmt) * ringFade(u),
      bloom: ringFade,
    },
  });

  // ---- 4. loose glowing petals shed by the rising wreath
  const mid = H0 + liftAmt * 0.45;
  const shedN = Math.round(shed * fx.intensity * (calm ? 0.5 : 1));
  fx.sprites({
    name: 'shed', sprite: 'petal', count: shedN, at: 0.42, emit: 1.55, life: [0.7, 1.14],
    from: { shape: 'ring', r: R * 0.86, at: [0, mid] },
    flight: { from3d: { shape: 'sphere', at: [0, mid, 0], r: R * 0.58 }, dragZ: 0.6, flowZ: 0.14 },
    speed: [0.06, 0.3], gravity: -0.42, drag: 0.85,
    size: [petal * 0.45, petal * 0.7], aspect: [1.15, 1.65], rot: [0, TAU], spin: [-1.6, 1.6],
    sizeOver: keys([0, 0.3], [0.12, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.66, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.85,
  });

  // ---- 5. fine glowing motes lifting off around the wreath in space
  const moteN = Math.round(shed * 1.4 * fx.intensity * (calm ? 0.5 : 1));
  fx.field({
    name: 'motes', sprite: 'mote', count: moteN, at: 0.34, emit: 1.6, life: [0.62, 1.06],
    from3d: { shape: 'sphere', at: [0, mid, 0], r: R * 0.7 },
    speed: [0.05, 0.3], gravity: -0.36, drag: 0.8, dragZ: 0.8,
    size: [0.055, 0.095], sizeOver: keys([0, 0.6], [0.2, 1], [0.7, 0.75], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 1,
    flow: { strength: 0.22, scale: 0.6, scroll: 0.8, z: 0.16 },
  });

  // ---- 6. the light the wreath carries skyward
  fx.light({
    name: 'wreath', color: 'primary', dur: D, pos: [0, H0 + liftAmt * 0.55, 0],
    radius: R * 2.6, intensity: (u) => 1.4 * appear(u * D) * leave(u * D) * (0.75 + 0.25 * glowAmt),
  });

  fx.sound('rise', { volume: 0.42, pitch: 1.12 });
  fx.sound('sparkle', { at: 0.85, volume: 0.24, pitch: 1.28 });
  fx.sound('chime', { at: D * 0.62, volume: 0.2, pitch: 1.1 });
}

export default defineEffect({
  id: 'nature.petal-wreath-rise',
  title: 'Glowing petal wreath',
  category: 'nature',
  use: 'Play where a luminous ring of petals should rise skyward intact, such as a nature spell, a blessing or a level-up flourish.',
  find: {
    en: ['glowing petal ring lifting skyward', 'petal wreath rising', 'luminous flower ring rise', 'glowing petal wreath', 'rising ring of petals'],
    zh: ['发光花瓣环升空', '花瓣光环上升', '光瓣花环上浮', '花瓣环向上飘'],
  },
  events: ['spell.cast', 'levelup'],
  timing: 'once',
  duration: 3.2,
  extent: 2.9,
  extentMax: 3.7,
  center: [0, 1.575],
  kind: 'orbit',
  objects: [],
  params: {
    count: { default: 14, min: 8, max: 22, about: 'Number of petals around the wreath ring.' },
    radius: { default: 1.05, min: 0.7, max: 1.4, about: 'Radius of the petal ring in units.' },
    petalSize: { default: 0.3, min: 0.17, max: 0.4, about: 'Half length of a petal in units.' },
    lift: { default: 1.75, min: 0.9, max: 2.5, about: 'Height the wreath climbs above its resting place, in units.' },
    speed: { default: 0.75, min: 0, max: 1.6, about: 'Turns the petals orbit the ring while it lifts (0 for no turn).' },
    tilt: { default: 0.46, min: 0.15, max: 0.9, about: 'Radians the ring leans toward the viewer, opening its depth.' },
    shed: { default: 18, min: 6, max: 36, about: 'Number of loose petals and motes it sheds on the way up.' },
    glow: { default: 0.8, min: 0.3, max: 1, about: 'Strength of the light halo and petal bloom.' },
  },
  variants: {
    sakura: {
      about: 'A broad pink blossom wreath turns lazily and sheds a drift of petals.',
      colors: ['#ff8fb8', '#c02a6a', '#ffd0e2', '#fff5fa'],
      params: { count: 18, petalSize: 0.31, speed: 0.42, tilt: 0.62, shed: 26 },
    },
    ember: {
      about: 'A fiery orange wreath climbs fast and showers glowing embers.',
      colors: ['#ff8a2b', '#b82c1e', '#ffe38a', '#fff8dc'],
      speed: 1.2,
      params: { lift: 2.2, shed: 34, glow: 0.95, tilt: 0.36 },
    },
    tiny: {
      about: 'A small quick wreath with few petals and little shedding for tight spaces.',
      params: { radius: 0.74, petalSize: 0.2, count: 9, lift: 1.15, shed: 6, speed: 1 },
    },
    vigil: {
      about: 'A slow deep-blue wreath that barely turns and hangs high with a wide halo.',
      colors: ['#7fb6ff', '#283f8f', '#d9ecff', '#ffffff'],
      params: { speed: 0.18, lift: 1.4, shed: 10, glow: 0.95, tilt: 0.55 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
