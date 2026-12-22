import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { spotBeam, spotShade } from '../../shapes/ambient-beam.ts';

/** One slide of the beam across the room and back. 6 s is a whole number of drawings in the stepped themes. */
const PERIOD = 6;
// Seconds the ending takes after stop().
const RELEASE = 0.7;
// Where the beam starts, and the middle of the floor it slides across.
const SOURCE_X = -3;
const FLOOR_X = 1;
// The middle of the square the effect is framed on.
const CENTER_Y = 2.6;

export default defineEffect({
  id: 'ambient.baroque',
  title: 'Spotlight beam',
  category: 'ambient',
  use: 'One warm beam slides slowly across a black room and picks a figure or an object out of the dark: a painting come alive, a stage, a crypt, a vault. Play it where the beam lands and stop it when the scene changes.',
  find: {
    en: ['spotlight', 'beam', 'chiaroscuro', 'tenebrism', 'baroque', 'single beam', 'light shaft', 'dark room', 'dust in light', 'stage light', 'searchlight'],
    zh: ['聚光灯', '光束', '明暗对照', '巴洛克', '一束光', '暗室', '舞台灯', '灰尘光柱'],
  },
  events: ['objective', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.5,
  extent: 5.2,
  // The beam slides 4 units either way with a width of 2.2: the pool at 5 + 2.6, with the source at 8 high.
  extentMax: 9.6,
  center: [0.4, CENTER_Y],
  params: {
    beamWidth: { default: 1.1, min: 0.4, max: 2.2, about: 'Half the width of the beam where it lands, in units: a narrow shaft or a broad wash.' },
    height: { default: 5, min: 3.5, max: 8, about: 'How high above the floor the lamp hangs, in units: a high lamp throws a long, steep beam.' },
    sweep: { default: 2, min: 0, max: 4, about: 'How far the beam slides across the floor to either side, in units; 0 holds it still.' },
    edge: { default: 0.5, min: 0, max: 1, about: 'How soft the sides of the beam are: 0 is a knife edge, 1 a long soft falloff.' },
    shade: { default: 0.7, min: 0, max: 1, about: 'How black the rest of the room goes outside the beam; 0 for no darkness.' },
    dust: { default: 24, min: 0, max: 60, about: 'How many specks of dust hang in the beam; 0 for none.' },
    dustSize: { default: 1, min: 0.5, max: 2, about: 'Size of the dust specks.' },
    pool: { default: 1, min: 0.5, max: 1.8, about: 'Size of the pool of light where the beam lands, as a share of the usual size.' },
  },
  variants: {
    candle: {
      about: 'A candle-warm, wide, soft beam with lots of dust: a cellar or a chapel.',
      colors: { primary: '#ffb347', secondary: '#c2561d', accent: '#ffd98a', core: '#fff0c8' },
      params: { beamWidth: 1.8, edge: 0.9, dust: 48, shade: 0.5 },
    },
    moonbeam: {
      about: 'A thin cold shaft through a high window, barely sliding.',
      colors: { primary: '#a8c8ff', secondary: '#4a66b0', accent: '#dcebff', core: '#ffffff' },
      params: { beamWidth: 0.55, height: 7, sweep: 0.6, edge: 0.3, dust: 14 }, speed: 0.6,
    },
    searchlight: {
      about: 'A hard, fast knife of white light sweeping the whole floor, with no dust.',
      colors: { primary: '#3aa6ff', secondary: '#1c4f9a', accent: '#9ad8ff', core: '#ffffff' },
      params: { beamWidth: 0.7, sweep: 4, edge: 0.05, dust: 0, shade: 0.9, pool: 0.7 }, speed: 2,
    },
    stage: {
      about: 'A theatre spot: a wide hard-edged beam with a big pool, in rose-gold.',
      colors: { primary: '#ff6fa8', secondary: '#9a1f66', accent: '#ffd36a', core: '#fff4e6' },
      params: { beamWidth: 1.6, edge: 0.15, sweep: 1.2, pool: 1.1, dust: 8, shade: 0.8 },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const w = fx.p.beamWidth;
    const H = fx.p.height;
    const sweep = fx.p.sweep;
    const soft = fx.look.edge > 0.2;
    const shade = fx.p.shade;
    const hit = (u: number): number => FLOOR_X + sweep * Math.sin(TAU * u);
    // The beam as it is at layer time u: from the lamp to the floor.
    const reachAt = (u: number): number => 0.93 * Math.hypot(hit(u) - SOURCE_X, H);
    const aim = (u: number): number => Math.atan2(-H, hit(u) - SOURCE_X);
    const gone = (e: number): number => 1 - ease.smooth(Math.min(1, e / 0.6));
    const close = { alpha: gone, p: { open: gone } };

    // The darkness round the beam, with the beam and its pool cut out. Soft themes only: a flat theme cannot draw
    // see-through paint, so there the beam stands against the scene. Its quad is the effect's own square.
    if (soft && shade > 0) {
      const half = 5.2;
      const cx = 0.4;
      const cy = CENTER_Y;
      fx.shape(spotShade, {
        name: 'shade', pos: [cx, cy, -0.78 * w], facing: 'upright', size: half, color: 'secondary', glow: 0,
        p: {
          sx: (SOURCE_X - cx) / half, sy: (H - cy) / half, ang: aim, len: (u) => reachAt(u) / half, w0: 0.012, w1: (1.15 * w) / half,
          prx: (1.9 * w * fx.p.pool) / half, pry: (0.55 * w * fx.p.pool) / half, dark: (fx.look.backdrop === 'light' ? 0.62 : 0.3) * shade,
        },
        close: { alpha: gone },
      });
    }

    // The beam itself, fanned from the lamp apex into a 3D cone sliding across the room.
    const beamSlices = [
      { frac: -0.64, wf: 0.77, a: 0.09 },
      { frac: -0.36, wf: 0.93, a: 0.14 },
      { frac: 0, wf: 1, a: 0.56 },
      { frac: 0.36, wf: 0.93, a: 0.14 },
      { frac: 0.64, wf: 0.77, a: 0.09 },
    ] as const;
    for (const sl of beamSlices) {
      const zEnd = sl.frac * w;
      const fy = zEnd / H;
      const tilt = Math.hypot(1, fy);
      fx.shape(spotBeam, {
        name: 'beam',
        pos: (u) => [SOURCE_X + (hit(u) - SOURCE_X) * 0.465, H - H * 0.465, zEnd * 0.465],
        facing: sl.frac === 0 ? 'upright' : [0, fy, 1],
        rot: (u) => Math.atan2(-H * tilt, hit(u) - SOURCE_X),
        size: [(u) => (0.93 * Math.hypot(hit(u) - SOURCE_X, H * tilt)) / 1.8, (w * sl.wf) / 0.9],
        color: 'primary', color2: 'core', color3: 'accent', glow: 0.8, alpha: soft ? sl.a : 1,
        p: { root: 0.05 * 1.0, edge: fx.p.edge, open: 1, fade: 0.5 }, close,
      });
    }

    // The lamp: a bright point where the beam starts.
    const away = { size: gone };
    if (soft) {
      fx.shape(glow, { name: 'lamp', pos: [SOURCE_X, H, 0], size: 0.9, color: 'accent', color2: 'core', glow: 1, alpha: 0.9, p: { power: 1.5 }, close: away });
    } else {
      fx.shape(disc, { name: 'lamp', pos: [SOURCE_X, H, 0], size: 0.45, color: 'accent', color2: 'core', glow: 0, p: { radius: 0.85, bloom: 0 }, close: away });
    }

    // The pool of light where it lands, an oval on the floor that slides with the beam.
    const poolSize: [number, number] = [1.9 * w * fx.p.pool, 0.55 * w * fx.p.pool];
    if (soft) {
      fx.shape(glow, {
        name: 'pool', pos: (u) => [hit(u), 0.05, 0], facing: 'floor', size: poolSize, color: 'secondary', color2: 'accent', glow: 1, alpha: 0.85, p: { power: 1.1 }, close: away,
      });
    } else {
      fx.shape(disc, {
        name: 'pool', pos: (u) => [hit(u), 0.05, 0], facing: 'floor', size: poolSize, color: 'secondary', color2: 'accent', glow: 0, p: { radius: 0.9, bloom: 0 }, close: away,
      });
    }

    // Dust turning slowly in the beam.
    if (fx.p.dust >= 1) {
      fx.sprites({
        name: 'dust', sprite: 'mote', rate: fx.p.dust * 0.8 * n, life: [2, 3],
        from: { shape: 'line', from: [SOURCE_X + (FLOOR_X - SOURCE_X) * 0.35, H * 0.65], to: [FLOOR_X, 0.3] },
        depthOffset: (pt) => {
          const along = Math.max(0.15, Math.min(1, 1 - pt.y / H));
          const spread = (((pt.i * 0.61803398875) % 1) * 2 - 1);
          return spread * along * w * 0.68;
        },
        dir: 0, spread: TAU, speed: [0.1, 0.45], drag: 0.6, gravity: 0.08,
        size: [0.06 * fx.p.dustSize, 0.12 * fx.p.dustSize], sizeOver: keys([0, 0], [0.2, 1], [0.8, 0.9], [1, 0]),
        alphaOver: soft ? fade(0.2, 0.3) : undefined, wobble: { amp: 0.12, freq: 0.7 },
        color: ['core', 'accent', 'primary', 'secondary'], glow: 1, close: { size: (e) => 1 - ease.in(Math.min(1, e * 2)) },
      });
    }

    fx.light({ name: 'light', pos: [FLOOR_X, 0.5], color: 'primary', radius: 3 * w + 2, intensity: (u) => 1.1 + 0.1 * Math.sin(TAU * u) });
    fx.sound('sweep', { volume: 0.25 });
  },
});
