import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { palmAfterglow, palmBand, palmTree } from '../../shapes/neon-band-palm.ts';

const SPREAD = 1.32;
const BREADTH = 0.13;
const LEAFLETS = 8;
const BANDS = 8;
type P = 'girth' | 'fronds' | 'reach' | 'droop' | 'turns' | 'bandWidth' | 'climbTime' | 'sparks';

function scene(fx: Fx, calm: boolean) {
  const { girth, fronds, reach, droop, turns, bandWidth, climbTime, sparks } = fx.p as Record<P, number>;
  const dur = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const climb = Math.min(climbTime, dur - 0.68);
  const pos: readonly [number, number] = [0, 1.368 * k];
  const size: readonly [number, number] = [2 * k, 1.9 * k];
  const crown: readonly [number, number] = [0, 2.166 * k];
  const phase0 = fx.rand.range(0, Math.PI * 2);
  const phase = (u: number) => phase0 + u * dur * (calm ? 0.7 : 2.3);
  const sway = calm ? 0.012 : 0.042;
  const level = calm
    ? (u: number) => 0.69 + 0.03 * Math.sin(Math.PI * 2 * u)
    : (u: number) => ease.inOut(clamp01((u * dur) / climb));
  const quietFrom = dur * 0.82;
  const revealFrom = calm ? dur * 0.82 : climb + 0.22;
  const revealEnd = calm ? dur * 0.94 : climb + 0.52;
  const bandStart = calm ? dur * 0.82 : climb + 0.16;
  const bandEnd = calm ? dur * 0.94 : climb + 0.38;
  const glowEnd = calm ? dur * 0.94 : climb + 0.56;
  const glowStart = calm ? dur * 0.82 : climb + 0.18;
  const alphaEnd = calm ? dur * 0.96 : climb + 0.64;
  const flare = calm
    ? (u: number) => 0.22 + 0.12 * Math.sin(Math.PI * 2 * u)
    : (u: number) => {
        const x = (u * dur - (climb - 0.06)) / 0.44;
        return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2;
      };
  const fadeAlpha = keys([0, 1], [glowEnd / dur, 1], [alphaEnd / dur, 0]);
  const levelAt = level;

  // The palm itself: the object the light band climbs. Drawn first, so the band and rings lie over its trunk.
  fx.shape(palmTree, {
    name: 'palm', pos, size, dur,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
    alpha: fadeAlpha,
    p: {
      reveal: keys([0, 1], [revealFrom / dur, 1], [revealEnd / dur, 0]),
      fronds, reach, droop, girth, sway, phase, flare,
      bands: BANDS, level: levelAt, charge: 1,
      spread: SPREAD, breadth: BREADTH, leaflets: LEAFLETS,
    },
  });

  // Glowing rings the band leaves behind on the trunk as it climbs.
  fx.shape(palmAfterglow, {
    name: 'afterglow', pos, size, dur,
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.85,
    alpha: fadeAlpha,
    p: {
      level: levelAt, width: 0.032 * bandWidth, glow: 0.5 + 0.6 * bandWidth,
      girth, bands: BANDS,
      show: keys([0, 1], [glowStart / dur, 1], [calm ? dur * 0.92 / dur : (climb + 0.36) / dur, 0]),
    },
  });

  // The neon ribbon winding up the front of the trunk, with its hoop ring at the leading edge.
  fx.shape(palmBand, {
    name: 'band', pos, size, dur,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.9,
    alpha: fadeAlpha,
    p: {
      level: levelAt, turns, girth, bands: BANDS, tail: 0.52,
      width: 0.055 * bandWidth, glow: 0.45 + 0.75 * bandWidth,
      show: keys([0, 1], [bandStart / dur, 1], [bandEnd / dur, 0]),
    },
  });

  // Light that bursts from the crown as the band arrives.
  if (calm) {
    fx.shape(glow, {
      name: 'crownFlare', dur, pos: crown,
      size: (u: number) => (0.8 + 0.07 * Math.sin(Math.PI * 2 * u)) * k,
      color: 'core', color2: 'accent', glow: 0.9,
      alpha: keys([0, 1], [quietFrom / dur, 1], [alphaEnd / dur, 0]),
      p: { radius: 1, power: 2 },
    });
  } else {
    const crownAt = climb - 0.05;
    fx.shape(glow, {
      name: 'crownFlare', at: crownAt, dur: 0.46, pos: crown,
      size: (u: number) => (0.3 + 0.62 * ease.outCubic(u)) * k,
      color: 'core', color2: 'accent', glow: 0.9,
      alpha: keys([0, 1], [0.35, 0.72], [1, 0]),
      p: { radius: 1, power: 2 },
    });
    fx.shape(burst, {
      name: 'crownFlare', at: crownAt, dur: 0.42, pos: crown,
      size: (u: number) => (0.4 + 0.48 * ease.outCubic(u)) * k,
      color: 'core', color2: 'accent', glow: 0.85,
      alpha: keys([0, 1], [0.45, 0.7], [1, 0]),
      p: { radius: 0.9, spikes: 9, sharp: 1.4, inner: 0.22, jitter: 0.55 },
    });
    fx.shape(ring, {
      name: 'crownFlare', at: crownAt + 0.02, dur: 0.48, pos: crown,
      size: 1.02 * k,
      color: 'primary', color2: 'core', glow: 0.7,
      alpha: keys([0, 1], [0.4, 0.75], [1, 0]),
      p: { radius: (u: number) => 0.14 + 0.78 * ease.outCubic(u), width: (u: number) => 0.17 - 0.14 * ease.out(u) },
    });
  }

  // Sparks thrown off the crown.
  const count = Math.max(1, Math.round(sparks * (calm ? 0.35 : 1) * fx.intensity));
  if (calm) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.18, emit: 0.5, count,
      from: { shape: 'disc', r: 0.2 * k, at: crown },
      life: [0.7, 1.1], speed: [0.2, 0.75], gravity: 0.6, drag: 1.2,
      size: [0.04, 0.07], sizeOver: (u: number) => Math.min(1, u * 8, (1 - u) * 3),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
  } else {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: Math.max(0.05, climb - 0.1), emit: 0.14, count,
      from: { shape: 'disc', r: 0.16 * k, at: crown },
      life: [0.42, 0.65], speed: [1.4, 4], gravity: 2.2, drag: 1.25,
      size: [0.06, 0.105], aspect: [1.6, 2.8], rot: 'velocity',
      sizeOver: (u: number) => Math.min(1, u * 10, (1 - u) * 2),
      alphaOver: (u: number) => Math.min(1, u * 25, (1 - u) * 1.5),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
  }

  fx.sound('whoosh', { volume: 0.55 });
  fx.sound('shimmer', { at: Math.max(0.05, climb - 0.05), volume: 0.8 });
}

export default defineEffect({
  id: 'light.neon-band-palm',
  title: 'Neon band climbing a palm',
  category: 'light',
  use: 'Place at the roots of a palm tree as a neon band spirals up the trunk and bursts into sparks at the crown.',
  find: {
    en: ['neon band climbing palm tree', 'glowing ring winding up palm trunk', 'neon light spiral on palm', 'cyber palm light climb'],
    zh: ['霓虹光环爬上棕榈树', '霓虹光带沿棕榈树干上升', '发光带缠绕椰子树', '棕榈树霓虹扫描'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 2.8,
  extent: 1.95,
  extentMax: 2.25,
  center: [0, 1.7],
  elemental: true,
  kind: 'sweep',
  objects: ['palm'],
  params: {
    girth: { default: 1, min: 0.72, max: 1.38, about: 'Thickness of the palm trunk and of the band that wraps around it.' },
    fronds: { default: 7, min: 5, max: 8, about: 'Number of fronds fanning out of the crown.' },
    reach: { default: 0.7, min: 0.55, max: 0.85, about: 'How far the crown fronds reach from the top of the trunk.' },
    droop: { default: 0.6, min: 0.32, max: 0.85, about: 'How steeply the fronds arch over and hang down at their tips.' },
    turns: { default: 2.4, min: 1.1, max: 3.6, about: 'Number of times the neon band winds around the trunk.' },
    bandWidth: { default: 1, min: 0.7, max: 1.5, about: 'Thickness and glow spread of the neon band, ring and afterglow.' },
    climbTime: { default: 1.85, min: 1.35, max: 2, about: 'Seconds the band takes to wind from the roots to the crown.' },
    sparks: { default: 14, min: 6, max: 26, about: 'Sparks thrown off the crown when the band arrives.' },
  },
  variants: {
    magenta: {
      about: 'A hot pink and violet band winds tightly and fast up the trunk with a thicker ring.',
      colors: ['#ff46a8', '#5a16a8', '#ffe9b0'],
      params: { turns: 3.3, bandWidth: 1.3, climbTime: 1.5 },
    },
    emerald: {
      about: 'A broad emerald ribbon rises slowly up a fuller palm with low, drooping fronds.',
      colors: ['#46ffa0', '#0d6e52', '#eafff2'],
      params: { fronds: 8, droop: 0.78, reach: 0.83, climbTime: 1.95, turns: 1.8 },
    },
    quiet: {
      about: 'A slim pale blue band drifts up without crown flash or sparks, leaving only soft rings.',
      colors: ['#8fd8ff', '#1f5c9e', '#ffffff'],
      parts: { sparks: { off: true }, crownFlare: { off: true } },
      params: { bandWidth: 0.72, turns: 1.6, sparks: 6 },
      speed: 0.9,
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
