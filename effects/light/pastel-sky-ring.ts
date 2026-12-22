import { defineEffect } from '../../core/index.ts';

const duration = 2.25;
const turn = 2 * Math.PI;
const smooth = (x: number) => {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
};
const envelope = (u: number) => smooth(u / 0.19) * smooth((0.96 - u) / 0.24);

// A shallow rising 3D flight path. The hoop pitches into space and turns slightly toward the viewer at the crest.
function point(u: number, angle: number, radius: number, travel: number, arch: number, openness: number): [number, number, number] {
  const t = 0.68 * u + 0.32 * smooth(u);
  const x = radius * Math.cos(angle);
  const sinA = Math.sin(angle);
  const open = openness * (0.8 + 0.2 * Math.sin(Math.PI * t));
  const y = radius * sinA * open;
  const tilt = 0.35 - 0.22 * t;
  const pitch = Math.sqrt(Math.max(0.08, 1 - open * open));
  const z = radius * sinA * pitch * (0.85 + 0.15 * Math.cos(Math.PI * t)) + 0.46 * radius * (Math.sin(Math.PI * t) - 0.5);
  return [travel * (2 * t - 1) + x * Math.cos(tilt) - y * Math.sin(tilt),
    arch * (Math.sin(Math.PI * t) - 0.55) + x * Math.sin(tilt) + y * Math.cos(tilt),
    z];
}

export default defineEffect({
  id: 'light.pastel-sky-ring',
  title: 'Pastel ring sweeping across the sky',
  category: 'light',
  use: 'Place midway along a celebratory flyover to send a pearly hoop from left to right above the horizon.',
  find: {
    en: ['pastel ring sweeping across sky', 'iridescent halo flyover', 'pearlescent rainbow hoop', 'dreamy sky sweep', 'trailing light ring'],
    zh: ['划过天空的粉彩光环', '彩虹光圈飞掠', '珠光圆环', '梦幻天空光轨'],
  },
  events: ['levelup', 'victory'],
  timing: 'once', duration: 2.4, extent: 4.4, extentMax: 6.1,
  kind: 'rings', objects: [],
  params: {
    radius: { default: 1.52, min: 1.1, max: 2.1, about: 'Radius of the flying hoop at full bloom.' },
    travel: { default: 2.45, min: 1.2, max: 3.4, about: 'Horizontal distance from the midpoint to either end of the flight.' },
    arch: { default: 1.32, min: 0.35, max: 2.2, about: 'Height gained on the way to the crest.' },
    openness: { default: 0.78, min: 0.48, max: 1, about: 'Height of the tilted ring relative to its span.' },
    width: { default: 0.28, min: 0.16, max: 0.42, about: 'Thickness of the layered pearly rim.' },
    wake: { default: 0.22, min: 0.09, max: 0.36, about: 'Fraction of the flight traced by the trailing streamers.' },
    count: { default: 30, min: 10, max: 60, about: 'Number of glints shed along the arc of flight.' },
  },
  variants: {
    sunrise: { about: 'A broad peach and lilac ring climbs high like a dawn rainbow.', colors: ['#ffb49d', '#bb96e9', '#ffdf9c', '#fff0dd'], params: { arch: 2.1, width: 0.4, radius: 1.85 } },
    iceSkim: { about: 'A fine mint halo skims low with long blue ribbons in its wake.', colors: ['#acffea', '#789ce3', '#c7ecff'], speed: 1.32, params: { arch: 0.45, openness: 0.5, wake: 0.35, width: 0.19 } },
    daydream: { about: 'A nearly round pink pearl floats a short distance in a shower of glints.', colors: ['#f6c9fc', '#b0a2ed', '#ff9fbd'], speed: 0.76, params: { travel: 1.35, openness: 1, count: 56, wake: 0.12 } },
  },
  build(fx) {
    const { radius, travel, arch, openness, width, wake, count } = fx.p as Record<'radius' | 'travel' | 'arch' | 'openness' | 'width' | 'wake' | 'count', number>;
    const weight = width * Math.sqrt(fx.intensity);
    const size = (u: number) => radius * (0.68 + 0.32 * envelope(u));
    const rim = (u: number, a: number, offset = 0) => point(u, a, size(u) + offset, travel, arch, openness);
    for (const [a, color, length] of [[1.85, 'accent', 0.82], [2.65, 'primary', 1], [4.25, 'secondary', 0.7]] as const) {
      fx.ribbon({ name: 'wake', dur: duration, color: [color, 'core', color], glow: 0.34,
        path: (s, u) => {
          const t = Math.max(0, u - (1 - s) * wake * length);
          const [x, y, z] = rim(t, a + 0.21 * Math.sin(5 * t + a));
          return [x - travel * wake * (1 - s) * smooth(u / 0.4), y, z - 0.25 * radius * wake * (1 - s)];
        },
        width: u => weight * 0.66 * envelope(u), taper: s => Math.sin(Math.PI * s * 0.76) ** 0.7,
      });
    }
    // Interleaved pale stops wash the rim with light without fixing its palette.
    fx.ribbon({ name: 'rim', dur: duration, taper: () => 1, color: ['secondary', 'accent', 'secondary', 'primary', 'secondary'],
      path: (s, u) => rim(u, turn * s + u * 1.6), width: u => weight * 1.28 * envelope(u), glow: 0.15 });
    fx.ribbon({ name: 'pearl', dur: duration, taper: () => 1, color: ['primary', 'core', 'accent', 'core', 'primary', 'core', 'secondary', 'core', 'primary'],
      path: (s, u) => rim(u, turn * s + u * 1.6, weight * 0.09), width: u => weight * 0.84 * envelope(u), glow: 0.32 });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'filaments', dur: duration, color: side > 0 ? ['accent', 'core', 'primary'] : ['primary', 'core', 'accent'],
        path: (s, u) => rim(u, side * Math.PI / 2 + 2.9 * (s - 0.5) - u * 1.9, weight * (0.85 + 0.32 * Math.sin(s * Math.PI))),
        width: u => weight * 0.41 * envelope(u), taper: s => Math.sin(Math.PI * s) ** 0.7, glow: 0.45 });
    }
    for (const axis of [0, 1]) {
      fx.ribbon({ name: 'glint', dur: duration, color: ['accent', 'core', 'core', 'primary'], glow: 0.6,
        path: (s, u) => {
          const [x, y, z] = rim(u, 1.3 - 2.3 * u);
          const d = (s * 2 - 1) * weight * (axis ? 2.5 : 1.8) * envelope(u) * (0.85 + 0.15 * Math.cos(turn * 2 * u));
          return [x + (axis ? 0 : d), y + (axis ? d : 0), z + 0.04];
        }, width: u => weight * 1.15 * envelope(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 1.55,
      });
    }
    // Small wind-borne flecks are released from the hoop, never used to position it.
    for (let i = 0; i < 6; i++) {
      const t = 0.14 + i * 0.102;
      const [fx0, fy0, fz0] = rim(t, i % 2 ? 4.5 : 2.1);
      fx.sprites({ name: 'flecks', at: duration * t, emit: 0.12, count: count * fx.intensity / 6,
        sprite: 'flare', from: { shape: 'point', at: [fx0, fy0] },
        depthOffset: (pt) => fz0 + (pt.r[3] - 0.5) * 0.4,
        life: [0.26, 0.52], speed: [0.4, 1.55], gravity: 0.8, drag: 1.4,
        size: [0.055, 0.125], sizeOver: u => Math.sin(Math.PI * u), color: ['core', 'accent', 'primary'], glow: 0.44 });
    }
    fx.sound('hit', { at: 0.44, volume: 0.12 });
  },
  reduced(fx) {
    const { radius, travel, arch, openness, width } = fx.p as Record<'radius' | 'travel' | 'arch' | 'openness' | 'width', number>;
    for (const side of [-1, 1]) {
      fx.ribbon({ name: side > 0 ? 'pearl' : 'rim', dur: duration, taper: () => 1,
        color: side > 0 ? ['primary', 'core', 'accent', 'core', 'primary'] : ['secondary', 'primary', 'secondary'],
        path: (s, u) => point(0.4 + u * 0.2, turn * s, radius + side * width * 0.28, travel, arch, openness),
        width: u => width * 0.68 * Math.sqrt(fx.intensity) * envelope(u), glow: 0.24 });
    }
    fx.sound('hit', { at: 0.44, volume: 0.12 });
  },
});
