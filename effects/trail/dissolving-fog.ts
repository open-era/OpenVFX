import { defineEffect, keys, fade, type Fx } from '../../core/index.ts';
import { fogLattice, fogVeil } from '../../shapes/dissolving-fog.ts';

type Params = 'length' | 'width' | 'curl' | 'drift' | 'count' | 'grid' | 'erosion';

function disperse(fx: Fx<Params>, calm: boolean) {
  const { length, width, curl, drift, count, grid, erosion } = fx.p;
  const travel = (calm ? 0.23 : 0.54) * drift;
  const tilt = fx.rand.range(-0.1, 0.1);
  const late = grid * 0.35;
  const flat = fx.look.solid > 0;
  const weight = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();

  if (grid > 0) {
    fx.shape(fogLattice, {
      name: 'dots', size: [length * 0.75, length * 0.35], dur: 1.16,
      color: 'accent', color2: 'primary', glow: 0.25,
      p: { rows: grid * 3, radius: (0.15 + grid * 0.2) * weight, melt: keys([0, 0], [0.18, 0], [1, 1]) },
    });
  }

  // The broad underside goes first. A narrow current near the crest slips ahead of it.
  for (let i = 0; i < 2; i++) {
    const crest = i === 1;
    const height = width * (crest ? 0.58 : 1);
    fx.shape(fogVeil, {
      name: crest ? 'wisps' : 'fog',
      at: late + i * 0.12, dur: 2.14 - late - i * 0.21,
      size: [length * (crest ? 0.83 : 1), height * weight],
      pos: u => [travel * (u * (crest ? 1.7 : 1.35) - 0.6), width * (crest ? 0.17 : -0.04)],
      rot: tilt,
      color: crest ? 'primary' : 'secondary', color2: crest ? 'accent' : 'primary', color3: 'core',
      glow: 0.05, alpha: u => (flat ? 1 : crest ? 0.56 : 0.85) * fade(0.12, 0.36)(u),
      p: {
        phase: phase + i * 0.72, curl: curl * (crest ? 1.25 : 1),
        sweep: u => travel * (u - 0.5) * 0.27,
        erosion: u => 1.28 * Math.pow(u, erosion),
      },
    });
  }
  fx.sprites({
    name: 'shreds', at: late + 0.16, sprite: 'puff', count: count * fx.intensity,
    from: { shape: 'box', w: 1.21 * length, h: width * 0.57 },
    emit: 0.54, life: [0.62, 1.1], dir: 0, spread: 0.46,
    speed: [travel * 0.6, travel * 1.35], gravity: -0.44, drag: 0.55,
    wobble: { amp: (calm ? 0.04 : 0.14) * curl, freq: 1.1 },
    rot: [-0.25, 0.25], aspect: [1.4, 2.7],
    size: [0.06 * width, 0.16 * width], sizeOver: keys([0, 0.15], [0.3, 1], [0.8, 0.64], [1, 0]),
    color: ['accent', 'primary', 'secondary'], alpha: flat ? 0.68 : 0.48, alphaOver: fade(0.25, 0.65),
  });
  fx.sound('whoosh', { volume: 0.2, pitch: 0.64 });
}

export default defineEffect({
  id: 'trail.dissolving-fog',
  title: 'Dissolving fog trail',
  category: 'trail',
  use: 'Place along the path of a vanished character to leave a curling trail of mist that drifts away.',
  find: {
    en: ['dissolving fog trail drifting', 'evaporating mist wake', 'vanishing vapor trail', 'windblown wisps'],
    zh: ['消散的雾气拖尾', '漂移薄雾', '雾迹消散'],
  },
  events: ['teleport.out'],
  timing: 'once',
  duration: 2.22,
  extent: 2.48,
  extentMax: 3.34,
  kind: 'fog',
  objects: [],
  params: {
    length: { default: 1.92, min: 1.32, max: 2.48, about: 'Half length of the wake.' },
    width: { default: 0.92, min: 0.45, max: 1.16, about: 'Depth of the rolling mist.' },
    curl: { default: 1, min: 0.12, max: 1.58, about: 'Bend of the strands and sway of the scraps.' },
    drift: { default: 1, min: 0.26, max: 1.6, about: 'Distance the fog travels as it clears.' },
    count: { default: 28, min: 10, max: 52, about: 'Number of small drifting cloud fragments.' },
    grid: { default: 0, min: 0, max: 1, about: 'Size and number of initial dot rows, 0 for no dots.' },
    erosion: { default: 3, min: 1.3, max: 4.2, about: 'Higher values keep the fog together longer before it breaks apart.' },
  },
  variants: {
    dotGrid: {
      about: 'A rectangular grid of dots dissolves into a billowing cloud of mist.',
      params: { grid: 1, width: 1.14, drift: 0.46, curl: 0.51, erosion: 3.7 },
      colors: ['#67b9eb', '#36568c', '#aefaea'],
    },
    seaBreeze: {
      about: 'A thin strand of sea spray quickly blows away in the wind.',
      params: { drift: 1.6, width: 0.5, curl: 1.42, length: 2.25, count: 15 },
      colors: ['#99e6de', '#4979a4', '#e1fffe'], speed: 1.36,
    },
    waterMist: {
      about: 'Blue-green water mist curls upward and dissolves into fine wisps.',
      params: { length: 1.7, width: 1.08, curl: 1.42, drift: 0.62, count: 38, erosion: 2.35 },
      colors: ['#97e3ee', '#4594b3', '#dbfffc'],
      speed: 0.94,
      parts: {
        fog: { rotation: 0.08, brightness: 0.78 },
        wisps: { rotation: 0.4, stretch: [0.9, 1.12], offset: [0.08, 0.12], brightness: 0.74 },
        shreds: { size: 0.82 },
      },
    },
    bog: {
      about: 'A slow bank of pale green swamp fog hangs over the path.',
      params: { width: 1.1, length: 1.52, drift: 0.34, count: 46, erosion: 4 },
      colors: ['#95ce79', '#407070', '#d8ed93'], speed: 0.75,
    },
    airflow: {
      about: 'Thin translucent airflow streaks trail behind a moving ball and fade away.',
      params: { length: 2.38, width: 0.48, curl: 0.26, drift: 1.56, count: 10, erosion: 1.95 },
      colors: ['#8ecaf2', '#3e73a6', '#e6f6ff'],
      speed: 1.65, intensity: 0.92,
      parts: {
        fog: { stretch: [1.15, 0.44], offset: [0, -0.18] },
        wisps: { stretch: [1.2, 0.48], offset: [0, 0.14] },
        shreds: { off: true },
      },
    },
    intakeVapor: {
      about: 'Faint pale vapor curls smoothly inward like intake mist drawn into a cylinder.',
      params: { length: 1.48, width: 0.58, curl: 1.56, drift: 1.22, count: 10, erosion: 2.1 },
      colors: ['#b8d1e0', '#567082', '#e2f1fa'],
      speed: 1.18, scale: 0.88, intensity: 0.54,
      parts: {
        fog: { rotation: 0.55, brightness: 0.58 },
        wisps: { rotation: 0.62, brightness: 0.72, delay: 0.08 },
        shreds: { off: true },
      },
    },
    odorWisp: {
      about: 'A faint yellow-green wisp of odor curls away on the breeze.',
      params: { length: 1.86, width: 0.5, curl: 1.52, drift: 1.58, erosion: 2.7 },
      colors: ['#b8c872', '#829055', '#e1e9a3'],
      intensity: 0.56, speed: 0.94, scale: 1.35,
      parts: {
        fog: { off: true },
        wisps: { rotation: 0.18, brightness: 0.78 },
        shreds: { off: true },
      },
    },
    footwork: {
      about: 'A brisk curling ribbon of court dust trails behind quick shuffling footwork.',
      params: { length: 1.72, width: 0.64, curl: 1.58, drift: 1.05, count: 48, erosion: 2.35 },
      colors: ['#f7ead2', '#c99352', '#ffffff'],
      speed: 1.6, stretch: [1.05, 0.58],
      parts: { shreds: { size: 1.15, brightness: 1.2 } },
    },
    carpetMist: {
      about: 'A wide low band of warm gold and crimson mist trails through the air and dissolves like a vanished flying carpet.',
      params: { length: 2.34, width: 0.8, curl: 1.32, drift: 1.46, count: 44, grid: 0.86, erosion: 2.55 },
      colors: ['#f0b446', '#8c2f63', '#ffe08a'],
      speed: 1.15, intensity: 0.9,
      parts: {
        fog: { stretch: [1.06, 0.74], offset: [0, -0.08], rotation: -0.06 },
        wisps: { stretch: [1.1, 0.58], offset: [0.05, 0.14], rotation: 0.18 },
        shreds: { size: 1.12, brightness: 1.15 },
      },
    },
    gallopMist: {
      about: 'A long pale wake of dust-fine mist streams behind a galloping horse and thins out along the track.',
      params: { length: 2.46, width: 0.86, curl: 0.62, drift: 1.54, count: 44, erosion: 2.6 },
      colors: ['#f1f4f7', '#9ea9b5', '#fffdf8'],
      speed: 1.24, stretch: [1.1, 0.9], intensity: 1.04,
      parts: {
        fog: { offset: [0.02, -0.06], rotation: -0.03, brightness: 1.0 },
        wisps: { stretch: [1.08, 0.72], offset: [0.05, 0.14], rotation: 0.1, brightness: 1.04 },
        shreds: { size: 1.15, brightness: 1.12 },
      },
    },
  },
  build(fx) { disperse(fx, false); },
  reduced(fx) { disperse(fx, true); },
});
