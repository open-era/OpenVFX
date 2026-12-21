import { defineEffect } from '../../core/index.ts';
import { partingDancers } from '../../shapes/parting-dancers.ts';

const duration = 2.6;

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function choreography(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { pairs, height, opening, delay, reach, flare, sweep } = fx.p as Record<'pairs' | 'height' | 'opening' | 'delay' | 'reach' | 'flare' | 'sweep', number>;
    const count = Math.round(pairs);
    const k = Math.sqrt(fx.intensity);
    const pace = calm ? 0.28 : 1;
    const gap = 1.98 * height;
    const box = Math.max((count - 1) * gap * 0.5 + height * 1.28, opening + 1.88 * height) * k;
    const sway = 0.06;
    for (let i = count - 1; i >= 0; i--) {
      const row = i / (count - 1);
      const y = (i - (count - 1) / 2) * gap;
      const start = 0.105 + row * delay;
      const step = (u: number) => smooth((u - start) / 0.34);
      const arc = (u: number) => Math.sin(Math.PI * step(u));
      const pose = (u: number) => 0.45 * (1 - pace) + pace * (0.62 * step(u) + 0.62 * arc(u));
      const end = 0.935 - row * 0.045;
      const show = (u: number) => smooth((u - row * 0.045) / 0.115) * smooth((end - u) / 0.14);
      // Flat styles shrink the entire quad on an alpha fade, moving the aisle with it.
      const alpha = (u: number) => fx.look.solid > 0 ? (u < end ? 1 : 0) : smooth((end - u) / 0.14);
      const size = height * (1.04 - 0.08 * row);
      const x = (u: number) => size * (0.83 + row * 0.12) + opening * (0.68 * (1 - pace) + pace * step(u)) * (1 - row * 0.23);
      const lift = (u: number) => y + size * pace * (0.15 * arc(u) - 0.055 * Math.sin(2 * Math.PI * step(u)));
      // The rows stand in space as a shallow arc of upright cards: the lower row nearest the audience and
      // the upper rows receding in depth, each turned a little about the vertical so the mirrored pair
      // opens in depth as it steps outward. The card tilts back slightly at the top like a stage board.
      const yaw = (0.5 - row) * 0.34;
      const tilt = 0.19;
      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      const st = Math.sin(tilt), ct = Math.cos(tilt);
      const facing: [number, number, number] = [sy * ct, st, cy * ct];
      // Depth of the row's card plane (toward the viewer positive); the row glides forward in depth as it opens.
      const rowZ = (u: number) => (0.5 - row) * 2.7 * height * k + height * k * pace * (0.34 * step(u) + 0.28 * arc(u));
      // Depth of a point on the row's card at local x/y offsets (effect units) from its centre.
      const planeZ = (u: number, lx: number, ly: number) => rowZ(u) - lx * sy - ly * st;
      // A short silk wake lags behind the gliding foot, then catches up to it, trailing back in depth.
      for (const sign of [-1, 1]) {
        fx.ribbon({
          name: 'silks', dur: duration, alpha, color: ['secondary', 'primary', 'accent'], glow: 0.24,
          path: (s, u) => {
            const a = show(u);
            const past = u - (1 - s) * 0.23 * a;
            const lx = k * (x(past) - (1 - s) * size * 0.58 * a);
            const ly = k * lift(past);
            const z = planeZ(u, sign * lx, ly) + k * size * a * (0.14 - (1 - s) * 0.72 + 0.26 * Math.sin(Math.PI * s));
            return [sign * lx, k * (lift(past) - a * size * (0.31 + 0.37 * Math.sin(Math.PI * s + sway))), z];
          },
          width: u => k * size * sweep * show(u) * (0.25 + 0.75 * arc(u - 0.09)),
          taper: s => Math.sin(Math.PI * s),
        });
        fx.ribbon({
          name: 'footlights', dur: duration, alpha, color: ['secondary', 'accent', 'secondary'], glow: 0.16,
          path: (s, u) => {
            const a = show(u);
            const lx = k * (x(u) + a * size * (s * 1.32 - 0.58));
            const ly = k * (y - a * size * (0.98 - 0.06 * (2 * s - 1) ** 2));
            return [sign * lx, ly, planeZ(u, sign * lx, ly) + 0.10 * k * size * a];
          },
          width: u => k * size * show(u) * (0.13 + 0.10 * arc(u)), taper: s => Math.sin(Math.PI * s),
        });
      }
      fx.shape(partingDancers, {
        name: 'dancers', dur: duration, alpha, size: box, color: i % 2 ? 'secondary' : 'primary',
        color2: i % 2 ? 'primary' : 'secondary', color3: 'accent', glow: 0.04,
        pos: (u: number): [number, number, number] => [0, 0, rowZ(u)],
        facing,
        p: {
          lane: u => k * x(u) / box, row: u => k * lift(u) / box,
          height: u => k * size * show(u) / box, step: pose, reach,
          flare: u => flare * (0.89 + 0.23 * pose(u)), lean: u => 0.04 + sway + 0.17 * pace * arc(u),
        },
      });
    }
    fx.sound('whoosh', { at: 0.31 });
  };
}

export default defineEffect({
  id: 'ambient.parting-dancers',
  title: 'Dancers parting in a smooth wave',
  category: 'ambient',
  use: 'Place at the centre of a stage entrance to have pairs of dancers sweep aside and reveal a clear aisle.',
  find: {
    en: ['dancers parting in smooth wave', 'chorus line splits', 'ballet dancers opening a path', 'synchronized dance formation', 'stage entrance choreography'],
    zh: ['舞者如波浪般向两侧分开', '群舞让路', '芭蕾舞者依次退开', '舞台入场队形'],
  },
  events: ['victory', 'level.complete'], timing: 'once', duration, extent: 2.55, extentMax: 3.9,
  kind: 'figure', objects: ['dancers'],
  params: {
    pairs: { default: 3, min: 2, max: 4, about: 'Number of mirrored pairs along the aisle.' },
    height: { default: 0.75, min: 0.58, max: 0.92, about: 'Half height of a dancer and spacing of the rows.' },
    opening: { default: 1.13, min: 0.55, max: 1.83, about: 'Distance each side steps away from centre.' },
    delay: { default: 0.28, min: 0.08, max: 0.39, about: 'Fraction of the dance between the first and last pair moving.' },
    reach: { default: 1, min: 0.75, max: 1.17, about: 'Reach of the arms in the overhead flourish.' },
    flare: { default: 1, min: 0.78, max: 1.27, about: 'Spread of the swirling skirt hems.' },
    sweep: { default: 0.28, min: 0.14, max: 0.52, about: 'Width of the silk wake following each step.' },
  },
  variants: {
    quartet: { about: 'Four tall dancers hold a close, slow formation for a small stage.', params: { pairs: 2, height: 0.91, opening: 0.7, delay: 0.12 }, speed: 0.79 },
    procession: { about: 'Eight dancers peel back in a long ripple to make a wide ceremonial path.', params: { pairs: 4, height: 0.6, opening: 1.73, delay: 0.38, reach: 1.12 } },
    quickstep: { about: 'A brisk ensemble opens together with broad skirts and bright trailing silk.', speed: 1.42, params: { delay: 0.08, flare: 1.24, sweep: 0.48 }, colors: ['#e94481', '#733dba', '#ffc95d'] },
  },
  build: choreography(false), reduced: choreography(true),
});
