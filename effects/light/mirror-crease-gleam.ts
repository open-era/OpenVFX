import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { creaseMirror, creaseStar, pleatedWing } from '../../shapes/mirror-crease-gleam.ts';

function ellipseOutline(rx: number, ry: number, segs = 28): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push([rx * Math.cos(a), ry * Math.sin(a)]);
  }
  return pts;
}

export default defineEffect({
  id: 'light.mirror-crease-gleam',
  title: 'Mirror crease gleam',
  category: 'light',
  use: 'Place at the centre of a mirror as a paper glider slips through and light races down its folds.',
  find: {
    en: ['creases gleam blue entering mirror', 'paper plane flies into mirror', 'origami fold highlights', 'glint along paper creases', 'mirror crossing'],
    zh: ['进入镜子时折痕泛蓝光', '纸飞机飞入镜中', '折纸折痕闪光', '穿过镜面'],
  },
  events: ['teleport.out'],
  timing: 'once', duration: 1.5, extent: 2.05, extentMax: 2.55, center: [-0.7, 1.76],
  kind: 'sweep', objects: ['mirror', 'paper', 'reflection'], elemental: true,
  params: {
    height: { default: 1.72, min: 1.38, max: 2.12, about: 'Half height of the standing mirror.' },
    breadth: { default: 0.56, min: 0.4, max: 0.7, about: 'Mirror width relative to its height.' },
    length: { default: 1.08, min: 0.77, max: 1.33, about: 'Half length of the folded glider.' },
    wings: { default: 0.91, min: 0.58, max: 1.17, about: 'Spread of the paper wings about the keel.' },
    entry: { default: 0.34, min: 0.22, max: 0.47, about: 'Fraction of the play before the nose touches the glass.' },
    beam: { default: 0.038, min: 0.018, max: 0.068, about: 'Width of the travelling gleam along each fold.' },
    glints: { default: 5, min: 2, max: 8, about: 'Number of pinpricks caught on the bevel.' },
  },
  variants: {
    blue: { about: 'Electric blue folds meet a deep sapphire mirror.', colors: ['#188aff', '#102565', '#53dfff', '#e2ffff'], params: { beam: 0.052, glints: 7 } },
    letter: { about: 'A slender courier darts through a narrow looking glass.', speed: 1.35, params: { wings: 0.58, breadth: 0.41, entry: 0.23, glints: 2 } },
    butterfly: { about: 'Broad rose wings linger before a wide silvered oval.', colors: ['#dc438d', '#572464', '#ffc0a0'], params: { wings: 1.16, length: 0.84, breadth: 0.68, entry: 0.46 } },
  },
  build(fx) {
    const { height, breadth, length, wings, entry, beam, glints } = fx.p as Record<
      'height' | 'breadth' | 'length' | 'wings' | 'entry' | 'beam' | 'glints', number>;
    const k = Math.sqrt(fx.intensity);
    const radius = height * breadth;
    const tuck = fx.rand.range(0.24, 0.36);
    const lean = fx.rand.range(-0.11, 0.11);
    const quiet = fx.reduced;
    const open = (u: number) => ease.outCubic(clamp01(u / 0.23)) * (1 - ease.inOut(clamp01((u - 0.74) / 0.23)));
    const through = (u: number) => clamp01((u - entry) / (0.79 - entry));
    const approach = (u: number) => clamp01(u / entry);
    const unfold = (u: number) => ease.outCubic(clamp01(u / 0.21));
    const glide = (u: number) => (quiet ? 0.08 : 0.58) * (1 - approach(u));
    const contact = (u: number) => Math.sin(Math.PI * through(u));
    const cut = (u: number) => through(u) * 1.05;
    const glimmer = (u: number) => Math.max(0, cut(u) + 0.12 - glide(u));
    const y = (u: number) => 1.76 + lean * unfold(u) + 0.12 * glide(u);
    const mirrorDepth = 0.26;
    const glassZ = mirrorDepth * 0.5 + 0.01;
    // Solid extruded bevel backing gives the standing oval mirror real depth in 3D while hiding cleanly inside the face in 2D.
    fx.mesh({
      name: 'mirror', pos: [0, 0, 1.76], size: open, fallback: 'none',
      geometry: { kind: 'extrude', outline: ellipseOutline(radius * 0.93, height * 0.93), depth: mirrorDepth },
      color: 'secondary', color2: 'primary', color3: 'accent', emissive: 0.14,
    });
    fx.shape(creaseMirror, {
      name: 'mirror', pos: [0, 1.76, glassZ], facing: 'upright', size: [u => radius * open(u), u => height * open(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.04,
      p: { shift: u => quiet ? 0 : 0.25 * Math.cos(Math.PI * u), ripple: u => quiet ? 0 : 0.18 * contact(u) },
    });
    // The foreshortened reflection meets the nose on the glass as the real plane dives in from in front.
    const visible = (u: number) => unfold(u) * (1 - clamp01((cut(u) - 1) * 25));
    const remaining = (u: number) => 1 - 0.88 * cut(u);
    const echo = (u: number) => radius * 0.39 * visible(u);
    fx.shape(pleatedWing, {
      name: 'reflection', pos: u => [echo(u) * (0.9 * (1 - cut(u)) + 0.42 * glide(u)), y(u), glassZ + 0.015],
      facing: 'upright',
      size: [u => echo(u) * remaining(u), u => 0.53 * wings * visible(u)], color: 'secondary', color2: 'accent', color3: 'primary',
      p: { cut, tuck, facing: -1 }, glow: 0,
    });
    const body = (u: number) => length * visible(u) * remaining(u);
    const pos = (u: number): [number, number, number] => [
      0.9 * length * visible(u) * (cut(u) - 1) - glide(u),
      y(u),
      glassZ + 0.03 + 0.38 * (1 - cut(u)),
    ];
    const span = (u: number) => wings * visible(u);
    const planeTilt: readonly [number, number, number] = [0.06, 0.22, 0.97];
    fx.shape(pleatedWing, {
      name: 'paper', pos, facing: planeTilt, size: [body, span], color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0, p: { cut, tuck },
    });
    fx.shape(pleatedWing, {
      name: 'creases', pos: u => { const [px, py, pz] = pos(u); return [px, py, pz + 0.018]; },
      facing: planeTilt, size: [body, span], color: 'primary', color2: 'accent', color3: 'core',
      p: { cut, tuck, shine: 1, flash: glimmer, line: beam * k }, glow: 0.65,
    });
    const gleam = keys([0, 0], [0.15, 1], [0.52, 0.48], [0.79, 0.82], [1, 0]);
    fx.shape(creaseStar, {
      name: 'contact', at: entry * 1.5, dur: (0.8 - entry) * 1.5,
      pos: u => [0, 1.76 + lean - 0.16 * wings * u, glassZ + 0.05], facing: 'upright', rot: 0.13,
      size: [u => 0.42 * k * gleam(u), u => 0.92 * k * gleam(u)], color: 'primary', color2: 'core', glow: 0.95,
    });
    const count = Math.max(1, Math.round(glints * k));
    const phase = fx.rand.range(0, Math.PI);
    for (let i = 0; i < count; i++) {
      const a = phase + (i + fx.rand.range(-0.19, 0.19)) * Math.PI * 2 / count;
      const r = fx.rand.range(0.24, 0.42) * k;
      const at = 0.29 + i / count * 0.68;
      fx.shape(creaseStar, {
        name: 'glints', at, dur: 0.34,
        pos: u => {
          const scale = 0.87 * open((at + u * 0.34) / 1.5);
          return [radius * Math.cos(a) * scale, 1.76 + height * Math.sin(a) * scale, glassZ + 0.025];
        },
        facing: 'camera', size: u => r * Math.sin(Math.PI * u) ** 2, rot: a * 0.35,
        color: 'accent', color2: 'core', glow: 0.85,
      });
    }
    fx.sound('sparkle', { at: entry * 1.5, volume: 0.48, pitch: 1.24 });
    fx.sound('whoosh', { at: entry * 1.5 + 0.12, volume: 0.26, pitch: 1.15 });
  },
});
