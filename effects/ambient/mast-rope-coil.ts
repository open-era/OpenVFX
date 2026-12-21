import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';

const duration = 2.4;
const pi = Math.PI;
const clamp = (t: number) => Math.max(0, Math.min(1, t));
function smooth(t: number) {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ambient.mast-rope-coil',
  title: 'Rope coils up a ship mast',
  category: 'ambient',
  use: 'Centre on a ship mast as a loose hawser winds upwards and pulls snug under the yardarm.',
  find: {
    en: ['rope coils up ship mast', 'rigging winds up a pole', 'wrap a hawser around a spar', 'climbing rope spiral', 'lash the mast'],
    zh: ['绳索沿桅杆向上缠绕', '船桅缠绳', '缆绳螺旋上升', '捆扎桅杆'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 1.88, extentMax: 2.25,
  kind: 'cord', objects: ['mast', 'yard', 'pennant'],
  params: {
    turns: { default: 4, min: 2, max: 6, about: 'Number of turns laid from the foot to the yardarm.' },
    height: { default: 2.2, min: 1.75, max: 2.75, about: 'Vertical run of the winding in units.' },
    radius: { default: 0.24, min: 0.16, max: 0.36, about: 'Radius of the spar at the first turn.' },
    gauge: { default: 0.17, min: 0.1, max: 0.21, about: 'Thickness of the braided line.' },
    slack: { default: 0.36, min: 0.12, max: 0.62, about: 'Extra radius of a loose turn before it seats.' },
    climb: { default: 0.64, min: 0.44, max: 0.73, about: 'Fraction of the play spent winding the rope.' },
    reach: { default: 1.18, min: 0.8, max: 1.62, about: 'Length of the trailing rope at the foot of the spar.' },
  },
  variants: {
    hawser: { about: 'A heavy dock line makes two slow wide turns.', params: { turns: 2, gauge: 0.19, radius: 0.36, slack: 0.57, climb: 0.72 }, speed: 0.76 },
    halyard: { about: 'A slender halyard races up a tall mast in six close turns.', params: { height: 2.7, turns: 6, gauge: 0.1, slack: 0.17 }, speed: 1.25 },
    hemp: { about: 'Sunlit hemp winds around a dark timber mast with a red pennant.', colors: ['#cc8537', '#583323', '#ffd478', '#fff2bd'], parts: { pennant: { colors: '#d23d25' } }, params: { turns: 3, reach: 1.55, radius: 0.3 } },
  },
  build: rigging(false),
  reduced: rigging(true),
});

function rigging(calm: boolean) {
  return (fx: Fx) => {
    const { turns, height, radius, gauge, slack, climb, reach } = fx.p as Record<'turns' | 'height' | 'radius' | 'gauge' | 'slack' | 'climb' | 'reach', number>;
    const n = Math.round(turns);
    const phase = fx.rand.range(0, 2 * pi);
    const twist = fx.rand.range(4.2, 5.8);
    const foot = -height / 2 - 0.14;
    const top = foot + height;
    const yard = top + 0.24;
    const drawing = duration * 0.94;
    const size = (u: number) => smooth((1 - u) / 0.16) * smooth((u + 0.01) / (calm ? 0.19 : 0.07));
    const line = gauge * (0.82 + 0.18 * Math.sqrt(fx.intensity));
    const travel = (u: number) => {
      if (calm) return 2 * n + 1;
      const t = clamp((u - 0.045) / climb);
      return (2 * n - 1) * (t + 0.035 * Math.sin(2 * pi * t));
    };
    const width = (y: number) => radius * (1 - 0.2 * (y - foot) / height);
    const band = (name: string, color: 'primary' | 'secondary' | 'accent' | 'core' | 'ink', w: number,
      path: (s: number, u: number) => [number, number], taper: (s: number) => number = () => 1, segments = 3) => {
      fx.ribbon({ name, dur: drawing, color, glow: 0, segments, taper, width: u => w * size(u),
        path: (s, u) => { const [x, y] = path(s, u); return [x * size(u), y * size(u)]; } });
    };

    // A half-turn at a time: the far halves pass behind the timber, the near ones carry the raised strands.
    const wind = (i: number) => {
      const front = i % 2 === 0;
      const side = front ? 1 : -1;
      const head = (u: number) => clamp(travel(u) - i);
      const point = (s: number, u: number, strand: number): [number, number] => {
        const h = i + s;
        const y = foot + height * h / (2 * n - 1);
        const loose = 1 - smooth((travel(u) - h + Math.max(0, u - climb - 0.045) * 16) / 1.65);
        const r = width(y) + 0.48 * line + slack * loose;
        const braid = strand * line * Math.sin(phase + h * twist * pi);
        const depth = Math.min(0.26 * r, height * 0.21 / (2 * n - 1));
        return [-side * r * Math.cos(pi * s), y - side * (depth - braid) * Math.sin(pi * s)];
      };
      const lay = (name: string, color: 'ink' | 'accent' | 'primary' | 'secondary' | 'core', w: number, strand: number) => {
        fx.ribbon({ name, dur: drawing, color, segments: strand ? 12 : 8, glow: 0, head, taper: () => 1,
          width: u => w * line * size(u) * smooth(head(u) * 6),
          path: (s, u) => { const [x, y] = point(s, u, strand); return [x * size(u), y * size(u)]; } });
      };
      lay('rope', 'ink', 1.19, 0);
      lay('rope', front ? 'primary' : 'secondary', 1, 0);
      if (front) {
        lay('braid', 'accent', 0.48, 0.24);
        lay('braid', 'core', 0.17, -0.27);
      }
    };
    for (let i = 1; i < 2 * n - 1; i += 2) wind(i);

    // The stays meet the mast below the truck and hold the slightly raked yard.
    const span = radius + 0.91;
    for (const d of [-1, 1]) {
      band('yard', 'secondary', 0.035, s => [d * s * span * 0.9, yard + 0.36 * (1 - s) + d * s * 0.065]);
    }
    band('yard', 'ink', 0.15, s => [span * (2 * s - 1), yard + 0.14 * (s - 0.5)]);
    band('yard', 'primary', 0.103, s => [span * (2 * s - 1), yard + 0.14 * (s - 0.5)]);
    band('yard', 'accent', 0.031, s => [span * (2 * s - 1), yard + 0.14 * (s - 0.5) + 0.026]);
    const base = foot - 0.33;
    const length = yard + 0.49 - base;
    const taper = (s: number) => width(base + length * s) / radius;
    band('mast', 'ink', 2 * radius + 0.05, s => [0, base + length * s], taper);
    band('mast', 'secondary', 2 * radius, s => [0, base + length * s], taper);
    band('mast', 'primary', 0.54 * radius, s => [-0.5 * width(base + length * s), base + length * s], taper);
    for (const d of [-0.76, 0.22, 0.73]) {
      band('mast', 'primary', radius * 0.075, s => [(d + 0.06 * Math.sin(s * 14 + d + phase)) * width(base + length * s), base + length * s], taper, 8);
    }
    for (const y of [base + 0.12, yard]) {
      band('mast', 'ink', 0.16, s => [(2 * s - 1) * (width(y) + 0.044), y - 0.04 * Math.sin(pi * s)]);
      band('mast', 'accent', 0.096, s => [(2 * s - 1) * (width(y) + 0.025), y - 0.04 * Math.sin(pi * s)]);
    }
    band('pennant', 'accent', 0.27, (s, u) => [width(yard) * 0.65 + s * 0.9, yard + 0.32 + 0.063 * s * Math.sin(phase + 8 * s - 11 * u)], s => 1 - s, 18);

    // The standing end lies in a shallow S at the foot, connected to the first bight.
    const tail = (s: number, u: number): [number, number] => {
      const loose = 1 - smooth(travel(u) / 1.65);
      return [-radius - 0.48 * line - reach * s - slack * loose * (1 - s), foot - 0.12 * s - 0.15 * Math.sin(2 * pi * s) - 0.05 * s * Math.cos(phase + 6 * u)];
    };
    band('tail', 'ink', line * 1.19, tail, () => 1, 12);
    band('tail', 'primary', line, tail, () => 1, 12);
    band('tail', 'accent', line * 0.45, (s, u) => { const [x, y] = tail(s, u); return [x, y + 0.21 * line * Math.sin(s * 8 * pi + phase)]; }, () => 1, 18);
    for (let i = 0; i < 2 * n - 1; i += 2) wind(i);
    fx.sound('hit', { at: (climb + 0.11) * drawing, volume: 0.32 });
  };
}
