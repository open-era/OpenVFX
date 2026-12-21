import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { gatheredEgg } from '../../shapes/egg-gather.ts';

export default defineEffect({
  id: 'aura.egg-gather',
  title: 'Specks gathering around an egg',
  category: 'aura',
  use: 'Play at the centre of an egg as drifting specks collect around its shell just before hatching.',
  find: {
    en: ['floating specks gathering around egg', 'egg incubation particles', 'motes drawn to shell', 'magic egg before hatching'],
    zh: ['漂浮的光点聚集在蛋周围', '孵化前的微光', '光粒环绕蛋壳', '魔法蛋吸引粒子'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2.4, elemental: true,
  extent: 2.25, extentMax: 3.05,
  kind: 'motes', objects: ['egg'],
  params: {
    radius: { default: 0.72, min: 0.54, max: 0.91, about: 'Half the height of the egg in units.' },
    width: { default: 0.73, min: 0.59, max: 0.85, about: 'Width of the egg relative to its height.' },
    count: { default: 55, min: 22, max: 88, about: 'Number of specks drawn towards the shell.' },
    reach: { default: 1.26, min: 0.7, max: 1.72, about: 'How far the outer specks start beyond the egg.' },
    size: { default: 0.068, min: 0.048, max: 0.094, about: 'Typical radius of a floating speck.' },
    spin: { default: 0.84, min: 0.18, max: 1.65, about: 'Angular drift of the specks in radians per second.' },
    gather: { default: 0.72, min: 0.46, max: 0.9, about: 'Fraction of each flight before the speck settles around the egg.' },
  },
  variants: {
    fireflies: { about: 'Fewer, larger golden lights drift slowly around a pale spring egg.', colors: ['#caff8c', '#328066', '#ffbc28', '#fffed3'], speed: 0.75, params: { count: 25, size: 0.093, spin: 0.32 } },
    starNest: { about: 'A wide cloud of fine stars curls quickly around a deep blue egg.', colors: ['#6097ed', '#442370', '#e89aff', '#f3faff'], params: { reach: 1.68, spin: 1.57, count: 84, size: 0.053 } },
    snug: { about: 'A short close gathering around a broad egg for a small nest.', params: { reach: 0.72, width: 0.84, gather: 0.48 }, speed: 1.35, scale: 0.78 },
    shellGold: {
      about: 'Golden spots sparkle across a deep blue eggshell just before it hatches.',
      colors: ['#17395a', '#ffae06', '#ffb900', '#fff4b0'],
      params: { radius: 0.61, width: 0.8, count: 84, size: 0.093, spin: 0.18 },
      parts: {
        specks: { off: true },
        egg: { size: 2.35 },
        glints: { colors: ['#ffad09', '#d58500', '#ffb500', '#fff59e'], size: 1.35, speed: 1.18 },
      },
    },
  },
  build(fx) {
    const { radius, width, count, reach, size, spin, gather } = fx.p as Record<'radius' | 'width' | 'count' | 'reach' | 'size' | 'spin' | 'gather', number>;
    const calm = fx.reduced;
    const phase = fx.rand.next();
    const turn = (phase < 0.5 ? -1 : 1) * spin * (calm ? 0.14 : 1);
    const grain = size * (fx.look.sprites.mote === 'glow' ? 1.95 : fx.look.theme.pixel > 0 ? 0.62 : 1.05);
    const envelope = fade(0.1, 0.2);
    const arrive = (u: number) => ease.smooth(clamp01(u / gather));
    const pulse = keys([0, 0], [0.3, 0.12], [0.68, 1], [0.8, 0.48], [1, 0]);

    // The outer cloud reaches the shell after the inner dust has settled.
    for (let i = 0; i < 3; i++) {
      const start = radius + reach * (calm ? 0.34 : 1) * (0.46 + i * 0.27);
      const stop = radius * (1.04 + 0.1 * i);
      fx.sprites({
        name: 'specks', sprite: 'mote', count: count * fx.intensity * (0.27 + 0.06 * i),
        from: { shape: 'ring', r: start }, emit: 0.38, life: [1.42 + 0.11 * i, 1.63 + 0.12 * i],
        size: [grain * 0.58, grain * 1.24], sizeOver: fade(0.13, 0.25),
        color: i === 1 ? ['secondary', 'primary', 'primary'] : ['accent', 'accent', 'accent', 'core'],
        glow: 0.72, orbit: [turn * 0.62, turn * 1.26],
        wobble: { amp: (calm ? 0.025 : 0.13) * reach, freq: 0.52 + phase * 0.38 },
        pull: { to: [0, 0], over: u => arrive(u) * (1 - stop / start) },
      });
    }
    fx.shape(gatheredEgg, {
      name: 'egg', color: 'primary', color2: 'secondary', color3: 'core', glow: 0.08,
      size: u => radius / 0.88 * ease.smooth(envelope(u)) * (1 + (calm ? 0 : 0.055) * pulse(u)),
      p: { width, gleam: pulse, phase: phase * 9 },
    });
    fx.sprites({
      name: 'glints', sprite: 'flare', at: 1.04, emit: 0.69, life: [0.49, 0.61],
      count: count * fx.intensity * 0.21, from: { shape: 'ring', r: radius * 1.12 },
      orbit: turn * 0.41, size: [grain * 1.3, grain * 2.15], sizeOver: fade(0.44, 0.54),
      color: ['accent', 'core', 'primary'], glow: 0.85,
    });
    fx.sound('shield', { volume: 0.24, pitch: 1.3 });
    fx.sound('pop', { at: 1.62, volume: 0.19, pitch: 1.55 });
  },
});
