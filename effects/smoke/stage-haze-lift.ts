import { defineEffect, ease, fade, keys, type Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { aerialSolo, soloSpot } from '../../shapes/stage-haze-lift.ts';

type Params = 'height' | 'riseTime' | 'stature' | 'radius' | 'count' | 'billow' | 'aperture' | 'spacing';
const duration = 3.2;
const rise = (u: number, span: number) => ease.smooth(Math.min(1, Math.max(0, (u - 0.13) * duration / span)));

const stage = (calm: boolean) => (fx: Fx<Params>): void => {
  const { height, riseTime, stature, radius, count, billow, aperture, spacing } = fx.p as Record<Params, number>;
  const flat = fx.look.solid > 0;
  const turn = fx.rand.next() > 0.5 ? 1 : -1;
  const angle = spacing + 0.06 * (fx.rand.next() - 0.5);
  const energy = Math.sqrt(fx.intensity);
  const puff = billow * (flat ? 0.68 : 1);
  const lift = (u: number) => height * (calm ? 0.53 + 0.14 * rise(u, riseTime) : rise(u, riseTime));
  const pose = (u: number) => calm ? 0.8 : rise(u + 0.05, riseTime);
  const canopy = 0.5 * (height + 1.88 * stature + 0.34);
  const shutter = keys([0, 0], [0.095, 1], [0.73, 1], [0.94, 0]);
  const footlights = keys([0, 0], [0.13, 1], [0.68, 0.92], [0.97, 0]);
  const pool = (u: number) => radius * footlights(u) * (0.93 + 0.07 * energy);
  fx.shape(disc, {
    name: 'footlights', space: 'ground', size: [pool, u => 0.26 * pool(u)], color: 'secondary', color2: 'primary',
    p: { radius: 0.83, hole: -0.1, bloom: 0.35 }, glow: 0.32,
  });
  fx.shape(ring, {
    name: 'footlights', space: 'ground', size: [u => 1.35 * pool(u), u => 0.351 * pool(u)], color: 'accent', color2: 'core',
    p: { radius: 0.622, width: 0.047, bloom: 0.4 }, glow: 0.65,
  });
  for (const side of [-1, 1]) {
    fx.shape(soloSpot, {
      name: 'spots', pos: [0, canopy], size: [u => 2.15 * shutter(u), canopy * 1.1],
      color: 'secondary', color2: side < 0 ? 'accent' : 'primary', color3: 'core', glow: 0.57,
      p: { side, aperture, focus: u => angle - (calm ? 0 : 0.12 * pose(u)) },
    });
  }
  // A low, wide bank feeds successively higher shelves of fog. Each shelf has depth
  // and can drift free after emission, while the dancer follows the stage cue exactly.
  for (let j = -2; j <= 2; j++) {
    const x = radius * (0.33 * j + 0.05 * (fx.rand.next() - 0.5));
    const y = 0.12 + 0.12 * fx.rand.next();
    fx.sprites({
      name: 'floorFog', sprite: 'puff', count: count * 0.25 * fx.intensity, emit: 1.54, life: [1.12, 1.43],
      from: { shape: 'disc', at: [x, y], r: 0.15 },
      flight: { from3d: { shape: 'sphere', at: [x, y, -0.1 + 0.14 * (j % 2)], r: 0.15 }, flowZ: 0.14 },
      speed: [0.04, 0.22], gravity: calm ? -0.12 : -0.44, drag: 1.1,
      size: [0.28 * puff, 0.46 * puff], aspect: [1.2, 1.68], rot: 0, spin: [-0.22, 0.22],
      sizeOver: keys([0, 0.2], [0.28, 0.95], [0.62, 1.14], [1, 0]),
      alphaOver: fade(0.2, 0.45), alpha: flat ? 0.7 : 0.58, color: ['secondary', 'primary', 'secondary'], glow: 0.17,
    });
  }
  for (let i = 0; i < 6; i++) {
    const at = 0.16 + 0.34 * i;
    const y = lift((at + 0.21) / duration);
    const offset = (fx.rand.next() - 0.5) * 0.27 * radius;
    const spread = 0.255 * radius;
    const level = 0.13 + 0.79 * y;
    fx.sprites({
      name: 'updraft', sprite: 'puff', at, count: count * 0.32 * fx.intensity, emit: 0.31, life: [0.73, 0.97],
      from: { shape: 'box', w: 2 * spread, h: 0.32, at: [offset, level] },
      flight: { from3d: { shape: 'sphere', at: [offset, level, 0.08], r: spread }, flowZ: 0.18 },
      speed: [0.08, 0.3], gravity: calm ? -0.28 : -1.1, drag: 0.65,
      size: [puff * 0.29, puff * 0.53], sizeOver: keys([0, 0.24], [0.37, 1.15], [0.7, 0.94], [1, 0]),
      rot: [-0.48, 0.48], spin: [-0.55, 0.55], aspect: [1.05, 1.45],
      color: i % 2 ? ['primary', 'accent', 'secondary'] : ['secondary', 'primary', 'core'],
      alpha: flat ? 0.8 : 0.62, alphaOver: fade(0.18, 0.38), glow: 0.27,
    });
  }
  const scale = keys([0, 0], [0.1, 1], [0.78, 1], [0.95, 0]);
  fx.shape(aerialSolo, {
    name: 'performer', size: u => stature * scale(u), pos: u => [0, lift(u) + 0.91 * stature],
    color: 'secondary', color2: 'accent', color3: 'core', p: { pose, reach: 0.98, turn }, glow: 0,
  });
  fx.sprites({
    name: 'dust', sprite: 'mote', count: 0.85 * count * fx.intensity, at: 0.24, emit: 1.42, life: [0.7, 1.32],
    from: { shape: 'box', w: 1.34 * radius, h: height * 0.6, at: [0, height * 0.42] },
    flight: { from3d: { shape: 'sphere', r: radius * 0.5, at: [0, height * 0.54, 0.24] }, flowZ: 0.14 },
    size: [0.045, 0.087], sizeOver: fade(0.24, 0.54), speed: [0.04, 0.22], gravity: calm ? -0.16 : -1.56,
    drag: 0.34, color: ['primary', 'core', 'accent'], glow: 0.9,
  });
  fx.sound('sweep', { at: 0.18, volume: 0.45, pitch: 0.7 });
  fx.signal('aloft', duration * 0.13 + riseTime);
};

export default defineEffect({
  id: 'smoke.stage-haze-lift', title: 'Stage haze lifting a performer', category: 'smoke',
  use: 'Play at centre stage as a bank of lit fog lifts a soloist into a suspended dance pose.',
  find: {
    en: ['stage haze lifting performer', 'dancer rising on fog', 'levitating soloist', 'concert smoke lift', 'theatrical aerial entrance'],
    zh: ['舞台烟雾托起演员', '舞者腾空', '演唱会升降出场', '聚光灯下烟雾升腾'],
  },
  events: ['victory'], kind: 'vapour', objects: ['performer'], timing: 'once', duration,
  center: [0, 1.75], extent: 2.65, extentMax: 3.55,
  params: {
    height: { default: 1.87, min: 1.1, max: 2.45, about: 'Height of the suspended foot above the stage.' },
    riseTime: { default: 1.44, min: 0.88, max: 1.95, about: 'Seconds from lift-off to the held pose.' },
    stature: { default: 1.03, min: 0.8, max: 1.24, about: 'Half-height of the soloist in the open pose.' },
    radius: { default: 1.84, min: 1.25, max: 2.24, about: 'Radius of the footlight pool and its low fog bank.' },
    count: { default: 38, min: 18, max: 64, about: 'Puffs along the stage floor, also feeding the column and dust.' },
    billow: { default: 1, min: 0.66, max: 1.28, about: 'Size of individual rolling clouds.' },
    aperture: { default: 0.43, min: 0.22, max: 0.64, about: 'Spread of each spotlight at the stage floor.' },
    spacing: { default: 0.73, min: 0.48, max: 0.9, about: 'Separation of the overhead lamps as a fraction of the rig.' },
  },
  variants: {
    encore: { about: 'A quick high lift through a wide fan of gold and scarlet light.', colors: ['#ff6352', '#782650', '#ffd578'], params: { height: 2.35, riseTime: 0.95, spacing: 0.88 } },
    moonlit: { about: 'Pale blue mist carries the soloist slowly between two narrow lights.', colors: ['#77cdff', '#273780', '#c0a5ff'], params: { riseTime: 1.92, aperture: 0.23, spacing: 0.51, billow: 1.2 } },
    rehearsal: { about: 'A low practice lift with a thin fog bank and no overhead spots.', params: { height: 1.14, billow: 0.72, count: 23 }, parts: { spots: { off: true } } },
  },
  build: stage(false), reduced: stage(true),
});
