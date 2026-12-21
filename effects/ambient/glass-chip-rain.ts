import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glassMesh } from '../../shapes/glass-mesh.ts';

type Params = 'rate' | 'chipSize' | 'spread' | 'fall' | 'meshSize' | 'cells' | 'glints' | 'rim';

/** Height of the round mesh outlet; the chips rain down from its face. */
const MESH_Y = 2.2;
/** Two seconds is a whole number of drawings in every stepped theme, and each chip's life divides it. */
const PERIOD = 2;
const RELEASE = 0.7;

/** Chips flash as they tumble, without touching their colour (`each` never sets rgb). */
function chipGleam(amount: number, speed: number) {
  return (p: Particle): void => {
    const wave = Math.abs(Math.sin(p.age * speed * (0.55 + 0.7 * p.r[0]) + p.r[1] * TAU));
    const flash = Math.pow(wave, 4);
    p.glow *= 1 - amount + amount * flash;
  };
}

/** A glint twinkles on and off along its fall: brighter at its flash, a small dim mark between. */
function glintTwinkle(p: Particle): void {
  const wave = Math.abs(Math.sin(p.age * 12.5 * (0.7 + 0.6 * p.r[0]) + p.r[1] * TAU));
  const flash = Math.pow(wave, 4);
  p.alpha *= 0.25 + 0.75 * flash;
  p.glow *= 0.55 + 0.45 * flash;
}

/** Shared builder for the full and the calm reduced-motion versions. */
function rain(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const meshR = p.meshSize;
  const fan = p.spread * (calm ? 0.55 : 1);
  const boost = Math.pow(fx.intensity, 0.15);
  const size = p.chipSize * boost;
  const rate = p.rate * fx.intensity;
  const glintRate = p.glints * fx.intensity * (calm ? 0.6 : 1);
  const spin = calm ? 1.3 : 5.6;
  const close = { size: keys([0, 1], [0.62, 1], [1, 0]) };
  const fade = keys([0, 0], [0.08, 1], [0.82, 1], [1, 0]);
  const fall = p.fall;

  // Large angular chips: the body of the rain, tumbling and glinting as they fall from the mesh face.
  fx.sprites({
    name: 'chips', sprite: 'shard',
    rate: rate * 0.6, life: 1, from: { shape: 'disc', r: meshR * 0.72, at: [0, MESH_Y] },
    dir: -Math.PI / 2, spread: fan,
    speed: [0.35, 1.1], gravity: fall, drag: 0.1,
    size: [size * 0.78, size],
    sizeOver: keys([0, 0.7], [0.1, 1], [0.86, 1], [1, 0.45]),
    aspect: [1.05, 1.8],
    rot: [-Math.PI, Math.PI], spin: [-spin, spin],
    color: ['core', 'primary', 'accent', 'secondary'],
    alphaOver: fade, glow: 0.78, close,
    each: chipGleam(0.8, 9.5),
  });

  // Smaller splinters: quicker tumbling flakes that widen the fan and carry the bright accent glass.
  fx.sprites({
    name: 'chips', sprite: 'shard',
    rate: rate * 0.85, life: 1, from: { shape: 'disc', r: meshR * 0.78, at: [0, MESH_Y] },
    dir: -Math.PI / 2, spread: fan * 1.18,
    speed: [0.3, 1.25], gravity: fall, drag: 0.14,
    size: [size * 0.48, size * 0.72],
    sizeOver: keys([0, 0.75], [0.1, 1], [0.86, 1], [1, 0.4]),
    aspect: [1.2, 2.0],
    rot: [-Math.PI, Math.PI], spin: [-spin * 1.3, spin * 1.3],
    color: ['accent', 'core', 'primary', 'secondary'],
    alphaOver: fade, glow: 0.68, close,
    each: chipGleam(0.85, 11),
  });

  // Point glints: short bright sparkles catching the light along the falling column.
  fx.sprites({
    name: 'glints', sprite: 'spark',
    rate: glintRate, life: 1, from: { shape: 'disc', r: meshR * 0.68, at: [0, MESH_Y] },
    dir: -Math.PI / 2, spread: fan * 0.95,
    speed: [0.45, 1.15], gravity: fall, drag: 0.12,
    size: [0.06, 0.1],
    sizeOver: keys([0, 0.4], [0.15, 1], [0.9, 1], [1, 0.3]),
    aspect: [1.2, 2.0],
    color: ['core', 'accent'],
    alphaOver: fade, glow: 1, close,
    each: glintTwinkle,
  });

  // The round mesh outlet, drawn on top so the chips emerge from behind the wires.
  fx.shape(glassMesh, {
    name: 'mesh', pos: [0, MESH_Y], size: meshR / 0.95,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.35,
    p: {
      cells: Math.max(3, Math.round(p.cells) - (fx.look.theme.pixel > 0 ? 2 : 0)),
      wire: fx.look.theme.pixel > 0 ? 0.07 : 0.052, rim: p.rim,
    },
    close: { size: keys([0, 1], [0.58, 1], [1, 0]) },
  });

  fx.sound('rain', { loop: true, volume: 0.4, pitch: 1.4 });
}

export default defineEffect({
  id: 'ambient.glass-chip-rain',
  title: 'Glass chips through mesh outlet',
  category: 'ambient',
  use: 'Place the origin at the centre of a round mesh outlet when glass chips rain through it and tumble down.',
  find: {
    en: ['glass chips raining through mesh', 'glass shards falling through a round sieve', 'glinting glass rain', 'chips through mesh outlet', 'crushed glass falling'],
    zh: ['玻璃碎片从网孔落下', '玻璃碴筛网泻落', '玻璃珠帘雨', '透过圆网落下的玻璃屑'],
  },
  events: ['weather.rain', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, -0.5],
  extent: 4.1,
  extentMax: 5.5,
  kind: 'debris',
  objects: ['mesh'],
  params: {
    rate: { default: 58, min: 16, max: 90, about: 'Chips started per second through the mesh.' },
    chipSize: { default: 0.16, min: 0.09, max: 0.21, about: 'Half-width of a large glass chip.' },
    spread: { default: 0.58, min: 0.12, max: 0.85, about: 'Width of the fan the chips drop through, in radians.' },
    fall: { default: 9.5, min: 6, max: 12.5, about: 'Downward acceleration of the falling chips.' },
    meshSize: { default: 1.05, min: 0.7, max: 1.4, about: 'Radius of the round mesh outlet.' },
    cells: { default: 9, min: 5, max: 14, about: 'Number of mesh openings across the outlet.' },
    glints: { default: 24, min: 6, max: 36, about: 'Glinting sparkles per second among the chips.' },
    rim: { default: 1, min: 0.25, max: 1, about: 'Thickness of the metal rim around the mesh; 0.25 for a slim frame.' },
  },
  variants: {
    hail: {
      about: 'A dense, fast hail of larger pale chips through a wider fan.',
      colors: ['#bfefff', '#2776a8', '#ffffff', '#e6fbff'],
      params: { rate: 86, chipSize: 0.16, spread: 0.72, fall: 12, glints: 32, meshSize: 1.18 },
    },
    chunks: {
      about: 'Few heavy amber shards dropping slowly in a narrow column.',
      colors: ['#ffc46b', '#8a3f14', '#fff0c9', '#ffe2a6'],
      params: { rate: 22, chipSize: 0.2, spread: 0.16, fall: 7.5, glints: 8, meshSize: 1.3, rim: 0.55 },
    },
    fineSieve: {
      about: 'Tiny bright chips stream through a fine dense wire sieve with many glints.',
      colors: ['#8dffc4', '#1f7a55', '#f2fff8', '#ddffea'],
      params: { rate: 88, chipSize: 0.095, spread: 0.5, glints: 36, cells: 14, meshSize: 1.4, rim: 0.4 },
    },
    bareFall: {
      about: 'Only the glass chips falling, with the round mesh hidden for a spot that shows its own grate.',
      colors: ['#5aa7e0', '#1c4a78', '#eaf6ff', '#d9f0ff'],
      parts: { mesh: { off: true } },
      params: { rate: 76, chipSize: 0.18, spread: 0.68, glints: 28 },
    },
    redDirt: {
      about: 'Fine matte red soil sifting down through a dense wire screen in a slow narrow trickle, without sparkle.',
      colors: ['#d24a28', '#7f3418', '#ffbf98', '#f2a374'],
      glow: 0.72,
      speed: 0.85,
      parts: { glints: { off: true }, chips: { size: 1.55, glow: 0.8, saturation: 0.9 } },
      params: { rate: 90, chipSize: 0.1, spread: 0.32, fall: 7, glints: 6, meshSize: 1.22, cells: 14, rim: 0.45 },
    },
    snappedWire: {
      about: 'Short steel wire fragments with copper tips tumble down fast in a narrow matte shower, with no mesh and no glitter.',
      colors: ['#738a9e', '#222a33', '#e6f0f8', '#b96f33'],
      glow: 0.86,
      speed: 1.08,
      parts: { mesh: { off: true }, glints: { off: true }, chips: { size: 1.28, saturation: 0.95, brightness: 1.05 } },
      params: { rate: 90, chipSize: 0.15, spread: 0.3, fall: 11.5, glints: 6, meshSize: 1.05, cells: 9, rim: 1 },
    },
  },
  build(fx) {
    rain(fx, false);
  },
  reduced(fx) {
    rain(fx, true);
  },
});
