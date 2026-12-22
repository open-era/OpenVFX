import { defineEffect, ease, fade, keys, ramp, type Vec3 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { powderLip } from '../../shapes/slope-powder-lip.ts';

type Controls = 'radius' | 'pitch' | 'depth' | 'width' | 'travel' | 'powder' | 'grains' | 'throw';

export default defineEffect({
  id: 'impact.slope-dust-ring',
  title: 'Slope dust ring strike',
  category: 'impact',
  use: 'Place at the strike point on a bank for a white powder ring that rolls farther downhill than uphill.',
  find: {
    en: ['white slope dust ring strike', 'hillside impact', 'inclined dust shockwave', 'snow bank slam', 'chalk dust on a ramp', 'downhill powder burst'],
    zh: ['斜坡白色尘环冲击', '山坡撞击', '雪坡砸地', '斜坡扬尘', '白粉尘冲击波'],
  },
  events: ['hit.heavy', 'land'],
  timing: 'once', duration: 0.76, extent: 2.18, extentMax: 2.94,
  kind: 'rings', objects: [],
  params: {
    radius: { default: 1.55, min: 1.08, max: 2.02, about: 'Reach along the incline in character widths.' },
    pitch: { default: 0.38, min: -0.63, max: 0.65, about: 'Slope angle in radians; negative slopes fall to the right.' },
    depth: { default: 0.37, min: 0.23, max: 0.62, about: 'Projected depth of the footprint relative to its length.' },
    width: { default: 0.14, min: 0.085, max: 0.18, about: 'Thickness of the rolling powder lip.' },
    travel: { default: 0.5, min: 0.35, max: 0.62, about: 'Seconds for the wave to expand and tear open.' },
    powder: { default: 0.22, min: 0.13, max: 0.31, about: 'Size of the loose clouds spilling off the rim.' },
    grains: { default: 30, min: 12, max: 58, about: 'Number of grains kicked up by the strike.' },
    throw: { default: 1, min: 0.62, max: 1.26, about: 'Launch speed of the spray normal to the bank.' },
  },
  variants: {
    snowbank: { about: 'A deep white roll spills to the right on a steep snowy bank.', colors: ['#ffffff', '#80aecf', '#d7f5ff'], params: { pitch: -0.56, width: 0.18, powder: 0.3, travel: 0.6 } },
    chalkTap: { about: 'A quick narrow chalk print for a light heel strike.', scale: 0.7, speed: 1.28, params: { depth: 0.25, radius: 1.2, grains: 15, powder: 0.14 } },
    scree: { about: 'A broad ochre wave throws a fan of grit off a loose bank.', colors: ['#ffdb9e', '#9c5134', '#ee914b'], params: { depth: 0.55, grains: 55, throw: 1.2, radius: 1.85 } },
  },
  build(fx) {
    const { radius, pitch, depth, width, travel, powder, grains, throw: launch } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const c = Math.cos(pitch), s = Math.sin(pitch);
    const reach = radius * k;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.next() * 18;
    const run = (u: number) => reach * (0.12 + 0.88 * ease.outCubic(u));
    const drift = (u: number) => -0.32 * s * run(u);
    const slopeTilt = 0.62;
    const slopeFacing: Vec3 = [-s * slopeTilt, c * slopeTilt, Math.sqrt(1 - slopeTilt * slopeTilt)];
    // Project the bank in the side view. The lip slips downhill while its uphill side stalls.
    fx.shape(powderLip, {
      name: 'rim', dur: travel, rot: pitch, facing: slopeFacing,
      pos: u => [c * drift(u), s * drift(u)],
      size: [u => run(u) / 0.72, u => depth * run(u) / 0.72],
      color: fx.recoloured('rim') ? 'primary' : 'core', color2: 'secondary', color3: 'accent',
      p: { phase, width, grade: s, erosion: keys([0, 0], [0.36, 0.04], [0.7, 0.62], [1, 1.95]) },
      alpha: flat ? 1 : fade(0.025, 0.62), glow: 0.06,
    });
    fx.shape(burst, {
      name: 'strike', dur: 0.18, rot: pitch + 0.15 * Math.sin(phase), facing: slopeFacing,
      size: [keys([0, 0.2 * k], [0.29, 0.84 * k], [1, 0]), keys([0, 0.1 * k], [0.24, 0.57 * k], [1, 0])],
      color: fx.recoloured('strike') ? 'primary' : 'core', color2: 'primary',
      p: { spikes: 9, inner: 0.33, sharp: 1.45, jitter: 0.7 }, glow: 0.28,
    });
    // Dust detaches from the rolling edge, rather than appearing everywhere at the instant of impact.
    for (let i = 0; i < 19; i++) {
      const angle = (i + fx.rand.next() * 0.96) * Math.PI * 2 / 19;
      const onset = 0.21 + 0.24 * fx.rand.next();
      const x = Math.cos(angle) - 0.32 * s, y = depth * Math.sin(angle);
      const dx = c * x - s * y, dy = s * x + c * y;
      const ringZ = -Math.sin(angle) * run(onset) * Math.sqrt(Math.max(0.08, 1 - depth * depth)) * 0.76;
      const weight = 1 - 0.48 * s * Math.cos(angle);
      const cloud = powder * weight * k * (flat ? 1.1 : 1.68) / Math.sqrt(fx.look.chunk);
      const speed = reach * Math.hypot(dx, dy) * (1 - onset) ** 3 * 6;
      fx.sprites({
        name: 'powder', sprite: flat || i % 3 === 0 ? 'puff' : 'mote', at: onset * travel, count: 2 * fx.intensity, emit: 0.035,
        from: { shape: 'point', at: [dx * run(onset), dy * run(onset)] },
        depthOffset: (pt) => ringZ * (1 + 0.28 * pt.u) + (pt.r[0] - 0.5) * 0.22 * powder,
        life: [0.26, 0.4], dir: Math.atan2(dy, dx), spread: 0.28,
        speed: [speed * 0.8, speed * 1.14], gravity: -1.9 * k, drag: 5.2,
        size: [cloud * 0.55, cloud * 1.24], rot: [0, 6.28], spin: [-1.8, 1.8],
        sizeOver: keys([0, 0], [0.25, 1], [0.53, 0.85], [1, 0]), alphaOver: fade(0.08, 0.6),
        color: fx.recoloured('powder')
          ? ['primary', dy < 0 ? 'secondary' : 'accent', 'secondary']
          : ['core', 'core', 'primary'],
        alpha: flat ? 1 : 0.84, glow: 0.04,
      });
    }
    fx.sprites({
      name: 'spray', sprite: 'mote', at: 0.018, count: grains * fx.intensity, emit: 0.075,
      from: { shape: 'disc', r: 0.14 * k },
      depthOffset: (pt) => (pt.r[0] - 0.5) * 1.18 * k * (0.2 + 0.8 * pt.u),
      dir: pitch + Math.PI / 2, spread: 1.23, speed: [2.4 * k * launch, 5.9 * k * launch],
      gravity: 10 * k, drag: 1.8, life: [0.31, 0.54], size: [0.038 * k, 0.087 * k],
      velocityStretch: { amount: 0.32, max: 2.4 }, sizeOver: ramp(1, 0, ease.in),
      color: ['core', 'primary', 'accent'], alphaOver: fade(0.025, 0.42), glow: 0.12,
    });
    fx.feel({ shake: 0.12 });
    fx.sound('hit', { pitch: 0.74, volume: 0.64 });
  },
});
