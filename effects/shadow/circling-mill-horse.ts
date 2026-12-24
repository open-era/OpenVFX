import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { millCast, millFloor, millHorseShadow, millHorseWalk } from '../../shapes/mill-horse-shadow.ts';

type Params = 'orbit' | 'turns' | 'strides' | 'horseSize' | 'shaft' | 'shadowLength' | 'softness' | 'dust';

// The mill shaft: a dressed wooden post on a stone foot, unit height so `size` is its height in units.
const shaftGeo: MeshSpec['geometry'] = {
  kind: 'lathe',
  segments: 16,
  profile: [
    [0.20, 0.0], [0.205, 0.05], [0.17, 0.09], [0.13, 0.13], [0.115, 0.22], [0.112, 0.62],
    [0.118, 0.70], [0.15, 0.74], [0.155, 0.79], [0.13, 0.83], [0.10, 0.86], [0.115, 0.90],
    [0.10, 0.94], [0.045, 0.975], [0.0, 1.0],
  ],
};

/** One builder for normal and reduced motion, so the two cannot drift apart. */
function scene(fx: Fx<Params>, calm: boolean) {
  const { orbit, turns, strides, horseSize, shaft, shadowLength, softness, dust } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const s = horseSize * k;
  const R = orbit * k;
  const dur = fx.duration;
  const circles = Math.max(1, Math.round(turns));
  const cycles = Math.max(1, Math.round(strides * (calm ? 0.5 : 1)));
  const start = fx.rand.angle();
  const gait0 = fx.rand.angle();
  const grain = fx.rand.range(0.4, 9.6);
  const soft = fx.look.edge > 0.2;
  const lift = calm ? 0.55 : 1;

  const turn = (u: number): number => start + TAU * circles * u;
  const gait = (u: number): number => gait0 + TAU * cycles * u;

  const floorR = R + 0.5 * s;
  const shaftH = 1.8 * shaft * k;
  const beamH = 0.58 * s;
  const vanish = keys([0, 1], [0.62, 0]);

  // 1. The worn circular mill floor lying on the ground round the shaft foot.
  fx.shape(millFloor, {
    name: 'floor', space: 'ground', dur, pos: [0, 0, 0.002], size: floorR,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.05 : 0, alpha: 1,
    p: { size: floorR, track: R / floorR, seed: grain, wear: 1 },
    close: { size: vanish },
  });

  // 2. The mill's own cast shadow: shaft streak, contact pool and the long bar of the turning sweep beam.
  const castPaint = fx.recoloured('shadow');
  const castR = floorR * 1.18;
  fx.shape(millCast, {
    name: 'shadow', space: 'ground', dur, pos: [0, 0, 0.006], size: castR,
    color: castPaint ? 'secondary' : 'dark', color2: 'secondary', color3: 'accent', glow: 0, alpha: 1,
    p: { size: castR, span: R, angle: turn, beamHeight: beamH, shaft: shaftH, soft: softness },
    close: { size: vanish },
  });

  // 3. The horse's cast shadow stretched across the floor, turning with the gait and the heading of the walk.
  const offLen = 0.55 + 0.45 * shadowLength;
  const shadowW = 1.16 * s * shadowLength;
  const shadowH = 0.71 * s;
  const shadowPos = (u: number): [number, number] => {
    const a = turn(u);
    return [Math.cos(a) * R + 0.44 * s * offLen, Math.sin(a) * R - 0.34 * s * offLen];
  };
  fx.shape(millHorseShadow, {
    name: 'shadow', space: 'ground', dur, pos: shadowPos, rot: (u) => turn(u) + Math.PI / 2,
    size: [shadowW, shadowH],
    color: castPaint ? 'secondary' : 'dark', color2: 'secondary', color3: 'accent', glow: 0, alpha: 1,
    p: { gait, soft: softness, seed: grain, lift },
    close: { size: vanish },
  });

  // 4. The sweep beam turning above the floor from the shaft out to the horse's collar.
  fx.ribbon({
    name: 'sweep', space: 'ground', dur, segments: 12, head: 1, tail: 0,
    path: (s, u) => {
      const a = turn(u);
      const r = R * (0.15 + 0.85 * s);
      return [Math.cos(a) * r, Math.sin(a) * r, beamH];
    },
    width: 0.17 * s, taper: (s) => 0.82 + 0.18 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary'], alpha: 1, glow: soft ? 0.3 : 0,
    close: { size: vanish, alpha: keys([0, 1], [0.45, 0]) },
  });

  // 5. The upright mill shaft the horse walks round.
  fx.mesh({
    name: 'mill', geometry: shaftGeo, size: shaftH, pos: [0, 0, 0.008],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.08,
    fallback: 'none', close: { size: vanish },
  });

  // 6. The mill horse itself: a silhouette standing upright on the floor at its place on the circle, walking.
  const horseH = 0.58 * s;
  const horseW = 0.70 * s;
  const horseY = 0.885 * horseH + 0.012;
  const horsePos = (u: number): [number, number, number] => {
    const a = turn(u);
    return [Math.cos(a) * R, Math.sin(a) * R, horseY];
  };
  fx.shape(millHorseWalk, {
    name: 'horse', space: 'ground', facing: 'upright', dur, pos: horsePos,
    size: [horseW, horseH], rot: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.12 : 0, alpha: 1,
    p: { gait, flip: (u) => (Math.sin(turn(u)) <= 0 ? 1 : -1), lift },
    close: { size: vanish },
  });

  // 7. Chaff and hoof dust drifting round the trodden ring with the horse.
  const omega = (TAU * circles) / dur;
  fx.sprites({
    name: 'dust', sprite: 'puff', space: 'ground', dur,
    rate: dust * fx.intensity,
    life: [0.5, 1.0],
    from: { shape: 'ring', r: R * 0.97 },
    speed: [0.04, 0.2],
    orbit: [omega, omega],
    gravity: -0.22,
    drag: 1.5,
    size: [0.12 * s, 0.22 * s],
    sizeOver: soft ? keys([0, 0.35], [0.3, 1], [1, 0.82]) : keys([0, 0.35], [0.3, 1], [0.8, 0.6], [0.86, 0]),
    alphaOver: soft ? keys([0, 0], [0.2, 0.6], [0.7, 0.42], [1, 0]) : keys([0, 1], [1, 1]),
    color: soft ? ['accent', 'primary', 'core'] : ['accent', 'primary'],
    glow: soft ? 0.3 : 0,
    depthOffset: (p) => 0.03 + 0.26 * p.u,
    close: { size: vanish },
  });

  // 8. Low millstone hum and the hooves stepping in time with the walk.
  fx.sound('hum', { loop: true, pitch: 0.52, volume: 0.2 });
  const beats = Math.max(1, Math.round(strides)) * 2;
  for (let i = 0; i < beats; i += 1) {
    fx.sound('step', {
      at: ((i + 0.4) * dur) / beats,
      pitch: i % 2 ? 0.6 : 0.7,
      volume: 0.16,
    });
  }
}

export default defineEffect({
  id: 'shadow.circling-mill-horse',
  title: 'Circling mill horse shadow',
  category: 'shadow',
  use: 'Place at the foot of a mill shaft where a mill horse walks its round, its long cast shadow pacing the gait.',
  find: {
    en: ['circling mill horse casts shadow', 'mill horse walking round shaft', 'horse mill shadow', 'capstan horse shadow', 'walking horse silhouette and shadow'],
    zh: ['绕磨盘走的马影', '马拉磨影子', '转圈的马剪影', '磨坊马影', '石磨旁的走马'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.6,
  extent: 2.95,
  extentMax: 4.4,
  kind: 'shadow',
  objects: ['mill', 'sweep', 'horse'],
  params: {
    orbit: { default: 1.45, min: 1.05, max: 2.0, about: 'Radius of the circle the horse walks round the shaft, in units.' },
    turns: { default: 1, min: 1, max: 3, about: 'Full circles the horse walks round the shaft in each loop.' },
    strides: { default: 4, min: 2, max: 8, about: 'Walk cycles the horse takes in each loop.' },
    horseSize: { default: 1, min: 0.78, max: 1.24, about: 'Size of the walking mill horse and its cast shadow.' },
    shaft: { default: 1, min: 0.75, max: 1.3, about: 'Height of the upright mill shaft at the centre.' },
    shadowLength: { default: 1, min: 0.68, max: 1.42, about: 'Length and throw of the cast shadows on the floor.' },
    softness: { default: 0.6, min: 0.25, max: 1.0, about: 'Width of the feathered penumbra round each cast shadow.' },
    dust: { default: 10, min: 0, max: 22, about: 'Chaff and dust puffs drifting round the track per second; 0 for none.' },
  },
  variants: {
    midday: {
      about: 'A high sun shortens every shadow to a crisp stub under a cleaner, drier mill floor with hardly any dust.',
      colors: ['#ffd27a', '#8a5a2c', '#fff2c4'],
      params: { shadowLength: 0.7, softness: 0.25, dust: 4, orbit: 1.45 },
    },
    lantern: {
      about: 'A slow dusk round under a lantern: long soft shadows, a big horse and heavy chaff drifting in the air.',
      colors: ['#8fa7ff', '#2b2a5e', '#ffd9a0'],
      speed: 0.75,
      params: { shadowLength: 1.4, softness: 0.95, dust: 20, horseSize: 1.1 },
    },
    trot: {
      about: 'A quick eager trot: a smaller horse takes two turns and twice the strides round a wider track.',
      params: { turns: 2, strides: 8, orbit: 1.95, horseSize: 0.82 },
    },
    greatMill: {
      about: 'A huge old mill with a tall shaft, a larger circling horse and long shadows, turning a touch slower.',
      speed: 0.9,
      params: { orbit: 2.0, horseSize: 1.22, shaft: 1.28, shadowLength: 1.25, dust: 16 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
