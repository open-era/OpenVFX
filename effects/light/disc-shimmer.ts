import { defineEffect, keys, TAU } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { hoverPlate, lightFringe, shimmerPool } from '../../shapes/disc-shimmer.ts';

type Settings = Record<'radius' | 'drop' | 'tilt' | 'count' | 'pulses' | 'depth' | 'spread', number>;

// Turned hovering plate profile [radius, height]: bevelled underside, raised chamfered rim, flat deck.
const HOVER_DISC = {
  kind: 'lathe' as const,
  segments: 28,
  profile: [
    [0, 0], [0.56, 0], [0.84, 0.035], [0.98, 0.09], [1, 0.135],
    [0.95, 0.175], [0.8, 0.185], [0, 0.185],
  ] as const,
};

function emit(fx: Parameters<NonNullable<Parameters<typeof defineEffect>[0]['build']>>[0], calm: boolean): void {
  const { radius, drop, tilt, count, pulses, depth, spread } = fx.p as Settings;
  const r = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.next() * TAU;
  const wave = (u: number) => TAU * u * (calm ? 1 : Math.round(pulses));
  const beat = (u: number) => 0.5 - 0.5 * Math.cos(wave(u));
  const power = (u: number) => 1 - depth * (calm ? 0.34 + 0.12 * (1 - beat(u)) : 1 - beat(u));
  const sweep = (u: number) => phase + (calm ? 0.15 * Math.sin(wave(u)) : TAU * u);
  const lip = tilt * r;
  const floor = -lip - drop * r;
  const reflection = (u: number) => spread * r * (0.58 + 0.42 * power(u));
  const close = { size: keys([0, 1], [0.16, 0.94], [0.55, 0.32], [0.78, 0]) };
  fx.shape(shimmerPool, {
    name: 'reflection', facing: 'floor', pos: [0, floor, 0], size: [reflection, u => reflection(u) * (0.09 + 0.55 * tilt)],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.58,
    p: { wave: sweep, power }, close,
  });
  fx.shape(lightFringe, {
    name: 'shimmer', pos: [0, floor * 0.49, 0], size: [1.24 * r, -floor * 0.54],
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.52,
    p: { wave: sweep, phase, power, flutes: count }, close: { size: keys([0, 1], [0.44, 0]) },
  });
  fx.shape(disc, {
    name: 'underlight', pos: [0, -0.08, 0], facing: 'floor',
    size: [u => r * (0.92 + 0.22 * power(u)), u => lip * (0.57 + 0.66 * power(u))],
    color: 'primary', color2: 'core', glow: 0.72, p: { radius: 0.81, hole: -0.1, bloom: power },
    close: { size: keys([0, 1], [0.13, 0.88], [0.33, 0]) },
  });
  fx.mesh({
    name: 'disc', geometry: HOVER_DISC, pos: [0, 0, -0.02], size: r * 1.14, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 1.0, emissive: 0.14, close,
    fallback: {
      shape: hoverPlate,
      spec: {
        pos: [0, 0], size: [r * 1.14, lip * 1.39],
        color: 'secondary', color2: 'primary', color3: 'core',
        glow: 0.06, p: { gleam: u => 0.63 * Math.sin(sweep(u)) }, close,
      },
    },
  });
  fx.sound('charge', { loop: true, volume: 0.12, pitch: 1.15 });
}

export default defineEffect({
  id: 'light.disc-shimmer',
  title: 'Pulsing shimmer under a disc',
  category: 'light', kind: 'glow', objects: ['disc'],
  use: 'Place at the centre of a hovering disc to cast a breathing fringe of pale light and broken reflections below it.',
  find: {
    en: ['pulsing pale shimmer under disc', 'hover disc underglow', 'soft light beneath floating disk', 'shimmering platform reflection'],
    zh: ['圆盘下方脉动的微光', '悬浮圆盘底光', '浮空平台下的光纹', '淡光闪烁'],
  },
  events: ['objective'], elemental: true,
  timing: 'loop', duration: 3, release: 0.55,
  extent: 1.72, extentMax: 2.8, center: [0, -0.49],
  params: {
    radius: { default: 1.12, min: 0.76, max: 1.48, about: 'Radius of the hovering disc and its light in world units.' },
    drop: { default: 0.8, min: 0.48, max: 1.16, about: 'Distance from the lip to the reflection in disc radii.' },
    tilt: { default: 0.29, min: 0.18, max: 0.42, about: 'Apparent depth of the disc and reflected ellipse.' },
    count: { default: 9, min: 4, max: 15, about: 'Number of luminous folds along the lower edge.' },
    pulses: { default: 2, min: 1, max: 4, about: 'Whole pulses per three-second loop.' },
    depth: { default: 0.65, min: 0.24, max: 0.84, about: 'How far the underlight recedes between pulses.' },
    spread: { default: 1.42, min: 0.88, max: 1.72, about: 'Radius of the reflected light relative to the disc.' },
  },
  variants: {
    moonlit: { about: 'A slow broad silver reflection for a suspended shrine.', colors: ['#ade1ff', '#52648e', '#c6bfff'], params: { pulses: 1, spread: 1.7, count: 5, tilt: 0.38 } },
    beacon: { about: 'A high amber beacon with closely spaced ripples for an active objective.', colors: ['#ffbd55', '#a04828', '#fff193'], params: { pulses: 4, depth: 0.83, drop: 1.1, count: 14 } },
    lowHover: { about: 'A compact mint shimmer for a token floating just above the ground.', colors: ['#8dffd6', '#267586', '#b4ff79'], params: { radius: 0.82, drop: 0.49, spread: 1, tilt: 0.2, depth: 0.33 } },
  },
  build(fx) {
    emit(fx, false);
  },
  reduced(fx) {
    emit(fx, true);
  },
});
