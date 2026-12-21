import { defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { toyBumper } from '../../shapes/toy-bumper.ts';

export default defineEffect({
  id: 'impact.toy-bumper-rebound',
  title: 'Toy bumper dents then rebounds',
  category: 'impact',
  use: 'Place at the centre of a toy playfield bumper when a hit pushes its rubber face inward and it snaps back.',
  find: {
    en: ['toy bumper dents then rebounds', 'pinball rubber rail', 'springy bumper impact', 'rubber guard caves in and pops back out', 'toy collision squash and bounce'],
    zh: ['玩具保险杠凹陷后回弹', '弹球台橡胶挡板', '碰撞回弹', '弹性护栏受压复原'],
  },
  events: ['hit.light', 'hit.heavy'],
  timing: 'once', duration: 1.12, extent: 1.65, extentMax: 2.1,
  kind: 'deform', objects: ['rail', 'studs'],
  params: {
    radius: { default: 1.46, min: 1.08, max: 1.85, about: 'Half span of the bumper including room for the rounded ends.' },
    thickness: { default: 0.23, min: 0.18, max: 0.275, about: 'Rubber cross section relative to the span.' },
    amplitude: { default: 0.46, min: 0.28, max: 0.59, about: 'How far the contact patch sinks into the bumper.' },
    span: { default: 0.32, min: 0.23, max: 0.46, about: 'Width of the dent between the fixed studs.' },
    spring: { default: 0.52, min: 0.22, max: 0.72, about: 'Fraction of the dent returned as outward overshoot.' },
    compression: { default: 0.24, min: 0.16, max: 0.34, about: 'Seconds before the rubber releases.' },
    stripe: { default: 0.22, min: 0.1, max: 0.34, about: 'Width of the racing stripe on the face.' },
    count: { default: 9, min: 4, max: 18, about: 'Number of little glints kicked out on release.' },
  },
  variants: {
    foam: { about: 'A thick soft foam guard takes a broad dent and eases back slowly.', speed: 0.78, params: { thickness: 0.27, span: 0.44, compression: 0.33, spring: 0.23, count: 4 }, colors: ['#58dcbb', '#185e85', '#fff19d'] },
    pinball: { about: 'A slim, taut red rail kicks back hard with a fountain of glints.', speed: 1.22, params: { thickness: 0.18, spring: 0.71, compression: 0.16, count: 17 }, colors: ['#fa4253', '#77235b', '#ffdc59'] },
    pocket: { about: 'A short, chunky guard with a wide stripe for small toy collisions.', scale: 0.74, params: { radius: 1.12, thickness: 0.26, stripe: 0.33, amplitude: 0.33, count: 5 } },
  },
  build(fx) {
    const { radius, thickness, amplitude, span, spring, compression, stripe, count } = fx.p as Record<
      'radius' | 'thickness' | 'amplitude' | 'span' | 'spring' | 'compression' | 'stripe' | 'count', number>;
    const hit = (fx.rand.next() - 0.5) * 0.26;
    const calm = fx.reduced;
    const depth = amplitude * (calm ? 0.56 : 1) * Math.min(1.18, Math.sqrt(fx.intensity));
    const kick = calm ? 0.08 : spring;
    const duration = fx.duration;
    const dent = (u: number) => {
      const t = u * duration;
      if (t < compression) return depth * ease.smooth(Math.min(1, t / (0.82 * compression)));
      const dt = t - compression;
      if (dt < 0.17) return depth * (1 - (1 + kick) * ease.smooth(dt / 0.17));
      const phase = dt - 0.17;
      return -depth * kick * Math.cos(phase * 24) * Math.exp(-8.5 * phase);
    };
    const shrink = (u: number) => 1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.68) / 0.27)));
    const size = (u: number) => radius * shrink(u);
    fx.shape(toyBumper, {
      name: 'rail', space: 'ground', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { hit, dent, span, thickness, stripe },
    });
    // The end posts stay bolted to the playfield while the strip bends between them.
    for (const side of [-1, 1]) {
      const x = side * 0.68 * radius;
      const stud = (u: number) => radius * thickness * 0.65 * shrink(u + 0.14);
      fx.mesh({
        name: 'studs', geometry: 'dome', pos: [x, 0, 0], size: stud,
        color: 'accent', color2: 'secondary', color3: 'core', rim: 0.38, emissive: 0.06,
        fallback: { shape: disc, spec: { space: 'ground', pos: [x, 0], size: stud, color: 'secondary', color2: 'accent', p: { hole: -0.1, radius: 0.98, bloom: 0 } } },
      });
    }
    // Pressure ridges escape from the face, rather than following the return stroke.
    const release = compression + 0.14;
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'kick', space: 'ground', at: release, dur: 0.31, segments: 18,
        path: (s, u) => {
          const flight = ease.outCubic(u) * (calm ? 0.14 : 0.32);
          const a = 0.09 + 0.93 * s;
          const r = thickness + depth * kick + 0.13 + flight;
          return [radius * (hit + side * r * Math.sin(a) * 0.83), radius * r * Math.cos(a)];
        },
        width: u => 0.064 * radius * (1 - u * u), taper: s => Math.sin(Math.PI * s),
        color: ['core', 'accent', 'primary'], glow: 0.32,
      });
    }
    fx.field({
      name: 'glints', space: 'ground', at: release, sprite: 'spark', count: count * fx.intensity,
      from3d: { shape: 'box', at: [radius * hit, radius * (0.11 + thickness + depth * kick), 0.045], w: radius * span, h: 0.08, d: 0.14 },
      dir: Math.PI / 2, spread: 2.5, tilt: 0.36, speed: calm ? [0.42, 0.84] : [1.35, 3.1], gravityZ: -3.5, drag: 3.4,
      life: [0.19, 0.35], size: [0.048, 0.084], aspect: [1.4, 2.5], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], glow: 0.5,
    });
    fx.feel({ shake: 0.06 });
    fx.sound('hit', { pitch: 0.84, volume: 0.48 });
    fx.sound('hit', { at: release, pitch: 1.55, volume: 0.3 });
  },
});
