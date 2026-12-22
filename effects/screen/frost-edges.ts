import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { frostCrystals, frostDrips, frostGlint, frostTint } from '../../shapes/frost-edges.ts';

type Params = 'coverage' | 'glint' | 'tint' | 'feathers' | 'drips' | 'speed';

/**
 * Three seconds: a whole number of drawings at both 12 fps (pixel: 36) and 15 fps (toon: 45), so the travelling
 * crystalline glint loops with zero seam or stutter.
 */
const PERIOD = 3;
/** Seconds the frost crystals take to creep inward from the four corners and edges. */
const GROW = 1.5;
/** Seconds the frost takes to melt back into the corners with small drips on stop (under 1 s so early hold: 0.5 ends cleanly). */
const RELEASE = 0.9;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const chroma = (c: Rgb): number => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
const hexCold = (hex: string): number => (parseInt(hex.slice(5, 7), 16) - parseInt(hex.slice(1, 3), 16)) / 255;

/** Shared builder: `calm` is the reduced-motion version with no sweeping glint motion and gentle melt. */
function make(fx: Fx<Params>, calm: boolean): void {
  const coverage = Math.min(0.95, fx.p.coverage * (0.85 + 0.15 * Math.sqrt(fx.intensity)));
  const glintStrength = fx.p.glint;
  const tintStrength = fx.p.tint;
  const feathers = fx.p.feathers;
  const dripsStrength = fx.p.drips;
  const sweeps = calm ? 0 : Math.round(fx.p.speed);
  const px = fx.look.theme.pixel;

  // Keep the default ice cool even in warm palettes. Recoloured parts need an independent
  // shadow role so the crystal body, spines and deep corners never share just two colours.
  const roles = fx.look.theme.roles;
  const cool: Role = hexCold(roles.primary) > hexCold(roles.accent) + 0.15 ? 'primary' : 'accent';
  const deep: Role = hexCold(roles.secondary) > 0.1 ? 'secondary' : cool;
  const tintDeep: Role = fx.recoloured('tint') ? 'secondary' : deep;
  const crystalDeep: Role = fx.recoloured('crystals') ? 'secondary' : deep;
  const defaultPale: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.accent) && chroma(fx.look.rgb.core) < 0.45 ? 'core' : 'light';
  const tintEdge: Role = fx.recoloured('tint') ? cool : 'light';
  const crystalSpine: Role = fx.recoloured('crystals') ? 'core' : defaultPale;
  const glintSparkle: Role = fx.recoloured('glint') ? 'core' : 'light';
  const glintBase: Role = fx.recoloured('glint') ? 'core' : defaultPale;
  const dripPale: Role = fx.recoloured('drips') ? 'core' : defaultPale;

  // ---- 1. Cold edge tint wash around the four corners and borders, centre clear (part: 'tint')
  if (tintStrength > 0.005) {
    fx.post(frostTint, {
      name: 'tint', loop: false, dur: GROW, color: tintDeep, color2: tintEdge,
      p: { coverage, grow: ramp(0, 1, ease.outCubic), strength: tintStrength, px },
      close: { p: { grow: keys([0, 1], [0.76, 0]) }, alpha: keys([0, 1], [0.78, 0]) },
    });
    fx.post(frostTint, {
      name: 'tint', at: GROW, color: tintDeep, color2: tintEdge,
      p: { coverage, grow: 1, strength: tintStrength, px },
      close: { p: { grow: keys([0, 1], [0.76, 0]) }, alpha: keys([0, 1], [0.78, 0]) },
    });
  }

  // ---- 2. Branching feathery ice crystals creeping inward over 1.5 s, holding, then melting back on stop (part: 'crystals')
  // Opening creep inward over 1.5 s.
  fx.post(frostCrystals, {
    name: 'crystals', loop: false, dur: GROW, color: cool, color2: crystalSpine, color3: crystalDeep,
    p: { coverage, grow: ramp(0, 1, ease.outCubic), detail: feathers, melt: 0, px },
    close: { alpha: keys([0, 1], [0.22, 0]) },
  });
  // Standing frosted frame at full coverage; hands off seamlessly to the melt layer on stop.
  fx.post(frostCrystals, {
    name: 'crystals', at: GROW, color: cool, color2: crystalSpine, color3: crystalDeep,
    p: { coverage, grow: 1, detail: feathers, melt: 0, px },
    close: { alpha: keys([0, 1], [0.16, 0]) },
  });
  // Melting retreat back into the four corners on stop, using the same PLAY-seeded crystal geometry.
  fx.post(frostCrystals, {
    name: 'crystals', when: 'stop', dur: RELEASE, color: cool, color2: crystalSpine, color3: crystalDeep,
    alpha: keys([0, 0], [0.14, 1], [0.76, 0.85], [0.9, 0]),
    p: {
      coverage,
      grow: keys([0, 1], [0.12, 1], [0.9, 0]),
      detail: feathers,
      melt: ramp(0, 1, ease.out),
      px,
    },
  });

  // ---- 3. Subtle glint travelling along the ice crystals (part: 'glint')
  if (glintStrength > 0.005) {
    const glintEff = glintStrength * (calm ? 0.5 : 1);
    fx.post(frostGlint, {
      name: 'glint', loop: false, at: 0.25, dur: GROW - 0.25, color: glintSparkle, color2: glintBase,
      alpha: keys([0, 0], [0.25, 1], [1, 1]),
      p: {
        coverage,
        grow: ramp(0.2, 1, ease.outCubic),
        detail: feathers,
        strength: glintEff,
        sweeps: sweeps * ((GROW - 0.25) / PERIOD),
        px,
      },
      close: { alpha: keys([0, 1], [0.25, 0]) },
    });
    fx.post(frostGlint, {
      name: 'glint', at: GROW, color: glintSparkle, color2: glintBase,
      p: { coverage, grow: 1, detail: feathers, strength: glintEff, sweeps, px },
      close: { alpha: keys([0, 1], [0.25, 0]) },
    });
  }

  // ---- 4. Small melt drips forming and sliding down the edges on stop (part: 'drips')
  if (dripsStrength > 0.005) {
    fx.post(frostDrips, {
      name: 'drips', when: 'stop', dur: RELEASE, color: cool, color2: dripPale,
      alpha: keys([0, 0], [0.1, 1], [0.72, 1], [0.9, 0]),
      p: {
        coverage,
        strength: dripsStrength * (calm ? 0.65 : 1),
        grav: fx.look.gravity,
        wind: fx.look.wind,
        px,
      },
    });
  }

  // ---- Feel & Sound: subtle chill shiver on onset, crisp crystalline freeze-in and a soft thaw whoosh on stop
  fx.feel({ at: 0.04, shake: 0.05 });
  fx.sound('sparkle', { pitch: 1.45, volume: 0.45 });
  fx.sound('whoosh', { at: 0.08, pitch: 1.35, volume: 0.3 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.78, volume: 0.35 });
}

export default defineEffect({
  id: 'screen.frost-edges',
  title: 'Frozen screen',
  category: 'screen',
  kind: 'creep',
  objects: [],
  use: 'The player is freezing or chilled: feathery ice crystals creep in from the four screen corners over 1.5 s, glint while held and melt back with drips when stopped.',
  find: {
    en: ['frozen screen', 'frost edges', 'ice vignette', 'freezing overlay', 'cold screen', 'frost border', 'chilled', 'ice crystals'],
    zh: ['屏幕结冰', '冰霜边缘', '寒冷滤镜', '冰冻屏幕', '结霜', '冻伤边缘'],
  },
  events: ['debuff.freeze'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 4,
  params: {
    coverage: { default: 0.52, min: 0.22, max: 0.85, about: 'How far inward from the corners and edges the frost crystals creep.' },
    glint: { default: 0.75, min: 0, max: 1.8, about: 'Brightness of the icy glint travelling along the frost crystals; 0 holds them matte.' },
    tint: { default: 0.48, min: 0, max: 0.9, about: 'Strength of the cold edge tint washing the screen borders; 0 leaves bare ice crystals.' },
    feathers: { default: 1, min: 0.45, max: 1.8, about: 'Density and fineness of the feathery branching ice needles.' },
    drips: { default: 1, min: 0, max: 2, about: 'Size and visibility of the melting water drips that slide down on stop; 0 leaves them out.' },
    speed: {
      default: 1, min: 0, max: 3,
      about: 'Sweeps the travelling frost glint makes round the screen every 3 s; rounded to a whole number, 0 holds it still.',
    },
  },
  variants: {
    blizzard: {
      about: 'A deep blizzard freeze: dense feathery frost creeping far inward with a strong cold edge wash and lively glints.',
      params: { coverage: 0.8, tint: 0.75, feathers: 1.6, glint: 1.4, speed: 2 },
    },
    chill: {
      about: 'A mild cold warning: delicate frost tucked into the far corners with a faint tint and no melt drips.',
      params: { coverage: 0.28, tint: 0.25, glint: 0.4, drips: 0 },
      parts: { drips: { off: true } },
    },
    arcane: {
      about: 'Enchanted arcane rime: coarse violet-indigo crystal branches with bright lavender glints sweeping the lens.',
      colors: ['#9b6bff', '#4b1fd4', '#efe6ff'],
      params: { coverage: 0.62, feathers: 0.7, glint: 1.5, speed: 2 },
    },
    toxic: {
      about: 'Crystalline venom creeping over the lens: sickly emerald veins with heavy dripping residue when it clears.',
      colors: ['#56e67a', '#167a3e', '#c6ff9e'],
      params: { coverage: 0.58, tint: 0.6, drips: 1.8, glint: 0.9 },
    },
    glacier: {
      about: 'Pure sharp ice crystals on clear glass: bare feathery frost fronds with no edge tint wash and bright glints.',
      colors: ['#74e4ff', '#1c8fd9', '#ffffff'],
      params: { coverage: 0.68, feathers: 1.35, glint: 1.3, tint: 0 },
      parts: { tint: { off: true } },
    },
    visorBreath: {
      about: 'Cold breath freezing a helmet visor rim: fine pale white-blue rime clinging tight to the screen edges with a faint haze and matte crystals.',
      colors: ['#d6ecff', '#7fb0d2', '#ffffff'],
      params: { coverage: 0.36, feathers: 1.75, tint: 0.4, glint: 0.45, drips: 0.4, speed: 1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
