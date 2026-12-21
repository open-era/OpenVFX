import { defineEffect, fall, TAU } from '../../core/index.ts';

export default defineEffect({
  id: 'celebration.glitter-halo-burst',
  title: 'Glitter halo burst',
  category: 'celebration',
  use: 'Center on a reward as it appears to suspend a ring of glitter for a beat, then scatter it in all directions.',
  find: {
    en: ['suspended glitter halo explodes outward', 'floating sparkle ring burst', 'delayed radial glitter explosion', 'hovering halo shatters into stars'],
    zh: ['悬浮的闪粉光环向外炸开', '星光环爆发', '延迟爆散的亮片', '环形闪光四散'],
  },
  events: ['hit.crit'],
  timing: 'once', duration: 1.35, extent: 2.65, extentMax: 3.65,
  kind: 'spray', objects: [], elemental: true,
  params: {
    radius: { default: 0.94, min: 0.66, max: 1.25, about: 'Radius of the halo before it bursts, in units.' },
    tilt: { default: 0.52, min: 0.12, max: 1.04, about: 'Angle of the hanging ring out of the viewing plane in radians.' },
    pause: { default: 0.49, min: 0.28, max: 0.65, about: 'Seconds the glitter hangs suspended before release.' },
    count: { default: 24, min: 16, max: 32, about: 'Number of glitter clusters along the rim.' },
    grain: { default: 0.075, min: 0.052, max: 0.103, about: 'Half-width of a typical glitter flake in units.' },
    speed: { default: 8, min: 4.5, max: 11, about: 'Launch speed of the fastest glitter in units per second.' },
    spread: { default: 0.38, min: 0.1, max: 0.85, about: 'Angle in radians of each outward spray.' },
  },
  variants: {
    coronation: {
      about: 'A tilted gold crown hangs a long beat before scattering large jewels.',
      colors: ['#ffc442', '#e86b17', '#fff594'], params: { tilt: 1, grain: 0.094, pause: 0.64, count: 18 },
    },
    snowDust: {
      about: 'A dense silver-blue halo scatters slowly into fine frost.',
      colors: ['#65dcff', '#7873ee', '#edffff'], params: { count: 32, grain: 0.057, speed: 5, spread: 0.81 },
    },
    nova: {
      about: 'A tight pink ring snaps into long, sharply separated rays.',
      colors: ['#ff5198', '#ad42fa', '#ffdf88'], params: { radius: 0.69, tilt: 0.16, speed: 10.8, spread: 0.13, pause: 0.29 },
    },
  },
  build(fx) {
    const { radius, tilt, pause, count, grain, speed, spread } = fx.p as Record<
      'radius' | 'tilt' | 'pause' | 'count' | 'grain' | 'speed' | 'spread', number>;
    const n = Math.round(count);
    const phase = fx.rand.angle();
    const unit = Math.sqrt(fx.intensity);
    const r = radius * unit;
    // Keep a readable silhouette when reduced motion thins the spray and removes velocity stretch.
    const g = grain * unit * (fx.look.solid ? 0.97 : 1.36) * (fx.reduced ? 1.6 : 1);
    const launch = speed * unit * (fx.reduced ? 0.34 : 1);
    const drift = fx.reduced ? 0.35 : 1;
    const tail = Math.min(0.78, fx.duration - pause - 0.04);

    // Sample the same tilted circle for the resting grains and for their launch normals.
    for (let i = 0; i < n; i++) {
      const a = phase + TAU * (i + fx.rand.range(-0.17, 0.17)) / n;
      const x = Math.cos(a), y = Math.sin(a) * Math.cos(tilt), z = Math.sin(a) * Math.sin(tilt);
      const reach = r * fx.rand.range(0.96, 1.04);
      const dir = Math.atan2(y, x);
      const origin: [number, number, number] = [x * reach, y * reach, z * reach];
      const scatter = r * 0.105;
      const from = { shape: 'disc' as const, at: [origin[0], origin[1]] as const, r: scatter };
      const flight = { from3d: { shape: 'sphere' as const, at: origin, r: scatter }, tilt: Math.asin(z) };
      const color = i % 3 === 0 ? 'secondary' : i % 3 === 1 ? 'primary' : 'accent';
      const beat = fx.rand.angle();
      const twinkle = fx.reduced ? 0.6 : fx.rand.range(1.1, 2.2);
      const flatSpeed = launch * Math.hypot(x, y);

      fx.sprites({
        name: 'halo', sprite: 'diamond', from, flight, count: 4 * fx.intensity,
        life: pause + 0.07, speed: 0, size: [g * 0.68, g * 1.32], rot: [0, TAU], color, glow: 0.58,
        sizeOver: u => Math.min(1, 0.72 + u * 6, (1 - u) * 8),
        each(p) { p.size *= 0.82 + 0.26 * Math.cos(beat + TAU * (p.r[0] + twinkle * p.u)); },
      });
      if (i % 2 === 0) {
        fx.sprites({
          name: 'twinkles', sprite: 'star', from, flight, count: fx.intensity, life: pause + 0.04,
          speed: 0, color: i % 4 ? 'core' : 'accent', glow: 0.85, size: g * 3.15, rot: [-0.25, 0.25],
          sizeOver: u => (0.66 + 0.36 * Math.cos(beat + TAU * twinkle * u) + 0.38 * u ** 6) * Math.min(1, (1 - u) * 12),
        });
      }
      fx.sprites({
        name: 'rays', sprite: 'spark', from, flight, at: pause, count: 2 * fx.intensity,
        dir, spread: spread * 0.55, speed: [flatSpeed * 0.7, flatSpeed], drag: 4.3,
        life: [0.22, 0.4], size: [g * 0.45, g * 0.78], aspect: fx.reduced ? 2.25 : 1,
        velocityStretch: { amount: 0.74, max: 5.5 },
        sizeOver: fall(0.16), color: ['core', color, 'secondary'], glow: 0.85,
      });
      fx.sprites({
        name: 'glitter', sprite: i % 3 ? 'diamond' : 'star', from, flight, at: pause, count: 4 * fx.intensity,
        dir, spread, speed: [flatSpeed * 0.24, flatSpeed * 0.92], drag: 4.6, gravity: 1.6 * drift,
        life: [tail * 0.57, tail], size: [g * 0.72, g * (i % 3 ? 1.64 : 2.45)], spin: [-6 * drift, 6 * drift],
        color: [color, color, 'primary'], glow: 0.7, sizeOver: fall(0.45),
        alphaOver: u => Math.min(1, (1 - u) * 3.5),
        each(p) { p.size *= 0.83 + 0.32 * Math.cos(TAU * (p.r[1] + p.u * 2.3 * drift)); },
      });
    }
    fx.sound('hit', { at: pause, pitch: 1.65, volume: 0.34 });
  },
});
