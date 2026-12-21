import { defineEffect } from '../../core/index.ts';
import { drumLugs, drumPolish, drumShell, drumSkin } from '../../shapes/drumhead-tension.ts';
import { drumContact } from '../../shapes/ambient-drumhead-tension-depth.ts';

// How the drum stands on the floor through the effect origin at default parameters: the art's base rim
// hangs (0.5 * depth + 0.85 * tilt) shape half-sizes below the quad centre, plus a hair of clearance.
// Lifting every drum part by that (times the animated size) puts the floor at effect y = 0, and centring
// the effect on that lifted middle keeps the 2D framing where it was.
const LIFT = (0.5 * 0.3 + 0.85 * 0.6 + 0.03) * 2;

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.drumhead-tension',
  title: 'Drumhead tightening',
  category: 'ambient',
  use: 'Play at the centre of a drum as its tension keys draw the wrinkled head taut for the first tap.',
  find: {
    en: ['tightening smooth drum surface', 'drumhead tension', 'stretch drum skin', 'tune a drum', 'membrane pulled taut'],
    zh: ['鼓面绷紧', '拉紧鼓皮', '鼓膜张紧', '鼓面变平滑'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.6, center: [0, LIFT], extent: 2.1, extentMax: 3.9,
  kind: 'deform', objects: ['shell', 'keys'],
  elemental: true,
  params: {
    radius: { default: 2, min: 1.1, max: 2.7, about: 'Half-width of the drum and its tuning keys in units.' },
    tilt: { default: 0.6, min: 0.42, max: 0.8, about: 'Depth of the visible oval relative to its width.' },
    depth: { default: 0.3, min: 0.14, max: 0.44, about: 'Height of the shell relative to its radius.' },
    bolts: { default: 10, min: 6, max: 16, about: 'Number of tension keys around the hoop.' },
    folds: { default: 13, min: 6, max: 23, about: 'Number of creases around the loose skin.' },
    rough: { default: 0.94, min: 0.4, max: 1.6, about: 'Depth of the wrinkles before the pull.' },
    tighten: { default: 0.55, min: 0.32, max: 0.65, about: 'Fraction of the play spent pulling the skin taut.' },
    shine: { default: 0.78, min: 0.35, max: 1.6, about: 'Breadth of the moving polished reflection.' },
  },
  variants: {
    smoothingGlow: {
      about: 'A wide luminous pass smooths a rough patch of material without the drum or its keys.',
      colors: ['#48dbc6', '#363065', '#63ffc5', '#fff9e4'],
      params: { tilt: 0.8, folds: 22, rough: 1.5, shine: 1.55, tighten: 0.64, depth: 0.14 },
      parts: { shell: { off: true }, keys: { off: true } },
    },
    snare: {
      about: 'A shallow silver snare with closely spaced keys pulls tight in a snap.',
      colors: ['#accbe6', '#394a71', '#f3bc58', '#fff8ee'], speed: 1.25,
      params: { depth: 0.15, tilt: 0.48, bolts: 16, tighten: 0.34, folds: 18 },
    },
    handDrum: {
      about: 'A small russet hand drum with six fastenings and heavy folds takes up tension slowly.',
      colors: ['#e39a53', '#602433', '#ffcc81', '#fff4d6'], scale: 0.78, speed: 0.85,
      params: { bolts: 6, folds: 7, rough: 1.24, depth: 0.44, tighten: 0.63, shine: 0.45 },
    },
  },
  build(fx) {
    const { radius, tilt, depth, bolts, folds, rough, tighten, shine } = fx.p as Record<
      'radius' | 'tilt' | 'depth' | 'bolts' | 'folds' | 'rough' | 'tighten' | 'shine', number>;
    const phase = fx.rand.angle();
    const r = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => r * (0.8 + 0.2 * smooth(u / 0.1)) * (1 - smooth((u - 0.74) / 0.21));
    const pull = (u: number) => smooth((u - 0.075) / tighten);
    const frame = { tilt, depth, bolts: Math.round(bolts / 2) * 2 };
    // The drum stands on the floor through the effect origin: its base rim rests just above it, and the
    // shell, keys, skin and sheen all ride upright above the floor mark at the same lift.
    const lift = (u: number) => (0.5 * depth + 0.85 * tilt + 0.03) * size(u);
    const at = (u: number): [number, number] => [0, lift(u)];
    // The base circle sits on the floor around the foot of the shell: its projected centre rises
    // (0.85 * tilt + 0.03) * size above the floor and its shadow spreads past the base (quad uv radius
    // 0.82), warped a little toward the viewer and wider behind so the penumbra reads around the base in
    // both the flat projection and the three.js floor view.
    const foot = (u: number) => (0.85 * tilt - 0.07) * size(u);
    const footW = (u: number) => (0.85 * size(u)) / 0.82 * 1.16;
    const footH = (u: number) => (0.85 * tilt * size(u)) / 0.82 * 1.55;
    fx.shape(drumContact, {
      name: 'shell', space: 'ground', pos: u => [0, foot(u)], size: [footW, footH] as const,
      color: 'secondary', color2: 'primary', glow: 0,
      p: {
        soft: (u: number) => 0.46 + 0.24 * (1 - pull(u)),
        dense: (u: number) => 0.55 + 0.35 * pull(u),
        rim: (u: number) => 0.45 + 0.38 * pull(u),
      },
    });
    fx.shape(drumShell, { name: 'shell', pos: at, size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: frame });
    fx.shape(drumSkin, {
      name: 'skin', pos: at, size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { tilt, depth, pull, phase, folds: Math.round(folds), rough: rough * (fx.reduced ? 0.65 : 1) },
    });
    fx.shape(drumLugs, {
      name: 'keys', pos: at, size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { ...frame, pull },
    });
    fx.shape(drumPolish, {
      name: 'sheen', pos: at, size, color: 'accent', color2: 'core', glow: fx.reduced ? 0 : 0.45,
      p: { tilt, depth, pull, phase, shine: shine * (fx.reduced ? 0.55 : 1) },
    });
    fx.sound('hit', { at: (0.075 + tighten) * fx.duration, pitch: 1.15, volume: 0.32 });
  },
});
