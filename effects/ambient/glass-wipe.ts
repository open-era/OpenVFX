import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { glassFilm, wipeGlass, wipingCloth } from '../../shapes/glass-wipe.ts';

type Controls = 'radius' | 'height' | 'band' | 'bow' | 'grain' | 'dryness' | 'wipeTime';

function wipe(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const extent = p.radius * Math.sqrt(fx.intensity);
  const life = fx.duration;
  const span = p.wipeTime / life;
  const start = 0.12;
  const pass = keys([0, -0.22], [0.08, 0], [0.43, 1], [0.56, 2], [0.91, 3], [1, 3]);
  const pressure = keys([0, 0], [0.08, 1], [0.91, 1], [1, 0]);
  const opening = keys([0, 0.05], [0.085, 1], [0.81, 1], [0.97, 0], [1, 0]);
  const phase = (u: number) => Math.max(0, Math.min(1, (u - start) / span));
  const size = (u: number) => extent * opening(u);
  const salt = fx.rand.range(0.1, 0.95);
  const bow = p.bow * (0.8 + salt * 0.36);
  const reach = (u: number) => calm ? 3 : pass(phase(u));
  const x = (t: number) => -0.68 + 1.36 * Math.max(0, Math.min(1, t, 3 - t));
  const y = (t: number) => (0.235 - 0.47 * Math.min(1, Math.max(0, t - 1)) + bow * (1 - 2.16 * x(t) ** 2)) * p.height / 0.73;

  const frameX = 0.871;
  const frameY = p.height - 0.039;
  const frameBackZ = -0.12;
  const corners: readonly (readonly [number, number])[] = [
    [-frameX, -frameY],
    [frameX, -frameY],
    [frameX, frameY],
    [-frameX, frameY],
  ];

  // Rear casing and corner struts turn the hollow pane into a real 3D frame without touching its 2D view.
  for (let i = 0; i < 4; i++) {
    const a = corners[i]!;
    const b = corners[(i + 1) % 4]!;
    fx.ribbon({
      name: 'pane', dur: life, segments: 2,
      path: (s, u) => {
        const k = size(u);
        return [k * (a[0] + (b[0] - a[0]) * s), k * (a[1] + (b[1] - a[1]) * s), k * frameBackZ];
      },
      width: u => size(u) * 0.072,
      color: ['secondary', 'primary', 'secondary'],
      alpha: u => 0.72 * opening(u),
      glow: 0,
    });
    fx.ribbon({
      name: 'pane', dur: life, segments: 1,
      path: (s, u) => {
        const k = size(u);
        return [k * a[0], k * a[1], k * frameBackZ * (1 - s)];
      },
      width: u => size(u) * 0.068,
      color: 'secondary',
      alpha: u => 0.78 * opening(u),
      glow: 0,
    });
  }
  fx.shape(wipeGlass, {
    name: 'pane', dur: life, facing: 'upright', pos: [0, 0, 0], size,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { height: p.height, gleam: u => calm ? -0.24 : -0.48 + 0.92 * phase(u) },
  });
  fx.shape(glassFilm, {
    name: 'film', dur: life, facing: 'upright', pos: u => [0, 0, size(u) * 0.045], size,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      height: p.height, progress: reach, bow, grain: p.grain, dry: p.dryness, salt,
      band: u => p.band * (calm ? 0.12 + 0.88 * phase(u) : 1),
      retreat: u => 0.45 * Math.max(0, Math.min(1, (u - start - span + 0.015) / 0.13)) ** 2,
    },
  });
  // Two slightly offset upright layers give the folded wiping cloth visible depth at 45 degrees.
  for (const [layerZ, back] of [[0.105, true], [0.165, false]] as const) {
    fx.shape(wipingCloth, {
      name: 'cloth', dur: life, facing: 'upright',
      size: u => extent * p.band * (back ? 1.22 : 1.25) * pressure(phase(u)),
      pos: u => [
        extent * x(reach(u)) + (back ? extent * 0.025 : 0),
        extent * y(reach(u)) - (back ? extent * 0.015 : 0),
        size(u) * layerZ + extent * 0.07 * (1 - pressure(phase(u))),
      ],
      rot: u => calm ? 0.14 : -0.22 + 0.47 * Math.min(1, Math.max(0, reach(u) - 1)) - bow * x(reach(u)),
      color: back ? 'secondary' : 'accent', color2: 'secondary', color3: back ? 'primary' : 'core', glow: 0,
      p: { fold: u => 0.085 - 0.05 * x(reach(u)) },
    });
  }
  fx.sound('sweep', { at: life * start + p.wipeTime * 0.08, pitch: 1.2, volume: 0.28 });
  fx.sound('sweep', { at: life * start + p.wipeTime * 0.55, pitch: 0.92, volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.glass-wipe',
  title: 'Wiping fog off glass',
  category: 'ambient',
  use: 'Centre on a misted window or mirror to reveal the scene beneath two curved passes of a folded cloth.',
  find: {
    en: ['wiping fog off glass', 'wipe condensation from a window', 'clear a steamed up mirror', 'clean glass with a cloth', 'wipe away mist'],
    zh: ['擦掉玻璃上的雾气', '擦窗户', '抹布擦玻璃', '擦去镜子上的水汽', '清除冷凝水'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.6,
  extent: 2.12, extentMax: 2.86,
  kind: 'creep', objects: ['pane', 'cloth'],
  params: {
    radius: { default: 1.9, min: 1.25, max: 2.45, about: 'Half size of the pane and the path across it.' },
    height: { default: 0.73, min: 0.56, max: 0.91, about: 'Height of the glass relative to its width.' },
    band: { default: 0.315, min: 0.235, max: 0.39, about: 'Half width of the cloth and its clean swath.' },
    bow: { default: 0.095, min: -0.14, max: 0.18, about: 'Arch of the strokes, bending down for negative values.' },
    grain: { default: 6.5, min: 4, max: 17, about: 'Number of bead cells per half pane, from coarse to fine.' },
    dryness: { default: 0, min: 0, max: 1, about: 'Round wet beads at zero turn into dry powder at one.' },
    wipeTime: { default: 1.44, min: 0.98, max: 1.69, about: 'Seconds for both strokes and the turn between them.' },
  },
  variants: {
    dustyWindow: {
      about: 'A striped cloth sweeps a fine coat of dry ochre dust from a tall window.',
      colors: ['#d8b585', '#755237', '#f9deac', '#fff6d9'], params: { dryness: 1, height: 0.89, grain: 16, bow: -0.09, band: 0.36 },
    },
    bathroomMirror: {
      about: 'A slow narrow pass leaves big beads of steam around a small cool mirror.',
      colors: ['#addef0', '#497099', '#d9fcff', '#ffffff'], params: { radius: 1.48, height: 0.9, grain: 5, band: 0.25, wipeTime: 1.65 },
    },
    darkMirrorCloth: {
      about: 'A folded charcoal cloth slides across a silver mirror and back.',
      colors: ['#b7cfde', '#526278', '#373647', '#eefaff'],
      parts: { film: { opacity: 0.24 }, cloth: { brightness: 0.75, saturation: 0.12 } },
      params: { height: 0.79, band: 0.36, bow: 0.012, wipeTime: 1.68, grain: 16 },
    },
    windshield: {
      about: 'Two brisk wide arcs clear a low windshield without showing the cloth or frame.',
      parts: { pane: { off: true }, cloth: { off: true } }, params: { height: 0.58, bow: 0.17, band: 0.37, wipeTime: 1.04 },
    },
    polishSweeps: {
      about: 'A loose cloth makes quick arched polishing strokes across bright glass, clearing the fog in brisk rhythmic passes.',
      colors: ['#d2f0ff', '#6b93b3', '#ffeab4', '#ffffff'],
      parts: { cloth: { colors: ['#f7e8bf', '#ddc38d', '#fff9e8'] } },
      speed: 1.5,
      params: { wipeTime: 0.98, bow: 0.18, band: 0.3, grain: 8, height: 0.68, radius: 1.92 },
    },
  },
  build(fx) { wipe(fx, false); },
  reduced(fx) { wipe(fx, true); },
});
