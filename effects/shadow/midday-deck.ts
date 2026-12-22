import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { parasolShadow, sunDeck } from '../../shapes/midday-deck.ts';

const POLE_PROFILE: readonly [number, number][] = [[0.03, 0], [0.037, 0.02], [0.028, 0.12], [0.031, 0.56]];
const POLE_SOLID = { kind: 'lathe' as const, profile: POLE_PROFILE, segments: 14 };
const CANOPY_PROFILE: readonly [number, number][] = [
  [0.03, 0.54], [0.09, 0.56], [0.24, 0.6], [0.37, 0.665], [0.41, 0.69],
  [0.34, 0.745], [0.21, 0.84], [0.1, 0.93], [0.035, 0.975], [0, 0.995],
];
const CANOPY_SOLID = { kind: 'lathe' as const, profile: CANOPY_PROFILE, segments: 16 };

type Params = 'planks' | 'grain' | 'canopy' | 'reach' | 'stretch' | 'shade' | 'settle' | 'motes' | 'glare' | 'lobes';

function paint(fx: Fx<Params>, calm: boolean): void {
  const { planks, grain, canopy, reach, stretch, shade, settle, motes, glare, lobes } = fx.p as Record<Params, number>;
  const total = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const seed = fx.rand.range(0.05, 0.95);
  const ang = -0.24 + fx.rand.range(-0.045, 0.045);
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const phase = fx.rand.range(0, TAU);
  // Smooth entrance and retreat to nothing so the last frame is empty in every theme.
  const env = (u: number): number => ease.smooth(clamp01(u / 0.05)) * ease.smooth(clamp01((0.88 - u) / 0.11));
  // 0 at the morning stretch, 1 once the sun stands overhead and the shadow is a tight pool.
  const climb = (u: number): number => (calm ? 0.82 + 0.03 * Math.sin(TAU * u) : ease.smooth(clamp01(u / settle)));
  const S = 1.7 * k * canopy;
  const canopyR = 0.41 * S;
  const Rnoon = canopyR * 0.94;
  const away = (u: number): number => reach * k * (1 - climb(u)) + 0.035 * k;
  const along = (u: number): number => Rnoon * (1 + (stretch - 1) * (1 - climb(u)));
  const across = (u: number): number => Rnoon * (0.86 + 0.12 * climb(u));
  const halfLen = (u: number): number => Math.max(along(u) / 0.86, away(u) / 0.92, 0.05 * k);
  const halfWid = (u: number): number => across(u) / 0.86;

  // Sunlit board deck on the floor.
  fx.shape(sunDeck, {
    name: 'deck', space: 'ground', pos: [0, 0],
    size: [u => 2.55 * k * env(u), u => 1.5 * k * env(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { planks: Math.round(planks), grain, sun: climb, seed },
  });

  // The parasol's cast shadow: long at the start, pulling in and shrinking under the parasol.
  fx.shape(parasolShadow, {
    name: 'shadow', space: 'ground',
    pos: (u): [number, number, number] => [dx * away(u), dy * away(u), 0.012],
    size: [u => halfLen(u) * env(u), u => halfWid(u) * env(u)],
    rot: ang, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      rx: u => along(u) / halfLen(u), ry: 0.86, baseUv: u => clamp01(away(u) / halfLen(u)),
      lobes: Math.round(lobes), shade, spine: 0.075, soft: 0.3, seed,
    },
  });

  // The parasol itself: a turned pole and a shallow conical canopy standing above its shadow.
  fx.mesh({
    name: 'parasol', geometry: POLE_SOLID, size: u => S * env(u), pos: [0, 0, 0], variation: 0, rot: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: flat ? 0.12 : 0.22, fallback: 'none',
  });
  fx.mesh({
    name: 'parasol', geometry: CANOPY_SOLID, size: u => S * env(u), pos: [0, 0, 0], variation: 0, rot: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.65, emissive: flat ? 0.15 : 0.28, fallback: 'none',
  });

  // Dust motes hanging in 3D over the deck.
  const moteCount = Math.max(1, Math.round(motes * fx.intensity));
  const emit = Math.min(calm ? 2.0 : 2.45, total - 1.25);
  fx.field({
    name: 'motes', sprite: 'mote', space: 'ground',
    count: moteCount, emit, life: [0.65, 1.05],
    from3d: { shape: 'box', w: 4.4 * k, h: 2.3 * k, d: 1.55 * k, at: [0, 0, 0.92 * k] },
    speed: [0.02 * k, 0.08 * k], drag: 0.5,
    size: [0.03 * k, 0.065 * k], color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.85], [1, 0]),
    glow: soft ? 0.75 : 0.15, spin: [-1.5, 1.5],
    flow: { strength: 0.07, scale: 0.8, scroll: 0.4, z: 0.05 },
  });

  // The sun climbing from a low morning angle to overhead noon.
  const sunAt = (u: number): [number, number, number] => {
    const s = climb(u);
    return [(-1.55 + 1.45 * s) * k, (1.45 + 0.55 * s) * k, (-1.25 + 0.7 * s) * k];
  };
  fx.shape(burst, {
    name: 'sun', pos: sunAt,
    size: u => glare * k * env(u) * (0.85 + 0.22 * climb(u)),
    rot: u => phase + 0.55 * climb(u),
    color: 'core', color2: 'accent', glow: flat ? 0.05 : 0.75,
    p: { radius: 0.82, spikes: 12, sharp: 1.5, inner: 0.34, jitter: 0.35 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'sun', pos: sunAt, size: u => glare * k * env(u) * 2.0,
      color: 'accent', color2: 'core', alpha: u => 0.42 * env(u), glow: 0.6,
      p: { radius: 0.9, power: 2.2 },
    });
  }

  fx.sound('wind', { volume: 0.1, pitch: 0.88 });
}

export default defineEffect({
  id: 'shadow.midday-deck',
  title: 'Midday deck shadow',
  category: 'shadow',
  use: 'Place on a sunlit wooden deck as the morning reaches noon to let a parasol’s cast shadow pull in and shrink tight beneath it.',
  find: {
    en: ['shrinking deck shadow at midday', 'midday shadow under a parasol', 'deck parasol shadow shrinking', 'noon sun over wooden deck', 'shadow tightening at noon'],
    zh: ['正午甲板上的影子缩小', '遮阳伞影子收拢', '中午木甲板日影', '中午影子变短', '甲板遮阳伞'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 3.8, extent: 2.55,
  kind: 'shadow', objects: ['deck', 'parasol'],
  params: {
    planks: { default: 7, min: 3, max: 11, about: 'Number of deck boards across the deck.' },
    grain: { default: 0.95, min: 0.35, max: 1.6, about: 'Strength of the wood grain and nail heads on the boards.' },
    canopy: { default: 1, min: 0.8, max: 1.14, about: 'Size of the parasol and the shadow it casts.' },
    reach: { default: 1.08, min: 0.6, max: 1.12, about: 'How far the morning shadow lies from the parasol base.' },
    stretch: { default: 1.62, min: 1.08, max: 1.7, about: 'How long and narrow the shadow starts before noon.' },
    shade: { default: 0.62, min: 0.3, max: 1, about: 'Depth of the cast shadow: 1 is its darkest.' },
    settle: { default: 0.72, min: 0.4, max: 0.88, about: 'Share of the play before the shadow settles tight at noon.' },
    motes: { default: 34, min: 8, max: 80, about: 'Dust motes drifting in the sunlit air.' },
    glare: { default: 0.36, min: 0.22, max: 0.48, about: 'Size of the midday sun burst.' },
    lobes: { default: 8, min: 6, max: 12, about: 'Number of scallops and ribs on the cast shadow.' },
  },
  variants: {
    bareDeck: {
      about: 'Only the shrinking shadow, motes and sun remain for a game that supplies its own deck and parasol.',
      objects: false, params: { reach: 1.1, stretch: 1.6, shade: 0.72, motes: 42 },
    },
    lowSun: {
      about: 'A long, narrow morning shadow sweeps a wide arc before it settles at noon.',
      params: { stretch: 1.68, reach: 1.12, settle: 0.6, shade: 0.72, canopy: 0.92, motes: 46 },
    },
    highNoon: {
      about: 'A pale golden deck under a broad parasol where the shadow pulls in almost at once.',
      colors: ['#ffc04a', '#8c4a1a', '#fff0b4', '#fffbe8'],
      params: { canopy: 1.14, stretch: 1.12, reach: 0.7, settle: 0.42, shade: 0.55, motes: 16, glare: 0.44, planks: 9 },
    },
    lateAfternoon: {
      about: 'The same deck played backwards, as the tight midday shadow lengthens into the afternoon.',
      reverse: true, params: { stretch: 1.62, reach: 1.05, shade: 0.66, settle: 0.7 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
