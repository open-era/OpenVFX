import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { backseatShade, benchLeather, seatedRiders, windowLight } from '../../shapes/backseat-passenger-shadows.ts';

// 3D-first staging on the bus floor (right, away, height). The backseat is a real solid bench: a plinth base, a
// thick padded cushion slab and a tall rounded backrest, all standing in space. The cushion top is a ground layer
// laid at seat height that receives the sunlit window panes and the passengers' cast shadows; the riders sit in
// front of the backrest as upright silhouettes in the scene; dust motes float through the light above the seat.
// The 2D view is the same design seen from the front: the cushion plane lies in the sheet, the backrest and riders
// stand above it, and the shadows stretch across the cushion band as the sun lowers.

const SEAT_HW = 1.8;          // half length of the bench across the bus
const SEAT_HD = 0.52;         // half depth of the cushion from front to backrest
const SEAT_CY = -0.02;        // away centre of the cushion relative to the effect origin
const SEAT_TOP = 0.42;        // height of the cushion top above the bus floor
const CUSHION_T = 0.058 * SEAT_HW; // cushion thickness (local 0.058 of its half width)
const BASE_HW = 1.72;         // half length of the plinth under the cushion
const BACK_AWAY = 0.57;       // away centre of the upright backrest
const RIDER_HH = 0.56;        // half height of the riders' quad above the cushion top
const RIDER_AWAY = 0.12;      // away position of the riders' upright card (toward viewer is negative)

const CUSHION = {
  kind: 'extrude', outline: [[-1, 0], [1, 0], [1, 0.058], [-1, 0.058]], depth: (2 * SEAT_HD) / SEAT_HW, bevel: 0.012,
} as const;
const PLINTH = {
  kind: 'extrude', outline: [[-1, 0], [1, 0], [1, 0.1838], [-1, 0.1838]], depth: 0.535,
} as const;
const BACKREST = {
  kind: 'extrude', outline: [[-1, 0], [1, 0], [1, 0.655], [0.93, 0.69], [-0.93, 0.69], [-1, 0.655]], depth: 0.0778, bevel: 0.012,
} as const;

type Key = 'riders' | 'breadth' | 'stretch' | 'sunset' | 'lean' | 'shade' | 'light' | 'motes';

function buildBackseat(fx: Fx<Key>, calm: boolean): void {
  const { riders, breadth, stretch, sunset, lean, shade, light, motes } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const smooth = (x: number): number => ease.smooth(clamp01(x));
  const growth = (u: number): number => ease.out(clamp01(u / 0.085)) * smooth((0.99 - u) / 0.16);
  const dusk = (u: number): number => smooth((u - 0.07) / sunset);
  const endFade = (u: number): number => clamp01((0.985 - u) / 0.07);
  const count = Math.max(2, Math.min(5, Math.round(riders)));
  const seed = fx.rand.range(1, 47);
  const hw = SEAT_HW * k;
  const hd = SEAT_HD * k;
  const hi = (u: number, base: number): number => (SEAT_TOP + base) * k * growth(u);

  // The empty bench: plinth, padded cushion slab and rounded backrest, solid and grounded on the bus floor.
  fx.mesh({
    name: 'backseat', dur: D, geometry: PLINTH, size: (u) => BASE_HW * k * growth(u), pos: [0, SEAT_CY * k, 0],
    variation: 0, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.26, emissive: 0, fallback: 'none',
  });
  fx.mesh({
    name: 'backseat', dur: D, geometry: CUSHION, size: (u) => SEAT_HW * k * growth(u),
    pos: (u) => [0, SEAT_CY * k, (SEAT_TOP - CUSHION_T) * k * growth(u)],
    variation: 0, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.42, emissive: 0.04, fallback: 'none',
  });
  fx.mesh({
    name: 'backseat', dur: D, geometry: BACKREST, size: (u) => SEAT_HW * k * growth(u),
    pos: (u) => [0, BACK_AWAY * k, SEAT_TOP * k * growth(u)],
    variation: 0, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.05, fallback: 'none',
  });

  // The padded vinyl top of the cushion that receives the light and the shadows.
  fx.shape(benchLeather, {
    name: 'backseat', space: 'ground', dur: D,
    pos: (u) => [0, SEAT_CY * k, hi(u, 0.004)],
    size: [hw, hd], color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, alpha: endFade,
    p: { hw, hd, k, live: growth, channels: 2 * count, grain: fx.rand.range(1, 30) },
  });

  // Window light: two sunlit panes with a sash bar sliding and shearing across the cushion as the bus rolls and
  // the sun sinks, warming and widening with the `light` parameter.
  const pw = (0.48 + 0.10 * light) * k;
  const ph = (0.27 + 0.10 * light) * k;
  const shift = (u: number): number => (calm ? 0.42 - 0.16 * smooth((u - 0.1) / 0.8) : 0.42 - 0.84 * smooth((u - 0.06) / 0.88)) * k;
  const shear = (u: number): number => 0.06 + (calm ? 0.10 : 0.24) * dusk(u);
  fx.shape(windowLight, {
    name: 'sunlight', space: 'ground', dur: D,
    pos: (u) => [0, SEAT_CY * k, hi(u, 0.010)],
    size: [hw, hd], color: 'core', color2: 'accent', color3: 'primary', glow: 0.45, alpha: endFade,
    p: {
      hw, hd, k, live: growth, panes: 2, pw, gap: 0.17 * k, ph, py: 0.015 * k, barY: 0.15 * k,
      shift, shear, warm: dusk, bright: light,
    },
  });

  // The passengers' cast shadows, smeared across the cushion along the low sun and clipped to the seat.
  const shadowTone = fx.recoloured('shadows') ? 'secondary' : 'dark';
  const shadowTone2 = fx.recoloured('shadows') ? 'accent' : 'secondary';
  const reach = (u: number): number => stretch * (calm ? 0.78 + 0.20 * dusk(u) : 0.32 + 0.60 * dusk(u)) * k;
  fx.shape(backseatShade, {
    name: 'shadows', space: 'ground', dur: D,
    pos: (u) => [0, SEAT_CY * k, hi(u, 0.016)],
    size: [hw, hd], color: shadowTone, color2: shadowTone2, color3: 'primary', glow: 0, alpha: endFade,
    p: {
      count, hw, hd, k, breadth: breadth * k, seed, live: growth, len: reach, hip: 0.54 * hd,
      lean, soft: 0.45, shade,
    },
  });

  // The seated riders, upright cards in front of the backrest, backlit and rimmed from the window side.
  const tone = fx.recoloured('riders') ? 0.82 : 0.11;
  fx.shape(seatedRiders, {
    name: 'riders', dur: D, facing: 'upright',
    pos: (u) => [0, (SEAT_TOP + RIDER_HH * growth(u)) * k, -RIDER_AWAY * k],
    size: [(u) => hw * growth(u), (u) => RIDER_HH * k * growth(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, alpha: endFade,
    p: { count, hw, hh: RIDER_HH * k, k, breadth: breadth * k, seed, live: growth, tone },
  });

  // Dust motes drifting in the shaft of light above the seat.
  const dust = Math.round(motes * fx.intensity);
  if (dust >= 1) {
    fx.field({
      name: 'motes', sprite: 'mote', at: 0.2, dur: 3.0, emit: 1.2, count: dust, life: [0.9, 1.6],
      from3d: { shape: 'box', at: [0, (SEAT_TOP + 0.5) * k, 0.02 * k], w: 2.1 * k, h: 0.92 * k, d: 0.62 * k },
      speed: [0.02, 0.1], gravity: -0.15, drag: 0.9, size: [0.03, 0.06],
      sizeOver: keys([0, 0.5], [0.18, 1], [1, 0.2]),
      color: ['core', 'accent', 'primary'], alphaOver: keys([0, 0], [0.12, 0.9], [0.7, 0.8], [1, 0]),
      flow: { strength: 0.05, scale: 0.45, scroll: 0.35, z: 0.04 }, glow: 0.8,
    });
  }
  fx.sound('whoosh', { at: D * sunset * 0.5, volume: 0.1, pitch: 0.52 });
}

export default defineEffect({
  id: 'shadow.backseat-passenger-shadows',
  title: 'Passenger shadows across the backseat',
  category: 'shadow',
  use: 'Place on a bus or coach backseat to stretch the seated passengers\u2019 shadows across the cushion as the sun lowers.',
  find: {
    en: ['passenger shadows lengthening across backseat', 'long passenger shadows on a bus backseat', 'seated riders shadows stretching across the seat', 'bus window light and lengthening passenger shadows'],
    zh: ['公交车后排座位上拉长的乘客影子', '伸展在座椅上的乘客影子', '夕阳下的公交座位影子'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 4.2,
  center: [0, 0.61], extent: 1.9,
  kind: 'shadow', objects: ['backseat', 'riders'],
  params: {
    riders: { default: 3, min: 2, max: 5, about: 'Number of seated passengers on the backseat.' },
    breadth: { default: 1, min: 0.8, max: 1.22, about: 'Width of the riders and of their cast shadows.' },
    stretch: { default: 1, min: 0.6, max: 1.35, about: 'How far the shadows lengthen across the seat as the sun sinks.' },
    sunset: { default: 0.7, min: 0.38, max: 0.9, about: 'Fraction of the play over which the sun descends.' },
    lean: { default: 0.22, min: -0.34, max: 0.44, about: 'Sideways slant of the cast shadows in radians, positive toward the right.' },
    shade: { default: 1, min: 0.5, max: 1, about: 'Depth of the cast shadows, 1 for the darkest and 0.5 for a faint one.' },
    light: { default: 1, min: 0.5, max: 1.35, about: 'Strength and warmth of the window light across the seat.' },
    motes: { default: 16, min: 0, max: 32, about: 'Dust motes drifting through the window light; 0 for none.' },
  },
  variants: {
    amberDusk: {
      about: 'Deep amber sunset stretches long soft shadows and warm window light across the bench.',
      colors: ['#ffb066', '#8c3f2e', '#ffe2b0'], speed: 0.78,
      params: { stretch: 1.2, sunset: 0.85, motes: 28, breadth: 1.04, light: 1.15 },
    },
    nightBus: {
      about: 'Pale blue streetlight slides over a quiet bench with two riders and long thin shadows.',
      colors: ['#9fc4ff', '#40559c', '#eef6ff'],
      params: { riders: 2, stretch: 1.25, breadth: 0.92, lean: 0.08, sunset: 0.6, light: 1, motes: 12 },
    },
    rushHour: {
      about: 'A packed bench of five riders in orange light with shorter, slanting shadows.',
      colors: ['#ff9a5c', '#7a2d3a', '#ffd39a'],
      params: { riders: 5, breadth: 1.12, stretch: 0.82, lean: -0.24, sunset: 0.55, motes: 8 },
    },
    lowSun: {
      about: 'A very low sun throws the longest slanted shadows almost off the front of the seat.',
      colors: ['#ffd27a', '#b04a2e', '#fff0c4'], speed: 0.88,
      params: { stretch: 1.35, lean: 0.42, sunset: 0.9, light: 1.3, breadth: 0.96, shade: 1 },
    },
  },
  build(fx) { buildBackseat(fx, false); },
  reduced(fx) { buildBackseat(fx, true); },
});
