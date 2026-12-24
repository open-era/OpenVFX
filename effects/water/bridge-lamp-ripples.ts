import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { lampGlow, riverMirror } from '../../shapes/bridge-lamp-ripples.ts';

type Params = 'span' | 'lamps' | 'arch' | 'lampHeight' | 'halo' | 'ripple' | 'rippleTime' | 'wobble' | 'glints';

const DECK = 0.42;
const LAMP_TOP = 0.67;
const HALO_K = 0.88;
const RIVER_MARGIN_X = 0.08;
const RIVER_MARGIN_TOP = 0.12;
const RIVER_MARGIN_BOTTOM = 0.14;

const lampProfile: [number, number][] = [
  [0.12, 0], [0.085, 0.05], [0.05, 0.08], [0.036, 0.13],
  [0.032, 0.48], [0.08, 0.52], [0.086, 0.56], [0.14, 0.63],
  [0.125, 0.72], [0.075, 0.78], [0.15, 0.82], [0.065, 0.9], [0.022, 1],
];

function build(fx: Fx<Params>, calm: boolean) {
  const { span, lamps, arch, lampHeight, halo, ripple, rippleTime, wobble, glints } = fx.p as Record<Params, number>;
  const n = Math.max(3, Math.min(6, Math.round(lamps)));
  const lampSpan = span * 0.78;
  const riverW = span + 0.28;
  const riverL = 1.9;
  const H = riverL / 2;
  const pace = calm ? 0.42 : 1;
  const phase = fx.rand.range(0, Math.PI * 2);
  const shut = keys([0, 1], [0.42, 0]);
  const close = { size: shut } as const;
  const deckH = (x: number) => DECK + arch * Math.max(0, 1 - (x / span) ** 2);
  const lampX = Array.from({ length: n }, (_, i) => (2 * i / (n - 1) - 1) * lampSpan);
  const heads = lampX.map(x => deckH(x) + LAMP_TOP * lampHeight);

  // Bridge: a solid stone arch cut from one outline and extruded along the river bank.
  const outline: [number, number][] = [[-span, 0]];
  const deckSteps = 12;
  for (let i = 0; i <= deckSteps; i++) {
    const x = -span + (2 * span * i) / deckSteps;
    outline.push([x, deckH(x)]);
  }
  outline.push([span, 0], [span * 0.42, 0]);
  const archHalf = span * 0.42;
  const archUp = arch * 0.78 + 0.06;
  const archSteps = 8;
  for (let i = 1; i < archSteps; i++) {
    const x = archHalf * (1 - 2 * i / archSteps);
    outline.push([x, archUp * Math.sqrt(Math.max(0, 1 - (x / archHalf) ** 2))]);
  }
  outline.push([-archHalf, 0]);
  fx.mesh({
    name: 'bridge', geometry: { kind: 'extrude', outline, depth: 0.36 }, size: 1, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.14, fallback: 'none', close,
  });

  for (let i = 0; i < n; i++) {
    const x = lampX[i] ?? 0;
    const base = deckH(x);
    // Lamp post and lantern: a turned solid standing on the parapet.
    fx.mesh({
      name: 'lamps', geometry: { kind: 'lathe', profile: lampProfile, segments: 9 }, size: lampHeight, pos: [x, 0, base],
      color: 'primary', color2: 'secondary', color3: 'core', rim: 1, emissive: 0.7, fallback: 'none', close,
    });
  }

  // A single card of lantern halos: it rides the lamp heads at every wind and lift, never blown away.
  const hs = heads.map(h => h * HALO_K);
  const yMin = Math.min(...hs);
  const yMax = Math.max(...hs);
  const glowY = (yMin + yMax) / 2;
  const glowPad = halo * 1.85 + 0.02;
  fx.shape(lampGlow, {
    name: 'lampGlow', pos: [0, glowY, 0.25], size: [lampSpan + glowPad, (yMax - yMin) / 2 + glowPad],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.85, close,
    p: { span, lampSpan, count: n, deck: DECK, arch, lampHeight, glowR: halo, yc: glowY, phase, pace, k: HALO_K },
  });

  // River surface: wavelets, the lamp reflections and their expanding ripple rings on the ground plane.
  const baseY = H + (RIVER_MARGIN_BOTTOM - RIVER_MARGIN_TOP) / 2;
  fx.shape(riverMirror, {
    name: 'reflections', space: 'ground', pos: [0, -baseY, 0],
    size: [riverW + RIVER_MARGIN_X, H + (RIVER_MARGIN_TOP + RIVER_MARGIN_BOTTOM) / 2], dur: fx.duration,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.32, close,
    p: {
      span, lampSpan, count: n, wobble, ripple, rippleRate: 1 / rippleTime, phase, pace,
      half: H, base: baseY, width: riverW, sparkle: Math.min(0.92, (glints * fx.intensity) / 100),
    },
  });

  fx.sound('water', { loop: true, volume: 0.22, pitch: 0.9 });
}

export default defineEffect({
  id: 'water.bridge-lamp-ripples',
  title: 'Bridge lamp ripples in the river',
  category: 'water',
  use: 'Sit at the waterline of a river crossing in a night scene, where a lit stone bridge casts rippling lamp reflections.',
  find: {
    en: ['bridge lamps ripple in river', 'lantern bridge reflections on water', 'arched bridge lights shimmering on a river', 'stone bridge night water ripples'],
    zh: ['桥灯在河面荡漾', '拱桥灯光倒影', '夜晚桥上的灯映在水中', '石桥灯火水波'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: 4,
  release: 0.8,
  center: [0, -0.2],
  extent: 3,
  extentMax: 3.65,
  kind: 'reflect',
  objects: ['bridge', 'lamps'],
  elemental: true,
  params: {
    span: { default: 2.55, min: 1.9, max: 3.2, about: 'Half the width of the bridge in units.' },
    lamps: { default: 5, min: 3, max: 6, about: 'Number of lamps along the bridge parapet.' },
    arch: { default: 0.42, min: 0.22, max: 0.62, about: 'Rise of the bridge arch above its abutments.' },
    lampHeight: { default: 0.72, min: 0.5, max: 0.9, about: 'Height of each lamp post above the deck.' },
    halo: { default: 0.24, min: 0.15, max: 0.36, about: 'Radius of the glow around each lamp head.' },
    ripple: { default: 0.78, min: 0.55, max: 0.92, about: 'Farthest radius of the circular ripples on the river.' },
    rippleTime: { default: 2, min: 1.2, max: 3.2, about: 'Seconds for a ripple ring to spread across the water.' },
    wobble: { default: 0.55, min: 0.15, max: 1, about: 'How strongly the waves bend and break the lamp reflections.' },
    glints: { default: 40, min: 16, max: 84, about: 'Number of sparkles glittering on the water.' },
  },
  variants: {
    rainy: {
      about: 'Choppy storm water breaks the lamp columns into bright flickering fragments.',
      colors: ['#83c7ff', '#1c2748', '#ffd66e'], speed: 1.15,
      params: { wobble: 0.95, ripple: 0.9, rippleTime: 1.3, glints: 80, arch: 0.52 },
    },
    stillDusk: {
      about: 'A calm dusk river with broad slow ripples and steady lamp reflections.',
      colors: ['#ff9f6b', '#3b2b66', '#ffe08a'], speed: 0.72,
      params: { wobble: 0.2, ripple: 0.6, rippleTime: 3.1, glints: 28, lamps: 4, halo: 0.24 },
    },
    tinyBridge: {
      about: 'A short footbridge with three lamps over a narrow quiet stretch of river.',
      params: { span: 1.9, lamps: 3, arch: 0.3, lampHeight: 0.55, halo: 0.2, ripple: 0.6, glints: 24 },
    },
    reflectionsOnly: {
      about: 'Only the rippled river, lamplight reflections and glitter for a game that draws its own bridge.',
      speed: 0.85,
      params: { wobble: 0.7, ripple: 0.85 },
      parts: { bridge: { off: true }, lamps: { off: true }, lampGlow: { off: true } },
    },
  },
  build: fx => build(fx, false),
  reduced: fx => build(fx, true),
});
