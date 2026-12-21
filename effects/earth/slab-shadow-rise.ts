import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { ashlarCast, ashlarLight, liftedAshlar } from '../../shapes/slab-shadow-rise.ts';

export default defineEffect({
  id: 'earth.slab-shadow-rise',
  title: 'Heavy slab rising with a swinging shadow',
  category: 'earth',
  use: 'Place at the foot of a stone seal as it lifts free and a moving light swings its shadow across the floor.',
  find: {
    en: ['heavy slab rises swinging shadow', 'stone block lifting off the ground', 'levitating flagstone casts a swaying shadow', 'rising stone seal', 'sweeping floor shadow'],
    zh: ['沉重石板升起投下摆动的阴影', '石块悬浮', '石板投影左右晃动', '石门升起', '掠过地面的影子'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4, center: [0, 1.04], extent: 2.45, extentMax: 3.24,
  kind: 'shadow', objects: ['slab'], elemental: true,
  params: {
    width: { default: 1.43, min: 0.98, max: 1.72, about: 'Half span of the stone and the shadow it casts.' },
    thickness: { default: 0.66, min: 0.43, max: 0.89, about: 'Depth of the cut stone from its base to the top plane.' },
    height: { default: 1.68, min: 0.86, max: 2.22, about: 'Clearance under the block at the top of its travel.' },
    rise: { default: 1.05, min: 0.68, max: 1.48, about: 'Seconds from breakaway until the slab locks in place.' },
    swing: { default: 0.83, min: 0.32, max: 1.14, about: 'Sideways travel of the shadow in each direction.' },
    swings: { default: 1.42, min: 0.78, max: 2.02, about: 'Pendulum cycles during the lift and hold.' },
    depth: { default: 0.47, min: 0.29, max: 0.65, about: 'Front to back reach of the shadow on the floor.' },
    chips: { default: 16, min: 6, max: 28, about: 'Stone flakes shaken off when the slab breaks free.' },
  },
  variants: {
    vaultDoor: { about: 'A broad granite vault stone grinds slowly upward in a shallow arc.', colors: ['#98a4ad', '#344256', '#e8d8b7'], params: { width: 1.72, thickness: 0.86, swing: 0.41, rise: 1.48, chips: 27 }, speed: 0.84 },
    moonstone: { about: 'A small pale stone floats high while a long shadow travels below it.', colors: ['#72c6dc', '#494b97', '#dcfff4'], params: { width: 1.02, thickness: 0.48, height: 2.2, swing: 1.09, swings: 0.86, chips: 6 } },
    loosePaver: { about: 'A thin paving stone jerks a short way up under a wildly swinging light.', colors: ['#dc864d', '#78334c', '#ffd892'], params: { height: 0.92, thickness: 0.43, rise: 0.72, swings: 1.96, depth: 0.34 }, speed: 1.24 },
  },
  build(fx) {
    const { width, thickness, height, rise, swing, swings, depth, chips } = fx.p as Record<
      'width' | 'thickness' | 'height' | 'rise' | 'swing' | 'swings' | 'depth' | 'chips', number>;
    const calm = !!fx.reduced;
    const sign = fx.rand.sign();
    const phase = fx.rand.range(-0.28, 0.28);
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const start = 0.24;
    const scale = (u: number) => ease.outCubic(clamp01(u / 0.11)) * ease.smooth(clamp01((0.97 - u) / 0.22));
    const lift = (u: number) => ease.smooth(clamp01((dur * u - start) / rise));
    const sweep = (u: number) => {
      const time = clamp01((dur * u - start) / (dur - start));
      const arc = Math.sin(phase + TAU * swings * time * (calm ? 0.45 : 1));
      return sign * arc * Math.sqrt(lift(u)) * (calm ? 0.26 : 1);
    };
    const tilt = (u: number) => -0.105 * sweep(u) * (1 - 0.7 * lift(u));
    const throwX = (u: number) => swing * sweep(u) * scale(u);
    const reach = width + swing * 0.78 + 0.3;

    // A pool behind the footprint keeps the dark silhouette legible on an unlit floor.
    fx.shape(ashlarLight, {
      name: 'groundLight', space: 'ground', dur,
      pos: u => [0.39 * throwX(u), -0.12 * depth * lift(u) * scale(u)],
      size: [u => reach * scale(u), u => (depth + 0.4) * scale(u)],
      color: 'secondary', color2: 'primary', glow: 0,
      p: { grain: fx.rand.range(0, 8) },
    });
    fx.shape(ashlarCast, {
      name: 'shadow', space: 'ground', dur,
      pos: u => [throwX(u), -depth * lift(u) * 0.2 * scale(u)],
      size: [u => width * (1.33 - 0.22 * lift(u)) * scale(u), u => depth * (0.72 + 0.38 * lift(u)) * scale(u)],
      rot: u => -0.105 * sweep(u), color: fx.recoloured('shadow', true) ? 'primary' : 'dark', color2: 'secondary', glow: 0,
      p: { skew: u => 0.18 * sweep(u), softness: u => 0.04 + 0.15 * lift(u) },
    });
    fx.shape(liftedAshlar, {
      name: 'slab', dur, rot: tilt,
      pos: u => [-0.13 * throwX(u), 0.81 * thickness * scale(u) + height * (calm ? 0.48 : 1) * lift(u)],
      size: [u => width * scale(u), u => thickness * scale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { seam: fx.rand.range(-0.29, 0.52), grain: fx.rand.range(1, 9) },
    });
    fx.sprites({
      name: 'grit', sprite: 'shard', at: start, emit: rise * 0.34,
      from: { shape: 'line', from: [-width * 0.94, -0.19], to: [width * 0.94, -0.19] },
      count: chips * fx.intensity, life: [0.26, 0.49], speed: calm ? [0.58, 1.1] : [1.1, 2.6],
      gravity: 6.7, drag: 1.3, dir: TAU / 4, spread: 2.38, spin: [-6, 6],
      size: [0.045 * k, 0.094 * k], sizeOver: keys([0, 0.48], [0.18, 1], [0.6, 0.82], [1, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0,
    });
    fx.feel({ at: start, shake: 0.16 });
    fx.sound('hit', { at: start, pitch: 0.65, volume: 0.72 });
    fx.sound('hit', { at: start + rise, pitch: 0.84, volume: 0.36 });
  },
});
