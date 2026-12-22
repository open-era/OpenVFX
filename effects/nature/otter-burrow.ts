import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { burrowMouth, burrowSpill } from '../../shapes/otter-burrow.ts';

type Params = 'burrowSize' | 'slide' | 'openTime' | 'glow' | 'motes' | 'dust' | 'pebbles' | 'eyes';

/** The whole play, in seconds. */
const DURATION = 2.1;
/** When the stone cover first starts to slide, in seconds. */
const SLIDE_AT = 0.1;
/** Start and end of the closing dissolve, in seconds. */
const FADE_START = 1.52;
const FADE_END = 2.04;
/** Height of the mouth and cover centres above the floor, at burrowSize 1. */
const MOUTH_Y = 0.51;
const COVER_Y = 0.56;
/** The riverbank mound silhouette extruded as the burrow face, centred in depth just behind the mouth plane. */
const MOUND_OUTLINE: readonly (readonly [number, number])[] = [
  [-1.16, 0.0], [-1.22, 0.13], [-1.18, 0.34], [-1.06, 0.57], [-0.86, 0.80], [-0.60, 0.99],
  [-0.28, 1.13], [0.06, 1.20], [0.42, 1.17], [0.74, 1.04], [0.98, 0.84], [1.14, 0.58],
  [1.22, 0.32], [1.20, 0.13], [1.14, 0.0],
];
const MOUND_DEPTH = 0.46;
const moundSolid: MeshSpec['geometry'] = { kind: 'extrude', outline: MOUND_OUTLINE, depth: MOUND_DEPTH, bevel: 0.07 };
/** The sliding stone cover: a rounded river stone slab with a boss on its face. */
const COVER_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.565, -0.56], [-0.249, -0.61], [0.113, -0.62], [0.429, -0.56], [0.588, -0.35], [0.622, -0.06],
  [0.610, 0.23], [0.509, 0.47], [0.271, 0.60], [-0.068, 0.62], [-0.384, 0.57], [-0.565, 0.39],
  [-0.633, 0.14], [-0.633, -0.17], [-0.610, -0.40],
];
const coverSolid: MeshSpec['geometry'] = { kind: 'extrude', outline: COVER_OUTLINE, depth: 0.16, bevel: 0.035 };
const KNOB_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.17, -0.20], [0.0, -0.23], [0.17, -0.20], [0.23, 0.0], [0.17, 0.20], [0.0, 0.23], [-0.17, 0.20], [-0.23, 0.0],
];
const knobSolid: MeshSpec['geometry'] = { kind: 'extrude', outline: KNOB_OUTLINE, depth: 0.11, bevel: 0.03 };

/** Builds both the normal and the reduced-motion (`calm`) play from the same layers. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const S = p.burrowSize * Math.sqrt(fx.intensity);
  const openTime = p.openTime;
  const slideDist = p.slide * S;
  const glowK = 0.8 + 0.2 * p.glow;
  const sway = calm ? 1 : 0.86 + 0.14 * Math.sin(fx.rand.range(0, 6.2832));
  const phase = fx.rand.range(0, 6.2832);
  const tOf = (u: number): number => u * DURATION;

  // How far the cover has slid aside, 0..1.
  const openAmt = (u: number): number => {
    const s = clamp01((tOf(u) - SLIDE_AT) / openTime);
    return ease.inOut(s);
  };
  // How much light has been revealed, trailing slightly behind the cover's edge.
  const reveal = (u: number): number => clamp01((tOf(u) - SLIDE_AT - openTime * 0.12) / Math.max(0.18, openTime * 0.9));
  // 1 while the den stands open, sliding down to 0 as the scene dissolves away.
  const gone = (u: number): number => 1 - ease.inCubic(clamp01((tOf(u) - FADE_START) / (FADE_END - FADE_START)));
  const erode = (u: number): number => clamp01((tOf(u) - FADE_START) / (FADE_END - FADE_START));
  const coverX = (u: number): number => slideDist * openAmt(u);

  // 1. The spilled light on the floor, fanning out from the mouth as the cover clears it.
  fx.shape(burrowSpill, {
    name: 'spill', space: 'ground', pos: [0, -0.26 * S, 0.025],
    size: [
      (u: number) => S * (0.72 + 0.60 * reveal(u)) * glowK * gone(u),
      (u: number) => S * (0.52 + 0.46 * reveal(u)) * glowK * gone(u),
    ],
    color: 'primary', color2: 'accent', color3: 'core',
    alpha: (u: number) => (flat ? 0.8 : 0.68) * Math.min(1, reveal(u) * 1.5) * gone(u) * (0.88 + 0.12 * sway),
    glow: soft ? 0.55 : 0.1,
    p: { strength: (u: number) => 0.35 + 0.65 * reveal(u) * (0.75 + 0.25 * p.glow), core: 0.22, power: 2.1 },
  });

  // 2. One expanding ring of light on the ground as the opening is revealed.
  fx.shape(ring, {
    name: 'ripple', space: 'ground', at: SLIDE_AT + openTime * 0.35, dur: 0.8, pos: [0, -0.16 * S, 0.03],
    size: (u: number) => S * (0.72 + 0.62 * ease.outCubic(u)),
    color: 'accent', color2: 'core',
    alpha: flat ? 1 : (u: number) => (1 - u) * (1 - u),
    glow: soft ? 0.6 : 0.1,
    p: { radius: 0.74, width: (u: number) => 0.15 * (1 - u) ** 1.4, bloom: 0.8 },
  });

  // 3. The riverbank mound the den is dug into, standing behind the mouth with real thickness.
  fx.mesh({
    name: 'mound', geometry: moundSolid, size: S, pos: [0, MOUND_DEPTH * 0.5 * S, 0],
    erode,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.45, emissive: soft ? 0.12 : 0.06, fallback: 'none',
  });

  // 4. The burrow mouth and the otter peering out of the glow.
  fx.shape(burrowMouth, {
    name: 'opening', pos: [0, MOUTH_Y * S, 0.03 * S], facing: 'upright',
    size: [
      (u: number) => S * 0.64 * (0.86 + 0.14 * reveal(u)) * Math.max(0, gone(u)),
      (u: number) => S * 0.60 * (0.86 + 0.14 * reveal(u)) * Math.max(0, gone(u)),
    ],
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: soft ? 0.38 : 0.12,
    p: {
      open: (u: number) => clamp01(0.08 + reveal(u) * 1.05),
      rim: 0.16,
      head: (u: number) => clamp01((reveal(u) - 0.1) * 1.6),
      eyes: (u: number) => p.eyes * clamp01((reveal(u) - 0.32) / 0.45) * (calm ? 1 : 0.86 + 0.14 * Math.sin(6.2832 * 1.5 * tOf(u))),
      phase,
    },
  });

  // 5. The sliding stone cover: a thick slab and its boss that scrape aside to the right.
  fx.mesh({
    name: 'cover', geometry: coverSolid, size: S,
    pos: (u: number) => [coverX(u), -0.12 * S, COVER_Y * S],
    erode,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.6, emissive: soft ? 0.12 : 0.07, fallback: 'none',
  });
  fx.mesh({
    name: 'cover', geometry: knobSolid, size: S,
    pos: (u: number) => [coverX(u), -0.26 * S, COVER_Y * S],
    erode,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.55, emissive: soft ? 0.1 : 0.06, fallback: 'none',
  });

  // 6. Small pebbles tumbling out from under the sliding cover.
  fx.mesh({
    name: 'pebbles', geometry: 'chunks', at: SLIDE_AT + 0.04, dur: 0.62,
    count: Math.round(p.pebbles * fx.intensity),
    size: (u: number) => (0.075 + 0.05 * (1 - u)) * S,
    pos: [0.3 * S, -0.24 * S, 0.05 * S], radius: 0.42 * S,
    speed: 0.75 * S, lift: 1.35 * S, gravity: 6.5, drag: 1.3, spin: 8, variation: 0.45,
    erode: (u: number) => clamp01((u - 0.55) / 0.45),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: soft ? 0.12 : 0.06,
    fallback: {
      shape: disc,
      spec: {
        at: SLIDE_AT + 0.04, dur: 0.62, pos: [0.3 * S, 0.12 * S],
        size: (u: number) => 0.1 * S * (1 - u * u * u),
        color: 'primary', color2: 'accent', alpha: flat ? 1 : (u: number) => (1 - u) ** 2,
        p: { radius: 0.7, hole: -0.1, bloom: 0.5 },
      },
    },
  });

  // 7. Glowing motes drifting up and out of the open mouth into the air.
  const moteAt = SLIDE_AT + openTime * 0.25;
  const moteLife = 0.95;
  const moteEmit = Math.max(0.15, Math.min(openTime * 0.75 + 0.22, FADE_END - 0.06 - moteLife - moteAt));
  fx.field({
    name: 'motes', sprite: 'mote', at: moteAt,
    count: Math.round(p.motes * fx.intensity), emit: moteEmit,
    life: [moteLife * 0.6, moteLife],
    from3d: { shape: 'box', at: [0, MOUTH_Y * S, 0.14 * S], w: 0.5 * S, h: 0.4 * S, d: 0.2 * S },
    from: { shape: 'disc', r: 0.38 * S, at: [0, MOUTH_Y * S] },
    speed: [0.32 * S, 1.0 * S], tilt: 0.35,
    gravity: -0.42, gravityZ: 0.18, drag: 0.7, dragZ: 0.6,
    size: [0.06 * S, 0.115 * S],
    sizeOver: keys([0, 0.7], [0.15, 1], [0.72, 0.85], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0], [0.1, 1], [0.68, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.95,
    flow: { strength: 0.18, scale: 0.42, scroll: 0.6, z: 0.14 },
  });

  // 8. Puffs of riverbank dust kicked up as the cover scrapes along the ground.
  fx.field({
    name: 'dust', sprite: 'puff', at: SLIDE_AT, count: Math.round(p.dust * fx.intensity), emit: openTime * 0.95,
    life: [0.32, 0.62],
    from3d: { shape: 'box', at: [0.42 * S, 0.07 * S, 0.12 * S], w: 0.9 * S, h: 0.06 * S, d: 0.3 * S },
    from: { shape: 'box', at: [0.42 * S, 0.1 * S], w: 0.86 * S, h: 0.1 * S },
    dir: Math.PI / 2, spread: 1.15, tilt: 0.4,
    speed: [0.14 * S, 0.5 * S],
    gravity: -0.1, gravityZ: 0.1, drag: 1.6, dragZ: 1.1,
    size: [0.1 * S, 0.2 * S],
    sizeOver: keys([0, 0.4], [0.18, 1], [0.62, 0.82], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0], [0.18, 1], [0.6, 0.7], [1, 0]),
    color: ['primary', 'secondary', 'accent'], glow: 0,
  });

  // 9. The warm light pouring out of the den.
  fx.light({
    name: 'opening', color: 'accent', radius: (1.5 + 0.4 * p.glow) * S,
    pos: [0, MOUTH_Y * S, 0.3 * S],
    intensity: (u: number) => reveal(u) * (0.55 + 0.35 * p.glow) * (calm ? 1 : 0.88 + 0.12 * Math.sin(phase + 9.4 * tOf(u))) * gone(u),
  });

  fx.feel({ at: SLIDE_AT + openTime * 0.85, shake: 0.12, zoom: 0.02 });
  fx.sound('sweep', { at: SLIDE_AT, volume: 0.42, pitch: 0.72 });
  fx.sound('click', { at: SLIDE_AT + openTime * 0.94, volume: 0.38, pitch: 0.78 });
  fx.sound('shimmer', { at: SLIDE_AT + openTime * 0.55, volume: 0.38, pitch: 0.94 });
}

export default defineEffect({
  id: 'nature.otter-burrow',
  title: 'Glowing otter burrow slides open',
  category: 'nature',
  use: 'Play at a riverbank den or burrow when its sliding stone cover scrapes aside to reveal a luminous opening and an otter peering out.',
  find: {
    en: ['glowing otter burrow slides open', 'otter burrow opening', 'riverbank den slides open', 'glowing burrow cover slides aside', 'otter den reveal'],
    zh: ['发光水獭洞穴滑开', '水獭巢穴滑开', '河岸洞穴发光', '洞穴盖子滑开', '发光洞口'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.7,
  center: [0.4, 0.45],
  kind: 'glow',
  objects: ['mound', 'cover'],
  params: {
    burrowSize: { default: 1, min: 0.75, max: 1.35, about: 'Size of the riverbank den in the scene.' },
    slide: { default: 1.12, min: 0.72, max: 1.6, about: 'How far the cover slides aside, in effect units.' },
    openTime: { default: 0.72, min: 0.35, max: 1.1, about: 'Seconds the cover takes to slide open.' },
    glow: { default: 1, min: 0.35, max: 1.7, about: 'Brightness and reach of the light inside the den.' },
    motes: { default: 40, min: 10, max: 80, about: 'Glowing motes drifting out of the opening.' },
    dust: { default: 26, min: 0, max: 44, about: 'Puffs of riverbank dust kicked up as the cover slides; 0 for none.' },
    pebbles: { default: 6, min: 0, max: 14, about: 'Small pebbles tumbling out from under the sliding cover; 0 for none.' },
    eyes: { default: 1, min: 0, max: 1.6, about: "Brightness of the otter's glowing eyes; 0 for none." },
  },
  variants: {
    peeking: {
      about: 'The cover barely slides aside and the otter peers out from a dim narrow glow.',
      colors: ['#7fe0c8', '#155c5e', '#eafff6'],
      params: { slide: 0.88, openTime: 0.62, glow: 0.75, motes: 14, dust: 8, pebbles: 2, eyes: 1.5 },
    },
    wideOpen: {
      about: 'The cover slides far across the bank and broad warm light pours out with a rush of motes and pebbles.',
      colors: ['#ffb347', '#7a3a12', '#fff4cf'],
      params: { burrowSize: 1.12, slide: 1.58, openTime: 0.95, glow: 1.6, motes: 62, dust: 32, pebbles: 12, eyes: 1.1 },
    },
    swift: {
      about: 'A quick brisk slide with a burst of dust and pebbles and a steady mint glow.',
      colors: ['#9dff8a', '#1d5a2b', '#f4ffe8'],
      params: { openTime: 0.36, slide: 1.32, glow: 1.25, motes: 40, dust: 28, pebbles: 11 },
    },
    tinyDen: {
      about: 'A small half-size riverbank burrow for a tight corner, with a soft violet glow.',
      colors: ['#c9a2ff', '#3b226e', '#f7efff'],
      scale: 0.62,
      params: { burrowSize: 0.85, slide: 0.9, openTime: 0.55, glow: 0.95, motes: 16, dust: 9, pebbles: 4 },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
  reduced(fx) {
    make(fx, true);
  },
});
