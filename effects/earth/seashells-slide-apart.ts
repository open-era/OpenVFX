import { defineEffect, ease } from '../../core/index.ts';
import { skiddingShell } from '../../shapes/seashells-slide-apart.ts';

type ParamName =
  | 'shellSize'
  | 'ribs'
  | 'slide'
  | 'skid'
  | 'sandCount'
  | 'grainSize'
  | 'kick'
  | 'fan'
  | 'dust'
  | 'rut';

const smooth = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

const DURATION = 1.7;
const GRIT_BURSTS = 3;
const DUST_BURSTS = 2;
const GRIT_AT = { left: [0, 0.34, 0.68], right: [0.16, 0.5, 0.84] } as const;
const DUST_AT = { left: [0.06, 0.54], right: [0.28, 0.78] } as const;

export default defineEffect({
  id: 'earth.seashells-slide-apart',
  title: 'Seashells slide apart',
  category: 'earth',
  use: 'Play at the centre of two seashells resting on sand when they skid apart and kick sand up from their edges.',
  find: {
    en: [
      'seashells sliding apart kicking sand',
      'two shells skidding apart in sand',
      'shells slide apart spraying grit',
      'seashell pair parting on a beach',
      'skidding scallop shells sand spray',
    ],
    zh: ['贝壳滑开扬起沙子', '两枚贝壳向两侧滑开', '贝壳分开踢起沙砾', '沙滩贝壳滑行'],
  },
  events: ['dash'],
  timing: 'once',
  duration: DURATION,
  extent: 3.3,
  extentMax: 3.9,
  center: [0, 0.3],
  kind: 'spray',
  objects: ['shells'],
  params: {
    shellSize: { default: 0.78, min: 0.62, max: 0.94, about: 'Half-height of each shell in units.' },
    ribs: { default: 7, min: 5, max: 10, about: 'Number of flutes fanning across each shell.' },
    slide: { default: 1, min: 0.78, max: 1.4, about: 'Distance each shell skids away from the centre in units.' },
    skid: { default: 0.82, min: 0.6, max: 1.08, about: 'Seconds the shells take to skid apart.' },
    sandCount: { default: 120, min: 48, max: 180, about: 'Grains of sand thrown from the edges of both shells.' },
    grainSize: { default: 0.08, min: 0.05, max: 0.11, about: 'Half-width of a thrown grain of sand.' },
    kick: { default: 3.3, min: 2.5, max: 4.9, about: 'Launch speed of the kicked sand in units per second.' },
    fan: { default: 0.85, min: 0.55, max: 1.3, about: 'How widely the kicked sand fans out, in radians.' },
    dust: { default: 0.85, min: 0.55, max: 1.1, about: 'Size of the pale dust clouds kicked up beside the shells.' },
    rut: { default: 0.24, min: 0.14, max: 0.36, about: 'Width of the sand furrow left between the shells in units.' },
  },
  variants: {
    skitter: {
      about: 'Small quick shells dart apart with a tight short spray of sand.',
      scale: 0.72, speed: 1.28, colors: ['#ffd27a', '#9a5233', '#fff1cc', '#fffbea'],
      params: { skid: 0.66, slide: 0.9, sandCount: 56, grainSize: 0.055, kick: 3.8, dust: 0.66, rut: 0.16 },
    },
    avalanche: {
      about: 'Heavy slow shells plough apart in a thick rolling cloud of sand with a broad wake.',
      speed: 0.78, colors: ['#d9b98c', '#6e4a35', '#ffefd0', '#fff8e6'],
      params: { shellSize: 0.92, ribs: 9, slide: 1.32, skid: 1.04, sandCount: 132, grainSize: 0.09, kick: 3.2, fan: 1.2, dust: 1.06, rut: 0.34 },
    },
    gale: {
      about: 'A quick wide cool-toned burst flings a long fan of fine sand from both shells.',
      speed: 1.06, colors: ['#bfe9ff', '#3d6b8c', '#f2fbff', '#ffffff'],
      params: { slide: 1.18, sandCount: 144, grainSize: 0.058, kick: 4.4, fan: 1.3, dust: 0.64, rut: 0.15 },
    },
    fragmentStreaks: {
      about: 'Small pale shells shed a dense spray of tiny streamlined shell fragments that streak fast and wide across the sand.',
      speed: 1.14, gravity: 0.3, colors: ['#ffe0d0', '#a3684e', '#fff7f0', '#ffffff'],
      parts: { grit: { stretch: [1.45, 0.6], size: 1.3, glow: 1.4 } },
      params: { shellSize: 0.68, ribs: 5, slide: 1.35, skid: 0.62, sandCount: 180, grainSize: 0.05, kick: 4.9, fan: 1.3, dust: 0.55, rut: 0.14 },
    },
  },
  build(fx) {
    const p = fx.p as Record<ParamName, number>;
    const calm = fx.reduced === true;
    const k = Math.sqrt(fx.intensity);
    const S = p.shellSize * k;
    const ribN = Math.max(3, Math.round(p.ribs));
    const skid = calm ? p.skid * 1.12 : p.skid;
    const kick = p.kick * k * (calm ? 0.8 : 1);
    const slideL = p.slide * k * fx.rand.range(0.88, 1.05);
    const slideR = p.slide * k * fx.rand.range(0.88, 1.05);
    const leanL = fx.rand.range(-0.05, 0.05);
    const leanR = fx.rand.range(-0.05, 0.05);
    const dyL = fx.rand.range(-0.02, 0.02);
    const dyR = fx.rand.range(-0.02, 0.02);

    const travelOf = (side: number) => (side < 0 ? slideL : slideR);
    const leanOf = (side: number) => (side < 0 ? leanL : leanR);
    const dyOf = (side: number) => (side < 0 ? dyL : dyR);
    const x0 = 0.82 * S;
    const progress = (t: number) => ease.outCubic(clamp01(t / skid));
    const centerX = (side: number, t: number) => side * (x0 + travelOf(side) * progress(t));
    const centerY = (side: number, t: number) =>
      0.18 * S + dyOf(side) + (calm ? 0 : 0.05 * S * Math.sin(Math.PI * clamp01(t / (skid * 0.9))) * (1 - 0.35 * progress(t)));
    const tilt = (side: number, t: number) => {
      const rattle = calm ? 0 : 0.04 * Math.sin(19 * t) * (1 - progress(t));
      return 0.08 + 0.27 * progress(t) + leanOf(side) + rattle;
    };

    // Sand furrow churned between the parting shells, then raked back toward each shell.
    const halfW = 0.88 * S;
    const wakeDur = Math.min(fx.duration - 0.1, skid + 0.55);
    for (const side of [-1, 1]) {
      const side0 = side;
      fx.ribbon({
        name: 'wake',
        dur: wakeDur,
        path: (s, u) => {
          const t = u * wakeDur;
          const edge = Math.max(0, x0 + travelOf(side0) * progress(t) - halfW);
          return [side0 * edge * s, (-0.52 + 0.07 * Math.sin(Math.PI * s) + 0.018 * Math.sin(s * 9)) * S + dyOf(side0)];
        },
        head: 1,
        tail: u => {
          const t = u * wakeDur;
          return smooth(clamp01((t - skid - 0.04) / Math.max(0.05, wakeDur - skid - 0.04)));
        },
        width: u => {
          const t = u * wakeDur;
          return p.rut * Math.min(1, 0.25 + t / 0.1) * (1 - smooth((t - (wakeDur - 0.26)) / 0.26));
        },
        taper: s => 0.18 + 0.82 * s * s,
        color: ['secondary', 'primary', 'accent'],
        glow: 0.35,
      });
    }

    // Pale dust rolling off both shells while they skid.
    const puffBase = p.dust * S;
    const puffCount = Math.max(1, Math.round(3 * fx.intensity));
    for (const side of [-1, 1]) {
      const times = side < 0 ? DUST_AT.left : DUST_AT.right;
      for (let j = 0; j < DUST_BURSTS; j++) {
        const at = skid * (times[j] as number);
        const cx = centerX(side, at + 0.08);
        const cy = centerY(side, at + 0.08);
        fx.sprites({
          name: 'dust',
          at,
          emit: 0.16,
          count: puffCount,
          from: { shape: 'arc', r: 0.66 * S, a0: 0.15, a1: Math.PI - 0.15, at: [cx, cy] },
          sprite: 'puff',
          life: [0.38, 0.62],
          spread: 1.25,
          speed: [0.4, 1.5],
          gravity: -1.8,
          drag: 2.8,
          rot: [-0.8, 0.8],
          size: [puffBase * 0.26, puffBase * 0.52],
          sizeOver: u => (0.72 + 0.5 * u) * (1 - smooth((u - 0.34) / 0.66)),
          alpha: calm ? 0.66 : 0.62,
          alphaOver: u => 0.95 * (1 - u * u * u),
          color: ['core', 'primary', 'secondary'],
          glow: 0.3,
        });
      }
    }

    // The two fan shells themselves, tilting outward as they slide.
    for (const side of [-1, 1]) {
      const side0 = side;
      fx.shape(skiddingShell, {
        name: 'shells',
        dur: fx.duration,
        pos: u => [centerX(side0, u * fx.duration), centerY(side0, u * fx.duration)],
        rot: u => -side0 * tilt(side0, u * fx.duration),
        size: S,
        alpha: u => smooth((0.92 - u) / 0.2),
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: 0,
        p: { ribs: ribN, glint: u => 0.34 + 0.84 * progress(u * fx.duration) },
      });
    }

    // Coarse grains of sand thrown up from the rim of each shell along its skid.
    const gritCount = Math.max(1, Math.round((p.sandCount * fx.intensity) / (2 * GRIT_BURSTS)));
    for (const side of [-1, 1]) {
      const times = side < 0 ? GRIT_AT.left : GRIT_AT.right;
      for (let i = 0; i < GRIT_BURSTS; i++) {
        const at = skid * (times[i] as number);
        const cx = centerX(side, at + 0.055);
        const cy = centerY(side, at + 0.055);
        fx.sprites({
          name: 'grit',
          at,
          emit: 0.11,
          count: gritCount,
          from: { shape: 'arc', r: 0.72 * S, a0: 0.08, a1: Math.PI - 0.08, at: [cx, cy] },
          sprite: 'mote',
          life: [0.26, 0.46],
          spread: p.fan,
          speed: [0.35 * kick, kick],
          gravity: 7.2,
          drag: 2.8,
          size: [p.grainSize * k * 0.7, p.grainSize * k * 1.45],
          velocityStretch: { amount: 0.42, max: 3.4 },
          sizeOver: u => 1 - 0.5 * u * u,
          alphaOver: u => 0.95 * (1 - u * u),
          color: ['core', 'primary', 'secondary'],
          glow: 0.35,
        });
      }
    }

    fx.sound('whoosh', { at: 0, volume: 0.42, pitch: 1.06 });
    fx.sound('hiss', { at: 0.03 * skid, volume: 0.3, pitch: 1.12 });
  },
});
