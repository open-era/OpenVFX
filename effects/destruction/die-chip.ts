import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { dieFlake, nickedDie } from '../../shapes/die-chip.ts';

export default defineEffect({
  id: 'destruction.die-chip',
  title: 'White chip falling off a die',
  category: 'destruction',
  use: 'Place at the lower right edge of a die to knock one small tumbling wedge off the corner.',
  find: {
    en: ['white chip falling off die', 'one fragment breaks off dice', 'chipped die corner', 'single tumbling ivory flake'],
    zh: ['骰子掉了一小块', '骰子边角磕碎', '一片白色碎屑翻滚落下'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 0.92, center: [-0.24, -0.27], extent: 1.6, extentMax: 2.15,
  kind: 'debris', objects: ['die'],
  params: {
    size: { default: 0.89, min: 0.65, max: 1.08, about: 'Half-width of the die drawing around its chipped corner.' },
    pip: { default: 0.1, min: 0.072, max: 0.118, about: 'Radius of the recessed spots on each face.' },
    chip: { default: 0.226, min: 0.145, max: 0.28, about: 'Radius of the broken wedge and size of its notch.' },
    speed: { default: 1.08, min: 0.52, max: 1.6, about: 'Speed of separation from the edge in units per second.' },
    gravity: { default: 6.6, min: 4.6, max: 8.1, about: 'Downward acceleration after the break.' },
    tumble: { default: 10, min: 4, max: 17, about: 'Spin of the fragment in radians per second.' },
    glints: { default: 3, min: 1, max: 5, about: 'Number of short reflections at the split.' },
  },
  variants: {
    nick: { about: 'A small nick drops almost straight down with only one glint.', params: { chip: 0.145, speed: 0.54, glints: 1, tumble: 6 } },
    hardKnock: { about: 'A broad chip spins out sideways from a sharp blow.', params: { speed: 1.59, chip: 0.25, tumble: 16, glints: 5, gravity: 7.7 } },
    looseCorner: { about: 'A loose corner turns slowly as it falls away from a larger die.', speed: 0.73, params: { size: 1.06, gravity: 4.8, tumble: 4.5 }, parts: { glints: { off: true } } },
  },
  build(fx) {
    const { size, pip, chip, speed, gravity, tumble, glints } = fx.p as Record<'size' | 'pip' | 'chip' | 'speed' | 'gravity' | 'tumble' | 'glints', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const turn = fx.rand.range(-0.31, -0.08);
    const tilt = fx.rand.range(0.24, 0.79);
    const radius = chip * k * fx.rand.range(0.94, 1.07);
    const at = 0.075, dur = 0.76;
    const v = speed * (calm ? 0.56 : 1) * fx.rand.range(0.91, 1.08);
    const g = gravity * (calm ? 0.46 : 1);
    const spin = tumble * (calm ? 0.22 : 1) * fx.rand.range(0.92, 1.1);
    const lift = calm ? 0 : 0.24 * v;
    const hold = keys([0, 1], [0.64, 1], [0.79, 0.85], [0.96, 0], [1, 0]);
    const scale = (u: number) => size * hold(u);
    fx.shape(nickedDie, {
      name: 'die', dur: 0.85, size: scale, pos: [-0.8 * size, 0.41 * size],
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { pip, bite: u => clamp01((0.85 * u - at) / 0.07) * radius * 0.92 / size },
    });
    const shrink = keys([0, 0.78], [0.07, 1], [0.74, 1], [0.88, 0.77], [1, 0]);
    const face = fx.recoloured('chip') ? 'primary' : 'core';
    const glint = fx.recoloured('chip') ? 'core' : 'light';
    fx.mesh({
      name: 'chip', geometry: 'shards', count: 1, variation: 0, at, dur,
      size: u => radius * shrink(u), rot: turn, tilt, speed: v, lift, gravity: g, spin,
      color: face, color2: 'primary', color3: glint, rim: 0.86, emissive: 0,
      fallback: { shape: dieFlake, spec: {
        name: 'chip', at, dur, color: face, color2: 'secondary', color3: glint, glow: 0,
        pos: u => {
          const t = dur * u;
          return [v * Math.cos(turn) * t + 0.5 * fx.look.wind * t * t,
            0.5 * v * Math.sin(turn) * t + Math.sqrt(0.75) * t * (lift - 0.5 * g * fx.look.gravity * t)];
        },
        rot: u => tilt - spin * dur * u,
        size: [u => radius * shrink(u), u => radius * shrink(u) * (0.65 + 0.35 * Math.cos(spin * dur * u))],
      } },
    });
    fx.sprites({
      name: 'glints', at: at - 0.035, sprite: 'spark', count: glints * fx.intensity,
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: radius * 0.26 }, tilt: 0.18 },
      from: { shape: 'disc', r: radius * 0.26 }, life: [0.13, 0.21], speed: calm ? 0.65 : [1.3, 2.4],
      dir: 0.57, spread: 2.3, drag: 4, gravity: 1.5, size: [0.024 * k, 0.042 * k], aspect: 2.75,
      sizeOver: u => 1 - u * u, color: ['core', 'primary', 'secondary'], glow: 0.24,
    });
    fx.sound('hit', { at, pitch: 1.66, volume: 0.21 });
  },
});
