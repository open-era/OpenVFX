import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { flutterTicket } from '../../shapes/flutter-ticket.ts';

function crossing(calm: boolean) {
  return (fx: Fx) => {
    const { count, size, reach, spread, flutter, curl, sway } = fx.p as Record<
      'count' | 'size' | 'reach' | 'spread' | 'flutter' | 'curl' | 'sway', number>;
    const n = Math.max(3, Math.round(count * fx.intensity * (calm ? 0.6 : 1)));
    const motion = calm ? 0.25 : 1;
    const life = keys([0, 0], [0.07, 0.7], [0.2, 1], [0.68, 1.06], [0.85, 0.91], [1, 0]);
    // Interleave the arrival times of the three depths so the closest slip overtakes the others.
    const arrivals = Array.from({ length: n }, (_, i) => i);
    arrivals.sort((a, b) => (a % 3) - (b % 3));
    for (const i of arrivals) {
      const depth = i % 3;
      const lane = ((i * 0.618 + 0.48) % 1 - 0.5) * 2;
      const y = spread * (lane + fx.rand.range(-0.085, 0.085));
      const phase = fx.rand.next() * TAU;
      const rate = flutter * fx.rand.range(0.81, 1.12) * motion;
      const tilt = fx.rand.range(-0.62, 0.62);
      const radius = size * (0.71 + 0.2 * depth) * fx.rand.range(0.94, 1.06);
      const at = 0.95 * i / n + fx.rand.range(0, 0.065);
      const dur = 1.64 - 0.105 * depth + fx.rand.range(-0.095, 0.055);
      const beat = (u: number) => phase + TAU * u * rate;
      const offset = calm ? fx.rand.range(-0.86, 0.86) : 0;
      const stock = (depth + Math.floor(i / 3)) % 3;
      const zBase = (depth - 1) * 0.78;
      const yaw = Math.sin(phase * 1.3 + i) * 0.52 * motion;
      const pitch = Math.cos(tilt * 2.1 + i * 1.7) * 0.28 * motion;
      const nz = Math.sqrt(Math.max(0.25, 1 - yaw * yaw - pitch * pitch));
      fx.shape(flutterTicket, {
        name: depth === 2 ? 'nearTickets' : depth === 1 ? 'middleTickets' : 'farTickets',
        at, dur, glow: 0,
        size: u => radius * life(u),
        pos: u => [offset + reach * motion * (2 * u - 1 + 0.045 * Math.sin(beat(u))),
          y + sway * motion * Math.sin(beat(u) * 0.72),
          zBase + sway * motion * 0.65 * Math.cos(beat(u) * 0.6)],
        facing: [yaw, pitch, nz],
        rot: u => tilt + motion * (0.53 * Math.cos(beat(u) * 0.72) + 0.29 * Math.sin(beat(u))),
        color: stock === 2 ? 'secondary' : stock === 1 ? 'accent' : 'primary',
        color2: stock === 2 ? 'primary' : 'secondary',
        color3: stock === 2 ? 'accent' : stock === 1 ? 'primary' : 'secondary',
        p: {
          bend: u => curl * Math.cos(beat(u)),
          twist: u => 0.43 * curl * Math.sin(beat(u)),
          face: u => 1 - motion * 0.55 * Math.pow(Math.cos(beat(u) + 0.45), 6),
        },
      });
    }
    fx.sound('whoosh', { volume: 0.26, pitch: 1.42 });
    fx.sound('whoosh', { at: 0.64, volume: 0.16, pitch: 1.72 });
  };
}

export default defineEffect({
  id: 'wind.ticket-flutter', title: 'Curling paper tickets', category: 'wind',
  use: 'Play across a prize counter or carnival entrance as a gust sweeps a handful of tickets past.',
  find: {
    en: ['curling paper tickets fluttering past', 'raffle stubs blowing by', 'fluttering admission tickets', 'windblown coupons'],
    zh: ['卷曲的纸票飘过', '抽奖券随风飞舞', '门票翻飞', '飘动的票根'],
  },
  events: ['pickup.item'], kind: 'sweep', objects: [],
  timing: 'once', duration: 2.75, extent: 3.25, extentMax: 4.2,
  params: {
    count: { default: 7, min: 4, max: 12, about: 'Number of tickets in the gust.' },
    size: { default: 0.86, min: 0.54, max: 0.98, about: 'Half length of a middle-distance slip.' },
    reach: { default: 2.6, min: 1.6, max: 3.25, about: 'Horizontal distance from the centre to each end of the pass.' },
    spread: { default: 1.97, min: 0.9, max: 2.2, about: 'Vertical spread of the paper stream.' },
    flutter: { default: 1.65, min: 0.7, max: 2.35, about: 'Flutter cycles during the crossing.' },
    curl: { default: 0.31, min: 0.1, max: 0.45, about: 'Depth of the alternating bend at the ends of the paper.' },
    sway: { default: 0.4, min: 0.12, max: 0.72, about: 'Height of each bob on the air current.' },
  },
  variants: {
    raffle: { about: 'A quick shower of small, bright raffle stubs.', speed: 1.35, colors: ['#ffca4d', '#df5340', '#fff2bd'], params: { count: 12, size: 0.55, flutter: 2.2 } },
    matinee: { about: 'Large rose admission slips drift by in a gentle breeze.', speed: 0.74, colors: ['#ff9abe', '#90568c', '#ffd6a8'], params: { count: 4, size: 0.95, curl: 0.18, flutter: 0.85 } },
    crosswind: { about: 'A narrow stream of tightly curled tickets whips across the scene.', params: { spread: 0.94, reach: 3.2, curl: 0.44, sway: 0.69 }, speed: 1.17 },
  },
  build: crossing(false), reduced: crossing(true),
});
