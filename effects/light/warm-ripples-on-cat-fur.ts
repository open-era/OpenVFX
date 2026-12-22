import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { warmFurRipples } from '../../shapes/warm-fur-ripples.ts';

type Controls = 'span' | 'height' | 'locks' | 'waves' | 'pace' | 'breadth' | 'bend' | 'skew' | 'band' | 'tips' | 'motes' | 'spill';

const sstep = (x: number): number => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

function make(fx: Fx<Controls>, calm: boolean): void {
  const { span, height, locks, waves, pace, breadth, bend, skew, band, tips, motes, spill } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const sx = span * k;
  const sy = height * k;
  // The coat stands on the floor: its lower fur tips brush the ground at the effect's origin.
  const coatY = sy + 0.04 * k;
  const seed = fx.rand.next();
  const phase = fx.rand.range(0, TAU);
  const salt = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  // Unrecoloured, warmth is gold and cream; given colours, the parts follow the game's palette.
  const own = (part: string, role: Role, plain: Role): Role => (fx.recoloured(part) ? role : plain);
  const W = Math.max(1, Math.round(waves));
  // A calm play lets one wave drift slowly across instead of racing:
  const stride = calm ? 1 : Math.max(1, Math.round(pace));
  const shapeP = {
    locks: Math.round(locks), slant: 0.22, seed, phase, waves: W, pace: stride,
    bend, skew, breadth, haloW: 0.45, salt, tips,
  };
  const close = { size: keys([0, 1], [0.24, 1], [0.8, 0], [1, 0]) };
  // Ribbons fade by alpha on release: a zero-width strip still submits vertices, and flat themes thin it as it fades.
  const closeRibbon = { alpha: keys([0, 1], [0.14, 1], [0.78, 0], [1, 0]) };

  // The same bend D(uv.y) the pelt shape uses, so the spatial crest arcs ride the lit bands exactly.
  const D = (uvy: number): number =>
    skew * uvy * 0.5 + bend * (0.42 * Math.sin(uvy * 3.3 + phase) + 0.22 * Math.sin(uvy * 6.2 + phase * 2.1 + seed * 3.0));
  const D0 = bend * (0.42 * Math.sin(phase) + 0.22 * Math.sin(phase * 2.1 + seed * 3.0));
  const bowZ = 0.22 * sx;
  // Half-width of the coat's rounded silhouette at a given vertical uv, so the crest arcs never stray off the pelt.
  const silWidth = (uvy: number): number => {
    const t = Math.abs(uvy);
    if (t <= 0.48) return 0.84;
    const q = 0.1024 - (t - 0.48) * (t - 0.48);
    return q > 0 ? 0.52 + Math.sqrt(q) : 0.52;
  };

  // The spill of warm light on the floor under the coat: a contact pool that grounds the standing pelt.
  fx.shape(warmFurRipples, {
    name: 'floorGlow', space: 'ground', pos: [0, 0, 0], size: [spill * k, spill * k * 0.5],
    color: own('floorGlow', 'primary', 'gold'), color2: own('floorGlow', 'accent', 'core'), color3: 'core',
    glow: soft ? 0.42 : 0.1, p: { ...shapeP, pass: 3 }, close,
  });

  // The coat itself: an object part, switch it off to lay the moving warm bands over your own fur.
  const coat = {
    name: 'coat', pos: [0, coatY, 0] as const, facing: 'upright' as const, size: [sx, sy] as const,
    color: 'secondary' as const, color2: own('coat', 'primary', 'gold'), color3: own('coat', 'accent', 'core'),
    glow: 0, close,
  };
  fx.shape(warmFurRipples, { ...coat, p: { ...shapeP, pass: 0 } });

  // The travelling warm bands of light across the fur, painted on the lit strands.
  fx.shape(warmFurRipples, {
    name: 'warmRipple', pos: [0, coatY, 0.03], facing: 'upright', size: [sx, sy],
    color: own('warmRipple', 'primary', 'gold'), color2: own('warmRipple', 'accent', 'core'), color3: 'core',
    glow: soft ? 0.34 : 0.08, p: { ...shapeP, pass: 1 }, close,
  });

  // Glints on fur tips catching the warm crest as it passes.
  fx.shape(warmFurRipples, {
    name: 'glints', pos: [0, coatY, 0.055], facing: 'upright', size: [sx, sy],
    color: 'core', color2: own('glints', 'accent', 'gold'), color3: own('glints', 'primary', 'core'),
    glow: soft ? 0.85 : 0.35, p: { ...shapeP, pass: 2 }, close,
  });

  // Loose outer tufts standing off the pelt in front of it, so the turning camera sees fur with real depth.
  fx.shape(warmFurRipples, {
    ...coat, pos: [0, coatY, 0.085] as const, p: { ...shapeP, pass: 4 },
  });

  // One glowing arc in space per crest that ever crosses the coat: it bows out toward the viewer, bulging at
  // mid-height and receding to the pelt at top and bottom, so the turning camera sees the crests stand off the fur.
  const kFrom = -stride;
  const kTo = W;
  for (let kk = kFrom; kk <= kTo; kk += 1) {
    const zoff = 0.012 * (((kk % 3) + 3) % 3);
    const path = (s: number, u: number): Vec3 => {
      const uvy = (s - 0.5) * 1.58;
      const xn = (kk + stride * u - D(uvy)) / W;
      // Keep the crest inside the rounded silhouette, narrowing with the pelt toward its top and bottom.
      const lim = Math.max(0.15, (silWidth(uvy) / 0.84) * 0.93);
      const swipe = (2 * xn - 1) * (silWidth(uvy) / 0.84);
      const sway = calm ? 0.05 * sx * Math.sin(TAU * u + kk * 1.7) * lim : 0;
      const x = sx * lim * Math.tanh(swipe / lim) + sway;
      const y = coatY + uvy * sy;
      const bulge = Math.sin(Math.PI * s);
      const z = 0.055 + bowZ * bulge * (0.85 + 0.15 * Math.sin(TAU * u + kk * 0.9))
        + 0.025 * sx * Math.sin(s * 9 + kk * 1.9) + zoff;
      return [x, y, z];
    };
    const width = (u: number): number => {
      const xnc = (kk + stride * u - D0) / W;
      const env = Math.max(0, Math.min(1, Math.min((xnc - 0.02) / 0.16, (0.98 - xnc) / 0.16)));
      return band * k * sstep(env);
    };
    fx.ribbon({
      name: 'crest', path, width, segments: 26,
      taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 0.6),
      color: [own('crest', 'accent', 'gold'), 'core', own('crest', 'primary', 'gold')], alpha: soft ? 0.88 : 1,
      glow: soft ? 0.72 : 0.18, close: closeRibbon,
    });
  }

  // Warm dust motes lifting off the fur through the volume above the coat, spread in depth.
  fx.field({
    name: 'motes', sprite: 'mote', rate: Math.max(1, Math.round(motes * fx.intensity)),
    life: [0.75, 1.5],
    from3d: { shape: 'box', at: [0, coatY + 0.05, 0.10], w: sx * 1.25, h: sy * 1.35, d: 0.30 },
    dir: Math.PI / 2, spread: 1.6, speed: [0.03, 0.22], gravity: -0.2, drag: 0.5,
    flow: { strength: 0.10, z: 0.06, scale: 0.7, scroll: 0.7 },
    size: [0.024 * k, 0.058 * k],
    sizeOver: fade(0.22, 0.4), alphaOver: fade(0.16, 0.42),
    color: ['core', own('motes', 'accent', 'gold'), own('motes', 'primary', 'gold')],
    glow: soft ? 0.9 : 0.45,
    close: { size: keys([0, 1], [0.24, 1], [0.8, 0], [1, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.09, pitch: 1.05 });
}

export default defineEffect({
  id: 'light.warm-ripples-on-cat-fur',
  title: 'Warm ripples on cat fur',
  category: 'light',
  kind: 'sweep',
  objects: ['coat'],
  use: 'Play over a resting cat’s flank or pelt to wash warm bands of light across the coat, with warm dust lifting off the fur and a spill of light on the floor below.',
  find: {
    en: [
      'warm ripples across cat fur',
      'warm waves crossing a cat coat',
      'sun warmth rippling across fur',
      'heat shimmer bands on cat fur',
      'warm light bands moving over pelt',
      'gentle warm glow ripples on fur',
    ],
    zh: ['猫毛上的暖色波纹', '暖光在猫毛上起伏', '毛皮上的温暖涟漪', '猫毛暖光波浪', '暖色光带拂过毛皮'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 3,
  release: 0.7,
  attack: 0.25,
  center: [0, 0.87],
  extent: 1.46,
  extentMax: 1.75,
  params: {
    span: { default: 1.18, min: 0.95, max: 1.45, about: 'Half-width of the cat’s coat in game units.' },
    height: { default: 0.84, min: 0.68, max: 1.04, about: 'Half-height of the coat standing on the floor.' },
    locks: { default: 26, min: 16, max: 36, about: 'Number of fur locks across the coat, rounded to whole locks.' },
    waves: { default: 3, min: 2, max: 4, about: 'Warm bands of light crossing the coat at once, rounded to whole bands.' },
    pace: { default: 1, min: 1, max: 2, about: 'How many band widths the warm waves travel across the coat each cycle, rounded to whole passes.' },
    breadth: { default: 0.38, min: 0.24, max: 0.6, about: 'Share of each warm wave that glows as it crosses the fur.' },
    bend: { default: 0.55, min: 0.15, max: 1, about: 'How wavy each band bends along the fur.' },
    skew: { default: 0.35, min: -0.55, max: 0.55, about: 'Diagonal lean of the bands to the right or left.' },
    band: { default: 0.08, min: 0.045, max: 0.13, about: 'Width of the glowing crest arc that rides each band, in units.' },
    tips: { default: 0.58, min: 0.35, max: 0.8, about: 'Share of fur tips skipped by glints; lower shows more glints.' },
    motes: { default: 60, min: 20, max: 120, about: 'Warm dust motes lifting off the fur each second.' },
    spill: { default: 1.15, min: 0.8, max: 1.45, about: 'Half-width of the warm spill of light on the floor under the coat.' },
  },
  variants: {
    lateSun: {
      about: 'Broad honey-gold bands roll slowly across a deep russet coat in low evening sun with only a few slow motes.',
      colors: ['#ffb347', '#8a4a26', '#ffe2a0', '#fff6e0'],
      params: { waves: 2, breadth: 0.55, bend: 0.35, motes: 36, spill: 1.45, band: 0.1 },
      speed: 0.82,
    },
    moonlit: {
      about: 'A cool pale silver light drifts across a dark sleek coat with narrow bands and sparse cool motes.',
      colors: ['#9ccaff', '#33437a', '#dff1ff', '#ffffff'],
      params: { waves: 4, breadth: 0.34, bend: 0.3, locks: 26, motes: 26, spill: 0.95, band: 0.06, tips: 0.7 },
      speed: 0.78,
    },
    shimmer: {
      about: 'Quick steep warm bands of gold and orange ripple across the fur with a crowd of glints and motes.',
      colors: ['#ffd36b', '#ff7a3d', '#fff3c4', '#ffffff'],
      params: { waves: 4, breadth: 0.36, bend: 0.95, skew: -0.35, locks: 16, band: 0.1, tips: 0.42, motes: 110 },
      speed: 1.35,
    },
    hearth: {
      about: 'Thick ember-orange bands roll across a big shaggy coat with a broad warm pool on the floor and many motes.',
      colors: ['#ff9a3c', '#5a2c1c', '#ffd27a', '#fff3d0'],
      params: { span: 1.42, height: 1.02, locks: 18, waves: 2, breadth: 0.6, bend: 0.6, skew: 0.2, band: 0.12, motes: 115, spill: 1.42 },
      speed: 0.92,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
