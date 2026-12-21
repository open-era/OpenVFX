import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import { cinderShell } from '../../shapes/ash-corkscrew.ts';

export default defineEffect({
  id: 'projectile.ash-corkscrew',
  title: 'Spinning ball with an ash wake',
  category: 'projectile',
  use: 'Play at the centre of a throw along +x to leave a corkscrew of ash behind a spinning ball.',
  find: {
    en: ['spiraling ash behind spinning ball', 'corkscrew ash trail', 'spinning cinder ball', 'spiralling flakes in a projectile wake'],
    zh: ['旋转球后方的螺旋灰烬', '飞球灰烬拖尾', '旋转的炭球', '螺旋状飞灰轨迹'],
  },
  events: ['projectile.fire'],
  kind: 'vortex', objects: ['ball'], elemental: true,
  timing: 'once', duration: 1.65, extent: 3.12, extentMax: 3.9,
  params: {
    reach: { default: 4.9, min: 3.7, max: 6, about: 'Length of the throw centred on the play point.' },
    radius: { default: 0.39, min: 0.26, max: 0.55, about: 'Radius of the spinning ball.' },
    turns: { default: 3.15, min: 1.65, max: 4.4, about: 'Revolutions of the shell and its shedding edge per throw.' },
    spread: { default: 1.25, min: 0.45, max: 2.3, about: 'Radial speed of ash peeling away from the ball.' },
    count: { default: 52, min: 32, max: 70, about: 'Number of little clusters shed along the flight.' },
    flakeSize: { default: 0.073, min: 0.048, max: 0.105, about: 'Half-width of the largest flakes before they crumble.' },
    life: { default: 0.61, min: 0.39, max: 0.7, about: 'Seconds the longest-lived pieces hang in the wake.' },
    flutter: { default: 8, min: 2, max: 14, about: 'Tumbling speed of individual fragments in radians per second.' },
  },
  variants: {
    coldAsh: { about: 'Wide, pale curls of large flakes for an old burnt-out shell.', colors: ['#a4acbb', '#535065', '#f1e7d0'], params: { spread: 2.15, flakeSize: 0.1, turns: 1.9, life: 0.69 }, speed: 0.8 },
    hotPitch: { about: 'A fast pitch sheds a narrow, tightly wound coil of live cinders.', colors: ['#ff792e', '#a62d39', '#ffed9b'], params: { turns: 4.25, spread: 0.56, radius: 0.29, count: 67 }, speed: 1.22 },
    clinker: { about: 'A heavy ball throws off sparse chips that drop quickly under their weight.', params: { count: 34, flakeSize: 0.097, radius: 0.54, life: 0.47, flutter: 3 }, gravity: 2.6, speed: 0.91 },
  },
  build(fx) {
    const { reach, radius, turns, spread, count, flakeSize, life, flutter } = fx.p;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const ball = radius * k;
    const travel = reach * (calm ? 0.72 : 1);
    const flight = 0.91;
    const phase = fx.rand.range(0, TAU);
    const angle = (t: number) => phase + t * TAU * turns * (calm ? 0.46 : 1);
    const x = (t: number) => travel * (t - 0.5);
    const n = Math.round(count);
    const tumble = flutter * (calm ? 0.2 : 1);
    const shrink = keys([0, 0.55], [0.1, 1], [0.61, 0.96], [0.82, 0.66], [1, 0]);
    const weight = fx.look.theme.pixel > 0 ? 0.8 : fx.look.solid ? 1.33 : 1.96;
    const pale = fx.look.backdrop === 'light';

    // Sample a rotating hot spot on the shell. Each packet stays at its release
    // station along x, opening radially in the yz plane as the ball moves on.
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const a = angle(t);
      const y = Math.cos(a), z = Math.sin(a);
      const r = ball * 0.79;
      // View the flight axis slightly end-on in the flat projection. The far
      // half of a turn slips behind the near half rather than tracing a wave.
      const side = -0.48 * z;
      const px = x(t) - ball * 0.47;
      const projected = Math.hypot(y, side);
      const fine = i % 3 === 1;
      const name = fine ? 'powder' : i % 3 === 0 ? 'flakes' : 'cinders';
      const tint = fx.recoloured(name);
      const size = flakeSize * (fine ? 0.72 : 1) * weight * (calm ? 1.2 : 1);
      const scatter = flakeSize * (fine ? 1.8 : 0.86);
      const outward = spread * k * (calm ? 0.56 : 1);
      fx.sprites({
        name, at: t * flight, count: (fine ? 5 : 3) * fx.intensity,
        sprite: fine ? 'mote' : 'shard', life: [life * 0.74, life],
        from: { shape: 'disc', at: [px + r * side, r * y], r: scatter },
        flight: { from3d: { shape: 'sphere', at: [px + r * side, r * y, r * z * 0.88], r: scatter }, tilt: Math.atan2(z * 0.88, projected), dragZ: 1.55 },
        dir: Math.atan2(y, side), spread: fine ? 0.82 : 0.31,
        speed: [outward * 0.84 * projected, outward * 1.18 * projected],
        gravity: fine ? 0.58 : 1.32, drag: 1.55,
        rot: [-Math.PI, Math.PI], spin: [-tumble, tumble],
        size: [size * 0.58, size], aspect: fine ? 1 : [1.05, 1.68], sizeOver: shrink,
        color: fine ? 'secondary' : name === 'flakes' ? 'accent' : 'primary', glow: 0,
        each(p) {
          const face = Math.abs(Math.sin(p.r[0] * TAU + p.age * tumble));
          if (!fine) p.aspect *= 0.48 + 0.52 * face;
          if (!tint) {
            // The hot edge cools to mineral grey as each flake rolls over.
            const grey = Math.max(...p.rgb) * (pale ? 0.33 - 0.16 * z : (fine ? 0.58 : 0.8) + 0.2 * z);
            const dust = name === 'cinders' ? 0.24 + p.u * 0.7 : 0.87;
            for (const c of [0, 1, 2] as const) p.rgb[c] += (grey - p.rgb[c]) * dust;
          }
        },
      });
    }

    const end = flight + 0.12;
    const form = keys([0, 0.12], [0.07, 1], [flight / end, 1], [1, 0]);
    fx.shape(cinderShell, {
      name: 'ball', dur: end, size: u => ball * form(u) / 0.86,
      pos: u => [x(clamp01(u * end / flight)), 0],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { turn: u => angle(u * end / flight) },
    });
    fx.sound('whoosh', { at: 0.02, volume: 0.46, pitch: 0.86 });
    fx.sound('hiss', { at: flight * 0.32, volume: 0.16, pitch: 0.76 });
  },
});
