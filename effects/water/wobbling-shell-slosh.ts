import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { ovalWater, scallopShell } from '../../shapes/wobbling-shell-slosh.ts';

type Control = 'radius' | 'wobble' | 'fill' | 'sheet' | 'drops' | 'spread' | 'ripple' | 'slosh' | 'flutes';

/** Rim height and radius of the fluted shell in local units, before the mesh size multiplies them. */
const LIP_R = 0.80;
const LIP_H = 0.78;
const WATER_DEPTH = 0.84;
const WATER_GEOMETRY = ovalWater(WATER_DEPTH);

function build(fx: Fx<Control>) {
  const { radius, wobble, fill, sheet, drops, spread, ripple, slosh, flutes } = fx.p as Record<Control, number>;
  const R = radius * Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const amp = wobble * (calm ? 0.34 : 1);
  const lagAmt = slosh * (calm ? 0.55 : 1);
  const dur = fx.duration;
  const turn = fx.rand.range(0, TAU);
  const crestPhase = fx.rand.range(0, TAU);
  const puddleJitter = fx.rand.range(0.95, 1.06);

  // One asymmetric rock per period: a small forward dip and a heavier return, so the two spills differ.
  const offset = 0.05;
  const sway = (u: number) => {
    const p = TAU * (u + offset);
    return (Math.sin(p) + 0.28 * Math.sin(2 * p + 0.55)) / 1.05;
  };
  const rock = (u: number) => amp * sway(u);
  let uRight = 0.12, uLeft = 0.74, hiRight = -2, hiLeft = -2;
  for (let i = 0; i < 240; i++) {
    const u = i / 240, s = sway(u);
    if (s > hiRight) { hiRight = s; uRight = u; }
    if (-s > hiLeft) { hiLeft = -s; uLeft = u; }
  }
  const thresh = 0.42 - 0.38 * fill;
  const spill = (u: number, side: number) => ease.smooth(clamp01((side * sway(u) - thresh) / 0.5)) * (calm ? 0.62 : 1);

  const waterR = 0.44 + 0.26 * fill;
  const waterY = 0.655 + 0.13 * fill;
  const waterTop = R * (waterY + 0.072 * waterR);
  const waterTilt = (u: number) => -0.5 * amp * lagAmt * Math.sin(TAU * (u + offset) - 0.80);
  const waterSlide = (u: number) => 0.1 * R * lagAmt * Math.min(1.2, amp / 0.26) * Math.sin(TAU * (u + offset) - 0.55);
  const lip = (u: number, side: number): [number, number] => {
    const b = rock(u);
    return [
      R * (side * LIP_R * Math.cos(b) + LIP_H * Math.sin(b)),
      R * (LIP_H * Math.cos(b) - side * LIP_R * Math.sin(b)),
    ];
  };

  // Wet floor pool under the rocking shell (contact mark, ground plane).
  fx.shape(disc, {
    name: 'puddle', space: 'ground', pos: [0, 0, 0.012 * R],
    size: [R * 1.48 * puddleJitter, R * 1.1 * puddleJitter],
    color: 'primary', color2: 'secondary', alpha: 0.9, glow: 0.1,
    p: { radius: 0.86, hole: -0.16, bloom: 0.5 },
  });

  // Expanding rings where each pouring sheet reaches the floor.
  for (const side of [-1, 1] as const) {
    const uPeak = side > 0 ? uRight : uLeft;
    const at = dur * uPeak + 0.17;
    const span = Math.max(0.22, Math.min(0.6, dur - at - 0.03));
    const landX = lip(uPeak, side)[0] + side * R * 0.52;
    const half = R * 0.72 * ripple;
    fx.shape(ring, {
      name: 'ripples', space: 'ground', at, dur: span,
      pos: [landX, 0.06 * R, 0.014 * R],
      size: [half, half * 0.62], color: 'primary', color2: 'core', glow: 0.3,
      alpha: keys([0, 0], [0.1, 1], [0.7, 0.78], [1, 0]),
      p: { radius: ramp(0.18, 0.92, ease.outCubic), width: ramp(0.2, 0.05), bloom: 0.4 },
    });
  }

  // The fluted scallop shell rocks about its rounded base.
  fx.mesh({
    name: 'shell', geometry: { ...scallopShell(Math.round(flutes), turn), kind: 'custom' },
    size: R, pos: [0, 0, 0] as Vec3, tilt: (u: number) => rock(u), variation: 0,
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.58, emissive: 0.04,
    fallback: 'none',
  });

  // The water surface stays flatter than the shell, sliding and tilting against the rock.
  fx.mesh({
    name: 'water', geometry: WATER_GEOMETRY, size: R * waterR, variation: 0,
    pos: (u): Vec3 => [waterSlide(u), 0, R * waterY + 0.004 * R * Math.sin(TAU * 2 * (u + offset) + 0.7)],
    tilt: (u: number) => waterTilt(u),
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.72, emissive: 0.1,
    fallback: 'none',
  });

  // A bright wavy crest line across the sloshing surface.
  fx.ribbon({
    name: 'crest', segments: 20,
    width: (u) => R * 0.075 * (0.72 + 0.28 * Math.cos(TAU * 2 * (u + offset) + crestPhase)),
    taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.6),
    alpha: 0.96, color: ['accent', 'core', 'accent'], glow: 0.5,
    path: (s, u): [number, number, number] => {
      const p = TAU * (u + offset);
      const f = 2 * s - 1;
      const slide = waterSlide(u);
      const x = slide + R * waterR * 0.8 * f;
      const z = R * waterR * 0.52 * Math.sqrt(Math.max(0, 1 - 0.72 * f * f)) * Math.sin(f * 2.3 + p * 1.5 + crestPhase);
      const y = waterTop - (x - slide) * Math.sin(waterTilt(u)) + 0.03 * R + R * 0.024 * Math.sin(f * 3.1 + p + crestPhase);
      return [x, y, z];
    },
  });

  // Pouring sheets spilling over the low lip on each side.
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'spill', segments: 18,
      width: (u) => R * sheet * spill(u, side),
      taper: (s) => 0.8 + 0.28 * Math.sin(Math.PI * s),
      alpha: 0.96, color: ['core', 'primary', 'accent'], glow: 0.34,
      path: (s, u): [number, number, number] => {
        const [lx, ly] = lip(u, side);
        const x = lx + side * R * (0.10 + 0.62 * Math.pow(s, 0.9));
        const y = ly + (0.04 * R - ly) * Math.pow(s, 1.6);
        const z = R * (0.07 + 0.34 * Math.sin(Math.PI * 0.5 * s));
        return [x, y, z];
      },
    });
  }

  // Droplets shed from the pouring lip around each spill, emitted into space off the rim.
  for (const side of [-1, 1] as const) {
    const uPeak = side > 0 ? uRight : uLeft;
    const count = Math.max(1, Math.round(drops * fx.intensity * (calm ? 0.35 : 1)));
    const [lx, ly] = lip(uPeak, side);
    fx.sprites({
      name: 'droplets', sprite: 'drop', at: dur * uPeak - 0.25, emit: 0.37, count,
      life: [0.4, 0.55],
      from: { shape: 'point', at: [lx, ly] },
      flight: { from3d: { shape: 'sphere', at: [lx, ly, 0.13 * R], r: 0.06 * R }, tilt: 0.24 },
      dir: side > 0 ? 0.5 : Math.PI - 0.5, spread, speed: [0.9 * R, 2.1 * R],
      gravity: 5.6 * R, drag: 0.9,
      size: [0.1 * R, 0.18 * R], aspect: [1.05, 1.45], rot: 'velocity',
      sizeOver: keys([0, 0.5], [0.2, 1], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.62,
    });
  }

  fx.sound('water', { loop: true, volume: 0.2 });
  fx.sound('splash', { at: dur * uRight + 0.12, volume: 0.22, pitch: 1.15 });
  fx.sound('splash', { at: dur * uLeft + 0.12, volume: 0.26, pitch: 0.9 });
}

export default defineEffect({
  id: 'water.wobbling-shell-slosh',
  title: 'Wobbling shell spilling water',
  category: 'water',
  use: 'Place on the floor at the centre of a rocking shell bowl when a brimming sea-shell wobbles and sloshes water over its lip.',
  find: {
    en: ['water sloshing from wobbling shell', 'rocking shell bowl sloshing', 'shell spilling water over its lip', 'wobbling scallop shell water'],
    zh: ['摇晃贝壳里洒出的水', '贝壳晃动泼水', '倾斜的贝壳溢水', '贝壳水波晃荡'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 3, release: 0.5,
  extent: 2.22, extentMax: 2.95,
  kind: 'liquid', objects: ['shell'], elemental: true,
  params: {
    radius: { default: 1, min: 0.82, max: 1.16, about: 'Scale of the shell, its water and the spill together.' },
    wobble: { default: 0.26, min: 0.12, max: 0.38, about: 'How far the shell rocks to either side, in radians.' },
    fill: { default: 0.62, min: 0.5, max: 0.8, about: 'How brim-full the shell is; fuller shells spill over a wider arc.' },
    sheet: { default: 0.44, min: 0.25, max: 0.72, about: 'Width of the pouring sheet leaving the lip.' },
    drops: { default: 16, min: 5, max: 26, about: 'Droplets shed from each spilling lip.' },
    spread: { default: 0.55, min: 0.22, max: 1, about: 'Fan width of the shed droplets as they arc outward.' },
    ripple: { default: 1, min: 0.6, max: 1.35, about: 'Reach of the floor rings where the water lands.' },
    slosh: { default: 1, min: 0.3, max: 1.5, about: 'How much the water surface lags and slides against the shell.' },
    flutes: { default: 11, min: 6, max: 16, about: 'Number of scalloped ribs around the shell rim.' },
  },
  variants: {
    gentle: { about: 'A calm shell rocks softly and spills only a thin ribbon of water into a small ripple.', speed: 0.82,
      params: { wobble: 0.14, fill: 0.56, sheet: 0.3, drops: 5, spread: 0.4, ripple: 0.8, slosh: 0.75 } },
    gush: { about: 'A heavy rock throws a wide pouring sheet and a fan of bright drops far across the floor.', speed: 1.14,
      colors: ['#4fe3ff', '#123b6b', '#7df5d2', '#eaffff'],
      params: { wobble: 0.34, fill: 0.78, sheet: 0.7, drops: 20, spread: 0.92, ripple: 1.3, slosh: 1.45 } },
    brimming: { about: 'A brim-full shallow shell laps water over its lip in slow, broad rings.', speed: 0.9,
      params: { fill: 0.8, wobble: 0.19, sheet: 0.58, ripple: 1.25, slosh: 1.35, drops: 8 } },
    tremor: { about: 'A quick strong wobble flings many small drops in tight bursts from a narrow spout.', speed: 1.42,
      colors: ['#ffb14d', '#5a2a5c', '#ff7f50', '#fff3cf'],
      params: { wobble: 0.3, sheet: 0.28, drops: 18, spread: 0.3, slosh: 1.5, flutes: 15 } },
  },
  build,
  reduced: build,
});
