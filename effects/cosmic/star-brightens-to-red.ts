import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { starAura, starBody, starCorona } from '../../shapes/star-redden.ts';

type Param = 'starSize' | 'haloSize' | 'redden' | 'rays' | 'rayLength' | 'motes' | 'spread' | 'swirl';

/** Seconds for the slow steady climb, then the hold at full red and the clean close. */
const DURATION = 5.4;
/** Share of the cue spent building steadily to full red, and where the close begins. */
const BUILD = 0.8;
const HOLD = 0.9;

/** Shared by the normal and reduced-motion builds so parts, colours and sounds cannot drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { starSize, haloSize, redden, rays, rayLength, motes, spread, swirl } = fx.p as Record<Param, number>;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = starSize * k;
  const granStart = fx.rand.range(0, 24);
  const rayTurn = fx.rand.range(0, TAU);
  const seed = fx.rand.next();
  const spinDir = fx.rand.next() < 0.5 ? -1 : 1;

  // A steady monotonic climb: the star only brightens and reddens until it holds at full red, with no pulse or fade
  // cycle anywhere in the cue.
  const rise = (u: number): number => ease.smooth(clamp01(u / BUILD));
  const lit = (u: number): number => 0.4 + 0.6 * rise(u);
  const warm = (u: number): number => redden * ease.smooth(clamp01((rise(u) - 0.06) / 0.94));
  const shut = (u: number): number => 1 - ease.smooth(clamp01((u - HOLD) / (1 - HOLD)));
  const grow = (u: number): number => 0.62 + 0.38 * rise(u);

  // ---- 1. motes: plasma motes born on a 3-D shell around the star, streaming out into depth as it brightens.
  // Drawn first so the flat themes' solid glow sits in front of them while they emerge past its edge.
  fx.field({
    name: 'motes',
    sprite: 'mote',
    count: Math.round(motes * n * (calm ? 0.6 : 1)),
    emit: DURATION * 0.68,
    life: [0.8, 1.5],
    from3d: { shape: 'sphere', r: R * 1.05 },
    speed: [0.5 * spread * k, 1.6 * spread * k],
    drag: 0.3,
    dragZ: 0.3,
    size: [0.08 * k, 0.16 * k],
    sizeOver: keys([0, 0], [0.16, 1], [0.72, 0.8], [1, 0]),
    alphaOver: fade(0.1, 0.42),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.9 : 0.45,
    flow: { strength: calm ? 0.04 : 0.14, scale: 0.55, scroll: 0.4, z: 0.08 },
  });

  // ---- 2. halo: the broad glow behind the star, spreading as it brightens and turning deep red.
  const haloQuad = (R * (flat ? 1.25 + 0.55 * haloSize : 2.65 * haloSize)) / 0.72;
  fx.shape(starAura, {
    name: 'halo',
    size: (u) => haloQuad * (0.6 + 0.4 * rise(u)) * shut(u),
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: 0.68,
    alpha: (u) => lit(u) * shut(u),
    p: { radius: 0.72, warm, power: 2.4, bright: lit },
  });

  // ---- 3. corona: slow-turning spikes whose reach grows with the star's brightness.
  const rayReach = R * 2.6 * rayLength;
  const coronaQuad = rayReach / 0.86;
  fx.shape(starCorona, {
    name: 'corona',
    size: (u) => coronaQuad * (0.55 + 0.45 * rise(u)) * shut(u),
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.58 : 0.35,
    alpha: (u) => lit(u) * shut(u),
    p: {
      spikes: rays,
      reach: (u) => 0.86 * (0.42 + 0.58 * rise(u)),
      sharp: 1.9,
      inner: 0.16,
      turn: rayTurn,
      twist: calm ? 0 : 0.11 * spinDir,
      seed,
      power: lit,
    },
  });

  // ---- 4. core: the star body itself, a rolling 3-D sphere pale at first and deep red at full glow.
  const bodyQuad = R / 0.72;
  fx.shape(starBody, {
    name: 'core',
    size: (u) => bodyQuad * grow(u) * shut(u),
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: 0.58,
    alpha: (u) => lit(u) * shut(u),
    p: {
      radius: 0.72,
      warm,
      bright: lit,
      spin: (calm ? swirl * 0.22 : swirl) * 0.42 * spinDir,
      phase: granStart,
    },
  });

  // ---- 5. light: the star's glow thrown on the scene, steady with the brightness.
  fx.light({
    name: 'halo',
    color: 'primary',
    radius: R * 2.65 * haloSize,
    intensity: (u) => 1.45 * lit(u) * shut(u),
  });

  fx.sound('rise', { at: 0.06, volume: 0.32, pitch: 0.82 });
  fx.sound('sparkle', { at: DURATION * 0.78, volume: 0.14, pitch: 0.62 });
}

export default defineEffect({
  id: 'cosmic.star-brightens-to-red',
  title: 'Star brightens to red',
  category: 'cosmic',
  use: 'Play it at a fixed point in the sky when a star slowly builds in brightness and reddens into a steady red glow, as an omen, telegraph or boss enrage.',
  find: {
    en: [
      'star slowly brightens to red',
      'star brightening to red glow',
      'star turns red as it grows brighter',
      'dim star glowing steady red',
      'red giant star build up',
      'ominous red star omen',
    ],
    zh: ['星星慢慢变亮变红', '恒星渐亮变红', '星星变红发光', '红星亮起'],
  },
  events: ['attack.warning', 'level.start'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 3.8,
  extentMax: 10.2,
  kind: 'sky',
  objects: [],
  params: {
    starSize: { default: 1, min: 0.5, max: 1.5, about: 'Radius of the star core in effect units at full glow.' },
    haloSize: { default: 1, min: 0.65, max: 1.8, about: 'How far the outer halo spreads, a multiple of its usual reach.' },
    redden: { default: 1, min: 0.25, max: 1, about: 'How far the star goes from pale white to its deepest red; 0.25 keeps it mostly pale.' },
    rays: { default: 8, min: 4, max: 16, about: 'How many corona spikes ring the star.' },
    rayLength: { default: 1, min: 0.8, max: 1.7, about: 'Reach of the corona spikes as a multiple of the usual length.' },
    motes: { default: 120, min: 40, max: 260, about: 'How many plasma motes drift out into the space around the star.' },
    spread: { default: 1, min: 0.6, max: 2.1, about: 'How far the motes drift from the star, a multiple of the usual speed.' },
    swirl: { default: 1, min: 0.25, max: 3, about: 'How fast the star surface rolls; 0.25 is a slow churn.' },
  },
  variants: {
    redGiant: {
      about: 'A huge slow star that swells into a broad deep-red glow with long corona spikes and a thick drift of motes.',
      colors: { primary: '#ff7a3a', secondary: '#c81f24', core: '#fff1d6' },
      speed: 0.78,
      params: { starSize: 1.35, haloSize: 1.55, rays: 11, rayLength: 1.45, motes: 190, spread: 1.35, redden: 1, swirl: 0.55 },
    },
    whiteDwarf: {
      about: 'A small quick blue-white star that stays pale and crisp with a tight halo and fine scattered motes.',
      colors: { primary: '#3b82f6', secondary: '#1e3a8a', core: '#e4f1ff' },
      speed: 1.15,
      params: { starSize: 0.72, haloSize: 0.8, rays: 5, rayLength: 0.9, motes: 70, spread: 0.9, redden: 0.35, swirl: 2.3 },
    },
    emberHeart: {
      about: 'A compact cinder that darkens to ember red without the drifting motes; pick it for a small cue or a low budget.',
      colors: { primary: '#ff6a2a', secondary: '#a3151c', core: '#fff0cc' },
      speed: 0.9,
      parts: { motes: { off: true } },
      params: { starSize: 0.85, haloSize: 1.3, rays: 10, rayLength: 1.1, redden: 1, swirl: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
