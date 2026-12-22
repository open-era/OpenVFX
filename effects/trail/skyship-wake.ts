import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Controls = 'span' | 'bank' | 'flight' | 'width' | 'wingspan' | 'count' | 'grain' | 'scatter';

function fly(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const soft = fx.look.edge > 0.2;
  const weight = Math.sqrt(fx.intensity);
  const lean = fx.rand.range(0.24, 0.54);
  const travel = p.flight;
  const life = travel + 0.6;
  // The same tangent steers the hull and spaces the two wingtip wakes through the bank.
  const angle = (s: number) => Math.atan2(4 * p.bank * (1 - 2 * s) + lean, p.span);
  const point = (s: number, ahead = 0, across = 0): Vec2 => {
    const a = angle(s), c = Math.cos(a), d = Math.sin(a);
    return [p.span * (s - 0.5) + c * ahead - d * across,
      p.bank * (4 * s * (1 - s) - 0.5) + lean * (s - 0.5) + d * ahead + c * across];
  };
  const head = (t: number) => calm ? 0.88 : clamp01(t / travel);
  const thickness = (u: number) => p.width * weight * ease.out(clamp01(u * 10)) *
    ease.smooth(clamp01((1 - u) * 2.5));
  const along = (s: number, u: number) => {
    const t = u * life;
    const tail = calm ? 0.05 : ease.smooth(clamp01((t - travel * 0.81) / (life - travel * 0.81)));
    return tail + (head(t) - tail) * s;
  };
  const band = {
    dur: life, segments: 40, taper: (s: number) => Math.sqrt(s) * (1.34 - 0.48 * s),
    path: (s: number, u: number) => point(along(s, u)),
  };
  fx.ribbon({ ...band, name: 'wake', color: ['secondary', 'primary', 'primary'],
    width: u => thickness(u) * (soft ? 2.3 : 1.18), glow: 0.65, alpha: soft ? 0.43 : 1 });
  fx.ribbon({ ...band, name: 'filament', color: ['primary', 'core'],
    width: u => thickness(u) * (soft ? 0.72 : 0.53), glow: 0.75 });
  for (const side of [-1, 1]) {
    fx.ribbon({ ...band, name: 'wingTrails', color: side > 0 ? 'accent' : 'secondary', glow: 0.6,
      path: (s, u) => point(along(s, u), 0, side * p.wingspan * (0.52 - 0.17 * s)),
      width: u => thickness(u) * (soft ? 0.55 : 0.56) });
  }

  // Deposit little pockets at the instant the ship passes, then let local winds separate the grains.
  const stations = 16;
  for (let i = 0; i < stations; i++) {
    const s = (i + fx.rand.range(0.2, 0.8)) / stations * (calm ? 0.87 : 1);
    const offset = fx.rand.range(-0.65, 0.65) * p.scatter;
    const linger = (1 - s) * travel * 0.82;
    fx.sprites({ name: 'dust', sprite: i % 3 === 0 ? 'puff' : 'mote',
      at: calm ? 0.08 + s * 0.14 : s * travel, from: { shape: 'disc', at: point(s, 0, offset), r: p.scatter * 0.52 },
      count: p.count * fx.intensity / stations, life: [0.38 + linger, 0.71 + linger], speed: [0.08, p.scatter * (calm ? 0.6 : 2.1)],
      gravity: -0.38, drag: 1.6, size: [p.grain * 0.48, p.grain],
      sizeOver: keys([0, 0.24], [0.25, 1], [0.62, 0.75], [1, 0]),
      color: i % 2 ? ['accent', 'primary'] : ['primary', 'secondary'], glow: 0.38 });
  }

  const pass = travel + 0.13;
  const scale = (u: number) => p.wingspan * ease.out(clamp01(u * 9)) * ease.smooth(clamp01((1 - u) * 6));
  const hull = (u: number, x: number, y: number) => point(head(u * pass), x * scale(u), y * scale(u));
  if (soft) fx.shape(glow, { name: 'engine', dur: pass, pos: u => hull(u, -0.35, 0),
    size: u => scale(u) * 0.95, color: 'primary', color2: 'core', glow: 0.72, p: { radius: 0.6 } });
  for (const side of [-1, 1]) {
    fx.ribbon({ name: 'ship', dur: pass, segments: 5, color: ['accent', 'secondary'],
      path: (s, u) => hull(u, 0.22 - s * 0.55, side * s * 0.5),
      width: u => scale(u) * 0.28, taper: s => 1 - 0.92 * s });
  }
  fx.ribbon({ name: 'ship', dur: pass, segments: 10, color: ['secondary', 'primary', 'core'],
    path: (s, u) => hull(u, s * 0.85 - 0.32, 0), width: u => scale(u) * 0.25,
    taper: s => Math.pow(1 - s, 0.6) * (0.8 + s) });
  fx.shape(disc, { name: 'engine', dur: pass, pos: u => hull(u, -0.29, 0),
    size: u => scale(u) * 0.32, color: 'accent', color2: 'core', glow: 0.85, p: { radius: 0.45, hole: -0.1, bloom: 0.35 } });
  fx.sound('sweep', { volume: 0.35, pitch: 0.91 / travel });
}

export default defineEffect({
  id: 'trail.skyship-wake', title: 'Skyship wake', category: 'trail',
  use: 'Center this curving light trail in open sky for a ship banking past from left to right.',
  find: {
    en: ['curving sky ship light trail', 'banking airship flyby', 'twin wingtip contrails', 'glowing aircraft wake'],
    zh: ['飞船弧形光轨', '飞行器转弯尾迹', '翼尖凝结尾迹', '空中掠过'],
  },
  events: ['dash'], timing: 'once', duration: 1.9, extent: 3.35, extentMax: 4.35,
  kind: 'trail', objects: ['ship'], elemental: true,
  params: {
    span: { default: 5.25, min: 3.6, max: 6.6, about: 'Horizontal distance of the flyby.' },
    bank: { default: 1.85, min: 0.8, max: 2.8, about: 'Height of the arch above the crossing.' },
    flight: { default: 0.98, min: 0.69, max: 1.12, about: 'Seconds the ship takes to cross the sky.' },
    width: { default: 0.23, min: 0.12, max: 0.34, about: 'Thickness of the illuminated exhaust.' },
    wingspan: { default: 0.78, min: 0.54, max: 1.12, about: 'Wingtip separation and size of the ship.' },
    count: { default: 64, min: 24, max: 160, about: 'Number of grains shed along the arc.' },
    grain: { default: 0.093, min: 0.055, max: 0.23, about: 'Largest drifting dust grain.' },
    scatter: { default: 0.32, min: 0.16, max: 0.58, about: 'Spread of the drifting dust around the path.' },
  },
  variants: {
    dustArc: { about: 'A broad arc of suspended ochre dust hangs in the sky after the ship has gone.',
      colors: ['#e5b77d', '#995637', '#ffe2ad'], params: { count: 160, grain: 0.22, scatter: 0.42, bank: 2.4, width: 0.14 },
      parts: { ship: { off: true }, engine: { off: true }, wingTrails: { off: true }, filament: { off: true }, wake: { off: true } } },
    interceptor: { about: 'A narrow red streak marks a fast low pass by a small interceptor.',
      colors: ['#ff4338', '#b62d67', '#ffb355'], params: { wingspan: 0.57, bank: 0.85, flight: 0.7, width: 0.15, count: 32 } },
    aurora: { about: 'A large ship leaves three widely spaced streams of green and violet light.',
      colors: ['#33f5be', '#7858f2', '#c2ff60'], params: { wingspan: 1.1, width: 0.32, flight: 1.1, bank: 2.65 },
      parts: { dust: {} } },
    owlSilhouette: {
      about: 'A lone broad-winged dark silhouette glides across green and violet polar lights with a trailing wake.',
      colors: { primary: '#35f0b8', secondary: '#7d5cff', accent: '#a4ff6a', core: '#e6fff2' },
      params: { wingspan: 1.12, span: 5.4, bank: 1.95, flight: 1.06, width: 0.3, count: 84, scatter: 0.38 },
      parts: {
        ship: { colors: { primary: '#080d1c', secondary: '#10182c', accent: '#1a2440', core: '#0c1326' }, glow: 0, stretch: [0.95, 1.3] },
        engine: { off: true },
        wake: { colors: { primary: '#35f0b8', secondary: '#7d5cff', accent: '#a4ff6a', core: '#e6fff2' }, glow: 1.05, size: 1.15 },
        filament: { colors: { primary: '#e6fff2', core: '#a4ff6a' }, glow: 1.1 },
        wingTrails: { colors: { accent: '#a4ff6a', secondary: '#9264ff' }, glow: 1.2, size: 1.9 },
        dust: { colors: { primary: '#42e9c0', secondary: '#a074ff', accent: '#d2ff7a' }, glow: 1.2 },
      },
    },
  },
  build(fx) { fly(fx, false); },
  reduced(fx) { fly(fx, true); },
});
