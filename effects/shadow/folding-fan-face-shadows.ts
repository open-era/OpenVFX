import { defineEffect, keys, TAU } from '../../core/index.ts';
import { fanFloorCast, fanMasks, fanVeil, foldingFan } from '../../shapes/folding-fan-face-shadows.ts';

// All geometry is laid out in effect units at the default radius and scaled together by `radius` and `intensity`.
const BASE = 2.65;

function draw(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, faces, pleats, spread, swing, shade, dust } = fx.p as Record<
    'radius' | 'faces' | 'pleats' | 'spread' | 'swing' | 'shade' | 'dust', number>;
  const k = (radius / BASE) * Math.sqrt(fx.intensity);
  const count = Math.round(faces);
  const P = Math.round(pleats);
  const flat = fx.look.solid > 0 ? 1 : 0;
  const phase = fx.rand.range(0, TAU);
  const turnK = calm ? 0.34 : 1;
  const opening = calm ? 0.07 : 0.16;
  // The fan breathes open and shut, tilts, and its pleated shadow sweeps across the row of masks.
  const open = (u: number) => 1.0 - opening + opening * Math.cos(TAU * u);
  const sweep = (u: number) => swing * turnK * Math.sin(TAU * u + phase);
  const turn = (u: number) => -0.34 * sweep(u);
  const nod = (u: number) => 0.030 * turnK * Math.sin(TAU * u + 0.8);
  // Standing shapes shut away by size at stop, so flat themes leave no see-through ghost.
  const close = { size: (u: number) => Math.max(0, 1 - 1.12 * u * u) ** 2 };

  // The pleated fan shadow on the floor lies in front of the standing masks and breathes with them.
  fx.shape(fanFloorCast, {
    name: 'cast', space: 'ground', glow: 0, close,
    pos: [0, -0.32 * k], size: [2.35 * k, 1.28 * k],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { pleats: P, span: spread, open, turn, shade, flat },
  });
  // The row of masks standing upright above the floor.
  fx.shape(fanMasks, {
    name: 'faces', glow: 0, close,
    pos: [0, 1.72 * k], size: [2.30 * k, 1.29 * k],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { faces: count, nod },
  });
  // Pleated bands of fan shadow crossing the masks.
  fx.shape(fanVeil, {
    name: 'veil', glow: 0, close,
    pos: [0, 1.72 * k], size: [2.30 * k, 1.29 * k],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { faces: count, nod, pleats: P, span: spread, open, turn, sweep, shade, flat },
  });
  // The folding fan itself, open in front of the masks and turning on its rivet.
  fx.shape(foldingFan, {
    name: 'fan', glow: 0, close,
    pos: [0, 0.99 * k], size: [1.28 * k, 1.02 * k],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { pleats: P, span: spread, open, turn },
  });
  // Dust motes hanging in the light around the fan and the masks, spread through the depth.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: dust * fx.intensity, life: [1.0, 2.0],
    from3d: { shape: 'box', at: [0, 1.35 * k, 0.28 * k], w: 3.4 * k, h: 2.1 * k, d: 1.0 * k },
    dir: Math.PI / 2, spread: 2.4, speed: [0.04, 0.28], gravity: -0.28, drag: 0.6,
    flow: { strength: calm ? 0.08 : 0.22, scale: 0.7, scroll: 0.6, z: 0.18 },
    size: [0.032 * k, 0.055 * k], sizeOver: keys([0, 0.3], [0.2, 1], [0.75, 0.9], [1, 0]),
    color: ['accent', 'core', 'primary'],
    alphaOver: keys([0, 0], [0.2, 0.85], [0.72, 0.65], [1, 0]), glow: 0.7,
  });
  fx.sound('whoosh', { loop: true, volume: 0.07, pitch: 1.15 });
}

export default defineEffect({
  id: 'shadow.folding-fan-face-shadows',
  title: 'Folding fan shadows over faces',
  category: 'shadow',
  use: 'Centre on a lit wall or stage row to cast the pleated shadow of an open folding fan across a row of masks as it sways and breathes.',
  find: {
    en: ['folding fan shadows crossing faces', 'pleated fan shadow over masks', 'hand fan cast shadow sweeping faces', 'folding fan opening shadow', 'fan shadow passing across portraits'],
    zh: ['折扇影子掠过人脸', '折扇开合投下褶皱阴影', '扇影扫过面具', '手摇扇投下的条纹阴影'],
  },
  events: ['debuff.charm'],
  timing: 'loop', duration: 4, release: 0.75,
  extent: 2.65, extentMax: 3.45, center: [0, 0.65],
  kind: 'shadow', objects: ['faces', 'fan'],
  params: {
    radius: { default: 2.65, min: 2.05, max: 3.45, about: 'Half-span of the whole arrangement in world units.' },
    faces: { default: 3, min: 1, max: 3, about: 'Number of masks standing in the row.' },
    pleats: { default: 8, min: 5, max: 11, about: 'Number of folds in the fan and pleated shadow bands.' },
    spread: { default: 2.5, min: 1.7, max: 2.95, about: 'Opening angle of the folding fan in radians.' },
    swing: { default: 0.85, min: 0.55, max: 1.20, about: 'How far the pleated shadow sweeps across the masks in radians.' },
    shade: { default: 0.72, min: 0.38, max: 0.90, about: 'Depth of the cast shadow bands.' },
    dust: { default: 70, min: 16, max: 130, about: 'Dust motes drifting per second in the light.' },
  },
  variants: {
    solo: {
      about: 'A single large mask takes the whole slow sweep of a broad fan shadow in warm ivory and rose.',
      colors: ['#f2e7d5', '#5c3049', '#d8506e', '#fff8ec'], speed: 0.85,
      params: { faces: 1, radius: 2.3, pleats: 6, spread: 2.75, swing: 0.95, shade: 0.84, dust: 34 },
    },
    flutter: {
      about: 'A quick narrow fan with many fine pleats throws rapid thin shadows through drifting dust.',
      speed: 1.5,
      params: { pleats: 11, radius: 2.95, spread: 2.9, swing: 1.08, shade: 0.44, dust: 130 },
    },
    pair: {
      about: 'Two adjacent masks share a slow, deep fan shadow under a warm lamp tone.',
      colors: ['#ffcd9c', '#6a3550', '#ff7a4f', '#fff1d4'], speed: 0.75,
      params: { faces: 2, radius: 3.2, pleats: 7, spread: 2.2, swing: 0.62, shade: 0.72, dust: 46 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
