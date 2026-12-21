import { defineEffect } from '../../core/index.ts';

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.sea-slug-stripes', title: 'Sea slug stripes dim slowly', category: 'light',
  use: 'Play at the centre of a startled sea slug as the luminous bands along its back go dark.',
  find: {
    en: ['sea slug stripes dim slowly', 'nudibranch glow fades', 'bioluminescent stripes fading along a curved body', 'sea slug lights out'],
    zh: ['海蛞蝓条纹慢慢变暗', '海兔背部发光条纹渐暗', '裸鳃海蛞蝓荧光消退'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 3.6, elemental: true,
  extent: 1.85, extentMax: 2.45, kind: 'glow', objects: ['mantle', 'feelers', 'gills'],
  params: {
    length: { default: 3, min: 2.5, max: 3.8, about: 'Distance from the tapered tail to the snout.' },
    girth: { default: 1, min: 0.78, max: 1.22, about: 'Breadth of the mantle and its luminous pattern.' },
    bend: { default: 0.37, min: 0.12, max: 0.56, about: 'Depth of the curve along the back.' },
    stripes: { default: 4, min: 3, max: 6, about: 'Number of parallel luminous bands.' },
    width: { default: 0.62, min: 0.46, max: 0.76, about: 'Share of each stripe lane filled with light.' },
    linger: { default: 0.88, min: 0.68, max: 0.95, about: 'Fraction of the play before the last band goes dim.' },
    horns: { default: 0.48, min: 0.29, max: 0.68, about: 'Length of the paired sensory plumes.' },
    fan: { default: 0.38, min: 0.21, max: 0.56, about: 'Height of the gill fan near the tail.' },
  },
  variants: {
    lagoon: { about: 'Three broad turquoise bands linger in the shallows.', colors: ['#00bcae', '#162e54', '#fdc865', '#affff1'], params: { stripes: 3, width: 0.75, bend: 0.2, linger: 0.93 } },
    fireReef: { about: 'Fine orange lines cool rapidly on a curled violet slug.', colors: ['#ff7347', '#411455', '#ffd43e', '#fff1b9'], params: { stripes: 6, girth: 1.2, bend: 0.53, linger: 0.68 } },
    hatchling: { about: 'A small round hatchling with a short tail and tall feelers falls asleep.', scale: 0.72, params: { length: 2.5, girth: 1.19, horns: 0.65, fan: 0.22, stripes: 3 } },
  },
  build(fx) {
    const { length, girth, bend, stripes, width, linger, horns, fan } = fx.p as Record<
      'length' | 'girth' | 'bend' | 'stripes' | 'width' | 'linger' | 'horns' | 'fan', number>;
    const count = Math.round(stripes);
    const phase = fx.rand.range(0, Math.PI * 2);
    const curl = fx.rand.range(0.92, 1.08) * bend;
    const soft = fx.look.solid === 0;
    const scale = (u: number) => Math.sqrt(fx.intensity) * (1 - smooth((u - 0.71) / 0.27));
    const veil = (u: number) => soft ? 1 - smooth((u - 0.44) / 0.53) : 1;
    const profile = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.48)
      * (0.21 + 0.79 * smooth(s / 0.58) + 0.33 * smooth((s - 0.73) / 0.24));
    const point = (s: number, u: number, dy: number, dx = 0, dz = 0): [number, number, number] => {
      const k = scale(u);
      const y = curl * Math.sin(5.6 * s + 2.8 + 0.09 * Math.sin(phase + 4 * u)) + 0.28 * (s - 0.5);
      const z = curl * 0.95 * Math.sin(4.4 * s + 1.1 + 0.09 * Math.sin(phase + 4 * u)) + 0.26 * (s - 0.5);
      return [k * (length * (s - 0.5) + dx), k * (y + dy), k * (z + dz)];
    };

    // The frilled skirt extends beyond the smooth back; the thin end is the tail.
    fx.ribbon({ name: 'mantle', head: 1, tail: 0, segments: 40, color: ['secondary', 'accent', 'primary'],
      path: (s, u) => point(s, u, 0, 0, -0.05 * girth), width: u => 1.07 * girth * scale(u), alpha: veil,
      taper: s => profile(s) * (1 + 0.055 * Math.sin(54 * s + phase)) });
    fx.ribbon({ name: 'mantle', head: 1, tail: 0, segments: 40, color: ['secondary', 'primary', 'secondary'], glow: 0,
      path: (s, u) => point(s, u, 0, 0, 0), width: u => 0.91 * girth * scale(u), taper: profile, alpha: veil });

    for (let i = -2; i <= 2; i++) {
      const lean = i * 0.31 + fx.rand.range(-0.07, 0.07);
      fx.ribbon({ name: 'gills', head: 1, tail: 0, segments: 8, color: ['secondary', 'primary', 'accent'], alpha: veil,
        path: (s, u) => point(0.36, u, 0.19 * girth + fan * s * Math.cos(lean),
          fan * s * (Math.sin(lean) - 0.38 * s),
          0.16 * girth * profile(0.36) + fan * s * 0.58 * Math.sin(lean * 2.2)),
        width: u => fan * 0.24 * scale(u), taper: s => 0.18 + 0.82 * Math.sin(Math.PI * s) });
    }
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'feelers', head: 1, tail: 0, segments: 18, color: ['secondary', 'primary', 'accent', 'core'], alpha: veil,
        path: (s, u) => point(0.86 + side * 0.046, u, 0.18 * girth + horns * s * (1 - side * 0.13),
          horns * s * (0.39 + side * 0.3 + 0.14 * Math.sin(3 * s + u * 2)),
          0.14 * girth * profile(0.86) + horns * s * side * 0.62),
        width: u => 0.128 * scale(u) * girth, taper: s => (0.54 + 0.55 * smooth((s - 0.34) / 0.4)) * (1 - smooth((s - 0.8) / 0.2)) });
    }

    // Each stripe occupies its own track across the domed back. The outer tracks cool first, not all at once.
    for (let i = 0; i < count; i++) {
      const lane = (i + 0.5) / count - 0.5;
      const span = 0.78 * girth / count;
      const end = linger * (1 - 0.35 * Math.abs(lane));
      const dim = (u: number) => 1 - smooth((u / end) ** (soft ? 1 : 1.45));
      const arch = Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(lane) * 1.9) ** 2));
      const path = (t: number, u: number, zOff = 0): [number, number, number] => {
        const s = 0.07 + 0.85 * t + 0.08 * Math.abs(lane) * (1 - 2 * t);
        return point(s, u, profile(s) * (lane * 0.78 * girth + 0.014 * Math.sin(13 * s + phase)),
          0, profile(s) * (0.08 + 0.32 * arch) * girth + zOff);
      };
      const taper = (t: number) => profile(0.07 + 0.85 * t) * smooth(t * 9) * smooth((1 - t) * 7);
      fx.ribbon({ name: 'stripes', path: (t, u) => path(t, u, 0), taper, head: 1, tail: 0, segments: 22,
        color: i % 2 ? 'accent' : 'primary', glow: 0.45,
        width: u => span * width * scale(u) * (soft ? 1 : dim(u)), alpha: soft ? dim : 1 });
      fx.ribbon({ name: 'filaments', path: (t, u) => path(t, u, 0.03), taper, head: 1, tail: 0, segments: 22,
        color: ['accent', 'core', 'core', 'accent'], glow: 0.88,
        width: u => span * width * 0.67 * scale(u) * (soft ? 1 : Math.sqrt(dim(u))), alpha: soft ? dim : 1 });
    }
    fx.sound('hit', { volume: 0.055, pitch: 0.55 });
  },
});
