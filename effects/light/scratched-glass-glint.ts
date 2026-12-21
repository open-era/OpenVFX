import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { glow } from '../../shapes/basic.ts';

function build(fx: Fx) {
  const { count, span, length, scatter, width, radius, dwell } = fx.p as Record<
    'count' | 'span' | 'length' | 'scatter' | 'width' | 'radius' | 'dwell', number>;
  const n = Math.round(count);
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const weight = Math.sqrt(fx.intensity);
  const scratches = fade(0.085, 0.24);
  const remaining = (u: number) => flat ? Math.sqrt(Math.min(1, (1 - u) / 0.22)) : 1;
  const catchLight = keys([0, 0], [0.14, 0.72], [0.34, 1], [0.55, 0.87], [0.76, 0.45], [1, 0]);
  const spacing = (fx.duration - 0.19) / (n - 1 + dwell);
  const dust = fx.rand.next() * Math.PI * 2;

  // Only the opposing bevels of the lens catch light; leave its face clear.
  const glassTime = fx.duration - 0.13;
  const half = span * 0.48 + 0.42;
  const depth = 0.74 + scatter * 0.55;
  // The worn glass is a real convex lens held slightly tilted in space: its front face rises toward the
  // viewer at the middle and leans a little, so the rim bevel, scratches and scuffs ride over curved depth.
  // The 2D drawing is its front projection: x and y are unchanged and only z carries the curvature.
  const dome = 0.62;
  const leanX = 0.17;
  const leanY = -0.07;
  const glassZ = (gx: number, gy: number): number => {
    const r = (gx / half) ** 2 + (gy / depth) ** 2;
    return leanX * gx + leanY * gy + dome * (1 - r);
  };
  for (const sign of [-1, 1]) {
    const lip = (s: number, inset: number): Vec3 => {
      const a = (s - 0.5) * 2.18 + 0.34;
      const lx = sign * (half - inset) * Math.sin(a);
      const ly = sign * (depth - inset) * Math.cos(a);
      // The outer lip is the glass edge; the inset lip climbs up the bevel onto the dome.
      return [lx, ly, glassZ(lx, ly) - (inset === 0 ? 0.07 : 0.02)];
    };
    fx.ribbon({
      name: 'bevel', dur: glassTime, head: 1, segments: 32,
      path: s => lip(s, 0), width: u => (0.09 + width) * weight * scratches(u),
      taper: s => Math.sin(Math.PI * s) ** 0.8,
      color: ['primary', 'secondary', 'secondary', 'primary'], alpha: flat ? 1 : 0.68,
    });
    fx.ribbon({
      name: 'bevel', dur: glassTime, head: 1, segments: 20,
      path: s => lip(0.11 + 0.58 * s, 0.14), width: u => (0.05 + 0.5 * width) * weight * scratches(u),
      taper: s => Math.sin(Math.PI * s), color: ['primary', 'accent', 'primary'], alpha: flat ? 1 : 0.76,
    });
  }

  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = span * (t - 0.5 + (fx.rand.next() - 0.5) * 0.32 / n);
    const y = scatter * (0.55 * Math.sin(dust + 2.55 * i) + 0.6 * (fx.rand.next() - 0.5));
    const angle = (i % 3 === 1 ? -0.55 : 0.72) + 0.74 * (fx.rand.next() - 0.5);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const reach = length * (0.31 + 0.25 * fx.rand.next());
    const bow = (fx.rand.next() - 0.5) * reach * 0.26;
    const cut = width * weight * (flat ? 1.15 : 1) * (0.77 + fx.rand.next() * 0.4);
    // The nick and its specular return use the very same shallow arc, cut into the glass surface.
    const nick = 0.012;
    const groove = (s: number, offset = 0, lift = 0): Vec3 => {
      const d = reach * s, h = bow * s * s + offset;
      const gx = x + dx * d - dy * h, gy = y + dy * d + dx * h;
      return [gx, gy, glassZ(gx, gy) - nick + lift];
    };
    fx.ribbon({
      name: 'scratches', dur: glassTime, path: (s, u) => groove((2 * s - 1) * remaining(u)), head: 1, segments: 14,
      width: u => cut * scratches(u), taper: s => 4 * s * (1 - s),
      color: ['secondary', 'primary', 'primary', 'secondary'], alpha: flat ? 1 : 0.87,
    });
    fx.ribbon({
      name: 'scuffs', dur: glassTime, path: (s, u) => groove((1.2 * s - 0.89) * remaining(u), -cut * (1.45 + s * 0.5)), head: 1, segments: 8,
      width: u => cut * 0.61 * scratches(u), taper: s => Math.sin(Math.PI * s),
      color: ['secondary', 'secondary', 'accent'], alpha: flat ? 1 : 0.8,
    });

    const at = calm ? 0.09 : 0.07 + i * spacing;
    const dur = calm ? fx.duration * 0.82 : spacing * dwell;
    const r = radius * weight * (0.85 + fx.rand.next() * 0.25) * (calm ? (i === Math.floor(n / 2) ? 0.86 : 0.44) : 1);
    const travel = (u: number) => calm ? 0 : (0.88 * ease.inOut(u) - 0.44) * Math.sign(dx);
    const point = (u: number): Vec3 => groove(travel(u), 0, 0.03);
    const pulse = (u: number) => calm ? Math.sin(Math.PI * u) : catchLight(u);
    fx.ribbon({
      name: 'reflection', at, dur, head: 1, segments: 12,
      path: (s, u) => groove(travel(u) + (s - 0.5) * 1.08, 0, 0.055),
      taper: s => Math.sin(Math.PI * s), width: u => 2.35 * cut * pulse(u),
      color: ['primary', 'accent', 'core', 'accent', 'primary'], glow: 0.64,
    });
    if (!flat) {
      fx.shape(glow, {
        name: 'reflection', at, dur, pos: point, size: u => 1.55 * r * pulse(u),
        color: 'primary', color2: 'accent', alpha: u => 0.67 * pulse(u), glow: 0.84,
      });
    }
    // Long, needle-pointed rays stay aligned to the light, not the score underneath.
    for (let j = 0; j < 2; j++) {
      const a = 0.17 + j * Math.PI / 2;
      const ray = r * (j === 0 ? 1.18 : 0.81);
      fx.ribbon({
        name: 'glint', at, dur, head: 1, segments: 16,
        path: (s, u) => {
          const [cx, cy, cz] = point(u);
          const q = (2 * s - 1) * pulse(u);
          const d = q * ray;
          const ex = cx + d * Math.cos(a), ey = cy + d * Math.sin(a);
          // One arm lies across the glass following the dome; the other leans out of it toward the light.
          const ez = j === 0 ? glassZ(ex, ey) + 0.042 : cz + 0.02 + q * ray * 0.66;
          return [ex, ey, ez];
        },
        width: u => r * (flat ? 0.65 : 0.52) * pulse(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 1.7,
        color: ['accent', 'core', 'core', 'core', 'accent'], glow: 0.85,
      });
    }
  }
  fx.sound('sparkle', { at: 0.09 + 0.3 * dwell * spacing, pitch: 1.34, volume: 0.23 });
}

export default defineEffect({
  id: 'light.scratched-glass-glint', title: 'Glint skipping across scratched glass', category: 'light',
  use: 'Center on a worn lens or glass pickup as it catches the light, with the first glint on the left.',
  find: {
    en: ['glint skipping across scratched glass', 'light catching hairline scratches', 'worn lens sparkle', 'scuffed glass reflection'],
    zh: ['玻璃划痕上跳动的反光', '磨损镜片闪光', '细划痕高光', '玻璃刮痕闪烁'],
  },
  events: ['item.drop'], timing: 'once', duration: 1.4, extent: 2.12, extentMax: 2.86,
  kind: 'glints', objects: ['bevel', 'scratches', 'scuffs'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of scratches that catch the light in turn.' },
    span: { default: 2.7, min: 1.65, max: 3.5, about: 'Distance across the worn patch of glass.' },
    length: { default: 1.14, min: 0.72, max: 1.65, about: 'Typical length of each score in the glass.' },
    scatter: { default: 0.51, min: 0.12, max: 0.91, about: 'Vertical scatter of the reflection points.' },
    width: { default: 0.057, min: 0.034, max: 0.08, about: 'Thickness of the cut and its fine parallel scuff.' },
    radius: { default: 0.37, min: 0.23, max: 0.52, about: 'Reach of the star points around each highlight.' },
    dwell: { default: 1.52, min: 1.1, max: 2.15, about: 'Time spent on a groove in units of the gap between catches.' },
  },
  variants: {
    watchFace: { about: 'Three short close-set scratches catch a tiny flash on a watch crystal.', params: { count: 3, span: 1.7, length: 0.75, radius: 0.26 }, speed: 1.25 },
    sandScoured: { about: 'Many fine scuffs flicker in quick succession across windblown glass.', params: { count: 7, scatter: 0.85, width: 0.038, dwell: 1.25 }, hue: 52 },
    deepGouges: { about: 'Long deep grooves hold a broad reflection as the glass turns slowly.', params: { width: 0.063, length: 1.55, radius: 0.49, dwell: 2 }, speed: 0.76 },
  },
  build, reduced: build,
});
