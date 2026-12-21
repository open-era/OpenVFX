import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { ceilingPanel, sootDeposit } from '../../shapes/ceiling-soot-fade.ts';

type Params =
  | 'span'
  | 'depth'
  | 'reach'
  | 'mottle'
  | 'streaks'
  | 'grain'
  | 'cornice'
  | 'fadeTime'
  | 'flakes'
  | 'flakeSize'
  | 'crumbs'
  | 'crumbSize';

const DURATION = 3.2;
// Seconds after the start when the deposit starts thinning away.
const CLEAR_START = 0.3;
// The slab closes over the last stretch, ending just before the declared duration.
const CLOSE_MARGIN = 0.04;
// Birth time of the first loose flake and mote.
const AT = 0.12;
const FLAKE_LIFE: readonly [number, number] = [0.62, 0.98];
const DUST_LIFE: readonly [number, number] = [0.7, 1.12];

/** Grey and darken a particle's own resolved colour toward charcoal soot, keeping any hue a recolour gave it. */
const charred = (p: Particle, k: number): void => {
  const l = 0.2126 * p.rgb[0] + 0.7152 * p.rgb[1] + 0.0722 * p.rgb[2];
  const g = 0.55;
  p.rgb[0] = (p.rgb[0] * (1 - g) + l * g) * k;
  p.rgb[1] = (p.rgb[1] * (1 - g) + l * g) * k;
  p.rgb[2] = (p.rgb[2] * (1 - g) + l * g) * k;
};

function sootFade(fx: Fx<Params>, calm: boolean): void {
  const { span, depth, reach, mottle, streaks, grain, cornice, fadeTime, flakes, flakeSize, crumbs, crumbSize } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const W = span * k;
  const H = depth * k;
  const phase = fx.rand.next();
  const lit = fx.look.backdrop === 'light' ? 1 : 0;
  const clearEnd = CLEAR_START + fadeTime;
  const closeStart = clearEnd + 0.06;
  const closeDur = Math.max(0.2, DURATION - CLOSE_MARGIN - closeStart);
  // The soot thins away slowly at first, then recedes into the corner crust.
  const clearAt = (u: number): number => ease.smooth(clamp01((u * DURATION - CLEAR_START) / fadeTime));
  const closeAt = (u: number): number => clamp01((u * DURATION - closeStart) / closeDur);
  // The slab has fully erased by close 0.96; drop the layer alpha just after that so measuring tools see it end.
  const erasesAt = closeStart + closeDur * 0.96;
  const gone = keys([0, 1], [(erasesAt - 0.02) / DURATION, 1], [erasesAt / DURATION, 0], [1, 0]);

  // ---- 1. The plastered ceiling slab and its moulded cornice along the top and right joints (object part).
  fx.shape(ceilingPanel, {
    name: 'ceiling', space: 'ground', dur: DURATION,
    size: [W, H],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    alpha: gone,
    p: { band: cornice, phase, close: closeAt, lit },
  });

  // ---- 2. The soot deposit, caked on the ceiling along the joint and corner, receding as it clears.
  fx.shape(sootDeposit, {
    name: 'soot', space: 'ground', dur: DURATION,
    size: [W, H],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    alpha: gone,
    p: { reach, mottle, streaks, grain, band: cornice, phase, clear: clearAt, lit },
  });

  // ---- 3. Loose flakes peeling off the cornice and dropping, and fine ash motes sifting down after them.
  // Both are born in 3D around the cornice seam (right, height, depth) and fall under real gravity; the flat
  // projection keeps the planar box so the sheet reads the same without depth.
  const flakeN = Math.max(2, Math.round(flakes * fx.intensity));
  const dustN = Math.max(2, Math.round(crumbs * fx.intensity));
  const emitFlake = Math.max(0.3, DURATION - CLOSE_MARGIN - FLAKE_LIFE[1] - AT);
  const emitDust = Math.max(0.3, DURATION - CLOSE_MARGIN - DUST_LIFE[1] - AT);
  const flakeY = H * 0.84;
  const dustY = H * 0.8;
  const rFlake = Math.min(0.48, W * 0.34);
  const rDust = Math.min(0.46, W * 0.34);
  const sway = calm ? 0.35 : 1;

  for (const side of [-1, 1]) {
    const cx = side * W * 0.42;
    fx.sprites({
      name: 'flakes', sprite: 'shard', at: AT, emit: emitFlake, count: flakeN / 2,
      life: [FLAKE_LIFE[0], FLAKE_LIFE[1]],
      from: { shape: 'box', w: W * 0.78, h: 0.16, at: [cx, flakeY] },
      flight: { from3d: { shape: 'sphere', at: [cx, flakeY, 0], r: rFlake } },
      dir: -Math.PI / 2, spread: 0.5,
      speed: [0.03, 0.24],
      gravity: 1.5, drag: 0.35,
      wobble: { amp: 0.045 * sway, freq: 2.6 },
      size: [flakeSize * 0.5 * k, flakeSize * k],
      aspect: [0.65, 1.25],
      rot: [0, TAU], spin: [-4.5 * sway, 4.5 * sway],
      sizeOver: keys([0, 0.35], [0.1, 1], [0.82, 0.95], [1, 0.25]),
      alphaOver: keys([0, 0], [0.08, 1], [0.7, 1], [1, 0]),
      color: ['secondary', 'secondary', 'primary'],
      glow: 0.05,
      each(p) {
        charred(p, 0.44);
        // Never fall through the ceiling surface.
        if (p.y <= 0.06) {
          p.alpha = 0;
          p.size = 0;
        }
      },
    });

    fx.sprites({
      name: 'dust', sprite: 'mote', at: AT, emit: emitDust, count: dustN / 2,
      life: [DUST_LIFE[0], DUST_LIFE[1]],
      from: { shape: 'box', w: W * 0.86, h: 0.3, at: [cx, dustY] },
      flight: { from3d: { shape: 'sphere', at: [cx, dustY, 0], r: rDust } },
      dir: -Math.PI / 2, spread: 0.7,
      speed: [0.02, 0.18],
      gravity: 0.5, drag: 0.5,
      wobble: { amp: 0.07 * sway, freq: 1.7 },
      size: [crumbSize * 0.55 * k, crumbSize * k],
      aspect: [0.75, 1.4],
      rot: [0, TAU], spin: [-1.2 * sway, 1.2 * sway],
      sizeOver: keys([0, 0.4], [0.1, 1], [0.8, 0.9], [1, 0.3]),
      alphaOver: keys([0, 0], [0.14, 1], [0.72, 0.85], [1, 0]),
      color: ['secondary', 'primary', 'secondary'],
      glow: 0.08,
      each(p) {
        charred(p, 0.5);
        if (p.y <= 0.05) {
          p.alpha = 0;
          p.size = 0;
        }
      },
    });
  }

  fx.sound('sweep', { at: 0.18, volume: 0.14, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.ceiling-soot-fade',
  title: 'Soot fading from ceiling edges',
  category: 'ambient',
  use: 'Play on the underside of a ceiling corner where soot has caked along the cornice joint and thins away to clean plaster, shedding a few loose flakes.',
  find: {
    en: [
      'soot fading from ceiling edges',
      'soot thinning along a ceiling joint',
      'ceiling corner soot stain clearing',
      'dark smoke stain receding from cornice',
      'black deposit on plaster ceiling fading',
      'soot crust along ceiling edge lifting',
    ],
    zh: ['天花板边缘的烟灰褪去', '天花板接缝处烟灰变淡', '墙角烟熏黑渍消退', '天花板烟灰剥落清除', '檐口烟灰沉积消退'],
  },
  events: ['scene.change', 'level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  extentMax: 1.95,
  kind: 'creep',
  objects: ['ceiling'],
  params: {
    span: { default: 1.5, min: 1.05, max: 1.9, about: 'Half-width of the ceiling slab, in units.' },
    depth: { default: 0.95, min: 0.72, max: 1.2, about: 'Half-height of the ceiling slab, in units.' },
    reach: { default: 0.55, min: 0.2, max: 0.95, about: 'How far the soot reaches across the ceiling from the joint, as a share of the slab.' },
    mottle: { default: 0.55, min: 0.2, max: 1, about: 'Raggedness and patchiness of the soot and its front.' },
    streaks: { default: 0.6, min: 0.15, max: 1, about: 'How strongly the soot pulls into fingers and streaks along the joint.' },
    grain: { default: 1, min: 0.5, max: 1.9, about: 'Granularity of the soot crust texture.' },
    cornice: { default: 0.13, min: 0.07, max: 0.2, about: 'Width of the moulded cornice band along the ceiling joint, as a share of the slab.' },
    fadeTime: { default: 1.95, min: 1.3, max: 2.35, about: 'Seconds the soot deposit takes to thin and recede back to the joint.' },
    flakes: { default: 38, min: 10, max: 80, about: 'Number of loose soot flakes peeling off the cornice and dropping.' },
    flakeSize: { default: 0.062, min: 0.035, max: 0.1, about: 'Half-size of the largest soot flakes, in units.' },
    crumbs: { default: 100, min: 30, max: 180, about: 'Number of fine ash motes sifting down from the soot.' },
    crumbSize: { default: 0.034, min: 0.018, max: 0.055, about: 'Half-size of the largest ash motes, in units.' },
  },
  variants: {
    kitchenGrease: {
      about: 'Thick warm amber grease crept along the cornice and clears slowly with drifting crumbs.',
      colors: ['#ffb75e', '#7a3d1a', '#ffe7bd'],
      speed: 0.9,
      params: { reach: 0.82, mottle: 0.78, streaks: 0.84, cornice: 0.17, fadeTime: 2.3, flakes: 52, crumbs: 120, grain: 1.35 },
    },
    lightDusting: {
      about: 'A thin pale dusting that clears fast off the ceiling with only a few falling specks.',
      colors: ['#9fb2c4', '#33404e', '#e6eef7'],
      speed: 1.25,
      params: { reach: 0.24, mottle: 0.32, streaks: 0.24, fadeTime: 1.32, flakes: 12, flakeSize: 0.036, crumbs: 34, crumbSize: 0.02 },
    },
    heavyFall: {
      about: 'A black charred corner that sheds a heavy shower of soot flakes and ash as it recedes.',
      colors: ['#7c8490', '#15181d', '#d5dae2'],
      params: { fadeTime: 2.2, reach: 0.9, mottle: 0.86, streaks: 0.92, flakes: 72, flakeSize: 0.086, crumbs: 170, crumbSize: 0.046 },
    },
    wideFilm: {
      about: 'A thin violet soot film across a wide ceiling, ghosting away slowly from the joint.',
      colors: ['#b48bd0', '#2c2040', '#efe2ff'],
      speed: 0.75,
      params: { span: 1.85, depth: 1.15, reach: 0.68, mottle: 0.5, streaks: 0.42, fadeTime: 2.3, flakes: 22, crumbs: 60 },
    },
    glossyTile: {
      about: 'Soot across pale glazed ceramic tiles clears briskly to a clean white sheen with only a few flecks.',
      colors: ['#e6f5f2', '#176274', '#ffffff'],
      speed: 1.1,
      params: {
        span: 1.85, depth: 1.15, reach: 0.7, mottle: 0.4, streaks: 0.34, grain: 0.62,
        cornice: 0.08, fadeTime: 1.72, flakes: 10, flakeSize: 0.036, crumbs: 30, crumbSize: 0.02,
      },
    },
  },
  build: (fx) => sootFade(fx, false),
  reduced: (fx) => sootFade(fx, true),
});
