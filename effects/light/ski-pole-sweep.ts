import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

const duration = 1.16;

export default defineEffect({
  id: 'light.ski-pole-sweep',
  title: 'Ski pole light sweep',
  category: 'light',
  use: 'Centre on a ski pole in a gear pickup or equipment preview to run a glint from the grip down to the snow basket.',
  find: {
    en: ['light sweep along ski pole', 'ski pole shaft glint', 'ski stick shine', 'ski gear reflection', 'ski pole glimmer'],
    zh: ['滑雪杖扫光', '雪杖杆身反光', '滑雪杖闪光', '滑雪装备高光'],
  },
  events: ['pickup.item', 'item.drop'],
  timing: 'once', duration, extent: 1.94, extentMax: 2.55,
  kind: 'sweep', objects: ['shaft', 'grip', 'basket'],
  elemental: true,
  params: {
    length: { default: 3.7, min: 2.8, max: 4.6, about: 'Length from the top of the grip to the tip.' },
    lean: { default: 0.53, min: -0.7, max: 0.85, about: 'Angle of the shaft from upright in radians, positive with the grip to the left.' },
    width: { default: 0.125, min: 0.09, max: 0.18, about: 'Thickness of the metal shaft under the grip.' },
    basketRadius: { default: 0.27, min: 0.18, max: 0.39, about: 'Outer radius of the snow basket above the point.' },
    travel: { default: 0.76, min: 0.48, max: 0.9, about: 'Seconds the reflection takes to cross the exposed shaft.' },
    streak: { default: 0.68, min: 0.32, max: 1.05, about: 'Length of the bright reflection behind the glint.' },
    flare: { default: 0.51, min: 0.25, max: 0.74, about: 'Reach of the long rays of the travelling star.' },
    grooves: { default: 4, min: 2, max: 6, about: 'Number of raised ridges across the hand grip.' },
  },
  variants: {
    sunlit: { about: 'A warm, lingering flash for a polished display model.', colors: ['#ffb43b', '#904136', '#ffea84'], params: { travel: 0.89, flare: 0.73, streak: 1 } },
    slalom: { about: 'A short racing pole with a fast, sharp reflection.', params: { length: 3.1, lean: -0.64, basketRadius: 0.19, flare: 0.36, travel: 0.52 }, speed: 1.15 },
    overlay: { about: 'A broad blue-white glint for a game with its own upright pole.', objects: false,
      colors: ['#1985cf', '#2542a5', '#39b5ea'], blend: 'normal',
      params: { lean: 0, streak: 1.05, width: 0.18, flare: 0.74, travel: 0.88 } },
  },
  build(fx) {
    const { length, lean, width, basketRadius, travel, streak, flare, grooves } = fx.p as Record<
      'length' | 'lean' | 'width' | 'basketRadius' | 'travel' | 'streak' | 'flare' | 'grooves', number>;
    const calm = !!fx.reduced;
    const soft = fx.look.edge > 0.2;
    const c = Math.cos(lean), d = Math.sin(lean);
    const roll = fx.rand.next() * 0.42 - 0.21;
    const strap = 0.29 + fx.rand.next() * 0.09;
    const w = width * (fx.look.theme.pixel > 0 ? 1.16 : 1);
    const half = length * 0.5;
    const handle = length * 0.315, rim = -length * 0.397;
    // All fittings use the same 3D axial coordinate; the band can be played without them.
    const zLean = 0.34;
    const point = (x: number, y: number, z = 0): [number, number, number] =>
      [c * x - d * y, d * x + c * y, y * zLean + z];
    const poleTime = 1.075;
    const show = (u: number) => ease.smooth(clamp01(u / 0.09)) * ease.smooth(clamp01((0.99 - u) / 0.115));
    const metal = (u: number) => ease.smooth(clamp01(u / 0.08)) * ease.smooth(clamp01((1 - u) / 0.065));
    const reach = (u: number) => ease.smooth(clamp01((1 - u) / 0.115));
    const fitting = (x: number, y: number, u: number, z = 0) => point(x * reach(u), y * reach(u), z * reach(u));
    const solid = () => 1;
    fx.ribbon({ name: 'shaft', dur: poleTime, segments: 26, color: 'secondary',
      path: (s, u) => point(0, (-half + s * length * 0.94) * reach(u)), width: u => metal(u) * w,
      taper: s => Math.min(1, 0.64 + s * 0.46, s * 15) });
    fx.ribbon({ name: 'shaft', dur: poleTime, segments: 8, color: ['accent', 'primary', 'primary', 'accent'],
      path: (s, u) => point(-w * (0.09 + 0.06 * s), (rim + (handle - rim) * s) * reach(u), w * 0.42 * reach(u)),
      width: u => metal(u) * w * 0.54, taper: s => 0.67 + 0.33 * s });
    // A fabric loop returns to the cap, curving back into depth behind the grip.
    fx.ribbon({ name: 'grip', dur: poleTime, segments: 28, color: ['primary', 'secondary', 'primary'],
      path: (s, u) => fitting(-w * 0.52 - strap * Math.sin(s * Math.PI) * (1 + 0.44 * Math.sin(s * TAU)),
        half - length * (0.023 + 0.145 * Math.sin(s * Math.PI) ** 2 + 0.025 * s), u,
        -strap * 0.72 * Math.sin(s * Math.PI)),
      width: u => show(u) * w * 0.41, taper: solid });
    fx.ribbon({ name: 'grip', dur: poleTime, segments: 18, color: 'secondary',
      path: (s, u) => fitting(0, handle + (half - handle) * s, u), width: u => show(u) * w * 1.9,
      taper: s => 0.86 + 0.34 * Math.exp(-((s - 0.07) ** 2) * 160) + 0.4 * Math.exp(-((s - 0.92) ** 2) * 140) });
    const count = Math.round(grooves);
    for (let i = 0; i < count; i++) {
      const y = handle + (half - handle) * (0.17 + 0.63 * i / (count - 1));
      fx.ribbon({ name: 'grip', dur: poleTime, segments: 5, color: 'primary', taper: solid,
        path: (s, u) => fitting((s - 0.53) * w * 1.55, y + w * 0.26 * (s - 0.5), u, w * 0.72 * Math.sin(Math.PI * s)),
        width: u => show(u) * Math.min(w * 0.31, length * 0.058 / count) });
    }
    for (const y of [handle, half - length * 0.021, rim]) {
      fx.ribbon({ name: y === rim ? 'basket' : 'grip', dur: poleTime, segments: 4,
        color: 'accent', taper: solid,
        path: (s, u) => fitting((s - 0.5) * w * (y === rim ? 1.25 : 2.1), y, u, w * 0.68 * Math.sin(Math.PI * s)),
        width: u => show(u) * w * 0.48 });
    }
    fx.ribbon({ name: 'basket', dur: poleTime, segments: 32, color: ['primary', 'secondary', 'accent', 'primary'],
      path: (s, u) => fitting(basketRadius * Math.cos(TAU * s), rim + basketRadius * 0.32 * Math.sin(TAU * s), u,
        basketRadius * 0.9 * Math.sin(TAU * s)),
      width: u => show(u) * w * 0.5, taper: solid });
    fx.ribbon({ name: 'basket', dur: poleTime, segments: 4, color: 'secondary',
      path: (s, u) => fitting((2 * s - 1) * basketRadius, rim, u), width: u => show(u) * w * 0.31, taper: solid });

    const start = 0.085;
    const radius = flare * Math.sqrt(fx.intensity) * (calm ? 0.68 : 1);
    const progress = (u: number) => 0.56 * u + 0.44 * ease.smooth(u);
    const axis = (u: number) => handle - (handle - rim) * (calm ? 0.39 + 0.22 * progress(u) : progress(u));
    const shine = (u: number) => ease.smooth(clamp01(u / 0.14)) * ease.smooth(clamp01((1 - u) / 0.125));
    const star = (u: number) => radius * shine(u) * (0.78 + 0.22 * Math.sin(Math.PI * u));
    if (soft) {
      fx.shape(glow, { name: 'glint', at: start, dur: travel, pos: u => point(0, axis(u), w * 0.65),
        size: u => star(u) * 1.16, color: 'primary', color2: 'accent', glow: 0.9, alpha: 0.63,
        p: { power: 2.5 } });
    }
    // Clip both ends of the reflected stripe at the ferrules, not at the preview boundary.
    fx.ribbon({ name: 'reflection', at: start, dur: travel, segments: 14, color: ['accent', 'primary', 'core', 'accent'],
      path: (s, u) => point(0, Math.min(handle, axis(u) + streak) * (1 - s) + Math.max(rim, axis(u) - streak * 0.29) * s, w * 0.56),
      width: u => w * 1.32 * shine(u), taper: s => Math.sin(Math.PI * s) ** 0.64, glow: 0.64 });
    for (const cross of [false, true]) {
      const beam = cross ? 0.61 : 1;
      fx.ribbon({ name: 'glint', at: start, dur: travel, segments: 20, color: ['accent', 'core', 'core', 'core', 'accent'],
        path: (s, u) => {
          const angle = roll - lean + (cross ? Math.PI / 2 : 0) + (calm ? 0 : (u - 0.5) * 0.46);
          const span = (s * 2 - 1) * beam * star(u);
          return point(span * Math.cos(angle), axis(u) + span * Math.sin(angle), w * 0.65 + span * 0.18 * (cross ? 1 : -1));
        },
        width: u => star(u) * (cross ? 0.32 : 0.41), taper: s => (1 - Math.abs(s * 2 - 1)) ** 2.4, glow: 0.88 });
    }
    fx.sound('sparkle', { at: start + travel * 0.27, volume: 0.31, pitch: 1.23 });
  },
});
