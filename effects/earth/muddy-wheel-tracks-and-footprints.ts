import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mudClod, mudPrints, mudPuddles, mudRuts } from '../../shapes/muddy-track-prints.ts';

type Params = 'length' | 'gauge' | 'rutWidth' | 'tread' | 'prints' | 'foot' | 'wet' | 'clods' | 'spray';

/** The whole play, in seconds. */
const D = 2.8;
/** The rolling front starts and crosses the stretch in these seconds. */
const ROLL_START = 0.16;
const ROLL_DUR = 1.15;
/** The walker stamps the first boot print then strides on every STAMP_STEP seconds. */
const STAMP_START = 0.52;
const STAMP_STEP = 0.2;
/** Share of the play the finished marks hold before they thin away. */
const LEAVE = 0.86;

/**
 * A muddy lane after wheels rolled through and boots crossed it: two wet wheel ruts press in behind a rolling
 * tread, muddy water pools in their troughs, a line of boot prints sinks into the mud strip between them, and clods
 * and drops of muck are thrown up by the tires and boots.
 */
export default defineEffect({
  id: 'earth.muddy-wheel-tracks-and-footprints',
  title: 'Muddy wheel tracks and footprints',
  category: 'earth',
  kind: 'trace',
  objects: [],
  use: 'Place at the middle of a stretch of muddy ground, with the lane running along +x: two wheel ruts roll in and a trail of boot prints presses into the mud beside them.',
  find: {
    en: ['muddy wheel tracks and footprints', 'muddy tyre tracks and boot prints', 'wheel ruts and footprints in mud', 'mud track prints', 'tracks in wet mud', 'clay ruts and footprints', 'muddy road tracks'],
    zh: ['泥泞车轮印和脚印', '泥地车辙脚印', '泥巴轮胎印脚印', '湿泥车辙和脚印', '泥地车轮轨迹与足迹', '泥路轮印脚印'],
  },
  events: ['dash', 'footstep'],
  timing: 'once',
  duration: D,
  extent: 3.3,
  extentMax: 4.0,
  elemental: true,
  params: {
    length: { default: 4.8, min: 3.6, max: 5.4, about: 'Length of the muddy lane in game units.' },
    gauge: { default: 0.76, min: 0.66, max: 0.88, about: 'Half the distance between the two wheel ruts.' },
    rutWidth: { default: 0.21, min: 0.14, max: 0.25, about: 'Half-width of each pressed wheel rut.' },
    tread: { default: 9, min: 5, max: 14, about: 'Chevron tread bars pressed along each rut. Rounded to a whole number.' },
    prints: { default: 5, min: 4, max: 7, about: 'Boot prints stamped between the ruts. Rounded to a whole number.' },
    foot: { default: 0.84, min: 0.6, max: 0.98, about: 'Length of each boot print in game units.' },
    wet: { default: 0.65, min: 0.15, max: 1, about: 'How much muddy water pools inside the ruts.' },
    clods: { default: 10, min: 2, max: 16, about: 'Clods of mud thrown up by the wheels and boots.' },
    spray: { default: 30, min: 8, max: 44, about: 'Fine drops of mud splashed up from the tires and boots.' },
  },
  variants: {
    wetTrack: {
      about: 'A rain-soaked lane of deep glossy ruts with wide standing puddles and only a few clods.',
      colors: ['#8a6138', '#3b2919', '#c9a06a', '#e8f4ff'],
      params: { wet: 1, gauge: 0.7, rutWidth: 0.23, tread: 12, foot: 0.74, prints: 5, clods: 4, spray: 20 },
    },
    tractor: {
      about: 'A heavy tractor leaves wide, coarse ruts and big tumbling clods while a few boots hurry past.',
      colors: ['#9b7a4f', '#4a3320', '#d4b07a', '#f7ecd2'],
      params: { gauge: 0.86, rutWidth: 0.25, tread: 5, length: 5.4, prints: 4, foot: 0.96, clods: 16, spray: 32 },
    },
    lightSteps: {
      about: 'Fine narrow ruts and small delicate footprints in paler, drier clay with almost no puddles.',
      colors: ['#b08a5e', '#6e4f30', '#e2c196', '#fff1d6'],
      params: { gauge: 0.66, rutWidth: 0.14, tread: 14, prints: 7, foot: 0.6, wet: 0.15, clods: 3, spray: 10 },
      speed: 1.1,
    },
    heavyMud: {
      about: 'Churned deep mud: thick ruts, big boots and a shower of flying muck.',
      colors: ['#7d5a3a', '#2f2015', '#b98f5e', '#f2dcb6'],
      glow: 0.3,
      params: { wet: 0.9, gauge: 0.8, rutWidth: 0.24, tread: 8, prints: 5, foot: 0.92, clods: 14, spray: 40 },
      parts: { puddles: { brightness: 0.88 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});

function make(fx: Fx<Params>, calm: boolean): void {
  const { length, gauge, rutWidth, tread, prints, foot, wet, clods, spray } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const half = length / 2;
  const span = gauge + 1.02 * rutWidth + 0.4;
  const seed = fx.rand.range(1.5, 17.5);
  const outerEst = rutWidth * 1.1 + (0.055 + 0.42 * rutWidth) * 1.28;
  const lateral = Math.max(0.025, Math.min(0.17, gauge - outerEst - 0.07 * foot));
  const usable = Math.max(0.4, 2 * half - 0.7 - 0.82 * foot);
  const nFit = Math.max(2, Math.floor(usable / (0.8 * foot)) + 1);
  const n = Math.max(2, Math.min(Math.round(prints), nFit));
  const gap = n > 1 ? usable / (n - 1) : 0;
  const head = (t: number): number => Math.min(1.08, Math.max(-0.06, (t - ROLL_START) / ROLL_DUR));
  const leave = fall(LEAVE, ease.smooth);
  const ground = { space: 'ground' as const, dur: D, size: [half + 0.25, span] as const, glow: 0.04, alpha: leave };

  // The two wheel ruts and their raised mud shoulders, rolled in from left to right.
  fx.shape(mudRuts, {
    ...ground, name: 'ruts', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { half, span, gauge, rutWidth, tread: Math.round(tread), head: (u: number) => head(u * D), seed },
  });

  // Muddy water pooling in the troughs once the wheel has passed, with glints and ripples.
  fx.shape(mudPuddles, {
    ...ground, name: 'puddles', color: 'accent', color2: 'primary', color3: 'core',
    p: { half, span, gauge, rutWidth, head: (u: number) => head(u * D - 0.18), seed, wet },
  });

  // The boots striding between the ruts, each print stamped in one after the other.
  fx.shape(mudPrints, {
    ...ground, name: 'prints', color: 'secondary', color2: 'accent', color3: 'core',
    p: { half, span, foot, count: n, gap, lateral, stamp0: STAMP_START, step: STAMP_STEP, seed: seed + 3.1 },
  });

  // Clods of mud kicked up by the rolling tires and by a boot pressing in, tumbling in space and settling.
  const clodDur = 0.78;
  const clodSize = keys([0, 0.05], [0.1, 0.8], [0.28, 1], [0.74, 0.95], [0.9, 0.18], [1, 0]);
  const clodErode = keys([0, 0], [0.62, 0], [0.94, 1], [1, 1]);
  const clodAt = (x: number): number => ROLL_START + ROLL_DUR * clamp01((x + half) / (2 * half));
  const bootIdx = Math.min(2, n - 1);
  const bootX = (bootIdx - 0.5 * (n - 1)) * gap;
  const clodBatches: readonly { at: number; pos: [number, number, number]; share: number; sc: number }[] = [
    { at: clodAt(-0.42 * half), pos: [-0.42 * half, gauge, 0.05], share: 0.42, sc: 1 },
    { at: clodAt(0.34 * half), pos: [0.34 * half, -gauge, 0.05], share: 0.42, sc: 1 },
    { at: STAMP_START + STAMP_STEP * bootIdx, pos: [bootX, -lateral, 0.04], share: 0.16, sc: 0.72 },
  ];
  for (const b of clodBatches) {
    const count = Math.max(1, Math.round(Math.round(clods) * fx.intensity * b.share * (calm ? 0.7 : 1)));
    const lift = (calm ? 2.0 : 3.3) * k * b.sc;
    const speed = (calm ? 1.15 : 1.7) * k * b.sc;
    fx.mesh({
      name: 'clods', geometry: 'chunks', at: b.at, dur: clodDur, count, pos: b.pos,
      radius: 0.1 * k, speed, lift, gravity: 9.5, drag: 0.45, spin: 8, variation: 0.45,
      size: (u: number) => 0.16 * k * b.sc * clodSize(u),
      erode: clodErode,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.08,
      fallback: {
        shape: mudClod,
        spec: {
          name: 'clods', at: b.at, dur: clodDur, pos: (u: number) => [b.pos[0], b.pos[1] + 0.06 * Math.sin(Math.PI * clamp01(u))],
          size: (u: number) => 0.16 * k * b.sc * (0.3 + 0.7 * Math.sin(Math.PI * clamp01(u))) + 0.01,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
          p: { erode: clodErode, lump: 0.6, turn: 0.4 },
        },
      },
    });
  }

  // Fine muddy droplets splashing up from the tires as the front passes and from the boots as they land.
  const altV = calm ? 0.65 : 1;
  const drops = (share: number): number => Math.max(1, Math.round(spray * fx.intensity * share));
  fx.field({
    name: 'spray', sprite: 'mote', at: ROLL_START + 0.05, emit: ROLL_DUR * 0.5, count: drops(0.4),
    life: [0.3, 0.52],
    from3d: { shape: 'box', at: [-half * 0.5, 0.05, 0], w: half, h: 0.06, d: 2 * (gauge + 0.08) },
    dir: Math.PI / 2, spread: 0.95, tilt: 0.32, speed: [1.1 * k * altV, 2.6 * k * altV], gravity: 9.5 * altV, drag: 0.55,
    size: [0.02 * k, 0.048 * k], sizeOver: keys([0, 0.5], [0.12, 1], [0.7, 0.9], [1, 0.15]), aspect: [1, 1.35],
    alphaOver: keys([0, 0], [0.06, 1], [0.75, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.45,
  });
  fx.field({
    name: 'spray', sprite: 'mote', at: ROLL_START + ROLL_DUR * 0.5 + 0.02, emit: ROLL_DUR * 0.5, count: drops(0.4),
    life: [0.3, 0.52],
    from3d: { shape: 'box', at: [half * 0.5, 0.05, 0], w: half, h: 0.06, d: 2 * (gauge + 0.08) },
    dir: Math.PI / 2, spread: 0.95, tilt: 0.32, speed: [1.1 * k * altV, 2.6 * k * altV], gravity: 9.5 * altV, drag: 0.55,
    size: [0.02 * k, 0.048 * k], sizeOver: keys([0, 0.5], [0.12, 1], [0.7, 0.9], [1, 0.15]), aspect: [1, 1.35],
    alphaOver: keys([0, 0], [0.06, 1], [0.75, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.45,
  });
  fx.field({
    name: 'spray', sprite: 'mote', at: STAMP_START + 0.02, emit: STAMP_STEP * (n - 1) + 0.06, count: drops(0.2),
    life: [0.24, 0.42],
    from3d: { shape: 'box', at: [0, 0.04, 0], w: Math.max(0.5, (n - 1) * gap + 0.3), h: 0.05, d: 2 * lateral + 0.3 },
    dir: Math.PI / 2, spread: 0.72, tilt: 0.28, speed: [0.9 * k * altV, 2.0 * k * altV], gravity: 9.5 * altV, drag: 0.5,
    size: [0.018 * k, 0.038 * k], sizeOver: keys([0, 0.5], [0.12, 1], [0.7, 0.9], [1, 0.15]), aspect: [1, 1.35],
    alphaOver: keys([0, 0], [0.06, 1], [0.75, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.45,
  });

  fx.feel({ at: 0.35, shake: calm ? 0.04 : 0.12 });
  fx.sound('splash', { at: 0.3, volume: 0.55 });
  fx.sound('step', { at: STAMP_START, volume: 0.45, pitch: 0.9 });
  fx.sound('step', { at: STAMP_START + STAMP_STEP * 2, volume: 0.35, pitch: 1.05 });
}
