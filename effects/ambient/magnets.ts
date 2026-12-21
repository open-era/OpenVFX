import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ferroCrown, ferroDish, ferroField, ferroMagnet } from '../../shapes/ambient-ferrofluid.ts';

type Param = 'spikes' | 'pull' | 'pool' | 'reach' | 'height' | 'sharp' | 'gloss' | 'field' | 'filings' | 'slide';

/** Where the fluid's surface sits in the crown shape's own coordinates; the layers are placed so it lies on the effect's origin. */
const SURFACE = -0.4;
/** Share of the dish's half-width, in the shape's own coordinates, the magnet's bar spans, and its thickness. */
const BAR = { half: 0.55, thick: 0.2 };

/**
 * A dish of ferrofluid with a magnet under it. The game sets two live numbers while it plays: `pull` (0..1) is how near
 * the magnet is, which lifts the spikes and sharpens their tips, and `shift` (-1..1) is where it is across the dish,
 * which the crown follows. Without them the play reads the parameters `pull` and `slide`. `calm` is the reduced-motion
 * version: the same crown, standing still, with no drifting flux lines and no rising specks.
 */
function ferro(fx: Fx<Param>, calm: boolean): void {
  const Q = 1.6 * fx.p.reach;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  // The magnet's nearness and its place across the dish, read fresh every frame.
  const pull = (): number => Math.min(1, Math.max(0, fx.input('pull', fx.p.pull)));
  const shift = (): number => Math.min(1, Math.max(-1, fx.input('shift', fx.p.slide)));
  const depth = fx.p.pool / Q;
  // Everything is laid on the origin: the crown's surface is the middle of the dish's top.
  const top: [number, number] = [0, -SURFACE * Q];
  const bottom = -(0.9 * 0.28 * Q + fx.p.pool);
  const barY = bottom - 0.08 * Q - BAR.thick * 0.7 * Q;
  // Standing parts shrink shut over the release, so flat themes leave nothing half-faded behind; the spikes sink first.
  const shut = { size: keys([0, 1], [0.6, 1], [1, 0]) };

  // The flux lines drift outward round the magnet, lying on the magnet's plane in 3D.
  if (fx.p.field >= 1) {
    fx.shape(ferroField, {
      name: 'field', pos: () => [shift() * 0.56 * Q, barY + 0.1 * Q, 0], facing: 'floor', size: [0.8 * Q, 0.5 * Q], color: 'accent', color2: 'secondary', alpha: soft ? 0.8 : 1, glow: 0.6,
      close: { size: keys([0, 1], [0.5, 0]) },
      p: { lines: Math.round(fx.p.field), amp: () => 0.35 + 0.65 * pull(), width: 0.012, high: 1, drift: calm ? 0 : 1 },
    });
  }
  // Rear depth slices give the bar magnet real 3D thickness while staying hidden behind the front bar in 2D.
  for (const dz of [-0.22, -0.15, -0.075] as const) {
    fx.shape(ferroMagnet, {
      name: 'magnet', pos: () => [shift() * 0.56 * Q, barY, dz * Q], facing: 'upright', size: [BAR.half * Q, BAR.thick * Q],
      color: 'primary', color2: 'accent', color3: 'core', glow: 0, close: shut, p: { radius: 0.18, gap: 0.03 },
    });
  }
  // The magnet itself, slid in under the dish.
  fx.shape(ferroMagnet, {
    name: 'magnet', pos: () => [shift() * 0.56 * Q, barY, 0], facing: 'upright', size: [BAR.half * Q, BAR.thick * Q], color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.15, close: shut, p: { radius: 0.18, gap: 0.03 },
  });
  // Slight rear dish wall depth in 3D without altering the front dish or the glowing ferrofluid pool colour.
  fx.shape(ferroDish, {
    name: 'dish', pos: [0, top[1], -0.14 * Q], facing: 'upright', size: Q, color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0, close: shut,
    p: { depth, flatten: 0.28, centre: SURFACE },
  });
  fx.shape(ferroDish, {
    name: 'dish', pos: [0, top[1], -0.04 * Q], facing: 'upright', size: Q, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.1, close: shut,
    p: { depth, flatten: 0.28, centre: SURFACE },
  });
  fx.shape(ferroCrown, {
    name: 'crown', pos: [0, top[1], 0.03 * Q], facing: 'upright', size: Q, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.35,
    close: { size: shut.size, p: { rise: keys([0, 1], [0.5, 0]) } },
    p: {
      spikes: fx.p.spikes, rise: () => pull() ** 0.8, sharp: fx.p.sharp, gloss: fx.p.gloss, shift, tall: 0.95 * fx.p.height,
      wide: 0.56, flatten: 0.28, centre: SURFACE, shimmer: calm ? 0 : 1,
    },
  });

  // Specks of iron lifted off the fluid by the field, drifting up through space.
  if (fx.p.filings >= 1 && !calm) {
    fx.sprites({
      name: 'filings', sprite: 'mote', rate: fx.p.filings * fx.intensity, life: [0.5, 1], from: { shape: 'line', from: [-0.5 * Q, 0], to: [0.5 * Q, 0] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * Q * (0.25 + 0.75 * p.u),
      dir: Math.PI / 2, spread: 0.7, speed: [0.3, 1], drag: 1.2, size: soft ? [0.04, 0.08] : [0.03, 0.055], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.2, 1], [1, 0]), color: ['core', 'primary', 'accent'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  fx.light({ name: 'crown', color: 'primary', radius: 2.2 * Q * k, intensity: () => 0.3 + 0.8 * pull(), pos: [0, 0.4 * Q] });
  fx.sound('charge', { loop: true, volume: 0.3, pitch: 0.7 });
}

export default defineEffect({
  id: 'ambient.magnets',
  title: 'Ferrofluid crown',
  category: 'ambient',
  use: 'A magnet works on a dish of ferrofluid: black fluid rises into a crown of glossy spikes that stand taller and sharper as the magnet nears. Play it where the dish sits, and set `pull` (0 to 1) and `shift` (-1 to 1) while it runs.',
  find: {
    en: ['ferrofluid', 'magnet', 'magnetic', 'attraction', 'spikes', 'black liquid', 'magnetic field', 'pull', 'iron'],
    zh: ['磁流体', '磁铁', '磁场', '吸引', '尖刺', '黑色液体'],
  },
  events: ['absorb', 'charge.gather'],
  timing: 'reactive',
  duration: 2,
  attack: 0.5,
  release: 0.8,
  extent: 1.95,
  center: [0, 0.3],
  extentMax: 4.3,
  params: {
    spikes: { default: 14, min: 6, max: 30, about: 'How many spikes stand in the crown, in two rows: few is a few fat horns, many is a fine comb.' },
    pull: { default: 0.7, min: 0.15, max: 1, about: 'How near the magnet is, when the game does not set it live: the spikes stand taller and their tips sharper as it grows.' },
    pool: { default: 0.25, min: 0.08, max: 0.5, about: 'How deep the dish is, in units: the wall of the dish and the distance down to the magnet.' },
    reach: { default: 1, min: 0.6, max: 2, about: 'Size of the dish and its crown; 1 is a dish about three units across.' },
    height: { default: 1, min: 0.6, max: 1.3, about: 'How tall the spikes may stand at full pull, as a share of the usual height.' },
    sharp: { default: 1.6, min: 0.9, max: 3.2, about: 'How fine the spike tips are: low is blunt cones, high is needles.' },
    gloss: { default: 1, min: 0.3, max: 1.5, about: 'How wet and shiny the fluid looks: the streaks of light down each spike, its bright tips and its reflections.' },
    field: { default: 5, min: 0, max: 9, about: 'Flux lines drifting out round the magnet; 0 for none.' },
    filings: { default: 8, min: 0, max: 20, about: 'Specks of iron lifted off the surface each second; 0 for none.' },
    slide: { default: 0, min: -1, max: 1, about: 'Where the magnet is across the dish, when the game does not set it live: -1 far left, 0 centred, 1 far right. The tallest spikes stand over it.' },
  },
  variants: {
    mercury: {
      about: 'Liquid silver: pale, mirror-bright spikes with very fine needle tips and a cool flux field.',
      colors: { primary: '#dfe8f2', secondary: '#7b8794', accent: '#9fd0ff', core: '#ffffff' }, params: { sharp: 3, gloss: 1.5, spikes: 22 },
    },
    rust: {
      about: 'Rust-red oxide fluid: broad, blunt, slow horns with few specks, as if the magnet had only just woken it.',
      colors: { primary: '#d9602f', secondary: '#6b1d0e', accent: '#ffb259', core: '#ffe2b0' }, params: { spikes: 8, sharp: 1, pull: 0.45, filings: 2 }, speed: 0.7,
    },
    spiny: {
      about: 'A tight, bristling crown of many needles with the field lines pulled in close, for a strong magnet right under the dish.',
      params: { spikes: 30, sharp: 3.2, pull: 1, height: 1.2, field: 8, filings: 14 },
    },
    mini: {
      about: 'A small dish and a few little spikes, for a desk toy or a corner of a lab bench.',
      params: { reach: 0.65, spikes: 8, pool: 0.12, field: 3, filings: 3 }, volume: 0.6,
    },
    toxic: {
      about: 'A green slime that has gone wrong in the dish, with oily gloss and a sickly field.',
      colors: { primary: '#8dff3a', secondary: '#1e5a14', accent: '#d8ff5a', core: '#f4ffd0' }, params: { gloss: 1.4, filings: 14 },
    },
  },
  source: 'magnets/crown-under-a-magnet',
  build(fx) {
    ferro(fx, false);
  },
  reduced(fx) {
    ferro(fx, true);
  },
});
