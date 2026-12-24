import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { rimeCrustPlate, rimeSeedBead, rimeStarRosette } from '../../shapes/ice-freeze-status-ice-crust.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'seedCount' | 'bloomRadius' | 'glintGain' | 'branches' | 'branchWidth' | 'crustFill' | 'glintCount' | 'frostDust';

const DURATION = 1.35;
const DOWN = -Math.PI / 2;

/**
 * Shared builder for normal and reduced-motion plays.
 * `calm` slows the snap-ring flash and holds a serene crystalline rosette bloom while keeping every part and sound.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.bloomRadius;
  const seeds = Math.round(fx.p.seedCount);
  const branches = Math.round(fx.p.branches);
  const bWidth = fx.p.branchWidth;
  const glint = fx.p.glintGain;
  const fill = fx.p.crustFill;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;
  const chunk = fx.look.chunk;

  // Keep highlights luminous on dark backdrops and crisp saturated colour on light backdrops
  const hotRole: Role = fx.look.backdrop === 'light' ? 'accent' : 'core';
  const glintColors: readonly Role[] = fx.look.backdrop === 'light' ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'];
  const dustColors: readonly Role[] = ['secondary', 'secondary', 'primary'];

  // Rosette & crust growth curve: brisk crystalline branching out to 0.42, quiet glittering rosette hold,
  // then clean draw-in/sublimation reaching 0 before the last stepped drawing (0.90) so flat themes leave no ghost.
  const rosetteGrow = (u: number): number => {
    if (u < 0.42) return ease.outCubic(u / 0.42);
    if (u < 0.72) return 1;
    return 1 - ease.in(Math.min(1, (u - 0.72) / 0.2));
  };

  // In soft themes, fade gently as it sublimates; in flat themes, stay solid and shrink cleanly to 0 (no ghost/checker).
  const shapeAlpha = flat ? keys([0, 1], [0.91, 1], [0.92, 0]) : keys([0, 0.25], [0.06, 1], [0.7, 1], [0.93, 0]);
  const quadScale = (u: number): number => {
    const base = R * 1.32;
    if (!flat) return base;
    if (u < 0.74) return base;
    const t = Math.min(1, (u - 0.74) / 0.18);
    return base * (1 - ease.in(t));
  };

  // ---- 1. Faceted crystalline ice-crust plate spreading beneath the branching frost star ----
  fx.shape(rimeCrustPlate, {
    name: 'crust',
    at: 0.06,
    dur: DURATION - 0.1,
    size: quadScale,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.1 : 0.45,
    alpha: shapeAlpha,
    p: {
      grow: (u) => {
        if (u < 0.44) return ease.outCubic(u / 0.44);
        if (u < 0.72) return 1;
        return 1 - ease.in(Math.min(1, (u - 0.72) / 0.2));
      },
      branches,
      fill,
      glint,
      phase,
      px,
    },
  });

  // ---- 2. Dendritic rime-star rosette(s) of hairline branches catching light as they grow ----
  fx.shape(rimeStarRosette, {
    name: 'rosette',
    at: 0.04,
    dur: DURATION - 0.08,
    size: quadScale,
    color: 'primary',
    color2: 'accent',
    color3: hotRole,
    glow: flat ? 0.15 : 0.85,
    alpha: shapeAlpha,
    p: {
      grow: rosetteGrow,
      seeds,
      branches,
      width: bWidth * (flat ? 1.15 : 1),
      glint,
      wave: calm ? 0.65 : ramp(0.15, 1.05, ease.out),
      phase,
      px,
    },
  });

  // ---- 3. Nucleation rime seed bead(s) forming first at t=0 with crystalline diamond sparkle ----
  const seedPulse = (u: number): number => {
    if (u < 0.12) return 0.25 + 0.95 * ease.outBack(u / 0.12);
    if (u < 0.28) return 1.2 - 0.25 * ease.out((u - 0.12) / 0.16);
    if (u < 0.7) return 0.95;
    return 0.95 * (1 - ease.in(Math.min(1, (u - 0.7) / 0.2)));
  };
  fx.shape(rimeSeedBead, {
    name: 'seed',
    dur: DURATION - 0.12,
    size: R * 1.32,
    color: 'accent',
    color2: hotRole,
    color3: 'primary',
    glow: flat ? 0.2 : 0.95,
    alpha: flat ? keys([0, 1], [0.89, 1], [0.9, 0]) : keys([0, 0.5], [0.08, 1], [0.68, 1], [0.91, 0]),
    p: {
      seeds,
      glint,
      pulse: seedPulse,
      phase,
      px,
    },
  });

  // ---- 4. Crisp chill-snap ring expanding on nucleation ----
  const ringRoom = 1.18;
  if (flat) {
    fx.shape(solidRing, {
      name: 'chillRing',
      at: 0.02,
      dur: calm ? 0.42 : 0.34,
      size: R * 1.15,
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.12, 0.86, ease.outCubic),
        width: ramp(0.085 * chunk, 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'chillRing',
      at: 0.02,
      dur: calm ? 0.44 : 0.36,
      size: R * 1.15 * ringRoom,
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      glow: 0.85,
      alpha: keys([0, 0.85], [0.25, 0.65], [1, 0]),
      p: {
        radius: ramp(0.12 / ringRoom, 0.86 / ringRoom, ease.outCubic),
        width: ramp(0.095 / ringRoom, 0.02 / ringRoom, ease.out),
        bloom: 0.45,
      },
    });
  }

  // ---- 5. Twinkling crystal facet glints catching the light along the protruding rosette tips ----
  const glintSize = pix ? keys([0, 0.45], [0.22, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.18], [0.24, 1], [0.74, 0.78], [1, 0]);
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    at: 0.1,
    count: fx.p.glintCount * k,
    emit: 0.48,
    life: [0.28, 0.52],
    from: { shape: 'ring', r: R * 0.84 },
    dir: DOWN,
    spread: 2.2,
    speed: [0.12, 0.36],
    gravity: 0.55,
    drag: 2.0,
    size: [0.095 * Math.sqrt(glint), 0.165 * Math.sqrt(glint)],
    sizeOver: glintSize,
    alphaOver: pix ? undefined : fade(0.16, 0.36),
    rot: [-0.4, 0.4],
    spin: calm ? 0 : [-1.4, 1.4],
    color: glintColors,
    glow: flat ? 0.25 : 0.95,
  });

  // ---- 6. Cold rime dust & crystalline frost shards shedding outward and downward in cold air ----
  const dustSize = pix ? keys([0, 0.55], [0.16, 1], [0.72, 0.78], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.75, 0.68], [1, 0]);
  fx.sprites({
    name: 'frostDust',
    sprite: 'shard',
    at: 0.08,
    count: fx.p.frostDust * k,
    emit: 0.44,
    life: [0.35, 0.62],
    from: { shape: 'ring', r: R * 0.78 },
    dir: DOWN,
    spread: 1.9,
    speed: [0.42, 0.95],
    gravity: 1.45,
    drag: 1.0,
    size: [0.075, 0.13],
    aspect: [1.15, 1.85],
    sizeOver: dustSize,
    alphaOver: pix ? undefined : fade(0.12, 0.38),
    rot: 'velocity',
    wobble: calm ? undefined : { amp: 0.09, freq: 2.4 },
    color: dustColors,
    glow: flat ? 0.18 : 0.7,
  });

  // ---- 7. Crystalline freeze-bloom light ----
  fx.light({
    name: 'light',
    dur: DURATION * 0.88,
    color: 'primary',
    intensity: keys([0, 0.35], [0.18, 1.25 * Math.sqrt(glint)], [0.65, 0.65], [1, 0]),
    radius: R * 3,
  });

  // ---- Subtle crystalline freeze feel & sounds ----
  if (!calm) {
    fx.feel({ at: 0.06, zoom: 0.025, hitstop: 25 });
  }
  fx.sound('sparkle', { at: 0.02, pitch: 1.35, volume: 0.65 });
  fx.sound('shield', { at: 0.16, pitch: 1.45, volume: 0.45 });
  fx.sound('sparkle', { at: 0.52, pitch: 1.65, volume: 0.35 });
}

export default defineEffect({
  id: 'ice.freeze-status-ice-crust',
  title: 'Freeze Status Ice Crust',
  category: 'ice',
  kind: 'creep',
  objects: [],
  use: 'Play when a target begins to freeze: a rime seed bead forms and opens into a glittering hexagonal frost rosette over an ice crust, shedding cold rime specks.',
  find: {
    en: ['ice crust', 'freeze status', 'rime bloom', 'frost star', 'ice rosette', 'frostbite', 'crystal freeze', 'chill onset'],
    zh: ['冰霜结壳', '冰冻状态', '雾凇冰花', '霜星', '冻结特效', '寒霜'],
  },
  events: ['hit.light', 'hit.blocked', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 3.6,
  elemental: true,
  source: 'freeze-status-ice-crust/rime-seed-fingertip-bloom',
  params: {
    seedCount: {
      default: 1,
      min: 1,
      max: 4,
      about: 'Number of rime nucleation seeds that open into overlapping crystal rosettes; rounded to a whole number.',
    },
    bloomRadius: {
      default: 1.25,
      min: 0.65,
      max: 2,
      about: 'Outer radius of the blooming rime star rosette in units; 1.25 frames a character limb or freeze point.',
    },
    glintGain: {
      default: 1,
      min: 0.3,
      max: 2,
      about: 'Brightness and sparkle strength of the travelling branch catch-lights and twinkling facet glints.',
    },
    branches: {
      default: 6,
      min: 4,
      max: 8,
      about: 'Number of primary crystal star branches opening from each rime seed; rounded to a whole number.',
    },
    branchWidth: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'Thickness of the hairline frost needles and their angled dendritic side-twigs.',
    },
    crustFill: {
      default: 0.85,
      min: 0.25,
      max: 1.4,
      about: 'Coverage and facet strength of the translucent crystalline ice crust beneath the rosette.',
    },
    glintCount: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Twinkling crystal facet glints flashing along the growing branches; 0 for none.',
    },
    frostDust: {
      default: 18,
      min: 0,
      max: 42,
      about: 'Fine rime specks and cold shards shedding downward from the blooming crust; 0 for none.',
    },
  },
  variants: {
    hoarfrost: {
      about: 'Delicate pale winter rime: fine silver-blue hairline needles with bright facet glints and light drifting frost dust.',
      colors: ['#9ce6ff', '#457aa8', '#e6f8ff'],
      params: { branchWidth: 0.65, glintGain: 1.7, glintCount: 28, crustFill: 0.55 },
    },
    glacierLock: {
      about: 'A heavy multi-seed deep freeze: three thick overlapping frost stars encasing a wide, bold sapphire ice crust.',
      colors: ['#29c8ff', '#1b47b8', '#9cf2ff'],
      params: { seedCount: 3, bloomRadius: 1.75, branchWidth: 1.55, crustFill: 1.35, branches: 6 },
    },
    frostbiteSnap: {
      about: 'A razor-fast status onset at nearly twice the speed, snapping a sharp four-pointed frost star onto a chilled target.',
      colors: ['#58e8ff', '#26388c', '#c2fffa'],
      speed: 1.7,
      params: { branches: 4, bloomRadius: 0.95, glintGain: 1.5, frostDust: 8 },
    },
    amethystRime: {
      about: 'Crystalline arcane frost: eight-pointed violet and cyan star clusters blooming from four seeds with sparkling facets.',
      colors: ['#9e6bff', '#3b1d78', '#5cf2ff'],
      params: { seedCount: 4, branches: 8, glintGain: 1.8, glintCount: 34 },
    },
    bareStar: {
      about: 'Pure hairline rime branches opening cleanly from a single seed with no background ice plate and sparse dust.',
      colors: ['#7ce6ff', '#2f6b99', '#d6f8ff'],
      params: { branchWidth: 0.8, glintGain: 1.4, frostDust: 6 },
      parts: { crust: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
