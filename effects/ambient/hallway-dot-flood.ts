import { defineEffect, fade, keys, type Fx } from '../../core/index.ts';
import { dotFlood, hallwayFlood } from '../../shapes/hallway-dot-flood.ts';

const DURATION = 2.5;
const START = 0.16;
const SIZE = 3.2;
const OUT = 0.86;

type Params = 'count' | 'size' | 'lift' | 'wake' | 'sweep' | 'depth' | 'wallW' | 'wash' | 'lamps';

function compose(fx: Fx<Params>, calm: boolean): void {
  const { count, size, lift, wake, sweep: sweepIn, depth, wallW, wash, lamps } = fx.p;
  const sweep = Math.max(0.2, sweepIn);
  const flat = fx.look.solid > 0 ? 1 : 0;
  const seed = fx.rand.range(0, 40);
  const width = Math.max(wallW, 0.5);
  const flow = calm ? 0.16 : 0.62;
  const swell = lift * (calm ? 0.22 : 1);
  const fadeCurve = keys([0, 1], [0.8, 1], [0.93, 0]);
  const endFront = 1.34;
  const frontAt = (u: number) => {
    const t = u * DURATION;
    if (t <= START) return 0;
    const s = Math.min(1, (t - START) / sweep);
    return endFront * Math.pow(s, 1.12);
  };
  const common = { size: SIZE, alpha: fadeCurve };
  fx.shape(hallwayFlood, {
    ...common, name: 'corridor', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { layer: 0, depth, wallW: width, front: frontAt, wake, wash, lamps, flat, seed },
  });
  fx.shape(hallwayFlood, {
    ...common, name: 'lamps', color: 'primary', color2: 'core', color3: 'accent', glow: 0.5,
    p: { layer: 1, depth, wallW: width, front: frontAt, wake, wash, lamps, flat, seed },
  });
  fx.shape(hallwayFlood, {
    ...common, name: 'wash', color: 'primary', color2: 'accent', color3: 'core', glow: 0.3,
    p: { layer: 2, depth, wallW: width, front: frontAt, wake, wash, lamps, flat, seed },
  });
  fx.shape(dotFlood, {
    ...common, name: 'dots', color: 'primary', color2: 'accent', color3: 'core', glow: 0.3,
    p: { front: frontAt, wake, count, size, lift: swell, flow, wallW: width, flat, seed },
  });
  const halfW = width * OUT * SIZE;
  const halfH = OUT * SIZE;
  fx.sprites({
    name: 'motes', sprite: 'mote', at: START, dur: sweep * 0.92,
    rate: (calm ? 12 : 46) * fx.intensity,
    life: calm ? [0.5, 0.85] : [0.42, 0.8],
    from: { shape: 'disc', r: 0.11 },
    speed: calm ? [0.8, 2.4] : [1.3, 4.4],
    drag: 0.35,
    size: [0.028, 0.056],
    sizeOver: (u) => 0.35 + 1.35 * u,
    color: ['core', 'primary', 'accent'],
    alphaOver: fade(0.08, 0.42),
    glow: 0.72,
    each: (p) => {
      const e = Math.max(Math.abs(p.x) / halfW, Math.abs(p.y) / halfH);
      if (e > 0.84) p.alpha *= Math.max(0, 1 - (e - 0.84) / 0.12);
    },
  });
  fx.sound('whoosh', { at: START, volume: 0.55, pitch: 0.85 });
  fx.sound('shimmer', { at: START + sweep * 0.5, volume: 0.42, pitch: 1.06 });
}

export default defineEffect({
  id: 'ambient.hallway-dot-flood',
  title: 'Hallway dot flood',
  category: 'ambient',
  use: 'Place at the centre of a school hallway to send a wave of glowing dots flooding from the far end toward the camera.',
  find: {
    en: ['glowing dots flooding a school corridor', 'wave of glowing dots rushing down a hallway', 'school corridor dot flood', 'lights streaming down a corridor in a wave', 'glowing orbs pouring down a school hallway'],
    zh: ['发光圆点涌过学校走廊', '光点浪潮沿走廊涌来', '校园走廊的光点洪流', '一整排光点波浪冲过走廊', '走廊里涌来的发光点'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: SIZE,
  elemental: true,
  kind: 'wave',
  objects: ['corridor', 'lamps'],
  params: {
    count: { default: 12, min: 7, max: 20, about: 'Glowing dots around each ring of the flood.' },
    size: { default: 1, min: 0.5, max: 1.6, about: 'Size of each glowing dot.' },
    lift: { default: 0.85, min: 0, max: 1.5, about: 'How far the wave crest swells and brightens the dots; 0 keeps them flat.' },
    wake: { default: 0.3, min: 0.12, max: 0.6, about: 'Length of the lit wake trailing behind the wave crest.' },
    sweep: { default: 1.4, min: 1.05, max: 1.8, about: 'Seconds the wave takes to sweep from the far end to the camera.' },
    depth: { default: 1.25, min: 0.8, max: 1.8, about: 'Perspective depth of the corridor toward its far end.' },
    wallW: { default: 1.02, min: 0.82, max: 1.12, about: 'Width of the corridor against its height.' },
    wash: { default: 0.85, min: 0.15, max: 1.4, about: 'Strength and reach of the band of light travelling with the wave; 0 leaves almost none.' },
    lamps: { default: 3, min: 2, max: 5, about: 'Ceiling lamps that ignite as the wave passes.' },
  },
  variants: {
    midnight: {
      about: 'Deep indigo hallway flooded by a slow, tall crest of violet and cyan dots.',
      colors: ['#7f8cff', '#1e2a5e', '#45e0ff', '#f2f6ff'],
      params: { count: 16, lift: 1.25, wake: 0.46, sweep: 1.65, wash: 1.1, lamps: 4 },
    },
    goldenHour: {
      about: 'A quick amber and gold wave sweeps warm light and dots through a sunlit corridor.',
      colors: ['#ffb347', '#7a3b1e', '#ffd76b', '#fff7e0'],
      params: { size: 1.12, lift: 0.55, wake: 0.42, sweep: 1.08, wash: 1.3 },
    },
    studyHall: {
      about: 'A hushed trickle of small pale dots lights up only two dim lamps in a quiet hall.',
      colors: ['#9fd8ff', '#2c4666', '#c9e8ff', '#ffffff'],
      params: { count: 8, size: 0.7, lift: 0.3, wake: 0.16, sweep: 1.7, wash: 0.5, lamps: 2 },
    },
    rushHour: {
      about: 'A dense, fast surge of big hot dots driven by five blazing lamps down a crowded hall.',
      colors: ['#ff4d7a', '#5a1030', '#ffd23f', '#fff2f0'],
      params: { count: 20, size: 1.4, lift: 1.45, wake: 0.56, sweep: 1.1, wash: 1.35, lamps: 5 },
    },
  },
  build(fx) {
    compose(fx, fx.reduced === true);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
