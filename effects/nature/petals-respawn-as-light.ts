import { clamp01, defineEffect, ease, keys, ramp, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Controls = 'count' | 'spread' | 'size' | 'rise' | 'halo' | 'motes' | 'swirl' | 'hold';

const D = 2.6;
const SMOOTH = (v: number) => ease.inOut(clamp01(v));

// A fallen petal in its own ground plane: narrow claw, broad body and a shallow notch at the tip.
const PETAL_OUTLINE: Vec2[] = [
  [0.1, -1], [0.34, -0.72], [0.54, -0.18], [0.54, 0.34], [0.4, 0.74], [0.12, 1], [0, 0.88],
  [-0.12, 1], [-0.4, 0.74], [-0.54, 0.34], [-0.54, -0.18], [-0.34, -0.72], [-0.1, -1],
];
const PETAL_SOLID = { kind: 'extrude' as const, outline: PETAL_OUTLINE, depth: 0.11, bevel: 0.02 };

function make(fx: Fx<Controls>, calm: boolean) {
  const { count, spread, size, rise, halo, motes, swirl, hold } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.28 : 1;
  const n = Math.max(1, Math.round(count * fx.intensity));
  const t0 = hold;
  const turn = fx.rand.range(0, TAU);
  const phase = fx.rand.range(0, TAU);
  const flick = fx.rand.range(0.88, 1.12);
  const riseK = rise / 1.72;
  const w = 2 * spread * 1.12;
  const flat = fx.look.solid > 0;

  // The petal ring rests on the floor glowing, then lifts and dissolves from its edges into light.
  const liftStart = t0 + 0.22;
  const petalHeight = (u: number): [number, number, number] => [
    0, 0, 0.78 * rise * SMOOTH((u * D - liftStart) / 0.9),
  ];
  const dissolve = (u: number) => clamp01((u * D - t0 - 0.52) / 0.78);
  const petalSize = (u: number) => {
    const t = u * D;
    const swell = 1 + 0.05 * ease.outCubic(clamp01((t - t0) / 0.36));
    const p = dissolve(u);
    return size * k * swell * (1 - ease.inCubic(p));
  };
  const petalTilt = (u: number) => 0.03 + 0.88 * motion * SMOOTH((u * D - t0) / 1.2);
  fx.mesh({
    name: 'petals', space: 'ground', geometry: PETAL_SOLID, count: n, radius: spread, rot: turn,
    variation: 0.6, pos: petalHeight, size: petalSize, tilt: petalTilt, spin: 0.62 * motion * flick,
    erode: u => SMOOTH(dissolve(u)), color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.72, emissive: 0.46, fallback: 'none',
  });

  // Light pooled on the ground where the petals lay: a soft wash in soft styles, a solid pool in flat ones.
  fx.shape(flat ? disc : glow, {
    name: 'groundGlow', space: 'ground', dur: D, pos: [0, 0],
    color: flat ? 'accent' : 'secondary', color2: flat ? 'secondary' : 'accent', glow: 0.5,
    size: u => {
      const t = u * D;
      const open = 0.52 + 0.48 * ease.outCubic(clamp01((t - 0.06) / (t0 + 0.55)));
      return halo * k * (flat ? 0.62 : 1) * open;
    },
    alpha: u => {
      const t = u * D;
      const up = ease.outCubic(clamp01(t / 0.22));
      const down = 1 - SMOOTH((t - (D - 0.95)) / 0.7);
      return up * down;
    },
    p: flat ? { radius: 0.86, hole: -0.1, bloom: 0.9 } : { radius: 1, power: 2 },
  });

  // A ring of light rolls outward along the floor as the petals release it.
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: t0 * 0.72, dur: 1.05, pos: [0, 0], size: halo * k,
    color: 'accent', color2: 'primary', glow: 0.62,
    alpha: keys([0, 0], [0.12, 1], [0.66, 0.8], [1, 0]),
    p: { radius: ramp(0.2, 0.9, ease.outCubic), width: keys([0, 0.03], [0.16, 0.086], [0.62, 0.05], [1, 0]) },
  });

  // Light motes lift off the whole petal patch and curl upward in depth.
  const motesEmit = Math.max(0.2, Math.min(0.72, D - 0.06 - t0 - 1.02));
  fx.field({
    name: 'motes', sprite: 'mote', at: t0, count: Math.round(motes * fx.intensity), emit: motesEmit,
    life: [0.55, 1.02], from: { shape: 'box', w, h: 0.08, at: [0, 0.06] },
    from3d: { shape: 'box', w, h: 0.08, d: w, at: [0, 0.06, 0] },
    dir: Math.PI / 2, spread: 0.88, speed: [0.25 * riseK, 0.85 * riseK],
    gravity: -1.75 * rise, drag: 0.7,
    flow: { strength: swirl * 0.55 * motion, scale: 0.62, scroll: 0.85, z: swirl * 0.55 * motion },
    size: [0.045 * k, 0.1 * k], sizeOver: keys([0, 0], [0.1, 1], [0.55, 0.92], [0.88, 0.42], [1, 0]),
    alphaOver: keys([0, 0], [0.07, 1], [0.6, 0.92], [1, 0]),
    color: ['core', 'secondary', 'accent'], glow: 0.92,
  });

  // A few glowing petal marks drift up among the motes, the old petals rewoven as light.
  const lightsEmit = Math.max(0.2, Math.min(0.66, D - 0.06 - t0 - 0.06 - 0.96));
  fx.field({
    name: 'petalLights', sprite: 'petal', at: t0 + 0.06, count: Math.round(18 * fx.intensity), emit: lightsEmit,
    life: [0.62, 0.96], from: { shape: 'box', w, h: 0.08, at: [0, 0.1] },
    from3d: { shape: 'box', w, h: 0.08, d: w, at: [0, 0.1, 0] },
    dir: Math.PI / 2, spread: 1.0, speed: [0.35 * riseK, 1.0 * riseK],
    gravity: -1.35 * rise, drag: 0.8,
    flow: { strength: swirl * 0.7 * motion, scale: 0.75, scroll: 0.7, z: swirl * 0.65 * motion },
    spin: [-1.6, 1.6], size: [0.07 * k, 0.15 * k], aspect: [0.72, 1.0],
    sizeOver: keys([0, 0], [0.15, 1], [0.6, 0.9], [1, 0.1]),
    alphaOver: keys([0, 0], [0.12, 1], [0.65, 0.85], [1, 0]),
    color: ['accent', 'secondary', 'primary'], glow: 0.85,
  });

  // A twisting band of light climbs from the petal ring to the bloom point.
  const colAt = t0 + 0.15;
  const colDur = D - colAt - 0.18;
  const colTop = rise * 0.96;
  const swirlEff = swirl * motion;
  const turns = 0.9 + 0.8 * swirlEff;
  const spiral = 0.3 * rise * (0.35 + 0.65 * swirlEff);
  fx.ribbon({
    name: 'column', at: colAt, dur: colDur, segments: 32, glow: 0.9,
    path: s => {
      const ang = phase + s * turns * TAU;
      const r = spiral * (0.55 + 0.45 * Math.sin(Math.PI * clamp01(s)));
      return [Math.cos(ang) * r, colTop * s, Math.sin(ang) * r];
    },
    head: u => ease.outCubic(clamp01(u / 0.42)),
    tail: u => SMOOTH((u - 0.56) / 0.4),
    width: u => 0.16 * k * (0.7 + 0.5 * swirl) * ease.outCubic(clamp01(u / 0.22))
      * (1 - SMOOTH((u - 0.74) / 0.22)),
    taper: s => 0.22 + 0.78 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.6),
    color: ['secondary', 'secondary', 'primary', 'accent', 'core'],
  });

  // Where the risen light gathers and releases as a soft star.
  const bloomAt = t0 + 0.96;
  const bloomDur = Math.min(0.7, D - bloomAt - 0.05);
  const bloomR = (0.52 + 0.16 * riseK) * k;
  fx.shape(burst, {
    name: 'bloom', at: bloomAt, dur: bloomDur, pos: [0, rise * 0.93, 0],
    size: keys([0, 0], [0.22, bloomR], [0.52, bloomR * 0.92], [1, 0]),
    rot: u => phase + u * 0.5, color: 'accent', color2: 'core', glow: 0.95,
    alpha: keys([0, 0], [0.16, 1], [0.56, 0.86], [1, 0]),
    p: { radius: 0.92, spikes: 8, sharp: 1.5, inner: 0.16, jitter: 0.25 },
  });

  fx.sound('rise', { at: t0 * 0.55, pitch: 1.12, volume: 0.2 });
  fx.sound('chime', { at: bloomAt + 0.06, pitch: 1.28, volume: 0.24 });
}

export default defineEffect({
  id: 'nature.petals-respawn-as-light',
  title: 'Fallen petals respawn as light',
  category: 'nature',
  use: 'Play over a patch of fallen petals on the ground as they glow, lift and respawn as rising light.',
  find: {
    en: ['fallen petals respawn as light', 'petals turning into light', 'dead petals rise as glowing motes', 'petal respawn light', 'fallen blossom light resurrection'],
    zh: ['落花化作光重生', '花瓣化作光粒升起', '落英化光', '残花化光复苏'],
  },
  events: ['respawn', 'spawn'],
  timing: 'once', duration: D,
  center: [0, 1.05], extent: 2.1, extentMax: 2.9,
  kind: 'motes', objects: ['petals'], elemental: true,
  params: {
    count: { default: 9, min: 4, max: 14, about: 'Number of fallen petals lying on the ground.' },
    spread: { default: 1.02, min: 0.62, max: 1.42, about: 'Radius of the loose ring of fallen petals.' },
    size: { default: 0.34, min: 0.22, max: 0.44, about: 'Half-length of a fallen petal in units.' },
    rise: { default: 1.72, min: 0.95, max: 2.3, about: 'Height the respawned light climbs above the ground.' },
    halo: { default: 1.15, min: 0.65, max: 1.6, about: 'Radius of the soft light spreading over the ground.' },
    motes: { default: 170, min: 60, max: 300, about: 'Number of light motes the petals release.' },
    swirl: { default: 0.62, min: 0.12, max: 1.2, about: 'How strongly the rising light curls and twists.' },
    hold: { default: 0.42, min: 0.16, max: 0.85, about: 'Seconds the petals rest glowing before they lift.' },
  },
  variants: {
    cherryBlossom: {
      about: 'Soft pink petals scattered wider lift into a slow spring bloom of light.',
      colors: ['#ff9cc0', '#c84e88', '#ffe0ec'],
      params: { count: 12, spread: 1.28, size: 0.3, swirl: 0.45, motes: 210, hold: 0.5 }, speed: 0.95,
    },
    emberFall: {
      about: 'A few dry amber petals crack into warm embers that stream straight up.',
      colors: ['#ffb347', '#b34a1c', '#fff0a8'],
      params: { count: 6, size: 0.4, rise: 2.15, motes: 260, swirl: 1.05, halo: 0.9, hold: 0.28 }, speed: 1.12,
    },
    moonGarden: {
      about: 'Pale blue-white petals lift slowly into a tall twisting shaft of cool light.',
      colors: ['#9fd4ff', '#3d63b8', '#e8f7ff'],
      params: { count: 9, rise: 2.05, spread: 0.85, swirl: 1.12, halo: 1.45, hold: 0.62, motes: 140 }, speed: 0.86,
    },
    tinyDrift: {
      about: 'A small quiet patch of petals gives off a gentle low wisp of light.',
      scale: 0.78,
      params: { count: 5, spread: 0.72, size: 0.28, rise: 1.1, halo: 0.75, motes: 90, swirl: 0.3, hold: 0.34 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
