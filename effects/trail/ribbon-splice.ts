import { clamp01, defineEffect, lerp } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';

function smooth(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'trail.ribbon-splice',
  title: 'One ribbon passing into another',
  category: 'trail',
  kind: 'trail', objects: [], elemental: true,
  use: 'Place the join between two incoming streams of magic to show one power feeding into the other.',
  find: {
    en: ['one ribbon passing into another', 'two ribbons merging into one', 'ribbon splice', 'silk streams joining', 'energy ribbon transfer'],
    zh: ['一条飘带融入另一条', '双丝带合流', '光带汇合', '能量丝带交接'],
  },
  events: ['spell.cast', 'pickup.powerup'],
  timing: 'once', duration: 1.4, extent: 2.65, extentMax: 3.55,
  params: {
    reach: { default: 2.38, min: 1.7, max: 3.2, about: 'Distance from the splice to either end.' },
    width: { default: 0.42, min: 0.26, max: 0.58, about: 'Full width of the receiving ribbon.' },
    lift: { default: 0.96, min: 0.54, max: 1.23, about: 'Height of each incoming bow above or below the join.' },
    curl: { default: 0.78, min: 0.32, max: 1.18, about: 'Height of the wave in the joined tail.' },
    inset: { default: 0.48, min: 0.28, max: 0.68, about: 'Fraction of the outgoing band occupied by the incoming colour.' },
    meeting: { default: 0.44, min: 0.34, max: 0.54, about: 'Fraction of the play before the upper ribbon reaches the splice.' },
    count: { default: 7, min: 3, max: 14, about: 'Number of flecks spun off where the edges meet.' },
  },
  variants: {
    filament: { about: 'Fine strands swoop high before threading together.', params: { width: 0.26, lift: 1.2, inset: 0.3, count: 3 }, speed: 1.24 },
    sash: { about: 'Two wide sashes slide slowly into a shallow fold.', params: { width: 0.58, lift: 0.62, curl: 0.42, meeting: 0.52 }, speed: 0.78 },
    confluence: { about: 'A short, steep wave takes on a broad new stripe with a shower of flecks.', params: { reach: 1.8, curl: 1.1, inset: 0.66, count: 14 }, hue: 110 },
  },
  build(fx) {
    const { reach, width, lift, curl, inset, meeting, count } = fx.p as Record<
      'reach' | 'width' | 'lift' | 'curl' | 'inset' | 'meeting' | 'count', number>;
    const calm = !!fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const w = width * k;
    const bend = 0.9 + fx.rand.next() * 0.2;
    const tilt = (fx.rand.next() - 0.5) * 0.34;
    const at = 1.4 * meeting;
    const swell = (u: number) => smooth(u / 0.16) * smooth((0.94 - u) / 0.21);

    // Both incoming bows have the same tangent as the outgoing silk at x = 0.
    // Beyond that point the upper band narrows, travelling inside the lower one.
    const curve = (x: number, u: number, upper: boolean): number => {
      const arch = Math.sin(Math.PI * x);
      const flutter = calm ? 0 : 0.1 * Math.sin(7 * u - 3 * x);
      const y = x < 0
        ? (upper ? bend : -1) * lift * (0.8 * arch * arch + 0.48 * x * x) * (1 + flutter)
        : curl * (arch * arch - 0.3 * x * x) * (1 - flutter);
      return k * (y + tilt * x);
    };
    for (const upper of [false, true]) {
      const name = upper ? 'thread' : 'sash';
      const start = upper ? 0.09 : 0;
      const join = upper ? meeting : meeting * 0.48;
      const head = (u: number) => calm ? 1 : u < join
        ? -1 + clamp01((u - start) / (join - start))
        : smooth((u - join) / (upper ? 0.29 : 0.32));
      const tail = (u: number) => calm ? -1 : -1 + 2 * smooth((u - 0.53) / 0.39);
      const weight = (x: number) => {
        const fold = 0.96 - 0.33 * Math.cos(2 * Math.PI * (x + 0.16));
        return w * fold;
      };
      const profile = (s: number) => smooth(s / 0.14) * smooth((1 - s) / 0.12) * weight(2 * s - 1);
      const envelope = (u: number) => {
        const thread = upper ? lerp(0.81, inset, calm ? 1 : smooth((u - join + 0.12) / 0.17)) : 1;
        return thread * swell(u) * smooth((u - start) / 0.09) * smooth((head(u) - tail(u)) / 0.26);
      };
      const path = (offset: number) => (s: number, u: number): Vec2 => {
        const x = lerp(tail(u), head(u), s);
        const y = curve(x, u, upper);
        if (!offset || !k) return [reach * k * x, y];
        const slope = (curve(x + 0.002, u, upper) - curve(x - 0.002, u, upper)) / (0.004 * reach * k);
        const shift = offset * profile(s) * envelope(u) / Math.hypot(1, slope);
        return [reach * k * x - slope * shift, y + shift];
      };
      // The edging and face share a width profile even as the visible span contracts.
      const band = (offset: number, fraction: number) => ({
        dur: 1.4, segments: 64, path: path(offset),
        // Retract the last fold and close the strip instead of leaving a collapsed mesh.
        tail: (u: number) => smooth((u - 0.81) / 0.11),
        width: (u: number) => fraction * envelope(u), taper: profile,
      });
      fx.ribbon({ ...band(0, 1), name, color: upper ? ['primary', 'accent', 'accent'] : ['secondary', 'primary', 'secondary', 'primary'], glow: 0.08 });
      fx.ribbon({ ...band(0.3, 0.14), name: 'selvedge', color: upper ? ['accent', 'core', 'accent'] : ['primary', 'core', 'primary'], glow: 0.42 });
    }
    fx.sprites({
      name: 'flecks', at, sprite: 'spark', count: count * fx.intensity, emit: 0.06,
      from: { shape: 'disc', r: w * 0.23 }, life: [0.18, 0.38], dir: 0, spread: 4.8,
      speed: calm ? [0.2, 0.65] : [1.6, 4.3], drag: 3, size: [w * 0.1, w * 0.18],
      sizeOver: u => (1 - u) * (1 - u), aspect: [1.3, 2.6], color: ['core', 'accent', 'primary'], glow: 0.75,
    });
    fx.sound('whoosh', { at: 0.06, volume: 0.38, pitch: 1.18 });
    fx.sound('sparkle', { at, volume: 0.36, pitch: 1.32 });
  },
});
