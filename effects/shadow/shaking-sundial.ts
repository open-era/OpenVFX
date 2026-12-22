import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { dialShadow, hourRing, sunlitYard } from '../../shapes/shaking-sundial.ts';

type Params = 'radius' | 'reach' | 'ground' | 'shake' | 'wobble' | 'softness' | 'shade' | 'gust' | 'dust' | 'leaves' | 'ticks';

/** Whole seconds; a whole number of drawings at 15 and 12 a second, so the loop seam never stutters. */
const PERIOD = 3;
const RELEASE = 0.7;
/** Height of the dial plate's top face in plate radii. */
const FACE = 0.85;

// A lathe-turned pedestal with a flat overhanging dial plate, in plate radii, standing on the ground.
const dialGeometry: MeshSpec['geometry'] = {
  kind: 'lathe',
  segments: 22,
  profile: [
    [0.78, 0],
    [0.78, 0.1],
    [0.56, 0.17],
    [0.42, 0.56],
    [0.6, 0.64],
    [1, 0.72],
    [1, 0.83],
    [0.9, 0.85],
  ],
};

// The upright right-triangle gnomon, in plate radii, with its foot at the plate's top face.
const gnomonGeometry: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.3, FACE], [0.5, FACE], [-0.3, FACE + 1.35]],
  depth: 0.09,
  bevel: 0.014,
};

// Shrink standing parts shut inside the release, with no ghost left in the flat themes.
const SHRINK = keys([0, 1], [0.24, 1], [0.8, 0]);
const SHRINK_P = { ring: SHRINK, grow: SHRINK, foot: SHRINK, reach: SHRINK, wobble: SHRINK, softness: SHRINK };
const MOTE_CLOSE = keys([0, 1], [0.28, 1], [0.82, 0]);

function paint(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const { radius, reach, ground, shake, wobble, softness, shade, gust, dust, leaves, ticks } = p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const reachU = reach * k;
  const groundU = ground * k;
  const wobU = wobble * k;
  const softU = softness * k;
  const wobbleK = wobU * (calm ? 0.4 : 1);
  const gustAmp = gust * (calm ? 0.35 : 1);
  const cycles = calm ? 1 : 2;
  const soft = fx.look.edge > 0.2;

  const yardSeed = fx.rand.range(0.1, 9.4);
  const phase = fx.rand.range(0, TAU);
  const phase2 = fx.rand.range(0, TAU);
  const tilt = fx.rand.range(-0.1, 0.1);
  const baseBearing = Math.PI + tilt;
  const ringTurn = -baseBearing + fx.rand.range(-0.06, 0.06);

  // The cast shadow sways about the foot as the gnomon shudders in the gust.
  const bearing = (u: number): number =>
    baseBearing + shake * (0.72 * Math.sin(TAU * u + phase) + 0.28 * Math.sin(TAU * 2 * u + phase2));
  const shadowSpan = Math.max(reachU + R * 0.35, R * 1.5) + wobU * 1.6 + softU * 2 + 0.05 * k;

  // 1. The sunlit flagstone yard the shadow falls on.
  fx.shape(sunlitYard, {
    name: 'paving', space: 'ground', dur: PERIOD, size: groundU / 0.86,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close: { size: SHRINK },
    p: { seed: yardSeed, stones: Math.max(3, Math.round(ground * 2.7)), sun: 0.62 },
  });

  // 2. The carved hour ring set into the paving around the dial's foot.
  const ringR = R * 1.5;
  fx.shape(hourRing, {
    name: 'dial', space: 'ground', dur: PERIOD, size: ringR * 1.33, pos: [0, 0, 0.006 * k],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0, close: { size: SHRINK, p: SHRINK_P },
    p: { ring: ringR, ticks: Math.round(ticks), weight: 0.6, turn: ringTurn, grow: 1 },
  });

  // 3. The cast shadow shaking and rippling across the ground.
  const shadowOwn = fx.recoloured('shadow');
  fx.shape(dialShadow, {
    name: 'shadow', space: 'ground', dur: PERIOD, size: shadowSpan, pos: [0, 0, 0.004 * k],
    color: shadowOwn ? 'primary' : 'dark', color2: shadowOwn ? 'secondary' : 'dark', color3: shadowOwn ? 'accent' : 'dark',
    glow: 0, close: { size: SHRINK, p: SHRINK_P },
    p: { foot: R, reach: reachU, bearing, wobble: wobbleK, softness: softU, shade, phase },
  });

  // 4. The solid sundial: a lathe-turned pedestal and plate, standing upright on the ground.
  fx.mesh({
    name: 'dial', geometry: dialGeometry, dur: PERIOD, size: R,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.04,
    fallback: 'none', close: { size: SHRINK },
  });

  // 5. Its upright gnomon, rocking slightly in the gust around its foot.
  const rock = 0.26 * shake * (calm ? 0.3 : 1);
  fx.mesh({
    name: 'dial', geometry: gnomonGeometry, dur: PERIOD, size: R,
    tilt: (u: number) => rock * (Math.sin(TAU * 2 * u + phase) + 0.35 * Math.sin(TAU * 5 * u + phase2)),
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.06,
    fallback: 'none', close: { size: SHRINK },
  });

  // 6. Gust streamers sweeping past in space, winding above and around the dial.
  const gustSpan = Math.max(groundU, reachU * 1.15) + 0.35 * k;
  const gA = 0.36 * gustAmp * k;
  const gH = 1.02 * k;
  const ribbonW = (0.14 + 0.09 * gust) * k;
  const wave = (s: number, u: number, off: number): number => Math.sin(TAU * cycles * u + off - 2.8 * s);
  fx.ribbon({
    name: 'gust', dur: PERIOD, alpha: 1, glow: soft ? 0.5 : 0.12, color: ['primary', 'accent', 'core'],
    width: (u: number) => ribbonW * (0.62 + 0.38 * Math.sin(TAU * cycles * u + phase)),
    taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 0.75),
    path: (s, u) => {
      const env = Math.sin(Math.PI * s);
      return [
        gustSpan * (1 - 2 * s),
        gH + (gA * wave(s, u, phase) + 0.16 * k) * env,
        0.55 * k * wave(s, u, phase2) * env,
      ];
    },
    close: { size: SHRINK, alpha: SHRINK },
  });
  fx.ribbon({
    name: 'gust', dur: PERIOD, alpha: 1, glow: soft ? 0.45 : 0.1, color: ['secondary', 'primary', 'accent'],
    width: (u: number) => ribbonW * 0.62 * (0.6 + 0.4 * Math.cos(TAU * cycles * u + phase2)),
    taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 0.8),
    path: (s, u) => {
      const env = Math.sin(Math.PI * s);
      return [
        gustSpan * 0.86 * (1 - 2 * s) + 0.2 * k * wave(s, u, phase2),
        0.34 * k + (gA * 0.8 * wave(s, u, phase + 1.1) + 0.12 * k) * env,
        -0.5 * k + 0.42 * k * wave(s, u, phase2 + 0.7) * env,
      ];
    },
    close: { size: SHRINK, alpha: SHRINK },
  });

  // 7. Dust blown across the yard through the gust, spread through a box in space.
  const dustStart = Math.max(groundU * 0.95, reachU * 1.1);
  fx.field({
    name: 'dust', sprite: 'mote', dur: PERIOD, rate: dust * fx.intensity, life: [0.5, 1],
    from3d: { shape: 'box', w: 0.4 * k, h: 0.95 * k, d: 1.7 * k, at: [dustStart, 0.62 * k, 0] },
    dir: Math.PI + fx.rand.range(-0.08, 0.08), spread: 0.42, tilt: 0.05,
    speed: [1.5 * k, 2.9 * k], gravity: 0.35, gravityZ: 0, drag: 0.8, dragZ: 0.8,
    flow: { strength: 0.42 * gustAmp * k, scale: 0.45 * k, scroll: 1.4, z: 0.22 },
    size: [0.045 * k, 0.085 * k],
    sizeOver: keys([0, 0.4], [0.18, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 0.9], [0.68, 0.7], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.6 : 0.15,
    close: { size: MOTE_CLOSE },
  });

  // 8. Dry leaves tumbling past in the gust.
  const leafStart = Math.max(groundU * 0.98, reachU * 1.12);
  fx.field({
    name: 'leaves', sprite: 'shard', dur: PERIOD, rate: leaves * fx.intensity, life: [1, 1.5],
    from3d: { shape: 'box', w: 0.5 * k, h: 0.75 * k, d: 1.8 * k, at: [leafStart, 0.95 * k, 0] },
    dir: Math.PI - 0.14, spread: 0.5, tilt: 0.08,
    speed: [1.4 * k, 2.8 * k], gravity: 1.1, gravityZ: 0, drag: 0.85, dragZ: 0.85,
    flow: { strength: 0.34 * gustAmp * k, scale: 0.55 * k, scroll: 2.2, z: 0.18 },
    size: [0.075 * k, 0.13 * k], aspect: [1.25, 1.9], rot: [0, TAU], spin: [-6, 6],
    sizeOver: keys([0, 0.4], [0.14, 1], [0.78, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.7, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.35 : 0.1,
    close: { size: MOTE_CLOSE },
  });

  fx.sound('wind', { loop: true, volume: 0.14, pitch: 0.9 });
}

export default defineEffect({
  id: 'shadow.shaking-sundial',
  title: 'Shaking sundial shadow in gust',
  category: 'shadow',
  use: 'Place on a garden or courtyard sundial to show its cast shadow trembling in a sudden gust of wind.',
  find: {
    en: ['shaking sundial shadow in gust', 'sundial shadow trembling in wind', 'gnomon shadow shaking', 'gust over a sundial', 'windy sun dial shadow'],
    zh: ['阵风中颤抖的日晷影子', '日晷投影随风抖动', '狂风吹过日晷', '风中日晷的摇晃影子'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.05,
  extentMax: 2.65,
  kind: 'shadow',
  objects: ['paving', 'dial'],
  params: {
    radius: { default: 0.7, min: 0.5, max: 0.9, about: 'Radius of the dial plate, scaling the pedestal, gnomon and hour ring.' },
    reach: { default: 1.45, min: 1, max: 1.95, about: 'Length of the gnomon shadow from the foot of the dial.' },
    ground: { default: 1.55, min: 1.2, max: 1.95, about: 'Radius of the sunlit flagstone yard around the dial.' },
    shake: { default: 0.22, min: 0.07, max: 0.3, about: 'How far the shadow swings either side of its bearing in the gust.' },
    wobble: { default: 0.075, min: 0.02, max: 0.11, about: 'Height of the ripples shaking the shadow edges.' },
    softness: { default: 0.06, min: 0.02, max: 0.11, about: 'Width of the soft penumbra around the shadow.' },
    shade: { default: 0.9, min: 0.68, max: 0.98, about: 'Darkness of the cast shadow.' },
    gust: { default: 0.55, min: 0.25, max: 1, about: 'Strength of the gust, swelling the streamers and stirring the dust.' },
    dust: { default: 32, min: 8, max: 48, about: 'Dust motes blowing across the yard per second.' },
    leaves: { default: 8, min: 2, max: 14, about: 'Dry leaves tumbling through the gust per second.' },
    ticks: { default: 12, min: 6, max: 18, about: 'Number of hour ticks carved round the dial.' },
  },
  variants: {
    gale: {
      about: 'A furious gust bends the long shadow in heavy waves and sweeps thick dust and leaves across the yard.',
      colors: ['#9fb7d6', '#243650', '#ffd58a'],
      speed: 1.35,
      params: { reach: 1.9, shake: 0.29, wobble: 0.105, gust: 0.95, dust: 46, leaves: 14, softness: 0.09, shade: 0.96 },
    },
    highNoon: {
      about: 'A high sun leaves a short, nearly steady shadow on warm flagstones with only a few drifting motes.',
      colors: ['#f0c27a', '#6b3d35', '#fff0c4'],
      speed: 0.7,
      params: { reach: 1, shake: 0.075, wobble: 0.022, softness: 0.035, dust: 8, leaves: 2, ground: 1.35 },
    },
    dustDevil: {
      about: 'A dry whirl of dust and leaves races over bare ground while the shadow shudders.',
      colors: ['#e8c9a0', '#5a3a28', '#ffcf6b'],
      speed: 1.5,
      parts: { paving: { off: true } },
      params: { gust: 1, wobble: 0.1, shake: 0.27, dust: 48, leaves: 14, reach: 1.8, shade: 0.85 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
