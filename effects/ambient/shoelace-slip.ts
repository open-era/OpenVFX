import { defineEffect } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';

function slide(u: number, a: number, b: number): number {
  const t = Math.max(0, Math.min(1, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

type Path = (s: number, u: number) => Vec2;
type Tone = 'primary' | 'secondary' | 'accent' | 'core' | 'ink';

export default defineEffect({
  id: 'ambient.shoelace-slip',
  title: 'Shoelace loops slip free',
  category: 'ambient',
  use: 'Place at the knot of a shoe when the loops slip through the player’s fingers and the bow comes undone.',
  find: {
    en: ['shoelace loops slipping from fingers', 'shoe bow coming undone', 'bunny ears slip out of a pinch', 'laces untying', 'loose lace ends'],
    zh: ['鞋带从指间滑脱', '鞋带蝴蝶结松开', '鞋带散开', '没系紧鞋带'],
  },
  events: ['item.drop'],
  timing: 'once', duration: 1.6, extent: 1.93, extentMax: 2.36,
  kind: 'cord', objects: ['fingers', 'eyelets'],
  params: {
    reach: { default: 1.1, min: 0.84, max: 1.38, about: 'Distance from the knot to each pinched loop.' },
    opening: { default: 0.32, min: 0.19, max: 0.43, about: 'Half width of the opening inside each loop.' },
    gauge: { default: 0.091, min: 0.065, max: 0.13, about: 'Thickness of the woven lace.' },
    hold: { default: 0.22, min: 0.12, max: 0.33, about: 'Fraction of the play before the first pinch opens.' },
    slack: { default: 1.3, min: 1, max: 1.62, about: 'Reach of the loose tips down the sides of the shoe.' },
    grip: { default: 1, min: 0.72, max: 1.22, about: 'Size of the paired fingertips around each fold.' },
    rows: { default: 3, min: 2, max: 4, about: 'Number of eyelet pairs threaded below the bow.' },
  },
  variants: {
    doubleTake: { about: 'A wide bow hangs on for a beat before slipping slowly free.', speed: 0.74, params: { reach: 1.34, opening: 0.41, hold: 0.32 } },
    boot: { about: 'Heavy laces pull out beside four pairs of boot eyelets.', params: { rows: 4, gauge: 0.128, slack: 1.6, grip: 1.18 } },
    quickSlip: { about: 'A small tight bow slips at the first touch.', speed: 1.38, params: { reach: 0.85, opening: 0.21, hold: 0.13, rows: 2, grip: 0.78 } },
  },
  build(fx) {
    const { reach, opening, gauge, hold, slack, grip, rows } = fx.p as Record<'reach' | 'opening' | 'gauge' | 'hold' | 'slack' | 'grip' | 'rows', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const first = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
    const tilt = fx.rand.range(-0.085, 0.085);
    const width = gauge * (fx.look.theme.pixel ? 1.16 : 1);
    const close = (u: number) => k * (1 - slide(u, 0.76, 0.965));
    const round = (s: number) => Math.sqrt(Math.max(0, 4 * s * (1 - s)));
    const stroke = (name: string, path: Path, w: number, color: Tone | Tone[], segments: number,
                    taper = (_s: number) => 1, weight = (_u: number) => 1) => {
      const life = 0.965;
      fx.ribbon({ name, dur: fx.duration * life, path: (s, t) => {
        const u = t * life;
        const [x, y] = path(s, u);
        const z = close(u);
        return [x * z, y * z];
      }, width: t => w * close(t * life) * weight(t * life), alpha: t => 1 - slide(t, 0.9, 1),
         segments, taper, color, head: 1, tail: 0, glow: 0 });
    };
    const cord = (name: string, path: Path, segments: number, color: Tone, weight = (_u: number) => 1) => {
      stroke(name, path, width * 1.38, 'ink', segments, undefined, weight);
      stroke(name, path, width, [color, color, 'core', color, color], segments, undefined, weight);
    };
    const n = Math.round(rows);
    const row = (i: number) => -0.28 - 0.365 * i;
    const release = (u: number, side: number) => slide(u, hold + (first === side ? 0 : 0.085), hold + (first === side ? 0.33 : 0.415));
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const y = row(i);
        const radius = 0.075 + width * 0.58;
        const rim: Path = s => [side * 0.43 + (2 * s - 1) * radius, y];
        stroke('eyelets', rim, 2 * radius, 'secondary', 6, round);
        stroke('eyelets', s => [side * 0.43 + (2 * s - 1) * radius * 0.74, y], 1.48 * radius, 'core', 4, round);
        if (i > 0) cord('lacing', s => [side * 0.43 * (1 - 2 * s), y + 0.365 * s], 2, side < 0 ? 'secondary' : 'primary');
      }
      cord('lacing', (s, u) => [side * (0.43 * (1 - s) + 0.065 * s * release(u, side)), row(0) * (1 - s)], 4, 'primary');
    }

    for (const side of [-1, 1]) {
      const start = hold + (side === first ? 0 : 0.085);
      const span = reach * (1 + side * tilt * 0.5);
      const height = 0.61 + side * tilt;
      const pinch = (u: number) => slide(u, start - 0.045, start + 0.145);
      const hand = (u: number) => grip * (1 - slide(u, start + 0.08, start + 0.32));
      const gap = (u: number) => pinch(u) * (calm ? 0.08 : 0.155) * hand(u);
      // Across the palm, vary the height of the pad as the fingers part.
      const palm: Path = (s, u) => [side * (span + gap(u) + hand(u) * (0.195 + 0.51 * s)), height];
      const palmWidth = (u: number) => 0.77 * hand(u) + 1.8 * gap(u);
      stroke('fingers', palm, 1, 'ink', 10, round, palmWidth);
      stroke('fingers', (s, u) => palm(0.055 + 0.89 * s, u), 0.92, 'secondary', 10, round, palmWidth);
      // The index lies behind the fold. The thumb passes in front, then lifts clear.
      const digit = (front: boolean) => {
        const sign = front ? -1 : 1;
        const finger = (s: number, u: number, inset: number): Vec2 => {
          const g = gap(u);
          const t = 0.5 + (s - 0.5) * inset;
          return [side * (span + g + hand(u) * (0.61 * t - 0.145)),
            height + sign * (g + hand(u) * (0.064 + 0.19 * t + 0.044 * Math.sin(Math.PI * t)))];
        };
        const pad = (s: number) => Math.pow(round(s), 0.68) * (1.14 - 0.25 * s);
        stroke('fingers', (s, u) => finger(s, u, 1), 0.36, 'ink', 8, pad, hand);
        stroke('fingers', (s, u) => finger(s, u, 0.92), 0.31, front ? 'accent' : 'secondary', 8, pad, hand);
        if (front) stroke('fingers', (s, u) => finger(0.12 + s * 0.33, u, 1), 0.148, ['core', 'accent'], 9, round, hand);
      };
      digit(false);
      const tone = side === first ? 'primary' : 'accent';
      // Transfer the folded length to the free end, leaving a continuous strand at the crossing.
      const loop: Path = (s, u) => {
        const r = release(u, side);
        const arc = Math.PI * s;
        const lobe = Math.sin(arc);
        const bow = lobe * lobe * (1 - r);
        const bulge = opening * Math.sin(2 * arc) * lobe * (1 - r);
        return [side * (span * bow - bulge * 0.54 + r * (0.065 + 0.77 * s)),
          height * bow + bulge - r * (0.28 * s - 0.21 * lobe) - (calm ? 0 : 0.72 * r * bow)];
      };
      const tail: Path = (s, u) => {
        const r = release(u, side);
        const swing = calm ? 0 : 0.23 * Math.sin(Math.PI * r) + 0.065 * Math.sin(22 * (u - start)) * r;
        return [side * (0.835 * r + (0.81 - 0.31 * r) * s + (0.16 + swing) * Math.sin(Math.PI * s) + swing * s),
          -0.28 * r - slack * (0.57 + 0.42 * r) * s + 0.08 * Math.sin(2 * Math.PI * s)];
      };
      cord('tails', tail, 12, tone);
      cord('loops', loop, 24, tone);
      stroke('tips', (s, u) => tail(0.89 + 0.19 * s, u), width * 1.53, 'ink', 3);
      stroke('tips', (s, u) => tail(0.9 + 0.17 * s, u), width * 1.15, ['secondary', 'core', 'accent'], 3);
      digit(true);
    }
    const knot = (u: number) => 1 - slide(u, hold + 0.14, hold + 0.385);
    const wrap: Path = (s, u) => [(s - 0.5) * 0.17 * knot(u), (s - 0.5) * 0.28 * knot(u)];
    stroke('knot', wrap, width * 3.3, 'ink', 12, round, knot);
    stroke('knot', wrap, width * 2.65, ['secondary', 'accent', 'core', 'primary'], 12, round, knot);
    fx.sound('hit', { at: fx.duration * (hold + 0.08), volume: 0.13, pitch: 1.65 });
  },
});
