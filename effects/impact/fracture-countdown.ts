import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

// Straight facets, not a smooth spline: the fork must meet the same elbow at every age.
function facet(points: [number, number][], s: number): [number, number] {
  const t = s * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(t));
  const [x, y] = points[i]!;
  const [a, b] = points[i + 1]!;
  return [x + (a - x) * (t - i), y + (b - y) * (t - i)];
}

export default defineEffect({
  id: 'impact.fracture-countdown',
  title: 'Fracture countdown',
  category: 'impact',
  use: 'Place at the intended landing point before a heavy strike; the warning ring closes on the target just as the floor splits.',
  find: {
    en: ['shrinking impact telegraph cracks', 'contracting slam warning', 'ground target countdown', 'inward danger circle then cracked floor'],
    zh: ['收缩冲击预警地裂', '砸地倒计时', '向内收拢的警示圈', '落点地面开裂'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.6, peakAgeSec: 0.55, elemental: true,
  extent: 2.45, extentMax: 3.45,
  kind: 'rings', objects: [],
  params: {
    radius: { default: 2, min: 1.35, max: 2.75, about: 'Starting radius of the warning circle in ground units.' },
    warning: { default: 0.86, min: 0.6, max: 1, about: 'Seconds from the first warning to the impact signal.' },
    band: { default: 0.11, min: 0.07, max: 0.17, about: 'Weight of the closing band and its inward pointers.' },
    cracks: { default: 7, min: 4, max: 10, about: 'Number of forked fissures cut by the strike.' },
    reach: { default: 1.95, min: 1.15, max: 2.85, about: 'Distance the longest fracture runs from the centre.' },
    split: { default: 0.17, min: 0.09, max: 0.24, about: 'Width of the open fault at its root.' },
    chips: { default: 15, min: 5, max: 28, about: 'Number of stone chips kicked loose on contact.' },
  },
  variants: {
    stomp: { about: 'A quick narrow footfall with four deep splits for a small enemy.', speed: 1.25, params: { radius: 1.4, reach: 1.25, cracks: 4, split: 0.22, chips: 7 } },
    earthquake: { about: 'A broad heavy warning that breaks into a dense web under a giant.', params: { radius: 2.7, band: 0.16, warning: 1, reach: 2.7, cracks: 10, chips: 27 } },
    iceBreak: { about: 'A thin blue reticle and long hairline forks for a frozen surface.', colors: ['#51d4ff', '#3654bc', '#acefff'], params: { split: 0.1, reach: 2.55, band: 0.08, cracks: 9 }, parts: { chips: { off: true } } },
  },
  build(fx) {
    const { radius, warning, band, cracks, reach, split, chips } = fx.p as Record<'radius' | 'warning' | 'band' | 'cracks' | 'reach' | 'split' | 'chips', number>;
    const k = Math.sqrt(fx.intensity);
    const turn = Math.PI * 2;
    const phase = fx.rand.next() * turn;
    const lock = 0.27;
    const close = (u: number) => k * (lock + (radius - lock) * (1 - u) * (1 + 0.35 * u));
    const after = 1.51 - warning;
    const weight = band * k * (1 + 0.45 * fx.look.solid);
    const n = Math.round(cracks);
    fx.signal('impact', warning);
    fx.sound('hit', { at: warning });
    fx.feel({ at: warning, shake: 0.24, hitstop: 32 });

    // Fixed broken perimeter records the danger zone while the unbroken timer runs in.
    for (let i = 0; i < 8; i++) {
      const a = phase + i * turn / 8;
      fx.ribbon({ name: 'boundary', space: 'ground', dur: warning, color: 'secondary',
        width: u => weight * 0.93 * Math.min(1, (1 - u) * 6), segments: 12,
        taper: s => 1 - Math.abs(2 * s - 1) ** 4,
        path: s => [radius * k * Math.cos(a + s * 0.61), radius * k * Math.sin(a + s * 0.61)],
      });
    }
    fx.shape(ring, { name: 'timer', space: 'ground', dur: warning,
      size: u => close(u) / 0.65, color: 'primary', color2: 'core', glow: 0.45,
      p: { radius: 0.65, width: u => Math.min(0.225, weight * 0.65 / close(u)) },
    });
    for (let i = 0; i < 4; i++) {
      const a = phase + turn * i / 4;
      const x = Math.cos(a), y = Math.sin(a);
      fx.ribbon({ name: 'pointers', space: 'ground', dur: warning, color: 'accent',
        width: u => Math.min(weight, close(u) * 0.32) * (1.45 - 0.7 * u), segments: 8,
        taper: s => 1 - Math.abs(2 * s - 1) ** 2,
        path: (s, u) => {
          const tip = Math.min(weight, close(u) * 0.32);
          const r = close(u) + tip * (Math.abs(2 * s - 1) * 1.8 - 1.45);
          const side = (2 * s - 1) * tip * 2.45;
          return [r * x - side * y, r * y + side * x];
        },
      });
    }
    fx.shape(ring, { name: 'target', space: 'ground', dur: warning, size: lock * k / 0.6,
      color: 'accent', color2: 'primary', p: { radius: 0.6, width: ramp(0.16, 0.29) },
    });

    // A short shock front follows the tips. The cracks stay anchored while their lips seal.
    fx.shape(ring, { name: 'shock', space: 'ground', at: warning, dur: 0.32,
      size: u => k * reach * (0.18 + 1.02 * ease.outCubic(u)) * 1.25,
      color: 'accent', color2: 'core', glow: 0.5, alpha: u => 1 - u * u,
      p: { radius: 0.64, width: ramp(0.224, 0.008, ease.outCubic) },
    });
    for (let i = 0; i < n; i++) {
      const a = phase + (i + 0.45 * (fx.rand.next() - 0.5)) * turn / n;
      const x = Math.cos(a), y = Math.sin(a);
      const len = reach * k * (0.73 + 0.27 * fx.rand.next());
      const bend = (fx.rand.next() < 0.5 ? -1 : 1) * (0.06 + fx.rand.next() * 0.07);
      const point = (v: number, d: number): [number, number] => [len * (x * v - y * d), len * (y * v + x * d)];
      const elbow = point(0.46, -bend * 0.38);
      const trunk = [point(0, 0), point(0.31, bend), elbow, point(0.59, bend * 0.6), point(0.8, -bend * 0.4), point(1, bend * 0.32)];
      const fork = [elbow, point(0.54, -bend * 1.45), point(0.66, -bend * 1.35), point(0.76, -bend * 2.65)];
      const width = split * k * (0.8 + fx.rand.next() * 0.4);
      const open = keys([0, 0.48], [0.12, 1], [0.48, 0.81], [0.93, 0]);
      for (const branch of [false, true]) {
        const points = branch ? fork : trunk;
        const delay = branch ? 0.055 : 0;
        fx.ribbon({ name: 'faults', space: 'ground', at: warning + delay, dur: after - delay,
          path: s => facet(points, s), segments: branch ? 9 : 15,
          head: u => ease.outCubic(Math.min(1, u * 3.6)) * Math.min(1, Math.max(0, ((branch ? 0.75 : 0.93) - u) / 0.37)),
          taper: s => 1 - s * s,
          color: branch ? ['primary', 'secondary'] : ['secondary', 'secondary', 'primary'],
          width: u => width * (branch ? 0.48 : 1) * open(u),
        });
      }
      fx.ribbon({ name: 'seams', space: 'ground', at: warning, dur: after * 0.68,
        path: s => facet(trunk, s), head: u => ease.outCubic(Math.min(1, u * 5)),
        color: ['core', 'accent', 'primary'], glow: 0.65, taper: s => 1 - s,
        width: u => width * 0.54 * (1 - u * u),
      });
    }
    fx.sprites({ name: 'chips', at: warning, sprite: 'shard', count: chips * fx.intensity,
      life: [0.24, 0.46], from: { shape: 'ring', r: 0.19 * k }, speed: [2.5 * k, 5.6 * k], drag: 3,
      gravity: 4, size: [0.05 * k, 0.11 * k], aspect: [1.1, 1.9], sizeOver: u => 1 - u * u,
      color: ['accent', 'primary', 'secondary'],
    });
  },
});
