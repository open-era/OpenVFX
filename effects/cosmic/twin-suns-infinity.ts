import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { solarCrown } from '../../shapes/twin-suns-infinity.ts';

const tau = 2 * Math.PI;

function build(fx: Fx) {
  const { span, height, radius, rays, width, wake, spacing, dust } = fx.p as
    Record<'span' | 'height' | 'radius' | 'rays' | 'width' | 'wake' | 'spacing' | 'dust', number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const phase = 0.24 + (fx.rand.next() - 0.5) * 0.075;
  const flat = fx.look.solid > 0;
  const close = { size: keys([0, 1], [0.28, 0.84], [0.8, 0]) };
  const dim = { size: keys([0, 1], [0.21, 0.8], [0.46, 0]), alpha: keys([0, 1], [0.32, 1], [0.46, 0]) };

  // The two passages through the centre lie on opposite sides of the focal plane.
  const orbit = (turn: number): Vec3 => {
    const a = turn * tau;
    return [span * k * Math.sin(a), height * k * Math.sin(2 * a), 0.48 * k * Math.cos(a)];
  };
  const project = (turn: number): Vec2 => {
    const [x, y, z] = orbit(turn);
    const scale = 1 / (1 - 0.17 * z / k);
    return [x * scale, y * scale];
  };
  const time = (u: number) => phase + (calm ? 0.014 * Math.sin(tau * u) : u);
  const stroke = width * k * (flat ? 1.22 : 1);
  fx.ribbon({ name: 'orbit', path: (s, u) => project(s + time(u)), segments: 112, taper: () => 1,
    color: ['secondary', 'primary', 'secondary', 'accent', 'secondary'], width: stroke * 0.84,
    glow: 0.28, alpha: flat ? 1 : 0.86, close: dim });

  // The dust sits in small volumes along the track, not on the painted line.
  for (let i = 0; i < 8; i++) {
    const at = orbit((i + 0.5) / 8);
    fx.field({ name: 'stardust', sprite: 'mote', rate: dust * fx.intensity / 8, life: 1,
      from3d: { shape: 'sphere', r: 0.19 * k, at }, speed: calm ? 0.014 : [0.07, 0.32],
      size: [0.025 * k, 0.061 * k], sizeOver: u => Math.sin(Math.PI * u),
      color: ['core', i % 2 ? 'accent' : 'primary', 'secondary'], glow: 0.8,
      close: { size: keys([0, 1], [0.32, 0]) } });
  }

  for (const side of [0, 1]) {
    const dye = side ? 'accent' : 'primary';
    const path = (s: number, u: number) => project(time(u) + side * spacing - wake * (1 - s));
    fx.ribbon({ name: 'wakes', path, segments: 64, width: stroke * 1.55, taper: s => s ** 0.7,
      color: ['secondary', dye, dye], glow: 0.55, close: dim });
    fx.ribbon({ name: 'threads', path, segments: 64, width: stroke * 0.48, taper: s => s,
      color: [dye, 'core'], glow: 0.78, close: dim });
  }
  for (const side of [0, 1]) {
    const dye = side ? 'accent' : 'primary';
    const turn = (u: number) => time(u) + spacing * side;
    const pos = (u: number) => project(turn(u));
    const size = (u: number) => radius * k * (1 + 0.12 * Math.cos(turn(u) * tau));
    const spin = (u: number) => (side ? -1 : 1) * tau * (calm ? phase : phase + u);
    fx.shape(solarCrown, { name: 'corona', pos, size: u => 2.45 * size(u), rot: spin,
      p: { rays: Math.round(rays), sweep: spin, reach: flat ? 0.94 : 1 },
      color: dye, color2: 'secondary', color3: 'core', glow: 0.58, close });
    fx.shape(disc, { name: side ? 'sunset' : 'sunrise', pos, size: u => size(u) * 1.68,
      color: dye, color2: 'core', glow: 0.76, p: { radius: 0.58, hole: -0.1, bloom: 0.5 }, close });
  }
  fx.sound('whoosh', { loop: true, volume: 0.18, pitch: 0.76 });
}

export default defineEffect({
  id: 'cosmic.twin-suns-infinity', title: 'Twin suns tracing an infinity loop', category: 'cosmic',
  use: 'Place the crossing over a bonded pair or an invulnerable character to show their lasting connection.',
  find: {
    en: ['twin suns tracing infinity loop', 'two stars following a figure eight', 'binary solar orbit', 'endless double sun trails'],
    zh: ['双日描绘无穷符号', '双星沿八字轨道运行', '双太阳无限循环', '双星光轨'],
  },
  events: ['invincible'], timing: 'loop', duration: 4, release: 0.6, attack: 0.16,
  extent: 2.56, extentMax: 3.3, elemental: true, kind: 'glow', objects: [],
  params: {
    span: { default: 1.85, min: 1.45, max: 2.3, about: 'Horizontal reach of each lobe from the crossing.' },
    height: { default: 0.76, min: 0.55, max: 1.1, about: 'Height of the arches above and below the centre.' },
    radius: { default: 0.23, min: 0.16, max: 0.32, about: 'Radius of each luminous solar disc.' },
    rays: { default: 9, min: 5, max: 14, about: 'Number of long rays around each sun.' },
    width: { default: 0.092, min: 0.065, max: 0.15, about: 'Thickness of the orbital trace and trailing light.' },
    wake: { default: 0.43, min: 0.22, max: 0.58, about: 'Fraction of an orbit retained in each bright wake.' },
    spacing: { default: 0.41, min: 0.33, max: 0.44, about: 'Time between the suns as a fraction of a full orbit.' },
    dust: { default: 48, min: 18, max: 96, about: 'Number of drifting sparks released along the track per second.' },
  },
  variants: {
    solstice: { about: 'Large slow suns cast amber rays over a broad path for a summer blessing.',
      colors: ['#ff9833', '#c63d24', '#ffcf45', '#fff8d3'], speed: 0.68, params: { span: 2.24, radius: 0.31, rays: 12, width: 0.13 } },
    polar: { about: 'Fine icy stars climb tall arches above a dense veil of frost.',
      colors: ['#5fdfff', '#4067dc', '#a394ff', '#eaffff'], params: { height: 1.08, dust: 91, radius: 0.17, rays: 6, width: 0.07 } },
    quickstep: { about: 'Two close companions race around a compact circuit with short tails.',
      speed: 1.48, params: { span: 1.5, height: 0.6, wake: 0.23, spacing: 0.34, dust: 22 },
      parts: { threads: { off: true } } },
  },
  build, reduced: build,
});
