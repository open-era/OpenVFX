import { defineEffect, keys, materialPaint, TAU, type Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { coalBank } from '../../shapes/hearth-coals.ts';

function bank(motion: number) {
  return function build(fx: Fx) {
    const { width, depth, chunk, cracks, beats, flare, sparks, draft } = fx.p as Record<
      'width' | 'depth' | 'chunk' | 'cracks' | 'beats' | 'flare' | 'sparks' | 'draft', number>;
    const k = Math.sqrt(fx.intensity);
    const w = width * k;
    const h = depth * k;
    const grain = fx.rand.next() * 17;
    const cycles = motion < 1 ? 1 : Math.round(beats);
    const heat = (u: number) => {
      const phase = TAU * (u * cycles - 0.28);
      const pulse = (0.5 + 0.5 * Math.cos(phase + 0.38 * Math.sin(phase))) ** 1.6;
      return 0.09 + flare * ((1 - motion) * 0.38 + motion * pulse);
    };
    const close = { size: keys([0, 1], [0.26, 0.87], [0.78, 0], [1, 0]) };
    const p = { heat, front: (u: number) => heat(u - 0.13 / cycles), grain, fissures: cracks, course: chunk };
    fx.shape(glow, {
      name: 'radiance', size: fx.look.solid > 0 ? [0.83 * w, 0.7 * h] :
        [(u) => w * (0.86 + 0.34 * heat(u)), (u) => h * (1.1 + 0.95 * heat(u))],
      color: 'secondary', alpha: u => 0.23 + 0.57 * heat(u), glow: 0.68,
      close: { size: keys([0, 1], [0.4, 0], [1, 0]) },
    });
    fx.shape(coalBank, {
      name: 'charcoal', size: [w, h], color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...p, hot: 0 }, glow: 0, close,
    });
    fx.shape(coalBank, {
      name: 'fissures', size: [w, h], color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...p, hot: 1 }, glow: 0.38, close,
    });
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.49;
      const lag = 0.045 * Math.abs(x) + fx.rand.next() * 0.016;
      fx.shape(glow, {
        name: 'hotSpots', pos: [x * w, (0.14 + fx.rand.next() * 0.24) * h],
        size: [u => w * (0.12 + 0.23 * heat(u - lag)), u => h * (0.23 + 0.51 * heat(u - lag))],
        color: i === 1 ? 'core' : 'accent', alpha: u => 0.08 + 0.54 * heat(u - lag), glow: 0.82,
        close: { size: keys([0, 1], [0.29, 0], [1, 0]) },
      });
    }
    fx.sprites({
      name: 'cinders', sprite: 'spark', sheet: 'ember', rate: sparks * fx.intensity, life: [0.54, 1],
      from: { shape: 'line', from: [-0.69 * w, 0.36 * h], to: [0.69 * w, 0.36 * h] },
      gravity: -draft * k * motion, dir: Math.PI / 2, spread: 0.92, speed: [0.14 * k, 0.55 * k], drag: 0.65,
      size: [0.048 * k, 0.1 * k], aspect: [1, 1.85], color: materialPaint('embers'),
      sizeOver: keys([0, 0.16], [0.14, 1], [0.48, 0.8], [1, 0]), glow: 0.75,
      close: { size: keys([0, 1], [0.34, 0], [1, 0]) },
    });
    fx.sound('rain', { loop: true, volume: 0.13, pitch: 0.68 });
  };
}

export default defineEffect({
  id: 'fire.hearth-coals', title: 'Hearth coals', category: 'fire',
  use: 'Place at the centre of a bank of coals to make the cracks flare and cool in time with a bellows.',
  find: {
    en: ['hearth coals flaring rhythmically', 'pulsing charcoal bed', 'glowing fireplace embers', 'bellows stoking coals', 'smouldering forge'],
    zh: ['炉膛炭火有节奏地明灭', '壁炉余烬', '炭火忽明忽暗', '风箱吹旺炉火', '火星升腾'],
  },
  events: ['fire.burn'], timing: 'loop', duration: 4, release: 0.65,
  kind: 'glow', objects: ['charcoal'], elemental: true, extent: 2.25, extentMax: 3.25, center: [0, 0.42],
  params: {
    width: { default: 1.85, min: 1.15, max: 2.55, about: 'Half-width of the bank of coals.' },
    depth: { default: 0.78, min: 0.55, max: 1.12, about: 'Half-height of the stacked charcoal.' },
    chunk: { default: 1, min: 0.7, max: 1.38, about: 'Width of each lump relative to the pile.' },
    cracks: { default: 0.12, min: 0.065, max: 0.19, about: 'Width of the glowing splits between facets.' },
    beats: { default: 2, min: 1, max: 5, about: 'Number of bellows strokes per four seconds, rounded to whole beats.' },
    flare: { default: 0.94, min: 0.42, max: 1.12, about: 'Peak heat reached on each stroke.' },
    sparks: { default: 17, min: 5, max: 36, about: 'Number of loose cinders shed per second.' },
    draft: { default: 3.2, min: 1.3, max: 4.7, about: 'Buoyancy carrying sparks up from the bed.' },
  },
  variants: {
    banked: { about: 'A narrow pile of cooling embers takes a single slow breath.', params: { beats: 1, sparks: 5, flare: 0.52, width: 1.32, cracks: 0.08 }, colors: ['#ec5724', '#892128', '#ffb84c'] },
    forge: { about: 'A broad forge sends up bright sparks with each quick pump of the bellows.', params: { beats: 4, width: 2.35, flare: 1.1, sparks: 33, draft: 4.4 }, colors: ['#ff9421', '#df320d', '#ffed93'] },
    forgeFlames: {
      about: 'Tall yellow flame tongues rise and sink above the coals with each steady pump of the bellows.',
      params: { beats: 3, width: 2, depth: 0.95, flare: 1.08, sparks: 12, draft: 4.3, cracks: 0.13 },
      colors: ['#ff9a1a', '#a82205', '#ffd45e'],
      glow: 1.1,
      parts: {
        hotSpots: {
          colors: { core: '#ff9e00', accent: '#ff3300' },
          size: 1.1, opacity: 1, glow: 1.35, brightness: 1.2, saturation: 1.9,
          stretch: [0.55, 2.2], offset: [0, 0.16],
        },
        charcoal: { brightness: 0.68 },
        fissures: { brightness: 0.9, opacity: 0.9 },
        cinders: { size: 0.8, opacity: 0.85, density: 0.8 },
      },
    },
    spiritFire: { about: 'Large blue coals with wide cold fissures burn in an enchanted hearth.', params: { depth: 1.05, chunk: 1.31, cracks: 0.18, draft: 1.6 }, colors: ['#33e2ef', '#4148bc', '#bcffdb'] },
    ashCrust: {
      about: 'Pale grey ash crusts the coals while embers flare through wide cracks and a few grey flakes drift up.',
      params: { width: 1.95, depth: 0.88, chunk: 1.18, cracks: 0.15, flare: 0.82, sparks: 8, draft: 2 },
      colors: ['#ece6da', '#a8a296', '#ff8a2c'],
      glow: 0.92,
      parts: {
        radiance: { colors: { secondary: '#c9541c' }, glow: 0.9 },
        charcoal: {
          colors: { primary: '#a8a296', secondary: '#ece6da', accent: '#ff8a2c' },
          brightness: 1.9, saturation: 0.22,
        },
        fissures: { colors: { primary: '#ff6414', secondary: '#a62a08', accent: '#ffcf66' }, opacity: 1, glow: 1.02 },
        hotSpots: { colors: { core: '#ffcf72', accent: '#ff6414' }, size: 0.9, glow: 0.95 },
        cinders: { colors: { core: '#fff0cf', accent: '#e6d8b8', primary: '#cfc8bc', secondary: '#9b9388' }, size: 0.85, opacity: 0.9, density: 0.8 },
      },
    },
  },
  build: bank(1), reduced: bank(0.32),
});
