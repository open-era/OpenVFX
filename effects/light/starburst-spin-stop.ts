import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Controls = 'radius' | 'points' | 'turns' | 'brake' | 'pause' | 'shortRay' | 'heart';

function build(fx: Fx<Controls>): void {
  const { radius, points, turns, brake, pause, shortRay, heart } = fx.p as Record<Controls, number>;
  const r = radius * Math.sqrt(fx.intensity);
  const height = r * 1.08;
  const center: [number, number] = [0, height * Math.sqrt(0.75)];
  const n = Math.round(points);
  const rest = fx.rand.angle();
  const arc = TAU * turns * (fx.reduced ? 0.045 : 1);
  const fadeAt = brake + pause;
  const flat = fx.look.solid > 0;
  const open = (u: number) => ease.outCubic(Math.min(1, u / (fx.reduced ? 0.18 : 0.1)));
  // Angular velocity reaches zero at brake. Nothing moves again during the hold.
  const angle = (u: number) => rest - arc * Math.max(0, 1 - u / brake) ** 2;
  const remaining = (u: number) => 1 - ease.smooth(Math.max(0, Math.min(1, (u - fadeAt) / (0.97 - fadeAt))));
  const reach = (u: number) => r * open(u) * (flat ? remaining(u) : 1);
  const opacity = (u: number) => flat ? 1 : remaining(u);

  fx.shape(glow, {
    name: 'halo', pos: center, size: u => reach(u) * (flat ? 0.48 : 1.02), color: 'secondary', color2: 'primary',
    alpha: u => (flat ? 0.5 : 0.65) * remaining(u), glow: 0.72, p: { power: flat ? 1.4 : 2.3 },
  });

  // Map the face of the star onto an inclined plane, with alternating rays pitched
  // towards and away from it. The normal offsets cancel in the front projection.
  for (let i = 0; i < n * 2; i++) {
    const short = i % 2 === 1;
    const offset = i * Math.PI / n;
    const depth = (short ? -0.53 : 0.3) + fx.rand.range(-0.1, 0.1);
    const ray = short ? shortRay : i === 0 ? 1 : fx.rand.range(0.74, 0.91);
    const length = Math.hypot(1, depth);
    const slope = Math.sqrt(0.75);
    const tint = short ? 'accent' : i % 4 === 2 ? 'secondary' : 'primary';
    fx.mesh({
      name: short ? 'innerRays' : 'points', geometry: 'spikes', count: 1, variation: 0,
      pos: [0, 0, height], size: u => reach(u) * ray * length,
      rot: u => {
        const a = angle(u) + offset;
        return Math.atan2(0.5 * Math.sin(a) + slope * depth, Math.cos(a));
      },
      tilt: u => Math.acos((slope * Math.sin(angle(u) + offset) - 0.5 * depth) / length),
      color: i === 0 ? 'core' : tint, color2: short ? 'accent' : i === 0 ? 'primary' : 'secondary', color3: short ? 'primary' : 'core',
      rim: 0.36, emissive: 0.32, alpha: opacity,
      fallback: i > 1 ? 'none' : { shape: burst, spec: {
        pos: center, size: u => reach(u) * (short ? shortRay : 1), rot: u => angle(u) + offset,
        color: tint, color2: short ? 'primary' : 'secondary', alpha: opacity,
        p: { spikes: n, sharp: 1.3, jitter: 0.12, inner: 0.17, radius: 1 },
      } },
    });
  }

  fx.shape(burst, {
    name: 'heart', pos: center, size: u => reach(u) * heart, rot: angle, color: 'secondary', color2: 'core',
    alpha: opacity, glow: 0.8, p: { spikes: n, sharp: 1.35, jitter: 0, inner: 0.37 },
  });
  fx.light({ name: 'halo', pos: center, color: 'primary', radius: r * 1.8, intensity: u => 0.42 * open(u) * remaining(u) });
  fx.signal('settled', brake * fx.duration);
  fx.sound('hit', { at: brake * fx.duration, volume: 0.32, pitch: 1.55 });
}

export default defineEffect({
  id: 'light.starburst-spin-stop', title: 'Starburst spins to a stop', category: 'light',
  use: 'Place on a reward as it appears so the spinning star stops on the reveal, holds still and then fades away.',
  find: {
    en: ['starburst stops spinning then fades', 'rotating star slows to a stop', 'star flare holds still then fades out', 'spinning reward glint'],
    zh: ['星芒停止旋转后淡出', '旋转星光减速定格', '奖励星芒渐隐'],
  },
  events: ['hit.crit'], timing: 'once', duration: 2, center: [0, 1.36], extent: 1.65, extentMax: 2.65,
  kind: 'glow', objects: [], elemental: true,
  params: {
    radius: { default: 1.45, min: 0.85, max: 2, about: 'Reach of the longest star point in units.' },
    points: { default: 5, min: 3, max: 7, about: 'Number of long rays, each paired with a shorter ray.' },
    turns: { default: 0.85, min: 0.3, max: 1.35, about: 'Revolutions before the star comes to rest.' },
    brake: { default: 0.47, min: 0.32, max: 0.58, about: 'Fraction of the play spent slowing to a stop.' },
    pause: { default: 0.18, min: 0.08, max: 0.26, about: 'Fraction of the play held still at full brightness before fading.' },
    shortRay: { default: 0.62, min: 0.45, max: 0.8, about: 'Length of the inset rays relative to the longest point.' },
    heart: { default: 0.46, min: 0.3, max: 0.68, about: 'Radius of the hot central flare as a share of the star.' },
  },
  variants: {
    compass: { about: 'Four clean blue points line up after a short turn for a navigation cue.', colors: ['#47caff', '#24429c', '#9bfffc'], params: { points: 4, turns: 0.35, shortRay: 0.46 } },
    sun: { about: 'A broad golden burst with many close rays holds over a major prize.', colors: ['#ffb828', '#ff5838', '#fff172'], params: { points: 7, shortRay: 0.78, heart: 0.65, pause: 0.25 } },
    quick: { about: 'A small three-point spark stops early for a fast pickup.', speed: 1.45, params: { points: 3, radius: 0.92, brake: 0.34, turns: 0.5 }, parts: { halo: { off: true } } },
  },
  build, reduced: build,
});
