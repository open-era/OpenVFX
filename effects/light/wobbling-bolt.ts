import { defineEffect, type Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { rockingFastener } from '../../shapes/rocking-fastener.ts';

function build(fx: Fx) {
  const { wobble, turns, head, gauge, threads, flare, sparks, acceleration } = fx.p as
    Record<'wobble' | 'turns' | 'head' | 'gauge' | 'threads' | 'flare' | 'sparks' | 'acceleration', number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(-Math.PI, Math.PI);
  const cycle = (u: number) => phase + Math.PI * 2 * u * (calm ? 0.55 : turns);
  const tilt = (u: number) => wobble * Math.sin(cycle(u)) * (calm ? 0.1 : 0.65 + 0.35 * u);
  const view = (u: number) => 0.45 + (calm ? 0.012 : 0.12) * Math.cos(cycle(u));
  const scale = (u: number) => k * Math.min(1, 1 - Math.max(0, 1 - u / 0.09) ** 3,
    Math.max(0, (0.99 - u) / 0.13) ** 2);
  // Pivot at the last thread. The visible length is the projection of the tilted shaft.
  const along = (u: number, h: number): [number, number] => {
    const length = h * scale(u) * Math.sqrt(1 - view(u) ** 2);
    return [-length * Math.sin(tilt(u)), length * Math.cos(tilt(u))];
  };
  const crown = (u: number) => along(u, 1.34);
  const beats = [0, 0.25, 0.5, 0.75, 1].map(t => 0.085 + 0.755 * (t + acceleration * t * (1 - t)));
  const pulse = (u: number) => {
    if (calm) return 0.26 * Math.sin(Math.PI * u);
    let light = 0;
    for (const peak of beats) {
      const distance = Math.abs(u - peak) / (u < peak ? 0.032 : 0.06);
      light += Math.max(0, 1 - distance * distance) ** 2;
    }
    return light;
  };

  fx.shape(ring, { name: 'washer', space: 'ground', size: [u => 0.63 * scale(u), u => 0.26 * scale(u)],
    color: 'accent', color2: 'secondary', p: { width: 0.32, radius: 0.68, bloom: 0 } });
  fx.shape(burst, { name: 'rays', pos: crown, size: u => scale(u) * (head * 0.27 + (0.73 * head + flare) * pulse(u)),
    color: 'accent', color2: 'primary', rot: u => phase + tilt(u), glow: 0.55,
    p: { spikes: 9, sharp: 1.45, inner: 0.25, jitter: 0.22 } });
  fx.shape(rockingFastener, { name: 'bolt', size: scale, pos: u => along(u, 0.78), rot: tilt,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { head, gauge, threads, view, pulse } });
  fx.shape(burst, { name: 'glint', pos: crown, rot: u => tilt(u) + phase * 0.2,
    size: u => scale(u) * (0.09 + flare * 0.47 * pulse(u)), color: 'accent', color2: 'core', glow: 0.8,
    p: { spikes: 4, inner: 0.18, sharp: 1.75, jitter: 0 } });

  for (const peak of beats) {
    const [x, y] = crown(peak);
    const z = scale(peak) * 1.34 * view(peak);
    const at = peak * fx.duration;
    if (!calm) fx.field({ name: 'sparks', at, count: Math.round(sparks * fx.intensity), sprite: 'spark',
      from3d: { shape: 'sphere', at: [x, y, z], r: head * k * 0.68 }, life: [0.16, 0.32],
      speed: [1.6 * k, 3.1 * k], drag: 3, gravity: 3, size: [0.071 * k, 0.106 * k],
      sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.58 });
    fx.sound('hit', { at, pitch: 1.25 + 0.65 * peak, volume: 0.17 });
  }
}

export default defineEffect({
  id: 'light.wobbling-bolt', title: 'Wobbling bolt flashes faster', category: 'light',
  use: 'Place at a loose fastener to warn that its rocking hex head is about to break free.',
  find: {
    en: ['wobbling bolt flashes faster', 'loose bolt warning', 'shaking screw with accelerating flashes', 'blinking hex head'],
    zh: ['摇晃的螺栓闪烁加快', '松动的螺丝', '六角螺栓闪光预警'],
  },
  events: ['hit.light'], timing: 'once', duration: 3.2, elemental: true,
  extent: 2.15, extentMax: 2.8, center: [0, 0.82], kind: 'glints', objects: ['bolt', 'washer'],
  params: {
    wobble: { default: 0.34, min: 0.1, max: 0.57, about: 'Maximum sideways tilt in radians around the seated tip.' },
    turns: { default: 5, min: 2, max: 7, about: 'Number of rocking cycles during the warning.' },
    head: { default: 0.53, min: 0.4, max: 0.66, about: 'Radius of the hexagonal cap.' },
    gauge: { default: 0.2, min: 0.13, max: 0.29, about: 'Radius of the threaded shank.' },
    threads: { default: 5, min: 3, max: 8, about: 'Thread ridges per unit of shaft length.' },
    flare: { default: 0.69, min: 0.36, max: 0.93, about: 'Extra reach of the rays on each bright beat.' },
    sparks: { default: 10, min: 4, max: 22, about: 'Number of hot flecks thrown off on a beat.' },
    acceleration: { default: 0.54, min: 0.23, max: 0.58, about: 'How much the first pauses stretch relative to the last.' },
  },
  variants: {
    loose: { about: 'A thin bolt swings through a wide arc with a flurry of sparks.', params: { gauge: 0.14, wobble: 0.56, sparks: 21, turns: 6 } },
    seized: { about: 'A broad rusty bolt shudders in place with short rays.', colors: ['#db8241', '#70293a', '#ffd164'], params: { gauge: 0.29, head: 0.64, wobble: 0.12, flare: 0.37 } },
    frost: { about: 'A slim ice-blue fastener rocks slowly with brilliant long glints.', colors: ['#60daff', '#3b58ab', '#cefffd'], params: { head: 0.42, turns: 2, threads: 7, flare: 0.92, sparks: 5 } },
  },
  build, reduced: build,
});
