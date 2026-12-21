import { defineEffect, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Control = 'span' | 'height' | 'slope' | 'posts' | 'gauge' | 'beads' | 'glare' | 'linger';

export default defineEffect({
  id: 'light.wet-rail-lightning',
  title: 'Lightning reflected on wet railings',
  category: 'light',
  use: 'Place at the centre of a rain-soaked railing when distant lightning catches the handrail and its dripping lower bar.',
  find: {
    en: ['lightning reflects off wet railings', 'storm flash on a wet metal handrail', 'rain beads glint on guardrail', 'lightning reflection along balcony rails'],
    zh: ['闪电映在湿栏杆上', '雨夜金属扶手反光', '护栏上的水珠闪光', '阳台栏杆映出雷光'],
  },
  events: ['weather.thunder', 'strike.lightning'],
  timing: 'once', duration: 0.96, extent: 2.85, extentMax: 3.65,
  kind: 'reflect', objects: ['railing'],
  params: {
    span: { default: 2.55, min: 1.85, max: 3.35, about: 'Half the visible length of the handrail.' },
    height: { default: 1.36, min: 0.95, max: 1.75, about: 'Gap between the bars at the middle of the railing.' },
    slope: { default: 0.46, min: -0.45, max: 0.85, about: 'Rise of the handrail from its centre to its right end.' },
    posts: { default: 4, min: 2, max: 6, about: 'Number of upright supports catching the light.' },
    gauge: { default: 0.32, min: 0.22, max: 0.45, about: 'Thickness of the upper tube in units.' },
    beads: { default: 15, min: 6, max: 23, about: 'Number of droplets clinging to the wet edges.' },
    glare: { default: 1, min: 0.55, max: 1.48, about: 'Width of the reflected streak and reach of its brightest glints.' },
    linger: { default: 0.76, min: 0.52, max: 0.91, about: 'Seconds before the last reflected light drains from the metal.' },
  },
  variants: {
    footbridge: { about: 'A long, slender footbridge with closely spaced uprights catches a distant flash.', params: { span: 3.26, posts: 6, gauge: 0.23, slope: 0.09, glare: 0.72 }, speed: 0.85 },
    downpour: { about: 'Heavy droplets sparkle under a broad flash on thick dockside pipes.', params: { beads: 23, gauge: 0.44, posts: 3, glare: 1.38, linger: 0.88 }, hue: 28 },
    stairwell: { about: 'A short climbing banister lights up sharply between two posts.', params: { slope: 0.84, span: 1.95, height: 1.08, posts: 2, linger: 0.55, beads: 8 }, speed: 1.18 },
  },
  build(fx) {
    const { span, height, slope, posts, gauge, beads, glare, linger } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const w = span * k, g = gauge * k, n = Math.round(posts);
    // Build in 3D first: the railing is a free-standing rack that recedes to the right in depth. The drawing
    // already foreshortens its right end (depth(x) below: 21% smaller per unit), so the same perspective is
    // built into space: the left end sits closer to the viewer and the right end further back, its bars and posts
    // standing along that diagonal. ZD is chosen so the real camera at 0 degrees matches that drawn scale change
    // (ratio 1.21 / 0.79 across the span). Every x/y coordinate stays exactly as drawn; only z carries the depth,
    // and the cylindrical highlights, glints and beads are pushed proud of the tube toward the viewer.
    const ZD = 0.38;
    const railNormal = Math.hypot(ZD, 1);
    const railPlane: [number, number, number] = [ZD / railNormal, 0, 1 / railNormal];
    const zAt = (x: number) => -ZD * x * w;
    const flat = fx.look.solid > 0;
    const flash = fx.reduced
      ? keys([0, 0.22], [0.23, 0.78], [0.44, 0.68], [0.94, 0])
      : keys([0, 0.12], [0.065, 1], [0.19, 0.46], [0.27, 0.84], [0.49, 0.32], [0.9, 0]);
    const shell = keys([0, 0.32], [0.09, 1], [0.32, 0.94], [0.63, 0.58], [0.94, 0]);
    const fade = flat ? 1 : shell;
    const reflected = flat ? 1 : (u: number) => Math.sqrt(flash(u) * shell(u));
    const focus = fx.rand.next() * 0.62 - 0.31;
    const depth = (x: number) => 1 - 0.21 * x;
    const rail = (x: number, row: number) => k * (slope * x + height * (0.58 - row * depth(x)));
    const edge = (s: number) => Math.min(1, 0.72 + 9 * s, 0.72 + 9 * (1 - s));
    const lens = (s: number) => Math.sin(Math.PI * s) ** 2;

    // The two bars converge towards the right. Only the facing lip of each post lights up.
    for (let i = 0; i < n; i++) {
      const x = 1.66 * i / (n - 1) - 0.83;
      const top = rail(x, 0), foot = rail(x, 1) - 0.65 * k * depth(x);
      const thick = g * depth(x) * (i === 0 || i === n - 1 ? 0.92 : 0.68);
      const side = x < focus ? 1 : -1;
      const z = zAt(x);
      fx.ribbon({ name: 'railing', dur: linger, segments: 2, path: s => [x * w, foot + (top - foot) * s, z],
        width: u => thick * shell(u), taper: s => 0.8 + 0.2 * s, alpha: fade, color: ['secondary', 'primary', 'secondary'], glow: 0 });
      fx.ribbon({ name: 'postGlints', dur: linger, segments: 4,
        path: (s, u) => [x * w + side * thick * 0.29 * shell(u), foot + (top - foot) * s, z + thick * 0.34 * shell(u)],
        width: u => 0.34 * thick * glare * flash(u), taper: s => Math.sqrt(s),
        color: ['primary', 'accent', 'core'], glow: 0.48 });
    }

    const ridge = Array.from({ length: 33 }, () => (fx.rand.next() - 0.5) * 0.53);
    for (let row = 0; row < 2; row++) {
      const tube = g * (row ? 0.68 : 1);
      const hotspot = focus + row * 0.17;
      const mass = (s: number) => depth(2 * s - 1) * edge(s);
      const line = (s: number) => rail(2 * s - 1, row);
      const zLine = (s: number) => zAt(2 * s - 1);
      fx.ribbon({ name: 'railing', dur: linger, segments: 8, path: s => [(2 * s - 1) * w, line(s), zLine(s)],
        width: u => tube * shell(u), taper: mass, color: ['secondary', 'primary', 'secondary'], alpha: fade, glow: 0 });
      fx.ribbon({ name: 'railing', dur: linger, segments: 8,
        path: (s, u) => [(2 * s - 1) * w, line(s) - tube * 0.17 * mass(s) * shell(u), zLine(s) + tube * 0.30 * mass(s) * shell(u)],
        width: u => tube * 0.42 * shell(u), taper: mass, color: ['secondary', 'accent', 'secondary', 'accent', 'secondary'], alpha: fade, glow: 0 });

      // A flattened image of the same jagged channel in both cylindrical surfaces.
      const crest = (s: number, u: number) => line(s) + tube * mass(s) * shell(u) * (0.39 + ridge[Math.round(32 * s)]!);
      const crestZ = (s: number, u: number) => zLine(s) + tube * 0.34 * mass(s) * shell(u);
      fx.ribbon({ name: 'reflection', dur: linger, segments: 32, alpha: reflected,
        path: (s, u) => [(2 * s - 1) * w, crest(s, u), crestZ(s, u)],
        width: u => tube * glare * 0.48 * flash(u), taper: mass,
        color: ['accent', 'primary', 'core', 'primary', 'accent'], glow: 0.54 });
      fx.ribbon({ name: 'reflection', dur: linger, segments: 32, alpha: reflected,
        path: (s, u) => [(2 * s - 1) * w, crest(s, u), crestZ(s, u) + 0.01],
        width: u => tube * glare * 0.27 * flash(u), taper: s => mass(s) * (1.2 - Math.abs(2 * s - 1 - hotspot) * 0.8),
        color: 'core', glow: 0.82 });

      for (const x of [hotspot, row ? -0.66 : 0.64]) {
        const r = k * glare * (x === hotspot ? 0.81 : 0.42) * (row ? 0.78 : 1);
        const y = (u: number) => rail(x, row) + tube * depth(x) * 0.39 * shell(u);
        const zglint = (u: number) => zAt(x) + tube * depth(x) * 0.39 * shell(u) + 0.02;
        if (!flat) fx.shape(glow, { name: 'glints', dur: linger, pos: (u: number) => [x * w, y(u), zglint(u)], size: [r * 1.5, r],
          facing: railPlane, color: 'primary', color2: 'accent', alpha: u => 0.58 * flash(u), glow: 0.82 });
        for (const a of [Math.atan((slope + row * height * 0.21) / span), 1.36]) {
          const reach = r * (a > 1 ? 0.72 : 1);
          fx.ribbon({ name: 'glints', dur: linger, segments: 10,
            path: (s, u) => [x * w + Math.cos(a) * reach * (2 * s - 1) * flash(u), y(u) + Math.sin(a) * reach * (2 * s - 1) * flash(u), zglint(u) + 0.01],
            width: u => r * (flat ? 0.4 : 0.29) * flash(u), taper: lens, color: ['accent', 'core', 'accent'], glow: 0.92 });
        }
      }
    }

    // Beads stay attached as the visible strip of metal narrows, even in strong wind.
    const count = Math.round(beads);
    for (let i = 0; i < count; i++) {
      const row = i % 2;
      const x = 1.75 * ((i + fx.rand.next()) / count - 0.5);
      const r = k * (0.069 + 0.08 * fx.rand.next()) * depth(x);
      const under = fx.rand.next() < 0.7;
      const h = (under ? 1.48 : 0.76) * r;
      const offset = (under ? -0.52 : 0.42) * g * depth(x) * (row ? 0.68 : 1);
      const wet = (u: number) => 0.45 * shell(u) + 0.55 * flash(u);
      const z = zAt(x);
      const bulge = g * 0.38 * depth(x) * (row ? 0.68 : 1);
      fx.ribbon({ name: 'beads', dur: linger, segments: 6,
        path: (s, u) => [w * x, rail(x, row) + offset * shell(u) + (2 * s - 1) * h * wet(u), z + bulge * shell(u)],
        width: u => 1.82 * r * wet(u),
        taper: s => Math.sqrt(4 * s * (1 - s)) * (under ? 1.24 - 0.7 * s : 1),
        color: ['accent', 'core', 'primary', 'accent'], glow: 0.38, alpha: fade });
    }
    fx.sound('thunder', { at: 0.17, volume: 0.38, pitch: 0.82 });
  },
});
