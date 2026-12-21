import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { scratchGoldCard, scratchGoldCrown, scratchGoldFoil, scratchGoldMarks } from '../../shapes/scratch-gold-crown.ts';

type Control = 'width' | 'depth' | 'strokes' | 'wobble' | 'scrapeTime' | 'crownSize' | 'crownLift' | 'sparks' | 'sparkReach' | 'glints' | 'flakes';

/** Total length of the play in seconds: card in, scraping passes, crown and sparks, then the card and crown clear away. */
const DURATION = 2.5;

function make(fx: Fx<Control>): void {
  const { width, depth, strokes, wobble, scrapeTime, crownSize, crownLift, sparks, sparkReach, glints, flakes } = fx.p as Record<Control, number>;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const metal = fx.recoloured('crown') ? 'primary' : 'gold';
  const markMetal = fx.recoloured('symbols') ? 'primary' : 'gold';
  const haloColor = fx.recoloured('halo') ? 'primary' : 'gold';
  const start = 0.08;
  const reveal = start + scrapeTime;
  const crownStart = reveal - 0.03;
  const exitStart = Math.min(DURATION - 0.48, reveal + 0.82);
  const exitEnd = DURATION - 0.06;
  const exitSpan = Math.max(0.18, exitEnd - exitStart);
  const cDur = Math.max(0.3, exitEnd - crownStart);
  const exitLocal = Math.max(0.05, exitStart - crownStart);
  const W = width * k;
  const D = depth * k;
  const tOf = (u: number): number => u * DURATION;

  // The ticket and its printed marks pop in, sit still while showing, then shrink away so every theme ends empty.
  const cardEnter = (u: number): number => 0.72 + 0.28 * ease.outCubic(clamp01(tOf(u) / 0.15));
  const cardExit = (u: number): number => 1 - ease.inCubic(clamp01((tOf(u) - exitStart) / exitSpan));
  const cardScale = (u: number): number => cardEnter(u) * cardExit(u);
  const cardGleam = (u: number): number => 0.12 + 0.88 * clamp01(tOf(u) / Math.max(0.45, reveal));
  const markPop = (u: number): number => 1 + 0.10 * Math.sin(clamp01((tOf(u) - reveal + 0.05) / 0.26) * Math.PI);
  const markGleam = (u: number): number => clamp01((tOf(u) - reveal + 0.03) / 0.40);
  const markHalo = (u: number): number => clamp01((tOf(u) - reveal + 0.10) / 0.22);

  // Ticket and its three crown medallions lie flat on the floor (ground space), the foil sits on top of them.
  fx.shape(scratchGoldCard, {
    name: 'card', dur: DURATION, space: 'ground',
    size: [u => W * cardScale(u), u => D * cardScale(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { scale: 1, gleam: cardGleam },
  });

  // Golden halo on the floor under the crown: an opening sunburst, an expanding ring and a short light.
  // Drawn above the card but beneath the marks and the crown.
  fx.shape(burst, {
    name: 'halo', at: crownStart, dur: 0.80, space: 'ground',
    size: (u: number) => (0.55 + 0.28 * crownSize) * k * (0.55 + 0.50 * ease.outCubic(u)),
    color: 'accent', color2: 'core', glow: flat ? 0 : 0.5,
    alpha: (u: number) => Math.pow(clamp01(1 - u), 1.3),
    p: { radius: (u: number) => 0.30 + 0.64 * ease.outCubic(u), spikes: 8, sharp: 1.5, inner: (u: number) => 0.22 + 0.48 * u, jitter: 0.3 },
  });
  fx.shape(ring, {
    name: 'halo', at: crownStart, dur: 0.80, space: 'ground',
    size: (u: number) => (0.78 + 0.30 * crownSize) * k * (0.50 + 0.55 * ease.outCubic(u)),
    color: 'accent', color2: 'core', glow: flat ? 0 : 0.55,
    alpha: 1,
    p: { radius: (u: number) => 0.22 + 0.56 * ease.outCubic(u), width: (u: number) => 0.14 * (1 - ease.inCubic(u)), bloom: flat ? 0.3 : 1 },
  });
  fx.light({
    name: 'halo', at: crownStart, dur: 0.85, color: haloColor,
    intensity: keys([0, 0], [0.12, 1.6], [0.5, 0.9], [1, 0]),
    radius: 2.2 * k,
  });

  fx.shape(scratchGoldMarks, {
    name: 'symbols', dur: DURATION, space: 'ground',
    size: [u => W * cardScale(u), u => D * cardScale(u)],
    color: markMetal, color2: 'core', color3: 'secondary',
    glow: flat ? 0 : 0.3,
    p: { scale: markPop, gleam: markGleam, halo: markHalo },
  });
  fx.shape(scratchGoldFoil, {
    name: 'foil', dur: Math.max(0.2, reveal), space: 'ground',
    size: [W, D],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0 : 0.16,
    p: {
      progress: (u: number) => clamp01((u * reveal - start) / Math.max(0.1, scrapeTime)),
      strokes, width: 1.25, wobble,
      sheen: (u: number) => 0.15 + 1.9 * clamp01(u),
      lip: 0.045,
    },
  });

  // Scraped foil flecks lift off the card in space and fall away under the game's gravity and wind.
  const flakeCount = Math.max(3, Math.round(flakes * fx.intensity));
  fx.field({
    name: 'flakes', sprite: 'shard', at: start, count: flakeCount, emit: Math.max(0.12, scrapeTime * 0.9),
    life: [0.30, 0.55],
    from3d: { shape: 'box', at: [0, 0.05, 0], w: W * 1.5, h: 0.10, d: D * 1.35 },
    from: { shape: 'box', w: W * 1.5, h: D * 1.35 },
    dir: Math.PI / 2, spread: 2.3, tilt: 0.24,
    speed: [0.9, 2.0], gravity: 5.2, gravityZ: 0.5, drag: 1.5, dragZ: 1.5,
    size: [0.05 * k, 0.10 * k], aspect: [1.5, 2.6], spin: [-7, 7],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.72, 0.8], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.2], [0.12, 1], [1, 0.08]),
    color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.55,
  });

  // Shine glints twinkle over the foil surface while it is being scraped, scattered across the flat card in space.
  const glintCount = Math.max(2, Math.round(glints * fx.intensity));
  fx.field({
    name: 'glints', sprite: 'flare', at: 0.05, count: Math.max(2, Math.round(glintCount * 0.55)),
    emit: Math.max(0.12, scrapeTime * 0.85), life: [0.22, 0.42], speed: 0,
    from3d: { shape: 'box', at: [0, 0.06, 0], w: W * 1.6, h: 0.02, d: D * 1.4 },
    from: { shape: 'box', w: W * 1.6, h: D * 1.4 },
    size: [0.028 * k, 0.062 * k],
    sizeOver: keys([0, 0.25], [0.2, 1], [0.68, 0.8], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.15], [0.14, 1], [1, 0]),
    color: ['core', 'accent'], glow: flat ? 0 : 0.75,
  });

  // ---- The glowing gold crown: a real solid standing above the ticket centre (circlet ring + two rows of points).
  // It turns slowly around its axis; its scale grows in with a small overshoot and erodes away as the card leaves.
  const crownPhase = fx.rand.range(0, TAU);
  const spinDir = calm ? 0.32 : 1.15;
  const liftY = crownLift * k;
  const localA = (u: number): number => u * cDur;
  const growA = (u: number): number => clamp01(localA(u) / 0.30);
  const leaveA = (u: number): number => clamp01((localA(u) - exitLocal) / exitSpan);
  const crownScale = (u: number): number => {
    const g = growA(u);
    const grow = ease.outCubic(g) * (1 + 0.12 * Math.sin(Math.PI * g));
    return grow * (1 - ease.inCubic(leaveA(u)));
  };
  const erodeAt = (u: number): number => clamp01((leaveA(u) - 0.25) / 0.75);
  const spinAt = (u: number): number => crownPhase + spinDir * (localA(u) * 0.85 + 0.28 * (1 - Math.exp(-localA(u) * 5)));
  const cs = (u: number): number => crownSize * k * crownScale(u);

  // Upright crown for hosts without meshes: a drawn silhouette at the same height and size as the solid.
  fx.mesh({
    name: 'crown', geometry: 'spikes', at: crownStart, dur: cDur,
    count: 6, variation: 0.07, pos: [0, 0, liftY],
    radius: (u: number) => 0.48 * cs(u),
    size: (u: number) => 0.58 * cs(u),
    rot: spinAt,
    color: metal, color2: 'secondary', color3: 'core',
    emissive: flat ? 0.14 : 0.45, rim: 0.85, erode: erodeAt,
    fallback: {
      shape: scratchGoldCrown,
      spec: {
        name: 'crown', at: crownStart, dur: cDur,
        pos: (u: number) => [0, liftY + 0.26 * cs(u)],
        size: (u: number) => 0.44 * cs(u),
        color: metal, color2: 'secondary', color3: 'core',
        glow: flat ? 0 : 0.5,
        p: { sweep: (u: number) => clamp01((localA(u) - 0.12) / 0.5), bloom: 0.65 },
      },
    },
  });
  fx.mesh({
    name: 'crown', geometry: 'spikes', at: crownStart, dur: cDur,
    count: 6, variation: 0.07, pos: [0, 0, liftY],
    radius: (u: number) => 0.48 * cs(u),
    size: (u: number) => 0.32 * cs(u),
    rot: (u: number) => spinAt(u) + Math.PI / 6,
    color: metal, color2: 'secondary', color3: 'core',
    emissive: flat ? 0.14 : 0.40, rim: 0.8, erode: erodeAt,
    fallback: 'none',
  });
  fx.mesh({
    name: 'crown', geometry: 'ring3', at: crownStart, dur: cDur,
    count: 1, variation: 0, pos: [0, 0, liftY],
    size: (u: number) => 0.50 * cs(u),
    rot: spinAt,
    color: metal, color2: 'secondary', color3: 'core',
    emissive: flat ? 0.14 : 0.42, rim: 0.9, erode: erodeAt,
    fallback: 'none',
  });

  // Sparks spray upward in a wide 3D cone from the crown base, then rain down under gravity.
  const sparkCount = Math.max(4, Math.round(sparks * fx.intensity));
  const sparkCenter = liftY + 0.30 * crownSize * k;
  fx.field({
    name: 'sparks', sprite: 'spark', at: crownStart + 0.02, count: sparkCount, emit: 0.24,
    life: [0.42, 0.78],
    from3d: { shape: 'cone', at: [0, liftY, 0], r: 0.55, h: 0.30 },
    from: { shape: 'disc', at: [0, liftY + 0.08], r: 0.24 * crownSize * k },
    dir: Math.PI / 2, spread: 2.6, tilt: 0,
    speed: [1.1 * sparkReach * k, 2.5 * sparkReach * k],
    gravity: 2.1, gravityZ: 0.35, drag: 1.5, dragZ: 1.5,
    size: [0.06 * k, 0.11 * k], aspect: [1.7, 2.8], rot: 'velocity',
    sizeOver: keys([0, 0.55], [0.18, 1], [0.75, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.85], [1, 0]),
    color: ['core', 'gold', 'secondary'], glow: flat ? 0 : 0.85,
  });

  // Soft golden sparkles hover around the crown body after it appears, buoyant and twinkling.
  const crownGlintCount = Math.max(2, Math.round(glints * fx.intensity * 0.55));
  fx.field({
    name: 'glints', sprite: 'flare', at: crownStart + 0.04, count: crownGlintCount, emit: 0.42,
    life: [0.42, 0.78],
    from3d: { shape: 'sphere', at: [0, sparkCenter, 0], r: 0.42 * crownSize * k },
    from: { shape: 'disc', at: [0, sparkCenter], r: 0.38 * crownSize * k },
    speed: [0.28 * k, 0.9 * k], gravity: -0.3, gravityZ: 0.1, drag: 1.3, dragZ: 1.3,
    size: [0.04 * k, 0.085 * k],
    sizeOver: keys([0, 0], [0.3, 1], [0.68, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'gold', 'accent'], glow: flat ? 0 : 0.85,
  });

  fx.sound('sweep', { at: 0.04, volume: 0.42, pitch: 1.12 });
  fx.sound('sparkle', { at: reveal, volume: 0.75, pitch: 1.05 });
  fx.sound('chime', { at: crownStart + 0.04, volume: 0.55, pitch: 1.1 });
  if (!calm) fx.feel({ at: reveal, shake: 0.05 });
  fx.signal('reveal', reveal);
}

export default defineEffect({
  id: 'reward.scratch-gold-crown',
  title: 'Scratch-off gold crown',
  category: 'reward',
  use: 'Play on a scratch card lying on the ground when three prize marks are scraped clear of foil and a glowing gold crown rises above the card with sparks.',
  find: {
    en: ['scratch off glowing gold crown', 'scratch card gold crown prize', 'scrape foil reveal crown', 'glowing crown scratch win', 'golden crown scratch off'],
    zh: ['刮开金色皇冠', '刮刮卡刮出金冠', '刮开铝箔露出皇冠', '发光金皇冠', '刮刮卡中奖皇冠'],
  },
  events: ['reward.big', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 2.05,
  center: [0, 0.6],
  kind: 'peel',
  objects: ['card', 'symbols', 'crown'],
  params: {
    width: { default: 1.3, min: 1.05, max: 1.55, about: 'Half-width of the scratch card lying on the ground.' },
    depth: { default: 0.78, min: 0.62, max: 0.95, about: 'Half-depth of the scratch card on the ground.' },
    strokes: { default: 3, min: 2, max: 5, about: 'Number of ruled scrape passes across the foil, rounded to a whole number.' },
    wobble: { default: 0.35, min: 0, max: 0.75, about: 'Waviness of the scrape passes; 0 for straight ruled passes.' },
    scrapeTime: { default: 0.9, min: 0.55, max: 1.25, about: 'Seconds the scraping passes take to clear the foil.' },
    crownSize: { default: 1, min: 0.72, max: 1.25, about: 'Size of the glowing crown and its circlet.' },
    crownLift: { default: 0.62, min: 0.38, max: 0.95, about: 'Height of the crown above the card surface in effect units.' },
    sparks: { default: 36, min: 12, max: 60, about: 'Number of sparks in the burst that reveals the crown.' },
    sparkReach: { default: 1, min: 0.6, max: 1.4, about: 'How far the sparks fly out from the crown.' },
    glints: { default: 12, min: 4, max: 22, about: 'Number of shine glints twinkling on the foil and around the crown.' },
    flakes: { default: 18, min: 6, max: 40, about: 'Number of foil flecks scraped off the card.' },
  },
  variants: {
    jackpot: {
      about: 'A huge jackpot award: a taller, larger crown with a wide spray of sparks and many glints.',
      colors: ['#ffd447', '#ff9224', '#fff6cc'],
      speed: 0.9,
      params: { crownSize: 1.22, crownLift: 0.9, sparks: 52, sparkReach: 1.32, glints: 20, flakes: 34 },
    },
    quickScrub: {
      about: 'A fast two-pass scrub in cool silver that uncovers a compact crown in a hurry.',
      colors: ['#eaf6ff', '#5b7fa8', '#ffffff'],
      speed: 1.22,
      params: { strokes: 2, wobble: 0.1, scrapeTime: 0.58, crownSize: 0.85, crownLift: 0.52, sparks: 16, glints: 6 },
    },
    royalPurple: {
      about: 'A stately slow reveal in violet with five wavy passes and a high floating crown.',
      colors: ['#a96bff', '#5a1f9e', '#ffe37a'],
      speed: 0.86,
      params: { strokes: 5, wobble: 0.7, crownSize: 1.06, crownLift: 0.82, glints: 18, flakes: 28 },
    },
    crownOnly: {
      about: 'Only the glowing crown with its sparks and halo, for a game that shows its own scratch card.',
      parts: { card: { off: true }, symbols: { off: true }, foil: { off: true }, flakes: { off: true } },
      params: { crownSize: 1.12, crownLift: 0.72, sparks: 44, sparkReach: 1.2, glints: 16 },
    },
  },
  build(fx) {
    make(fx);
  },
  reduced(fx) {
    make(fx);
  },
});
