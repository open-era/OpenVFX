import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Controls = 'rate' | 'size' | 'radius' | 'lift' | 'turns' | 'flutter' | 'dust';

const plume = (calm: boolean) => (fx: Fx<Controls>) => {
  const { rate, size, radius, lift, turns, flutter, dust } = fx.p as Record<Controls, number>;
  const flat = fx.look.solid > 0;
  const paleGround = fx.look.backdrop === 'light';
  const weight = size * (flat ? (fx.look.theme.pixel > 0 ? 0.76 : 0.94) : 1.72) * (calm ? 1.18 : 1);
  const spin = turns * TAU / 3 * (calm ? 0.22 : 1);
  const tumble = flutter * (calm ? 0.18 : 1);
  const close = { size: keys([0, 1], [flat ? 0.33 : 0.82, 0]) };
  const unfold = keys([0, 0], [0.09, 0.86], [0.28, 1], [0.69, 0.91], [0.9, 0.53], [1, 0]);

  // Two narrow streams enter opposite sides of the column. Smaller pieces ride
  // the faster inside current; broad pieces show their edges as they roll.
  for (const [name, role, side, width, scale, speed, fraction] of [
    ['powder', 'secondary', -1, 0.56, 0.69, 1.08, dust],
    ['char', 'primary', 1, 0.88, 0.93, 0.94, 0.76],
    ['flakes', 'accent', -1, 1, 1, 1, 1],
  ] as const) {
    const painted = fx.recoloured(name);
    const r = radius * width * (calm ? 0.78 : 1);
    const s = weight * scale;
    const scatter = name === 'powder' ? 0.62 : 0.36;
    const angular = spin * speed;
    fx.sprites({
      name, sprite: name === 'powder' ? 'mote' : 'shard',
      rate: rate * fraction * fx.intensity, life: [2.72, 3],
      from: { shape: 'box', w: scatter * radius * 1.8, h: 0.19, at: [side * r, 0] },
      // A distant lateral target gives x = side * r * cos(theta) without rotating gravity; depthOffset supplies the z sine wave for a true 3D helix.
      pull: { to: [-15 * side * r, 0], over: u => (1 - Math.cos(angular * 3 * u)) / 16 },
      depthOffset: (pt) => side * r * Math.sin(angular * 3 * pt.u) + (pt.r[3]! - 0.5) * scatter * radius * 0.9,
      gravity: -3.2 * lift * speed * (calm ? 0.68 : 1), drag: 2.6,
      wobble: { amp: 0.018 * tumble, freq: 0.83 },
      rot: [-Math.PI, Math.PI], spin: [-tumble, tumble],
      size: [0.052 * s, 0.103 * s], aspect: [1.05, 1.72], sizeOver: unfold,
      color: role, glow: 0, close,
      each(p) {
        const face = Math.abs(Math.sin(p.r[0] * TAU + p.age * tumble * (0.64 + p.r[1] * 0.48)));
        p.aspect *= 0.4 + 0.6 * face;
        if (!painted) {
          // Dry ash reflects almost no hue; preserve the role's brightness and
          // a trace of its tint, but leave a game's own palette untouched.
          const [red, green, blue] = p.rgb;
          const value = Math.max(red, green, blue) * (paleGround ? 0.36 : name === 'char' ? 0.61 : 0.94);
          for (const i of [0, 1, 2] as const) p.rgb[i] = 0.09 * p.rgb[i] + 0.91 * value;
        }
      },
    });
  }
  fx.sound('whoosh', { loop: true, volume: 0.09, pitch: 0.56 });
};

export default defineEffect({
  id: 'ambient.ash-spiral',
  title: 'Pale ash spiraling up',
  category: 'ambient',
  use: 'Place at a cooling fire pit or chimney mouth to lift pale flakes in a twisting column of warm air.',
  find: {
    en: ['pale ash flakes spiraling up', 'white ash swirling upward', 'ash flurries rising from a fire pit', 'spiralling chimney ash', 'ash updraft'],
    zh: ['灰白色灰烬螺旋上升', '盘旋升起的灰烬', '炉灰随热气上扬', '烟囱飘出的白灰'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 3, release: 0.9,
  center: [0, 1.45], extent: 1.98, extentMax: 3.1,
  kind: 'vortex', objects: [],
  params: {
    rate: { default: 12, min: 7, max: 21, about: 'Large pale flakes lifted each second, with char and powder in proportion.' },
    size: { default: 1, min: 0.72, max: 1.35, about: 'Size of the pieces carried on the draft.' },
    radius: { default: 0.49, min: 0.22, max: 0.82, about: 'Radius of the outer curl around the rising air.' },
    lift: { default: 1, min: 0.72, max: 1.22, about: 'Strength of the buoyancy carrying the ash upward.' },
    turns: { default: 1.36, min: 0.72, max: 2.1, about: 'Turns around the column during a full flight.' },
    flutter: { default: 3.2, min: 0.8, max: 5.6, about: 'How quickly the flakes roll on edge and slip sideways.' },
    dust: { default: 1.25, min: 0.4, max: 2.2, about: 'Amount of fine ash rising between the broad flakes.' },
  },
  variants: {
    lastCoals: { about: 'A few broad flakes turn lazily above a dying fire.', speed: 0.72, params: { rate: 7, size: 1.32, turns: 0.8, lift: 0.76, dust: 0.45 } },
    chimney: { about: 'A fast, tight corkscrew of powder rushes out of a narrow flue.', speed: 1.28, params: { radius: 0.24, rate: 19, size: 0.8, lift: 1.18, turns: 1.95, dust: 2 } },
    redEmbers: { about: 'Warm sparks turn among the cinders when a gust stirs the fire.', colors: ['#be5b38', '#f29650', '#ffe2ac'], params: { radius: 0.76, flutter: 5.1, turns: 1.1 }, parts: { powder: { off: true } } },
    sootVortex: { about: 'Dark flakes of char spiral upward around a dense stream of coal dust.', colors: ['#353537', '#68696f', '#494a50'], params: { rate: 18, radius: 0.46, turns: 1.7, lift: 1.08, dust: 1.8, flutter: 2.3 } },
    ventPlume: { about: 'A dense plume of grey ash rises from a volcanic vent and bends downwind.', colors: ['#2e2a29', '#5a5450', '#90867d'], wind: 3.1, params: { rate: 18, size: 1.25, radius: 0.38, lift: 0.88, turns: 0.72, flutter: 2.6, dust: 2.05 } },
  },
  build: plume(false),
  reduced: plume(true),
});
