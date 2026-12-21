import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

const duration = 1.8;

export default defineEffect({
  id: 'ui.measurement-crossing',
  title: 'Crossing measurement lines turn green',
  category: 'ui', kind: 'hud', objects: [],
  use: 'Place at the intersection of two floor measurements to confirm that both guides have snapped to the same point.',
  find: {
    en: ['crossing measurement lines turn green', 'intersecting measuring guides', 'ruler alignment confirmed', 'dimension line snap', 'green right angle marker'],
    zh: ['交叉测量线变绿', '测量辅助线相交', '标尺对齐确认', '直角定位', '尺寸线吸附'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once', duration, extent: 2.55, extentMax: 3.25,
  params: {
    reach: { default: 2.2, min: 1.65, max: 2.9, about: 'Distance from the crossing to each arrow tip.' },
    divisions: { default: 8, min: 4, max: 10, about: 'Graduations along each half of a guide.' },
    tick: { default: 0.3, min: 0.18, max: 0.44, about: 'Length of a major graduation.' },
    weight: { default: 0.11, min: 0.075, max: 0.14, about: 'Stroke width of the measuring lines.' },
    bearing: { default: 0.12, min: -0.65, max: 0.75, about: 'Rotation of both floor guides in radians.' },
    meet: { default: 0.55, min: 0.32, max: 0.8, about: 'Seconds until both leading edges reach the intersection.' },
    marker: { default: 0.42, min: 0.28, max: 0.56, about: 'Size of the right angle mark at the crossing.' },
  },
  variants: {
    survey: { about: 'Long, finely graduated lines for a deliberate survey reading.', params: { reach: 2.9, divisions: 10, meet: 0.78, weight: 0.075, bearing: 0 } },
    quickSnap: { about: 'A compact, bold cross for fast placement on a small grid.', speed: 1.4, params: { reach: 1.7, divisions: 4, tick: 0.36, weight: 0.125, meet: 0.33 } },
    diagonal: { about: 'Diagonal guides with an enlarged corner for checking rotated pieces.', params: { bearing: 0.75, marker: 0.55, tick: 0.22, divisions: 6 } },
  },
  build(fx) {
    const { reach, divisions, tick, weight, bearing, meet, marker } = fx.p as
      Record<'reach' | 'divisions' | 'tick' | 'weight' | 'bearing' | 'meet' | 'marker', number>;
    const k = Math.sqrt(fx.intensity);
    const length = reach * k;
    const w = weight * k;
    const n = Math.round(divisions);
    const minor = fx.rand.range(0.38, 0.58);
    const tip = fx.rand.range(0.82, 1.04) * Math.min(tick, reach / n) * k;
    const calm = fx.reduced;
    const lock = meet / duration;
    const close = (u: number) => ease.inOut(clamp01((0.965 - u) / 0.2));
    const thickness = (u: number) => Math.sqrt(close(u));
    const stroke = (u: number) => ease.out(clamp01(u / 0.085)) * close(u);
    const sweep = (u: number) => calm ? 1 : u < lock ? -1 + ease.out(u / lock) : ease.outCubic(clamp01((u - lock) / 0.21));
    const green = (u: number) => ease.out(clamp01((u - lock) / (calm ? 0.055 : 0.24)));
    const line = { space: 'ground', dur: duration, segments: 2, taper: () => 1,
      alpha: (u: number) => clamp01((0.965 - u) / 0.068) } as const;

    for (let axis = 0; axis < 2; axis++) {
      const a = bearing + axis * Math.PI / 2;
      const c = Math.cos(a), s = Math.sin(a);
      const point = (x: number, y: number) => [c * x - s * y, s * x + c * y] as const;
      // The two axes share a world-space zero. The leading tips reach it on the same beat.
      const front = (u: number) => Math.min(green(u), Math.max(0, sweep(u)));
      for (const sign of [-1, 1]) {
        const outer = (u: number) => sign < 0 ? 1 : Math.max(0, sweep(u));
        const inner = (u: number) => sign < 0 ? Math.max(-sweep(u), green(u)) : front(u);
        fx.ribbon({ ...line, name: 'guides', color: axis ? 'accent' : 'primary',
          path: (v, u) => point(sign * length * (inner(u) + v * (outer(u) - inner(u))) * close(u), 0),
          width: u => inner(u) < outer(u) ? w * stroke(u) : 0 });
      }
      fx.ribbon({ ...line, name: 'guides', color: 'good', glow: 0.16,
        path: (v, u) => point((v * (green(u) + front(u)) - green(u)) * length * close(u), 0),
        width: u => u <= lock ? 0 : w * 1.18 * thickness(u) });

      for (let step = 1; step <= 2 * n; step++) {
        const i = step <= n ? -step : step - n;
        const f = i / n;
        const end = Math.abs(i) === n;
        const major = end || i % 2 === 0;
        const h = Math.min(tick * k * (major ? 1 : minor), Math.abs(f) * length * 0.74);
        const grow = (u: number) => stroke(u) * (calm ? 1 : ease.out(clamp01((sweep(u) - f + 0.1) * 10)));
        const x = (u: number) => f * length * close(u);
        fx.ribbon({ ...line, name: 'ticks', color: major ? 'secondary' : 'accent',
          path: (v, u) => point(x(u), (v - (end ? 0.5 : 0)) * h * (end ? 1.55 : 1) * grow(u) * (axis ? 1 : -1)),
          width: u => w * (major ? 0.94 : 0.7) * grow(u) });
        if (end) {
          for (const side of [-1, 1]) {
            fx.ribbon({ ...line, name: 'arrows', color: 'accent', taper: v => 1 + 1.15 * v,
              path: (v, u) => point(x(u) - f * tip * v * grow(u), side * tip * 0.42 * v * grow(u)),
              width: u => w * 0.76 * grow(u) });
          }
        }
      }
      // Fold the two legs of the right-angle symbol out of the same intersection.
      const fold = (u: number) => (calm ? ease.out : ease.outBack)(clamp01((u - lock) / 0.14)) * close(u);
      fx.ribbon({ ...line, name: 'corner', color: 'good',
        path: (v, u) => point(marker * k * fold(u), (axis ? -1 : 1) * v * marker * k * fold(u)),
        width: u => w * 0.88 * fold(u) });
    }
    fx.shape(ring, { name: 'contact', space: 'ground', at: meet, dur: calm ? 0.32 : 0.48,
      size: u => marker * k * (calm ? 0.8 : 0.5 + ease.outCubic(u) * 2.65),
      color: 'good', color2: 'core', glow: 0.42, alpha: u => 1 - ease.in(u),
      p: { radius: 0.55, width: u => 0.155 - 0.115 * u } });
    fx.signal('aligned', meet);
    fx.sound('pop', { at: meet, pitch: 1.5, volume: 0.48 });
  },
});
