import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { buoyCan } from '../../shapes/water-buoy-wake.ts';

const close = { size: (u: number) => 1 - ease.smooth(Math.min(1, u / 0.8)) };
const tip = (s: number) => Math.sin(Math.PI * s) ** 0.62;

export default defineEffect({
  id: 'water.buoy-wake',
  title: 'Curving buoy wake',
  category: 'water',
  use: 'Anchor at a channel marker to show a current curling around its float and streaming away to the right.',
  find: {
    en: ['curving water wake around buoy', 'floating navigation marker', 'tide bending around a float', 'buoy bow wave', 'channel marker foam'],
    zh: ['浮标周围的弧形尾流', '航标绕流', '浮标水波', '水面浮标', '潮水泡沫'],
  },
  events: ['water.splash'], elemental: true,
  timing: 'loop', duration: 3, release: 0.65,
  extent: 2.72, extentMax: 3.65, center: [1.08, -0.32],
  kind: 'reflect', objects: ['buoy'],
  params: {
    radius: { default: 0.76, min: 0.55, max: 0.97, about: 'Half-size of the striped marker and its waterline.' },
    length: { default: 3.46, min: 2.1, max: 4.48, about: 'Downstream reach of the two foam tongues.' },
    bend: { default: 1.34, min: 0.36, max: 1.95, about: 'Deflection of the wake downstream of the marker.' },
    spread: { default: 0.64, min: 0.28, max: 0.94, about: 'Extra distance between the diverging tips on each side.' },
    width: { default: 0.29, min: 0.17, max: 0.4, about: 'Thickness of the curling water ridges.' },
    count: { default: 9, min: 5, max: 13, about: 'Number of broken foam streaks carried down each flank.' },
    bob: { default: 0.082, min: 0.018, max: 0.15, about: 'Vertical travel and heel of the floating marker.' },
    stripe: { default: 0.19, min: 0.095, max: 0.31, about: 'Half-height of the reflective band around the buoy.' },
  },
  variants: {
    harbor: { about: 'A sheltered harbor with short ripples and a steady marker.', speed: 0.7,
      params: { length: 2.3, bend: 0.44, width: 0.18, count: 5, bob: 0.024 } },
    ripTide: { about: 'A fast hooked tide shears past a small racing buoy.', speed: 1.32,
      params: { bend: 1.89, length: 3.75, radius: 0.61, count: 13, width: 0.36, bob: 0.13 } },
    portMarker: { about: 'A broad red port marker in deep blue water marks a turning point.',
      colors: ['#20bed4', '#164b94', '#82f1ed', '#eeffff'], parts: { buoy: { colors: { accent: '#f43827', secondary: '#822237', core: '#fff2d5' } } },
      params: { radius: 0.95, stripe: 0.27, spread: 0.88 } },
    hoverWake: { about: 'A fast white hovercraft wake banks in a wide curved spray with no marker in sight.',
      colors: ['#ffffff', '#9ddcff', '#f2fbff', '#ffffff'], speed: 1.55, intensity: 1.15, glow: 0.42,
      parts: { buoy: { off: true }, wake: { size: 1.12 }, foam: { size: 1.15 } },
      params: { length: 4.35, bend: 1.9, spread: 0.92, width: 0.4, count: 13, bob: 0.03, stripe: 0.19 } },
  },
  build(fx) {
    const { radius, length, bend, spread, width, count, bob, stripe } = fx.p as Record<
      'radius' | 'length' | 'bend' | 'spread' | 'width' | 'count' | 'bob' | 'stripe', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = TAU * fx.rand.next();
    const roll = (u: number) => Math.sin(phase + TAU * (calm ? 1 : 2) * u);
    const heave = (u: number) => bob * (calm ? 0.2 : 1) * roll(u);
    const flat = fx.look.solid > 0;
    const r = 0.91 * radius + 0.19;
    const w = k * width;
    const n = Math.max(3, Math.round(count * k));
    const water = { space: 'ground' as const, close: { ...close, alpha: close.size }, dur: 3 };

    // A quarter ellipse on each face joins a downstream curve with a horizontal tangent.
    for (const side of [1, -1]) {
      const point = (s: number, u: number, lane: number): Vec2 => {
        const t = Math.max(0, (s - 0.3) / 0.7);
        const a = Math.min(1, s / 0.3) * TAU / 4;
        const wave = Math.sin(phase + 21 * s - (calm ? 0 : TAU * 2 * u) + side * t);
        const d = r + lane * width + 0.045 * wave * (calm ? 0.25 : 1);
        const x = length * t - d * Math.cos(a);
        const y = (0.64 * d + spread * t * t + 0.125 * Math.sin(7 * t) * t) * Math.sin(a);
        return [k * x, k * (side * y - bend * t * t + 0.32 * heave(u) * (1 - t))];
      };
      const lip = (s: number) => (1 - s ** 2.5) * (0.93 + s * (0.32 * Math.sin(28 * s + phase) + 0.17 * Math.cos(43 * s + side)));
      for (let i = 0; i < 3; i++) {
        const start = 0.29 + 0.18 * i + 0.035 * fx.rand.next() + 0.04 * side;
        const offset = 0.26 + fx.rand.next() * 0.18;
        fx.ribbon({ ...water, name: 'eddies', segments: 14,
          path: (s,u) => {
            const drift = 0.026 * Math.sin(phase + side * i + (calm ? 0 : TAU * u));
            const t = start + drift + (0.14 + 0.025 * i) * s;
            const [x,y] = point(t, u, 0);
            const depth = r * 0.64 + spread * Math.max(0, (t - 0.3) / 0.7) ** 2;
            return [x, y - side * k * depth * (0.34 + offset * Math.sin(Math.PI * s) + 0.11 * s)];
          },
          width: w * (0.48 - 0.08 * i), taper: tip, color: ['secondary','primary','core'], glow: 0.16 });
      }
      fx.ribbon({ ...water, name: 'trough', segments: 38, path: (s,u) => point(s,u,-0.34),
        width: 1.6 * w, taper: lip, color: 'secondary', alpha: flat ? 1 : 0.74, glow: 0.03 });
      fx.ribbon({ ...water, name: 'wake', segments: 38, path: (s,u) => point(s,u,0.16),
        width: w, taper: lip, color: ['accent', 'primary', 'primary', 'secondary'], glow: 0.16 });
      fx.ribbon({ ...water, name: 'ripples', segments: 30, path: (s,u) => point(s,u,1.28 + 0.6 * s),
        width: w * 0.31, taper: tip, color: ['secondary', 'primary', 'accent'], glow: 0.18 });

      // Staggered needles crest at different times. Each vanishes before wrapping upstream.
      for (let i = 0; i < n; i++) {
        const start = (i + fx.rand.next()) / n;
        const lane = 2.9 * fx.rand.next() - 1.18;
        const span = 0.045 + 0.135 * fx.rand.next();
        const weight = (0.26 + 0.38 * fx.rand.next()) * w;
        const age = (u: number) => (start + (calm ? 0 : u)) % 1;
        fx.ribbon({ ...water, name: 'foam', segments: 5,
          path: (s,u) => point(age(u) * (1 - span) + span * s, u, lane + 0.12 * Math.sin(s * Math.PI)),
          width: u => weight * Math.sin(Math.PI * age(u)), taper: tip,
          color: i % 3 ? 'core' : 'accent', glow: 0.28 });
      }
    }
    fx.shape(buoyCan, { name: 'buoy', dur: 3, close,
      pos: u => [k * 0.38 * heave(u), k * heave(u)],
      size: [k * radius, 1.68 * k * radius], rot: u => -0.08 - heave(u) * 1.28,
      color: 'accent', color2: 'core', color3: 'secondary', p: { stripe }, glow: 0 });
    // Foreground water laps over the lower edge of the float.
    for (let i = 0; i < 2; i++) {
      fx.ribbon({ ...water, name: 'wash', segments: 18,
        path: (s,u) => [k * radius * (s * 2 - 1) * (0.96 + i * 0.25),
          k * (heave(u) * 0.55 - i * 0.16 - radius * 0.19 * Math.sin(s * Math.PI))],
        width: u => w * (0.43 - i * 0.18) * (1 + 0.14 * roll(u)), taper: tip,
        color: i ? 'primary' : ['primary','core','primary'], glow: 0.12 });
    }
    fx.sound('rain', { loop: true, volume: 0.19, pitch: 0.83 });
  },
});
