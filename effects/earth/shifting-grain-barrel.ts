import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { floorSwirl } from '../../shapes/shifting-grain-barrel.ts';

type Controls = 'height' | 'turns' | 'bands' | 'twist' | 'wobble' | 'shift' | 'grainWidth' | 'glint' | 'swirl';

/** Cask radius at local height h (0..1), before `size` scales it. */
const barrelR = (h: number): number => 0.43 + 0.075 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, h))), 0.8);

const PROFILE_HEIGHTS = [0, 0.08, 0.2, 0.36, 0.5, 0.66, 0.8, 0.92, 1] as const;

/** Barrel body: a coopered cask profile (radius, height) turned around the up axis. */
const BARREL = {
  kind: 'lathe' as const,
  segments: 16,
  profile: PROFILE_HEIGHTS.map((h): readonly [number, number] => [barrelR(h), h]),
};

/** Local heights of the two iron hoops round the cask. */
const HOOPS = [0.22, 0.74] as const;

/** The head of the cask: a shallow raised lid recessed in the top rim. */
const LID = {
  kind: 'lathe' as const,
  segments: 14,
  profile: [
    [0.39, 0.962],
    [0.425, 0.97],
    [0.425, 1.004],
    [0.385, 1.01],
  ] as readonly (readonly [number, number])[],
};

const GRAIN_PAINT: readonly (readonly Role[])[] = [
  ['secondary', 'primary', 'accent'],
  ['primary', 'accent', 'core'],
  ['secondary', 'accent', 'primary'],
];
const SEAM_PAINT: readonly Role[] = ['secondary', 'primary', 'secondary'];

/** Shrinks everything to nothing well inside the release, so flat themes leave no ghost. */
const shut = (u: number): number => Math.max(0, 1 - u * 3);
const close = { size: shut };
const shutRibbon = (u: number): number => Math.max(0, 1 - u * 6);
const closeRibbon = { size: shutRibbon, alpha: shutRibbon };

/** Shared builder for the full and calm (reduced-motion) versions so both keep the same cask and grain. */
function assemble(fx: Fx<Controls>, calm: boolean): void {
  const { height, turns, bands, twist, wobble, shift, grainWidth, glint, swirl } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const H = height * k;
  const revs = Math.max(1, Math.round(turns));
  const phase = fx.rand.angle();

  // Whole turns keep the loop seamless; reduced motion rocks the cask gently instead of spinning it.
  const spin = (u: number): number => (calm ? phase + 0.42 * Math.sin(TAU * u) : phase + TAU * revs * u);
  const R = (h: number): number => barrelR(h) * H;

  // 1. Soft contact shadow on the floor under the cask.
  fx.shape(disc, {
    name: 'contact', space: 'ground', size: 0.8 * H, color: 'dark', alpha: 0.82, close,
    p: { radius: 0.88, hole: -0.2, bloom: 0.8 },
  });

  // 2. Curved grain marks sweeping the floor round the foot, turning with the cask.
  fx.shape(floorSwirl, {
    name: 'floorSwirl', space: 'ground', size: 0.94 * H, close,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.1 + 0.18 * glint,
    p: {
      base: 0.7, inner: 0.6, width: 0.068, arms: Math.max(3, Math.round(swirl)),
      angle: (u: number) => -spin(u), twist: twist * 0.8, wobble: 0.075,
    },
  });

  // 3. The intact coopered cask: lathe-turned body and raised lid turning together, ringed by two iron hoops.
  fx.mesh({
    name: 'barrel', geometry: BARREL, size: H, rot: spin, close,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.06, fallback: 'none',
  });
  fx.mesh({
    name: 'lid', geometry: LID, size: H, rot: spin, close,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.05, fallback: 'none',
  });
  for (const y of HOOPS) {
    const r = R(y) + 0.008 * H;
    fx.ribbon({
      name: 'hoops', segments: 16, loop: true, close: closeRibbon,
      path: (s: number): [number, number, number] => {
        const th = s * Math.PI;
        return [r * Math.cos(th), y * H, r * Math.sin(th)];
      },
      width: 0.072 * H,
      taper: () => 1,
      color: ['secondary', 'accent', 'core', 'accent', 'secondary'],
      glow: 0.16 + 0.34 * glint,
    });
    // A sheen running round the spinning hoop as it turns through the light.
    fx.ribbon({
      name: 'hoops', segments: 10, loop: true, close: closeRibbon,
      path: (s: number, u: number): [number, number, number] => {
        const centre = spin(u) + y * 4.7 + 0.6;
        if (Math.sin(centre) <= 0) {
          const edge = Math.cos(centre) >= 0 ? 1 : -1;
          return [edge * r, y * H, 0];
        }
        const th = centre + (s - 0.5) * 0.9;
        return [r * Math.cos(th), y * H, r * Math.sin(th)];
      },
      width: 0.032 * H,
      taper: (s: number) => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, s))), 0.6),
      color: ['accent', 'core', 'accent'],
      glow: 0.3 + 0.45 * glint,
    });
  }

  // 4. Shifting wood grain: wavy bands and dark stave seams wrapped round the cask, turning and sliding with it.
  const n = Math.max(3, Math.round(bands * fx.intensity));
  for (let i = 0; i < n; i += 1) {
    const seam = i % 5 === 2;
    const paint = seam ? SEAM_PAINT : GRAIN_PAINT[i % GRAIN_PAINT.length]!;
    const theta0 = phase * 0.37 + (TAU * i) / n + fx.rand.range(-0.08, 0.08);
    const ph = fx.rand.range(0, TAU);
    const ph2 = fx.rand.range(0, TAU);
    const bend = seam ? 0.4 : 1;
    const baseW = grainWidth * H * (seam ? 0.62 : 1 + 0.12 * Math.sin(ph));
    fx.ribbon({
      name: 'grain', segments: 16, loop: true, close: closeRibbon,
      path: (s: number, u: number): [number, number, number] => {
        // A band on the far side of the cask folds to a point at the silhouette, so it reads as hidden.
        const centre = theta0 + spin(u);
        if (Math.sin(centre) <= 0) {
          const edge = Math.cos(centre) >= 0 ? 1 : -1;
          return [edge * R(0.5), 0.5 * H, 0];
        }
        const low = 0.06;
        const high = 0.84;
        const drift = (calm ? 0.6 : 1) * shift * 0.045 * Math.sin(TAU * u + ph) * Math.sin(Math.PI * s);
        const h = Math.min(0.87, Math.max(0.02, low + (high - low) * s + drift));
        const r = R(h) + 0.008 * H;
        const th = centre + (s - 0.5) * twist * bend
          + wobble * bend * Math.sin(Math.PI * 1.5 * s + ph + 0.6 * Math.sin(TAU * u + ph2));
        return [r * Math.cos(th), h * H, r * Math.sin(th)];
      },
      width: (u: number) => baseW * (0.86 + 0.14 * Math.sin(TAU * u + ph2)),
      taper: (s: number) => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, s))), 0.34),
      color: [...paint],
      glow: seam ? 0.05 : 0.16 + glint * 0.42,
    });
  }

  fx.sound('hum', { loop: true, volume: calm ? 0.28 : 0.34, pitch: calm ? 0.52 : 0.6 });
}

export default defineEffect({
  id: 'earth.shifting-grain-barrel',
  title: 'Shifting grain on spinning barrel',
  category: 'earth',
  use: 'Place on an intact wooden cask that turns in place, so its wood grain and stave bands shift around the spinning barrel on the floor.',
  find: {
    en: ['shifting grain on spinning barrel', 'wood grain moving around spinning barrel', 'rotating wooden cask', 'turning oak barrel grain', 'wood grain swirling on barrel', 'spinning cask'],
    zh: ['旋转木桶上流动的木纹', '转动的橡木桶', '木桶木纹流转', '旋转木桶'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: 2,
  release: 0.4,
  extent: 1.35,
  extentMax: 1.65,
  center: [0, 0.16],
  kind: 'orbit',
  objects: ['barrel', 'hoops', 'lid'],
  params: {
    height: { default: 1.45, min: 1, max: 1.75, about: 'Height of the cask in world units; its girth scales with it.' },
    turns: { default: 2, min: 1, max: 4, about: 'Complete turns of the cask each cycle; whole turns keep the loop seamless.' },
    bands: { default: 10, min: 5, max: 11, about: 'Number of grain ribbons and stave seams winding round the cask.' },
    twist: { default: 0.55, min: 0.2, max: 1.6, about: 'How far each grain ribbon winds sideways from foot to top.' },
    wobble: { default: 0.2, min: 0.05, max: 0.32, about: 'Sideways waviness of each grain band.' },
    shift: { default: 0.6, min: 0.15, max: 1, about: 'How far the grain bands slide up and down and swing as they turn.' },
    grainWidth: { default: 0.075, min: 0.045, max: 0.12, about: 'Thickness of each grain ribbon relative to the cask height.' },
    glint: { default: 0.4, min: 0.05, max: 1, about: 'How brightly the grain catches the light.' },
    swirl: { default: 7, min: 3, max: 11, about: 'Number of grain arcs sweeping the floor round the cask.' },
  },
  variants: {
    quartersawn: {
      about: 'Bright golden quartersawn oak with tight, twisting bands spinning fast.',
      colors: ['#f0b05a', '#7a4526', '#ffe6a8'],
      params: { bands: 11, twist: 1.45, grainWidth: 0.045, turns: 3, wobble: 0.08, swirl: 9 },
    },
    cellarSlow: {
      about: 'A tall dark aged cask in a cellar turning slowly with broad heavy grain.',
      colors: ['#c27a45', '#4a2a1e', '#e8c590'],
      speed: 0.75,
      params: { turns: 1, height: 1.7, grainWidth: 0.075, twist: 0.5, shift: 0.35, bands: 7, swirl: 5 },
    },
    paleCask: {
      about: 'A small pale ash cask with close fine grain and no floor swirl.',
      colors: ['#e6d2a8', '#8a6a44', '#fff4d6'],
      scale: 1.1,
      params: { height: 1.05, bands: 11, grainWidth: 0.045, twist: 1.2, turns: 4, wobble: 0.06, shift: 0.85, swirl: 8 },
      parts: { floorSwirl: { off: true } },
    },
  },
  build(fx) {
    assemble(fx, false);
  },
  reduced(fx) {
    assemble(fx, true);
  },
});
