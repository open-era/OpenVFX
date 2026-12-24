import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, ShapeSpec } from '../../core/index.ts';
import { heatHazeLines, heatHazeWarp } from '../../shapes/heat-haze.ts';

type Param = 'spread' | 'draft' | 'curl' | 'shimmer' | 'embers' | 'flake' | 'plume';

function column(fx: Fx<Param>, calm: boolean) {
  const { spread, draft, curl, shimmer, embers, flake, plume } = fx.p;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.3, 0.6], [0.65, 0], [1, 0]) };
  const width = spread * 1.35;
  const lines: ShapeSpec = {
    name: 'mirage', pos: [0, 1.65], size: [width * 0.5, 1.7],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: flat ? 0 : 0.45, alpha: flat ? 1 : 0.46,
    p: { waves: 4, curl: 1.1, thick: 0.045 * shimmer, strength: shimmer,
      drift: calm ? 0 : 2, solid: flat ? 1 : 0 },
    close,
  };
  if (calm) fx.shape(heatHazeLines, lines);
  else fx.post(heatHazeWarp, {
    name: 'mirage', anchored: true, color: 'secondary', color2: 'primary', color3: 'accent',
    p: { width, height: 3.3, waves: 4, curl: 1.1, strength: 0.14 * shimmer * k },
    close: { alpha: close.size }, fallback: { shape: heatHazeLines, spec: lines },
  });

  // Thin convection filaments shear past one another in front of the refraction.
  for (const lane of [-1, 1, 0]) {
    fx.ribbon({
      name: lane ? 'wisps' : 'plume',
      color: lane ? ['accent', 'primary', 'secondary'] : ['primary', 'secondary'],
      width: (lane ? 0.095 : plume) * k, alpha: flat ? 1 : lane ? 0.52 : Math.min(1, 0.26 + 0.45 * plume),
      glow: flat ? 0 : 0.5,
      close: { size: close.size, alpha: keys([0, 1], [0.35, 1], [0.58, 0], [1, 0]) },
      path(s, u) {
        const phase = TAU * (s * 1.3 - (calm ? 0 : u) + lane * 0.25);
        const bend = Math.sin(phase) + 0.32 * Math.sin(2 * phase + s * 3);
        const sway = lane ? curl : curl / (1 + plume * plume);
        return [lane * spread * (0.24 - 0.1 * s) + sway * bend * (0.06 + 0.19 * s),
          0.05 + s * (lane ? 2.35 + lane * 0.28 : 3.18)];
      },
      taper: s => lane ? Math.sin(Math.PI * s) : s * (1 - s ** 24),
    });
  }

  const band = { shape: 'box', w: spread, h: 0.22, at: [0, 0.12] } as const;
  const pace = draft * (calm ? 0.46 : 1);
  const size = flake * (fx.look.theme.pixel ? 0.86 : flat ? 1.28 : 1.84);
  // Broad, tumbling flakes cool on the ascent. Smaller sparks overtake them.
  fx.sprites({
    name: 'cinders', sprite: 'mote', from: band, rate: embers * fx.intensity,
    life: [1.18, 2], dir: Math.PI / 2, spread: 0.42, speed: [0.8 * pace, 1.55 * pace],
    gravity: -2.05 * pace, drag: 1.58, wobble: { amp: 0.21 * curl, freq: calm ? 0.3 : 0.84 },
    size: [0.066 * size, 0.132 * size], aspect: [1.12, 1.9], spin: calm ? 0 : [-4, 4],
    color: ['core', 'accent', 'primary', 'secondary'], glow: flat ? 0 : 0.68,
    sizeOver: keys([0, 0], [0.1, 1], [0.44, 0.72], [0.62, 0.96], [1, 0]), close,
  });
  fx.sprites({
    name: 'sparks', sprite: 'spark', from: band, rate: embers * 0.64 * fx.intensity,
    life: [0.63, 1], dir: Math.PI / 2, spread: 0.25, speed: [2 * pace, 3.1 * pace],
    gravity: -2.5 * pace, drag: 0.85, wobble: { amp: 0.12 * curl, freq: calm ? 0.4 : 1.2 },
    size: [0.042 * size, 0.067 * size], aspect: [1.8, 3.3],
    sizeOver: keys([0, 0], [0.15, 1], [0.53, 0.78], [1, 0]),
    color: ['accent', 'core', 'primary'], glow: flat ? 0 : 0.9, close,
  });
  fx.sound('rain', { loop: true, volume: 0.24 * k, pitch: 0.7 });
}

export default defineEffect({
  id: 'ambient.ember-mirage',
  title: 'Embers rising through heat haze',
  category: 'ambient',
  kind: 'motes',
  objects: [],
  use: 'Place at the base of a fire or furnace for glowing cinders rising through rippling air.',
  find: {
    en: ['embers rising through heat haze', 'hot updraft', 'floating cinders', 'fire sparks in heat shimmer'],
    zh: ['热浪中升起的余烬', '高温扭曲', '火星上升'],
  },
  events: ['fire.burn'],
  needs: ['scene-image'],
  timing: 'loop', duration: 2, release: 1, attack: 0.28,
  center: [0, 1.85], extent: 2.55, extentMax: 3.55, elemental: true,
  params: {
    spread: { default: 2.6, min: 1.2, max: 4, about: 'Width of the ember bed in units.' },
    draft: { default: 1, min: 0.55, max: 1.32, about: 'Speed of the rising current carrying the sparks.' },
    curl: { default: 1, min: 0, max: 1.6, about: 'Sideways eddies in the plume and cinders, with 0 for straight air.' },
    shimmer: { default: 1, min: 0.5, max: 1.65, about: 'Strength of the refraction and thickness of the fallback waves.' },
    embers: { default: 22, min: 8, max: 42, about: 'Number of hot flakes released per second.' },
    flake: { default: 1, min: 0.65, max: 1.55, about: 'Size of the flying coals and sparks.' },
    plume: { default: 0.32, min: 0.14, max: 2.35, about: 'Width of the central plume of heated air.' },
  },
  variants: {
    forge: {
      about: 'A narrow spray of fast golden sparks for a furnace vent.',
      colors: ['#ff7316', '#ac2105', '#ffdb56'], params: { spread: 1.4, embers: 36, draft: 1.28, curl: 0.55 },
    },
    dyingCoals: {
      about: 'A few large red cinders drift slowly above a dying fire.',
      colors: ['#f33c10', '#8a1817', '#ff923a'], speed: 0.68, parts: { sparks: { off: true } },
      params: { embers: 10, flake: 1.42, draft: 0.74, shimmer: 0.64 },
    },
    darkWedge: {
      about: 'A dark wedge hangs over rising waves of heat for an ominous mirage.',
      colors: ['#cc8650', '#9a5142', '#ffda89'],
      parts: { plume: { colors: '#1d1229', blend: 'normal' }, sparks: { off: true }, cinders: { off: true } },
      params: { plume: 2.35, curl: 0, shimmer: 1.48 },
    },
    stoneHeat: {
      about: 'Wide wobbling waves of dry heat rising off sun-baked stones without embers.',
      colors: ['#f5cc82', '#b57b3c', '#ffefc4'], speed: 0.72, stretch: [1.18, 0.68], glow: 0.35,
      parts: { sparks: { off: true }, cinders: { off: true }, plume: { off: true }, wisps: { off: true } },
      params: { spread: 4, shimmer: 1.65 },
    },
    waveringAir: {
      about: 'Compact briskly quivering waves of clear wavering air rising above a warm drum.',
      colors: ['#7ea6d4', '#3b5b82', '#dceeff'], speed: 1.55, intensity: 1.15, stretch: [0.88, 1.05], glow: 0.45,
      parts: { sparks: { off: true }, cinders: { off: true }, plume: { off: true }, wisps: { off: true } },
      params: { spread: 2.35, shimmer: 1.6 },
    },
    wallHeat: {
      about: 'A broad sheet of rising heat makes the paint on a wall ripple from side to side.',
      colors: ['#d9bfa1', '#806c60', '#fff4df'], speed: 0.86, intensity: 1.45, stretch: [0.94, 1.32], glow: 0,
      parts: { sparks: { off: true }, cinders: { off: true }, plume: { off: true }, wisps: { off: true } },
      params: { spread: 3.7, shimmer: 1.5 },
    },
    herbalHaze: {
      about: 'Soft green-tinted hot air and sinuous vapor rising gently above boiling herbs.',
      colors: ['#8ed98c', '#4a8559', '#c8f5c4'], speed: 0.86, intensity: 0.88, glow: 0.3,
      parts: { sparks: { off: true }, cinders: { off: true }, wisps: { brightness: 0.45 } },
      params: { spread: 2.2, curl: 1.25, shimmer: 1.15, plume: 1.1 },
    },
    glowingLines: {
      about: 'Bright luminous filaments drift slowly through shimmering haze with no embers.',
      colors: ['#5de8ff', '#2b74c9', '#eafcff'], speed: 0.78, intensity: 1.05, glow: 0.85,
      parts: {
        sparks: { off: true }, cinders: { off: true },
        wisps: { size: 2, brightness: 1.4, opacity: 1 },
        plume: { size: 1.9, brightness: 0.85, opacity: 0.55 },
      },
      params: { spread: 2.6, curl: 1.5, shimmer: 1.45, plume: 1.9 },
    },
  },
  build(fx) { column(fx, false); },
  reduced(fx) { column(fx, true); },
});
