import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { shrimp } from '../../shapes/shrimp-scatter.ts';

type Controls = 'count' | 'size' | 'radius' | 'height' | 'turns' | 'stagger' | 'glitter' | 'wake' | 'flick';
const duration = 3.2;
const clamp = (s: number) => Math.max(0, Math.min(1, s));

const swim = (calm: boolean) => (fx: Fx<Controls>) => {
  const { count, size, radius, height, turns, stagger, glitter, wake, flick } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(count);
  const rise = height * (calm ? 0.76 : 1);
  const angle = fx.rand.angle();
  const sweep = TAU * turns * (calm ? 0.42 : 1);
  const run = duration - stagger - 0.15;
  const envelope = keys([0, 0], [0.09, 1], [0.83, 1], [0.98, 0], [1, 0]);
  const progress = (u: number) => u + 0.026 * Math.sin(TAU * (u - 0.25)) + 0.026;

  // The current opens out from a narrow foot. Depth foreshortens the far side
  // in the side view; the glints break loose at the actual depth of the shell.
  const track = (u: number) => {
    const t = progress(clamp(u));
    const a = angle + sweep * t;
    const r = radius * (calm ? 0.65 : 1) * (0.48 + 0.52 * Math.sin(Math.PI * t));
    const z = r * Math.sin(a);
    return { x: r * Math.cos(a), y: rise * t - 0.22 * z, z };
  };
  const project = (u: number): Vec2 => {
    const { x, y } = track(u);
    return [x, y];
  };
  const heading = (u: number) => {
    const before = track(u - 0.005);
    const after = track(u + 0.005);
    return Math.atan2(after.y - before.y, after.x - before.x);
  };

  // A thread of displaced water connects the school, catching the light on the near bends.
  const swimTime = run + stagger;
  fx.ribbon({
    name: 'wake', dur: swimTime, segments: 72,
    path: (s, u) => {
      const head = clamp(u * swimTime / run);
      const tail = clamp((u * swimTime - stagger) / run);
      return project(tail + s * (head - tail));
    },
    width: u => wake * k * envelope(u), taper: s => Math.sin(Math.PI * s) ** 0.7,
    color: ['secondary', 'primary', 'accent', 'secondary'], glow: 0.32,
  });

  for (let i = 0; i < n; i++) {
    const at = stagger * i / (n - 1);
    const phase = fx.rand.next();
    const scale = size * k * (i === 0 ? 1.09 : fx.rand.range(0.84, 1));
    const curl = fx.rand.range(-0.32, -0.12);
    const shell = (u: number) => scale * envelope(u) * (1 - 0.18 * track(u).z / radius);
    fx.shape(shrimp, {
      name: 'shrimp', at, dur: run, pos: project, rot: heading,
      size: [shell, u => 1.3 * shell(u)],
      color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
      p: { phase: u => phase + u * (calm ? 1 : 4), wave: flick, curl },
    });
  }

  // Small bursts linger after each tail kick, rather than following the wake as a solid band.
  for (let j = 0; j < 22; j++) {
    const at = 0.1 + (j + fx.rand.range(0, 0.45)) * (duration - 0.75) / 21.5;
    // Select a swimmer already in the water at this instant.
    const first = Math.max(0, Math.ceil((at - run * 0.94) * (n - 1) / stagger));
    const last = Math.min(n - 1, Math.floor(at * (n - 1) / stagger));
    const swimmer = first + j % (last - first + 1);
    const u = (at - stagger * swimmer / (n - 1)) / run;
    const { x, y, z } = track(u);
    const r = 0.32 * size;
    const bright = j % 3 !== 1;
    const weight = glitter * k * (fx.look.solid > 0 ? 1.1 : 1.55);
    fx.sprites({
      name: 'glints', sprite: bright ? 'star' : 'mote', at,
      count: (bright ? 3 : 6) * fx.intensity, emit: 0.09, life: [0.26, 0.48],
      from: { shape: 'disc', at: [x, y], r },
      flight: { from3d: { shape: 'sphere', at: [x, y, z], r }, tilt: fx.rand.range(-0.7, 0.7) },
      speed: [0.28, calm ? 0.55 : 1.35], gravity: -0.75, drag: 2.1,
      rot: [-0.45, 0.45], spin: [-1.4, 1.4],
      size: bright ? [0.68 * weight, weight] : [0.18 * weight, 0.35 * weight],
      sizeOver: keys([0, 0], [0.22, 1], [0.47, 0.56], [0.6, 0.72], [1, 0]),
      color: bright ? ['accent', 'core', 'primary'] : ['primary', 'secondary'], glow: 0.72,
    });
  }
  fx.sound('shimmer', { at: 0.08, volume: 0.45, pitch: 1.08 });
  fx.sound('shimmer', { at: run * 0.72, volume: 0.28, pitch: 1.35 });
};

export default defineEffect({
  id: 'water.shrimp-spiral', title: 'Sparkling shrimp spiral', category: 'water',
  use: 'Place at the foot of an underwater current to send a school of glittering shrimp corkscrewing up it.',
  find: {
    en: ['sparkling shrimp spiraling upward', 'glittering prawn helix', 'school of shrimp swimming up', 'shrimp corkscrew wake'],
    zh: ['闪闪发光的小虾螺旋上升', '虾群盘旋上游', '小虾闪光尾迹'],
  },
  kind: 'flock', objects: ['shrimp'], events: ['water.splash'], elemental: true,
  timing: 'once', duration, center: [0, 2.15], extent: 2.93, extentMax: 4.1,
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of shrimp following the current.' },
    size: { default: 0.87, min: 0.59, max: 1.12, about: 'Half size of each swimmer including its feelers.' },
    radius: { default: 1.25, min: 0.78, max: 1.62, about: 'Radius of the widest turn in the current.' },
    height: { default: 4.3, min: 3.3, max: 5.1, about: 'Distance climbed from the foot of the current.' },
    turns: { default: 1.45, min: 0.93, max: 1.95, about: 'Revolutions each shrimp swims around the column.' },
    stagger: { default: 1.08, min: 0.82, max: 1.34, about: 'Seconds between the lead swimmer and the last one leaving.' },
    glitter: { default: 0.18, min: 0.1, max: 0.26, about: 'Radius of the largest star shed by a tail kick.' },
    wake: { default: 0.062, min: 0.028, max: 0.12, about: 'Width of the bright thread between swimmers.' },
    flick: { default: 0.86, min: 0.18, max: 1.35, about: 'Strength of the swimming tail flick.' },
  },
  variants: {
    pair: { about: 'Two large prawns drift up a broad, slow bend.', speed: 0.76, params: { count: 2, size: 1.1, turns: 0.97, radius: 1.55 } },
    whirlpool: { about: 'A tight school races up a narrow coil of water.', speed: 1.24, params: { count: 6, size: 0.61, turns: 1.9, stagger: 1.32, radius: 0.93 } },
    coral: { about: 'Coral shells scatter large glints above a low reef.', colors: ['#ff805c', '#c03762', '#ffc38c'], params: { height: 3.45, glitter: 0.25, wake: 0.033 } },
  },
  build: swim(false), reduced: swim(true),
});
