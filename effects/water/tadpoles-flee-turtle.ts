import { defineEffect, ease, fade, fall, keys, ramp, type Fx } from '../../core/index.ts';
import { TAU, clamp01 } from '../../core/curve.ts';
import { ring } from '../../shapes/basic.ts';
import { pondTurtle } from '../../shapes/pond-turtle.ts';

type Param = 'count' | 'fan' | 'speed' | 'size' | 'wiggle' | 'turtleSize' | 'close' | 'ripple';

function build(fx: Fx<Param>) {
  const { count, fan, speed, size, wiggle, turtleSize, close, ripple } = fx.p as Record<Param, number>;
  const calm = fx.reduced === true;
  const motion = calm ? 0.42 : 1;
  const s = Math.sqrt(fx.intensity);
  const n = Math.max(4, Math.round(count * fx.intensity));
  const nUp = Math.ceil(n / 2);
  const nLo = Math.max(1, n - nUp);
  const half = 0.26;
  const startX = -1.88;

  // The turtle glides in from the left, easing to a stop just short of the shoal, then fades away.
  const approach = (u: number) => {
    const p = clamp01(u / 0.74);
    return 0.4 * p + 0.6 * ease.out(p);
  };
  const turtleX = (u: number) => startX + (Math.abs(startX) - close) * approach(u);
  const swim = calm ? 0 : 1;

  // Ripple rings on the pond bed, ahead of the turtle and under the scattering shoal.
  const shoalRing = {
    radius: ramp(0.12, 0.92, ease.outCubic), width: ramp(0.14, 0.02), bloom: 0.6,
  };
  fx.shape(ring, {
    name: 'ripple', space: 'ground', at: 0.24, dur: 1.7, pos: [0.42, 0],
    size: 1.55 * ripple * s, color: 'primary', color2: 'accent', alpha: fall(0.3, ease.out), glow: 0.45,
    p: shoalRing,
  });
  // Three smaller wake rings mark where the turtle has passed over the bed.
  for (const [i, t] of [0.08, 0.5, 0.92].entries()) {
    fx.shape(ring, {
      name: 'ripple', space: 'ground', at: t, dur: 1.25, pos: [turtleX(t / fx.duration), 0],
      size: (0.62 - 0.06 * i) * ripple * s, color: 'secondary', color2: 'primary', alpha: fall(0.24, ease.out), glow: 0.35,
      p: { radius: ramp(0.16, 0.9, ease.outCubic), width: ramp(0.11, 0.02), bloom: 0.5 },
    });
  }

  // The approaching turtle: a scuted shell with head and paddling flippers, bobbing with every stroke.
  fx.shape(pondTurtle, {
    name: 'turtle', dur: fx.duration,
    pos: u => [turtleX(u), 0.56 + 0.045 * swim * Math.sin(TAU * u * 1.7)],
    rot: u => 0.04 * swim * Math.sin(TAU * u * 1.4 + 0.7),
    size: [1.45 * turtleSize * s, 1.0 * turtleSize * s],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 1], [0.78, 1], [0.95, 0]), glow: 0.22,
    p: { paddle: u => swim * Math.sin(TAU * u * 2.3) },
  });

  // Silt stirred off the pond bed by the turtle and the fleeing shoal.
  fx.field({
    name: 'silt', sprite: 'puff', count: Math.max(4, Math.round(30 * fx.intensity)),
    at: 0.2, emit: 0.85, life: [0.75, 1.35],
    from3d: { shape: 'box', at: [0.12, 0.16, 0], w: 2.3, h: 0.28, d: 1.3 },
    tilt: 0.2, speed: [0.2, 0.85], drag: 2.1, gravity: 0.12, gravityZ: 0.05, dragZ: 1.7,
    flow: { strength: 0.16 * motion, z: 0.05 * motion, scale: 0.5, scroll: 1.3 },
    size: [0.11 * s, 0.21 * s],
    sizeOver: keys([0, 0.35], [0.18, 0.85], [0.72, 1], [1, 0]),
    alphaOver: fade(0.16, 0.4), color: ['secondary', 'primary', 'accent'], glow: 0.14,
  });

  // Bubbles shaken loose from the weedy bed and the shoal, rising as the water parts.
  fx.field({
    name: 'bubbles', sprite: 'mote', count: Math.max(3, Math.round(14 * fx.intensity)),
    at: 0.3, emit: 0.55, life: [0.7, 1.2],
    from3d: { shape: 'box', at: [0.36, 0.6, 0.02], w: 1.3, h: 0.8, d: 0.9 },
    tilt: 0.12, speed: [0.15, 0.6], drag: 1.0, gravity: -0.85, dragZ: 0.8,
    flow: { strength: 0.1 * motion, z: 0.06 * motion, scale: 0.45, scroll: 1.5 },
    size: [0.035 * s, 0.075 * s], aspect: [0.9, 1.08],
    sizeOver: keys([0, 0.75], [0.16, 1], [0.72, 0.95], [1, 0]),
    alphaOver: fade(0.1, 0.3), color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  // The shoal ahead of the turtle splits into an upper and a lower stream and darts away to either side.
  const stream = (yC: number, h: number, dir: number, num: number, paint: readonly ('core' | 'primary' | 'secondary' | 'accent')[]) => {
    fx.field({
      name: 'tadpoles', sprite: 'spark', count: num,
      at: 0.08, emit: half, life: [1.05, 1.62],
      from3d: { shape: 'box', at: [0.42, yC, 0.03], w: 1.15, h, d: 0.95 },
      dir, spread: 0.36, tilt: 0.14, speed: [speed * 0.76, speed * 1.14],
      drag: 0.85, dragZ: 0.9,
      flow: { strength: 0.55 * wiggle * motion, z: 0.14 * motion, scale: 0.36, scroll: 2.4 * motion },
      size: [size * 0.82 * s, size * 1.18 * s], aspect: [1.55, 2.25], rot: 'velocity', spin: [-0.7, 0.7],
      sizeOver: keys([0, 0.55], [0.12, 1], [0.78, 0.92], [1, 0]),
      alphaOver: fade(0.06, 0.22), color: paint, glow: 0.45,
    });
  };
  stream(0.88, 0.52, fan, nUp, ['core', 'primary', 'secondary', 'accent']);
  stream(0.56, 0.52, -fan, nLo, ['core', 'accent', 'primary', 'secondary']);

  fx.sound('water', { volume: 0.32, pitch: 1.06 });
  fx.sound('splash', { at: 0.26, volume: 0.34, pitch: 1.2 });
  fx.sound('bubble', { at: 0.46, volume: 0.22, pitch: 1.15 });
}

export default defineEffect({
  id: 'water.tadpoles-flee-turtle',
  title: 'Tadpoles part before a turtle',
  category: 'water',
  use: 'Play over a pond bed when a turtle glides in and a shoal of tadpoles ahead of it splits and darts away.',
  find: {
    en: ['tadpoles flee approaching turtle', 'shoal parts around turtle', 'tadpoles scatter underwater', 'fish dart away from turtle', 'pond tadpoles part'],
    zh: ['蝌蚪躲避靠近的乌龟', '蝌蚪群分开逃散', '乌龟靠近蝌蚪逃开', '池塘蝌蚪四散', '水下鱼群受惊散开'],
  },
  events: ['dash', 'enemy.alert'],
  timing: 'once', duration: 2.6, extent: 3.0, extentMax: 4.3, center: [0, 0.72],
  kind: 'flock', objects: ['turtle'],
  params: {
    count: { default: 36, min: 14, max: 54, about: 'Tadpoles in the shoal before it parts.' },
    fan: { default: 0.95, min: 0.5, max: 1.35, about: 'Half-angle the two fleeing streams open to either side of the turtle path, in radians.' },
    speed: { default: 2.6, min: 1.8, max: 3.6, about: 'Dart speed of the fleeing tadpoles, in units per second.' },
    size: { default: 0.15, min: 0.1, max: 0.21, about: 'Half-size of a tadpole.' },
    wiggle: { default: 1, min: 0.3, max: 1.7, about: 'Strength of the weave and curl in each tadpole path.' },
    turtleSize: { default: 0.72, min: 0.5, max: 0.95, about: 'Half-length of the approaching turtle shell.' },
    close: { default: 0.9, min: 0.62, max: 1.25, about: 'How close to the shoal the turtle glides before it fades.' },
    ripple: { default: 0.85, min: 0.4, max: 1.25, about: 'Size of the ripple rings on the pond bed.' },
  },
  variants: {
    denseFry: {
      about: 'A dense cloud of tiny green fry bursts wide around a large turtle.',
      colors: ['#9dff9c', '#2f9d6c', '#f7ffa6', '#ffffff'],
      params: { count: 54, size: 0.102, fan: 1.28, turtleSize: 0.92 },
    },
    dartingFew: {
      about: 'A handful of big amber tadpoles shoot aside in two narrow streams.',
      colors: ['#ffb14a', '#c2442d', '#ffe985', '#fffbe8'],
      params: { count: 14, size: 0.205, speed: 3.5, fan: 0.58, wiggle: 1.5 },
    },
    stillPond: {
      about: 'Quiet water: a few tadpoles drift away slowly from a distant pale turtle as wide ripples spread.',
      colors: ['#8fd7ff', '#2f5fa8', '#e8f9ff'],
      speed: 0.82,
      params: { speed: 1.85, count: 20, wiggle: 0.5, close: 1.22, ripple: 1.2 },
    },
  },
  build, reduced: build,
});
