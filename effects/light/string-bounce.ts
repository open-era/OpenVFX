import { clamp01, defineEffect, fade, type Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Controls = 'length' | 'width' | 'bounces' | 'spring' | 'bend' | 'radius' | 'travel' | 'echo';

function build(fx: Fx<Controls>) {
  const { length, width, bounces, spring, bend, radius, travel, echo } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const n = Math.round(bounces);
  const side = fx.rand.sign();
  const zSide = fx.rand.sign();
  const tilt = fx.rand.range(-0.16, 0.16);
  const zTilt = fx.rand.range(-0.22, 0.22);
  const bow = fx.rand.range(0.18, 0.42) * side;
  const zBow = fx.rand.range(0.32, 0.58) * zSide;
  const k = Math.sqrt(fx.intensity);
  const weight = width * k * (1 + fx.look.solid * 0.35);
  const envelope = fade(0.06, 0.17);
  const show = (u: number) => envelope(clamp01(u / 0.96));
  const clock = (u: number) => n * clamp01((u - 0.065) / travel);
  const foot = (i: number) => 0.075 + 0.765 * i / n;
  // Each flight crests above the next catch, then reverses into it with finite speed.
  function height(u: number) {
    const t = clock(u);
    const f = t - Math.floor(t);
    return foot(t + (calm ? 0 : 4 * spring * f * (1 - f)));
  }
  const settle = (u: number) => 1 - clamp01((u - 0.065 - travel) / 0.095);
  const beat = (u: number) => Math.pow(Math.abs(Math.cos(Math.PI * clock(u))), 8) * settle(u);
  function string(s: number, u: number): [number, number, number] {
    const live = height(u);
    s = live + (s - live) * show(u);
    const d = s - live;
    const kick = calm ? 0 : Math.cos(Math.PI * clock(u)) * Math.exp(-40 * d * d) * settle(u);
    const x = length * tilt * (s - 0.5) + bend * Math.sin(Math.PI * s) * (bow + side * kick);
    const z = length * zTilt * (s - 0.5) + bend * Math.sin(Math.PI * s) * (zBow + zSide * 0.85 * kick);
    return [x, length * (s - 0.5), z];
  }
  const pos = (u: number) => string(height(u), u);
  const face = { radius: 0.76, hole: -0.35, bloom: 0.22 };
  const cord = { name: 'string', segments: 52, path: string, taper: () => 1, glow: 0, alpha: show };
  fx.ribbon({ ...cord, color: 'secondary', width: u => weight * show(u) });
  fx.ribbon({ ...cord, color: 'primary', width: u => weight * 0.38 * show(u),
    path: (s, u) => {
      const [x, y, z] = string(s, u);
      return [x - weight * 0.2 * show(u), y, z + weight * 0.22 * show(u)];
    },
  });
  for (let i = 0; i <= n; i++) {
    const knot = (u: number) => string(foot(i), u);
    const catchTime = 0.065 + i * travel / n;
    const knotSize = (u: number) => weight * show(u) * (1.45 + 0.6 * Math.exp(-90 * (clock(u) - i) ** 2));
    fx.shape(disc, { name: 'knots', pos: knot, facing: 'camera', size: [knotSize, u => knotSize(u) * 0.72],
      color: 'secondary', color2: 'accent', glow: 0.12, p: face });
    const lifetime = 0.15;
    if (!calm) fx.shape(ring, {
      name: 'echo', at: catchTime * fx.duration, dur: lifetime * fx.duration,
      pos: u => knot(catchTime + u * lifetime),
      facing: 'floor',
      size: [u => echo * k * 1.28 * (1 - u ** 4), u => echo * k * 0.72 * (1 - u ** 4)],
      color: 'accent', color2: 'primary', glow: 0.45,
      p: { radius: u => 0.22 + 0.40 * (1 - (1 - u) ** 3), width: u => 0.24 - 0.14 * u, bloom: 0.42 },
    });
    fx.sound('sparkle', { at: catchTime * fx.duration, volume: i === n ? 0.32 : 0.16, pitch: 0.82 + i * 0.13 });
  }
  // Sample the last stretch of travel on the current string, including on the way back down.
  fx.ribbon({ name: 'wake', segments: 30, taper: s => s ** 1.5, alpha: show,
    path: (s, u) => string(height(u - (1 - s) * 0.42 * travel / n), u),
    color: ['secondary', 'accent', 'primary', 'core'], width: u => radius * k * show(u) * 1.1, glow: 0.63 });
  const r = (u: number) => radius * k * show(u) * (calm ? 0.92 : 0.9 + beat(u) * 0.3);
  if (fx.look.solid === 0) fx.shape(glow, { name: 'radiance', pos, facing: 'camera', size: u => 3.1 * r(u),
    color: 'secondary', color2: 'primary', alpha: 0.82, glow: 1 });
  const squash = (u: number) => calm ? 1 : 0.9 + 0.44 * beat(u);
  fx.shape(disc, { name: 'pulse', pos, facing: 'camera', size: [u => r(u) * squash(u), u => r(u) / squash(u)],
    p: face, color: 'primary', color2: 'core', glow: 0.52 });
  fx.shape(disc, { name: 'pulse', pos, facing: 'camera', size: u => 0.52 * r(u), p: face, color: 'accent', color2: 'core', glow: 0.78 });
}

export default defineEffect({
  id: 'light.string-bounce', category: 'light', title: 'Light bouncing up a string',
  use: 'Centre on a vertical string to show a charge hopping from knot to knot as a combo builds.',
  find: {
    en: ['light pulse bounces up string', 'glowing bead hopping up a cord', 'climbing pulse on a plucked string', 'springing light along a thread'],
    zh: ['光脉冲沿弦向上弹跳', '光点沿绳结上跳', '弦上跳动的光珠'],
  },
  kind: 'pathpulse', objects: ['string', 'knots'], events: ['charge.release'],
  timing: 'once', duration: 1.65, extent: 3.05, extentMax: 4.2, elemental: true,
  params: {
    length: { default: 4.8, min: 3.4, max: 6.2, about: 'Length of the upright string between its ends.' },
    width: { default: 0.105, min: 0.07, max: 0.16, about: 'Gauge of the string and its wrapped knots.' },
    bounces: { default: 3, min: 2, max: 5, about: 'Number of hops from the bottom knot to the top.' },
    spring: { default: 0.68, min: 0.44, max: 0.78, about: 'Extra lift of each bounce in knot spacings.' },
    bend: { default: 0.52, min: 0.12, max: 0.88, about: 'Sideways pull on the string as the pulse lands.' },
    radius: { default: 0.36, min: 0.23, max: 0.5, about: 'Size of the light bead and its trailing streak.' },
    travel: { default: 0.69, min: 0.48, max: 0.74, about: 'Fraction of the play spent climbing the string.' },
    echo: { default: 0.86, min: 0.48, max: 1.22, about: 'Width of the light ripple at each rebound.' },
  },
  variants: {
    tight: { about: 'Two quick glints on a taut, fine string.', params: { width: 0.075, bounces: 2, bend: 0.14, radius: 0.26, travel: 0.5 } },
    elastic: { about: 'A slow, wide pluck with a strong sideways swing.', speed: 0.78, params: { bend: 0.87, spring: 0.78, echo: 1.21, radius: 0.45 } },
    runUp: { about: 'Five small skips up a long cord for a rising combo.', params: { bounces: 5, length: 6, echo: 0.54, radius: 0.27, travel: 0.74 } },
  },
  build, reduced: build,
});
