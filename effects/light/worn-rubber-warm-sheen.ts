import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wornRubber } from '../../shapes/worn-rubber-sheen.ts';

type Params = 'radius' | 'depth' | 'wear' | 'grooves' | 'band' | 'trail' | 'slant' | 'crossing' | 'crumbs' | 'motes';

const DURATION = 2.0;

/** Shared builder for the full warm sweep and its calm reduced-motion version, so parts and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, depth, wear, grooves, band, trail, slant, crossing, crumbs, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const seed = fx.rand.next();
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const cross = calm ? 0.95 : crossing;
  const slantEff = slant + (calm ? 0 : fx.rand.range(-0.05, 0.05));
  const bandEff = band * (calm ? 1.5 : 1);
  const trailEff = trail * (calm ? 1.15 : 1);
  const smooth = (x: number): number => ease.smooth(clamp01(x));
  const front = calm ? 0 : (u: number): number => -1.3 + 2.6 * smooth(u / cross);
  const env = keys([0, 0], [0.07, 0.88], [0.13, 1], [0.78, 1], [0.88, 0.66], [0.96, 0], [1, 0]);
  const sizeX = (u: number): number => R * env(u);
  const sizeY = (u: number): number => R * depth * env(u);
  const size = [sizeX, sizeY] as const;
  const alpha = flat ? 1 : (u: number): number => env(u);
  const common = { seed, depth, wear, grooves, band: bandEff, trail: trailEff, slant: slantEff, front };
  const centerT = cross * 0.5;

  // 1. The matte rubber mat itself: tread grooves, worn-smooth patches, scuffs and a worn edge lip.
  fx.shape(wornRubber, {
    name: 'rubber', space: 'ground', dur: DURATION, size, alpha,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { ...common, pass: 0 },
  });

  // 2. The warm band of light travelling across the rubber, with a lingering afterglow.
  fx.shape(wornRubber, {
    name: 'light', space: 'ground', dur: DURATION, size, alpha,
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.55 : 0.1,
    p: { ...common, pass: 2 },
  });

  // 3. The scuffed wear marks on the mat, lifted by the passing light.
  fx.shape(wornRubber, {
    name: 'wear', space: 'ground', dur: DURATION, size, alpha,
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    p: { ...common, pass: 1 },
  });

  // 4. Raking glints along scuff ridges and worn edges inside the warm band.
  fx.shape(wornRubber, {
    name: 'glints', space: 'ground', dur: DURATION, size, alpha,
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.35 : 0.1,
    p: { ...common, pass: 3 },
  });

  // 5. Little rubber crumbs lying on the mat: 3D chunks with the flat shape fallback in 2D hosts.
  const crumbSize = (u: number): number => R * 0.032 * env(u);
  fx.mesh({
    name: 'crumbs', geometry: 'chunks', dur: DURATION,
    count: Math.max(1, Math.round(crumbs)),
    size: crumbSize,
    pos: [0, 0, 0.025], radius: R * 0.55, rot: seed * Math.PI * 2, variation: 0.85,
    speed: 0, lift: 0, gravity: 0, spin: 0, tilt: 0.55,
    color: 'secondary', color2: 'accent', color3: 'core',
    rim: 0.75, emissive: soft ? 0.35 : 0.12,
    alpha: flat ? 1 : (u: number): number => env(u),
    fallback: {
      shape: wornRubber,
      spec: {
        name: 'crumbs', space: 'ground', dur: DURATION, size, alpha,
        color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
        p: { ...common, pass: 4, crumbs },
      },
    },
  });

  // 6. Fine warm dust hanging in the light above the mat (real 3D depth in three.js).
  const moteN = Math.max(4, Math.round(motes * fx.intensity));
  const drift = calm ? 0.5 : 1;
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.04, emit: 1.0, count: moteN,
    from3d: { shape: 'box', at: [0, 0.24, 0], w: R * 1.6, h: 0.42, d: R * depth * 0.9 },
    from: { shape: 'box', w: R * 1.6, h: R * depth * 0.85, at: [0, 0] },
    life: [0.45, 0.8],
    speed: [0.03, 0.18 * drift], drag: 1.1,
    flow: { strength: 0.12 * drift, scale: 0.85, scroll: 0.55, z: 0.22 },
    size: [0.035, 0.075], sizeOver: (u: number): number => 0.7 + 0.3 * Math.sin(Math.PI * u),
    alphaOver: keys([0, 0], [0.22, 0.9], [0.65, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  // 7. A warm scene light that peaks as the band reaches the middle of the mat.
  fx.light({
    name: 'light', pos: [0, 0.35], color: 'primary', radius: R * 1.35,
    intensity: keys(
      [0, 0], [Math.max(0.02, centerT * 0.45), 0.14], [Math.max(0.08, centerT), 1],
      [Math.min(0.95, centerT + 0.36), 0.3], [0.99, 0],
    ),
  });

  fx.sound('sweep', { at: 0.03, volume: 0.4, pitch: calm ? 0.88 : 0.98 });
  fx.sound('shimmer', { at: Math.max(0.2, centerT * DURATION), volume: 0.22, pitch: 1.06 });
  fx.sound('sparkle', { at: Math.max(0.35, 0.82 * cross * DURATION), volume: 0.16, pitch: 1.2 });
}

export default defineEffect({
  id: 'light.worn-rubber-warm-sheen',
  title: 'Warm light over worn rubber',
  category: 'light',
  use: 'Lay on a worn rubber floor mat or pad to sweep a warm band of light across its scuffs, tread and crumbs.',
  find: {
    en: ['warm light over worn rubber', 'warm light on scuffed rubber mat', 'amber sweep across worn rubber floor', 'worn rubber sheen', 'light raking scuffed rubber pad'],
    zh: ['暖光扫过磨损橡胶', '旧橡胶垫上的暖光', '磨花橡胶地面暖光', '橡胶磨损高光扫光'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  extentMax: 3.5,
  kind: 'sweep',
  objects: ['rubber', 'wear', 'crumbs'],
  params: {
    radius: { default: 2.5, min: 1.7, max: 3.25, about: 'Half the span of the rubber mat the warm light crosses.' },
    depth: { default: 0.72, min: 0.48, max: 0.95, about: 'Depth of the rubber mat relative to its half-span.' },
    wear: { default: 0.62, min: 0.25, max: 1, about: 'How heavily the mat is scuffed, scratched and worn smooth.' },
    grooves: { default: 9, min: 4, max: 15, about: 'Number of worn tread grooves running across the mat.' },
    band: { default: 0.3, min: 0.15, max: 0.55, about: 'Width of the warm light band in floor radii.' },
    trail: { default: 0.38, min: 0.15, max: 0.85, about: 'How far the warm afterglow lingers behind the band.' },
    slant: { default: 0.18, min: -0.45, max: 0.45, about: 'Slant of the warm band across the mat.' },
    crossing: { default: 0.66, min: 0.48, max: 0.8, about: 'Share of the play the band takes to cross the mat.' },
    crumbs: { default: 8, min: 4, max: 16, about: 'Number of rubber crumbs lying scattered on the mat.' },
    motes: { default: 44, min: 16, max: 100, about: 'Dust motes floating in the warm light above the rubber.' },
  },
  variants: {
    workLamp: {
      about: 'A close warm work lamp sweeps slowly over a heavily scuffed rubber mat with a broad beam and thick dust.',
      colors: ['#ffb04a', '#4a2f1e', '#ffd27a', '#fff4d6'],
      params: { wear: 0.95, band: 0.5, trail: 0.62, crossing: 0.78, motes: 85, slant: -0.25 },
      speed: 0.85,
    },
    wornTread: {
      about: 'A fast narrow beam rakes across deep worn tread grooves and scattered crumbs on a dry mat.',
      colors: ['#ffc56e', '#3a2b20', '#ff9940', '#fff0c8'],
      params: { wear: 1, grooves: 14, band: 0.22, trail: 0.26, crossing: 0.6, motes: 22, slant: 0.35, crumbs: 14 },
      speed: 1.05,
    },
    bareRubber: {
      about: 'No rubber mat at all: just the warm band, glints and drifting dust to lay over your own worn floor.',
      objects: false,
      colors: ['#ffbf5c', '#5a3a22', '#ffa23c', '#fff3d0'],
      params: { band: 0.44, trail: 0.55, crossing: 0.7, motes: 80, wear: 0.85 },
      speed: 0.85,
    },
    coolBay: {
      about: 'A pale cool inspection light crosses a lightly worn rubber mat in a cold service bay.',
      colors: ['#9ad9ff', '#24384d', '#c8f1ff', '#f6fcff'],
      params: { band: 0.24, trail: 0.7, crossing: 0.58, slant: 0.32, wear: 0.45, motes: 30 },
      speed: 1.1,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
