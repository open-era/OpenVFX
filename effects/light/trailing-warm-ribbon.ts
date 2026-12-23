import { defineEffect, ease, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Param = 'strands' | 'length' | 'width' | 'sway' | 'curl' | 'glow' | 'sparkle' | 'rise';

const SPAN = 1.5;

export default defineEffect({
  id: 'light.trailing-warm-ribbon',
  title: 'Trailing warm light ribbon',
  category: 'light',
  use: 'A glowing warm ribbon of light swept across the screen with a long fading tail: a lantern or drone light trail, a wish streak, a night-sky path marker. Place it centred on the path.',
  find: {
    en: ['trailing warm light ribbon', 'ribbon of light trail', 'glowing light streamer', 'drone light trails', 'light painting ribbon'],
    zh: ['拖尾暖光丝带', '光带', '无人机灯光轨迹'],
  },
  events: [],
  timing: 'once',
  duration: 1.8,
  extent: 2.6,
  extentMax: 2.9,
  kind: 'trail',
  objects: [],
  params: {
    strands: { default: 1, min: 1, max: 5, about: 'How many parallel ribbons are drawn (1 to 5).' },
    length: { default: 0.7, min: 0.25, max: 0.95, about: 'How much of the path the ribbon shows behind its bright head.' },
    width: { default: 0.8, min: 0.15, max: 1.1, about: 'How thick each ribbon is at its widest.' },
    sway: { default: 0.5, min: 0, max: 0.9, about: 'How tall the waves of the path are (0 for a straight line).' },
    curl: { default: 1.2, min: 0.5, max: 2.5, about: 'How many waves the path makes from end to end.' },
    glow: { default: 0.8, min: 0.2, max: 1.4, about: 'How strongly the ribbon and its head glow.' },
    sparkle: { default: 14, min: 0, max: 40, about: 'How many sparks the head sheds (0 for none).' },
    rise: { default: 0.3, min: -0.4, max: 0.8, about: 'How much the whole path climbs from start to end (negative sinks).' },
  },
  variants: {
    drone: {
      about: 'Several thin cool-white strands, like a formation of drones painting a light trail.',
      colors: ['#bfe6ff', '#ffffff', '#7fb8ff'],
      params: { strands: 3, width: 0.55, sway: 0.25, sparkle: 0, length: 0.85 },
    },
    lantern: {
      about: 'A fat slow amber ribbon with many embers, like a festival lantern streamer.',
      colors: ['#ff9a2e', '#ffd36b', '#ff5a1f'],
      params: { width: 1.0, sparkle: 36, length: 0.8, curl: 0.7, glow: 1.2 },
    },
    whip: {
      about: 'A short, tight, energetic ribbon with deep waves and a quick head.',
      colors: ['#e8590c', '#d6336c', '#f08c00'],
      params: { length: 0.7, curl: 1.8, sway: 0.5, width: 1.1, sparkle: 30 },
    },
    lanternPulse: {
      about: 'A fan of slender amber ribbons sweeping slowly together under a strong warm glow, like lantern light pulsing across hanging streamers.',
      colors: ['#ff9f2e', '#ffe08a', '#ff6212'],
      params: { strands: 5, width: 0.7, sway: 0.6, curl: 0.85, length: 0.88, glow: 1.3, sparkle: 22, rise: 0.1 },
      speed: 0.78,
    },
    wheatGarland: {
      about: 'Several narrow straw-gold ribbons swing in deep broad waves like a wheat garland, with loose streaming tails and scattered chaff.',
      colors: ['#dfa946', '#f5e3a3', '#a36a24', '#fff2c2'],
      params: { strands: 4, width: 0.56, sway: 0.9, curl: 0.75, length: 0.88, glow: 1.05, sparkle: 24, rise: 0.18 },
      speed: 0.82,
    },
    fallingLantern: {
      about: 'A warm amber ribbon sinks as it crosses the screen, shedding floating embers like a lantern falling through the night.',
      colors: ['#ff9a2e', '#ffd36b', '#ff6a1a', '#fff0b8'],
      params: { width: 0.82, sway: 0.28, curl: 0.66, length: 0.92, glow: 1.28, sparkle: 32, rise: -0.4 },
      speed: 0.92,
    },
  },
  build(fx: Fx<Param>) {
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(1, Math.round(fx.p.strands));
    const len = fx.p.length;
    const amp = fx.p.sway;
    const curl = fx.p.curl;
    const rise = fx.p.rise;
    const w = fx.p.width * (n > 1 ? 1 - 0.1 * n : 1);
    const gap = 0.16 + 0.08 * fx.p.width;

    const pt = (t: number, i: number): [number, number] => {
      const off = (i - (n - 1) / 2) * gap;
      const x = lerp(-SPAN, SPAN, t) * k;
      const y = (amp * Math.sin(t * TAU * curl * 0.5 + i * 0.35) + lerp(-rise, rise, t) + off * Math.cos(t * TAU * curl * 0.5)) * k;
      return [x, y - 0.1];
    };

    for (let i = 0; i < n; i++) {
      fx.ribbon({
        name: 'ribbon',
        dur: 1.8,
        path: (s: number, u: number) => {
          const head = ease.inOut(Math.min(1, u / 0.85));
          const tail = Math.max(0, head - len);
          return pt(lerp(tail, head, s), i);
        },
        width: (u: number) => w * (u < 0.65 ? 1 : Math.max(0, 1 - (u - 0.65) / 0.28)),
        taper: (s: number) => Math.pow(Math.sin(Math.min(1, s * 1.05) * Math.PI * 0.5), 1.2) * (0.25 + 0.75 * s) * (1 - 0.7 * Math.pow(s, 8)),
        color: ['primary', 'secondary', 'accent', 'core'],
        alpha: 0.95,
        glow: fx.p.glow,
        tail: keys([0, 0], [0.7, 0], [0.94, 1]),
        segments: 48,
      });
    }

    // Warm heat around the head and embers shed along the path.
    const bursts = 6;
    for (let b = 0; b < bursts; b++) {
      const u = (b + 0.5) / bursts;
      const t = ease.inOut(Math.min(1, (u * 0.85) / 0.85));
      const [x, y] = pt(t, Math.floor(n / 2));
      fx.sprites({
        name: 'embers',
        at: u * 0.85 * 1.8,
        from: { shape: 'disc', r: 0.15, at: [x, y] },
        sprite: 'spark',
        count: (fx.p.sparkle / bursts) * fx.intensity,
        life: [0.4, 0.9],
        speed: [0.4, 1.6],
        drag: 3,
        gravity: -0.6,
        size: [0.06, 0.12],
        sizeOver: fall(0.3),
        color: ['core', 'accent', 'primary'],
        glow: 1,
      });
    }
    const headAt = (u: number): [number, number] => pt(ease.inOut(Math.min(1, u / 0.85)), Math.floor(n / 2));
    if (fx.look.solid <= 0) fx.shape(glow, {
      name: 'halo', dur: 1.8, pos: headAt, size: (u: number) => 1.1 * k * (0.6 + 0.4 * fx.p.glow) * Math.max(0, 1 - Math.max(0, u - 0.8) / 0.2),
      color: 'secondary', color2: 'accent', alpha: 0.6,
      p: { radius: 1, power: 1.6 },
    });
    if (fx.look.solid <= 0) fx.shape(glow, {
      name: 'core', dur: 1.8, pos: headAt, size: (u: number) => 0.45 * k * Math.max(0, 1 - Math.max(0, u - 0.8) / 0.2), color: 'core', color2: 'primary',
      alpha: 1, p: { radius: 1, power: 1.2 },
    });
    fx.light({ name: 'headLight', pos: [0, 0], color: 'primary', intensity: 0.5 * fx.p.glow, radius: 2.4, close: { alpha: keys([0, 1], [0.5, 0]) } });
    fx.sound('shimmer' as Parameters<typeof fx.sound>[0]);
  },
});
