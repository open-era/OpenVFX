import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { apronHaze, apronSun } from '../../shapes/apron-sunlight.ts';

type Controls =
  | 'span' | 'drop' | 'bib' | 'folds' | 'flour' | 'bandWidth'
  | 'panes' | 'slant' | 'travel' | 'glint' | 'motes' | 'haze';

const DURATION = 2.4;
const U_START = 0.06;
const CLOSE_START = 0.88;
const CLOSE_END = 0.975;

const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

function compose(fx: Fx<Controls>, calm: boolean): void {
  const { span, drop, bib, folds, flour, bandWidth, panes, slant, travel, glint, motes, haze } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const sp = span * k;
  const dr = drop * k;
  const bi = bib * k;
  const bw = bandWidth * k;
  const phase = fx.rand.range(0, TAU);
  const seed = fx.rand.next();
  const nPanes = Math.max(2, Math.round(panes));
  const soft = fx.look.edge > 0.2;

  // The quad that holds the hanging apron: bib, neck loop and ties above the waist, skirt and hem below.
  const top = bi + 0.52 * sp;
  const bot = -dr - 0.08 * sp;
  const cy = (top + bot) / 2;
  const hh = (top - bot) / 2;
  const hw = sp * 1.20;
  const env = (u: number): number => ease.smooth(clamp01((CLOSE_END - u) / (CLOSE_END - CLOSE_START)));
  const halfW = (u: number): number => hw * env(u);
  const halfH = (u: number): number => hh * env(u);

  // The paned window band slides across the apron in slanted coordinates a = x + slant * y.
  const corners: readonly (readonly [number, number])[] = [
    [-sp, -dr], [sp, -dr], [-sp, bi], [sp, bi],
  ];
  let aMin = Infinity;
  let aMax = -Infinity;
  for (const [cx, cyy] of corners) {
    const a = cx + slant * cyy;
    if (a < aMin) aMin = a;
    if (a > aMax) aMax = a;
  }
  const bandStart = aMin - bw * 0.15;
  const bandEnd = aMax + bw * 0.15;
  const bandMid = (bandStart + bandEnd) / 2;
  const sweep = (u: number): number => ease.inOut(clamp01((u - U_START) / Math.max(0.05, travel)));
  const bandC = (u: number): number => {
    const s = sweep(u);
    if (calm) return bandMid + (bandEnd - bandStart) * 0.22 * (2 * s - 1);
    return bandStart + (bandEnd - bandStart) * s;
  };
  const pulse = (u: number): number => Math.sin(Math.PI * sweep(u));

  const geo = {
    span: sp, drop: dr, bib: bi, folds, phase, hw, hh, cy,
    bandW: bw, bandC, panes: nPanes, slant, seed,
  };

  // 1. The apron cloth: a hanging bib apron with folds, waistband, neck loop, ties and front pocket (object).
  fx.shape(apronSun, {
    name: 'apron', dur: DURATION, pos: [0, cy], size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...geo, pass: 0, flour, glint },
  });

  // 2. The flour dusting caught in patches across the cloth and thick along the hem and ridges (object).
  fx.shape(apronSun, {
    name: 'flour', dur: DURATION, pos: [0, cy], size: [halfW, halfH],
    color: 'core', color2: 'secondary', color3: 'gold', glow: 0,
    p: { ...geo, pass: 1, flour, glint },
  });

  // 3. Warm sunlight falling through the panes of the window, riding the fold ridges as it crosses.
  fx.shape(apronSun, {
    name: 'sunBand', dur: DURATION, pos: [0, cy], size: [halfW, halfH],
    color: 'gold', color2: 'core', color3: 'primary',
    glow: soft ? 0.36 : 0.12,
    p: { ...geo, pass: 2, flour, glint },
  });
  fx.light({
    name: 'sunBand', dur: DURATION, color: 'core',
    pos: [0, cy + 0.04],
    radius: sp * 1.6 + bw,
    intensity: (u: number) => 0.62 * pulse(u) * env(u),
  });

  // 4. Flour grains glittering where the band of sun catches them on the cloth.
  fx.shape(apronSun, {
    name: 'glints', dur: DURATION, pos: [0, cy], size: [halfW, halfH],
    color: 'core', color2: 'gold', color3: 'primary',
    glow: soft ? 0.75 : 0.28,
    p: { ...geo, pass: 3, flour, glint },
  });

  // 5. Sunlit flour dust hanging in the air in front of the apron, a volume with an ordinary shape fallback.
  fx.volume({
    name: 'haze', material: 'steam', fallback: apronHaze, dur: DURATION,
    pos: [0, cy], size: [halfW, halfH],
    thickness: 0.55,
    density: (u: number) => 1 + (0.35 + 0.65 * haze) * pulse(u),
    turbulence: (u: number) => 0.45 + 0.35 * pulse(u),
    flow: 0.38,
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: soft ? 0.16 : 0.05,
    p: {
      span: sp, drop: dr, bib: bi, phase, hw, hh, cy,
      bandW: bw, bandC, panes: nPanes, slant, haze,
    },
  });

  // 6. Airborne flour motes drifting through the beam in three dimensions, lit warm by the sun.
  const emitWindow = Math.min(travel * DURATION * 0.62, DURATION - U_START * DURATION - 1.28);
  fx.field({
    name: 'motes', sprite: 'mote',
    at: U_START * DURATION,
    count: Math.max(4, Math.round(motes * 3 * fx.intensity * (calm ? 0.55 : 1))),
    emit: Math.max(0.4, emitWindow),
    life: [0.72, 1.25],
    from3d: {
      shape: 'box', w: sp * 1.4, h: dr + bi + 0.08, d: 0.7 * k,
      at: [0, (bi - dr) * 0.5 + 0.02, 0],
    },
    dir: Math.PI / 2, spread: 1.05,
    speed: [0.03 * k, (calm ? 0.09 : 0.16) * k],
    gravity: -0.22 * k, drag: 0.8,
    size: [0.034 * k, 0.062 * k],
    sizeOver: keys([0, 0.55], [0.22, 1], [0.75, 0.78], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 0.9], [0.68, 0.62], [1, 0]),
    color: ['core', 'gold', 'primary'],
    glow: soft ? 0.72 : 0.30,
    flow: { strength: 0.12 * k, scale: 0.7, scroll: 0.5, z: 0.1 },
  });

  fx.sound('sweep', { at: U_START * DURATION + 0.04, volume: calm ? 0.12 : 0.16, pitch: 0.92 });
  fx.sound('shimmer', { at: (U_START + travel * 0.55) * DURATION, volume: calm ? 0.14 : 0.20, pitch: 1.08 });
}

export default defineEffect({
  id: 'light.sunlight-across-floury-apron',
  title: 'Warm sunlight across floury apron',
  category: 'light',
  kind: 'sweep',
  objects: ['apron', 'flour'],
  use: 'Place over a character\'s waist or a hanging apron when a slanted band of warm window sunlight sweeps across its flour-dusted folds and lifts the flour dust in the air.',
  find: {
    en: [
      'warm sunlight across floury apron',
      'sunlight sweeping over floured apron folds',
      'window light across a dusty apron',
      'paned sunbeam over baker apron',
      'golden sun band across apron',
      'flour dust glittering in sunlit apron',
    ],
    zh: ['暖阳扫过撒粉的围裙', '阳光掠过面粉围裙的褶皱', '窗格光影洒在围裙上', '围裙上的暖色阳光与面粉', '烘焙围裙上的阳光光束'],
  },
  events: ['item.drop', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1.62,
  extentMax: 1.92,
  center: [0, -0.02],
  params: {
    span: { default: 1.3, min: 1.02, max: 1.55, about: 'Half-width of the apron skirt at its hem in units.' },
    drop: { default: 1.1, min: 0.88, max: 1.35, about: 'Length of the apron skirt from the waistband to the hem in units.' },
    bib: { default: 0.48, min: 0.36, max: 0.62, about: 'Height of the bib above the waistband in units.' },
    folds: { default: 2.8, min: 1.6, max: 4.2, about: 'Number of vertical fold ridges across the apron.' },
    flour: { default: 0.62, min: 0.25, max: 1, about: 'How heavily flour is dusted over the cloth, from a light sprinkle to a thick coating.' },
    bandWidth: { default: 0.52, min: 0.34, max: 0.72, about: 'Half-width of the sunlit window band in units.' },
    panes: { default: 3, min: 2, max: 4, about: 'Number of window panes across the sunlit band.' },
    slant: { default: 0.3, min: -0.45, max: 0.55, about: 'Lean of the sunlit band across the apron.' },
    travel: { default: 0.62, min: 0.45, max: 0.78, about: 'Fraction of the play spent crossing the apron.' },
    glint: { default: 1, min: 0.6, max: 1.5, about: 'Size of the flour grains glittering in the sun.' },
    motes: { default: 12, min: 6, max: 24, about: 'Amount of airborne flour dust drifting through the beam.' },
    haze: { default: 0.6, min: 0.3, max: 1, about: 'Density of the sunlit flour haze hanging in front of the apron.' },
  },
  variants: {
    goldenHour: {
      about: 'Broad honey-amber light rolls slowly across a heavily floured apron on long afternoon rays.',
      colors: ['#e9c08a', '#6f4a2a', '#ffd17a', '#fff7e6'],
      speed: 0.85,
      params: { bandWidth: 0.68, slant: 0.45, travel: 0.74, flour: 0.85, panes: 2, motes: 16 },
    },
    dustyGrind: {
      about: 'A thick cloud of flour dust kicks up through a narrow hard shaft over a messy apron.',
      colors: ['#d9b48f', '#57371f', '#f8dba6', '#fff6e0'],
      speed: 1.05,
      params: { flour: 1, motes: 24, glint: 1.5, bandWidth: 0.4, folds: 3.9, haze: 1, slant: 0.12, travel: 0.55 },
    },
    coolWindow: {
      about: 'Cool blue-white light through four crisp panes flits quickly across a pale dusted apron.',
      colors: ['#bfd2e6', '#34465e', '#e3f3ff', '#ffffff'],
      speed: 1.2,
      params: { bandWidth: 0.42, panes: 4, slant: -0.4, travel: 0.48, flour: 0.42, motes: 8, glint: 0.8 },
    },
    smallApron: {
      about: 'A child-sized apron catches a small quick sunbeam with fewer drifting motes.',
      scale: 0.72,
      speed: 1.1,
      params: { span: 1.05, drop: 0.92, bib: 0.38, bandWidth: 0.38, folds: 2.2, travel: 0.5, motes: 7, flour: 0.7 },
    },
    sparklingTrail: {
      about: 'A glittering wake of flour sparkles and lifted dust trails behind the sunlit band as it sweeps off the apron hem.',
      colors: ['#f1ddb5', '#6e4b2c', '#ffe2a0', '#fffdf2'],
      glow: 1,
      params: { glint: 1.4, motes: 24, bandWidth: 0.42, travel: 0.72, slant: 0.42, haze: 0.34, flour: 0.86, drop: 1.2, panes: 3 },
      parts: {
        glints: { delay: 0.28, speed: 1.11, glow: 1.15, size: 1.05 },
        motes: { delay: 0.16, speed: 1.04, density: 1.25, glow: 1.15 },
      },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
