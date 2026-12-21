import { defineEffect } from '../../core/index.ts';
import { waitingPalm } from '../../shapes/waiting-palm.ts';

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'celebration.held-clap',
  title: 'Held clap',
  category: 'celebration',
  use: 'Place over a waiting crowd when applause stops a hair before the palms meet.',
  find: {
    en: ['applause frozen just before contact', 'hands poised to clap', 'interrupted applause', 'clap cut short', 'palms stop just apart'],
    zh: ['鼓掌前定格', '双手即将拍合', '戛然而止的掌声', '拍手未碰到', '暂停鼓掌'],
  },
  events: ['victory'],
  timing: 'once',
  duration: 1.5,
  extent: 2.32,
  extentMax: 3.12,
  kind: 'figure',
  objects: ['hands'],
  params: {
    size: { default: 1.38, min: 1, max: 1.62, about: 'Size of the open hands and cuffs.' },
    gap: { default: 0.2, min: 0.14, max: 0.5, about: 'Empty space left between the fingertips.' },
    travel: { default: 0.8, min: 0.38, max: 1.15, about: 'Distance each hand swings in from the side.' },
    approach: { default: 0.31, min: 0.22, max: 0.46, about: 'Fraction of the play before the sudden stop.' },
    fan: { default: 0.041, min: 0.01, max: 0.105, about: 'Spread of the four raised fingers.' },
    lines: { default: 3, min: 2, max: 5, about: 'Number of trailing strokes behind each palm.' },
    pause: { default: 0.35, min: 0.21, max: 0.56, about: 'Height of the two pause bars above the gap.' },
  },
  variants: {
    hesitant: { about: 'A slow, tentative clap stops with a wide space between the palms.', speed: 0.76,
      params: { approach: 0.45, gap: 0.48, travel: 0.43, lines: 2 }, colors: ['#ffb769', '#9c3658', '#fff1ab'] },
    suddenStop: { about: 'A quick rush of splayed hands stops under a bold pause sign.',
      params: { approach: 0.23, fan: 0.095, travel: 1.1, pause: 0.54, lines: 5 }, colors: ['#ff736b', '#632776', '#ffe650'] },
    silent: { about: 'Small, closely held hands wait without a pause sign or sound.', scale: 0.8, volume: 0,
      parts: { pauseBars: { off: true } }, params: { size: 1.18, gap: 0.15, fan: 0.014, lines: 2 } },
  },
  build(fx) {
    const { size, gap, travel, approach, fan, lines, pause } = fx.p as Record<
      'size' | 'gap' | 'travel' | 'approach' | 'fan' | 'lines' | 'pause', number>;
    const k = Math.sqrt(fx.intensity);
    const reach = travel * (fx.reduced ? 0.19 : 1);
    const stagger = fx.rand.range(-0.055, 0.055);
    const count = Math.round(lines);
    // Keep the inner edge anchored on its own side, including during the exit.
    const envelope = (u: number) => smooth(u / 0.125) * smooth((0.98 - u) / 0.23);
    const hand = (u: number) => size * k * envelope(u);
    const swing = (u: number) => 1 - smooth((u / approach - 0.24) / 0.76);
    const breadth = (u: number) => hand(u) * (0.73 + 0.27 * swing(u));
    const inner = (u: number) => k * (gap * 0.5 + reach * swing(u));
    // Each hand stands as an upright card in space: turned in toward the gap, leaning back a little,
    // and swinging in along its own depth lane so the pair closes through space rather than on a plane.
    const yaw = 0.32;
    const pitch = 0.1;
    const depthLane = (side: number, u: number) => side * k * (0.12 + 0.5 * swing(u));
    for (const side of [-1, 1]) {
      const facing: [number, number, number] = [-side * Math.sin(yaw), pitch, Math.cos(yaw)];
      const tilt = fx.rand.range(0.08, 0.15) * (fx.reduced ? 0.2 : 1);
      const rise = (u: number) => (stagger * side - 0.08 - swing(u) * reach * 0.18) * hand(u);
      for (let i = 0; i < count; i++) {
        const lane = i / (count - 1) - 0.5;
        const len = (0.44 - Math.abs(lane) * 0.36) * fx.rand.range(0.85, 1.12);
        const end = approach + 0.13;
        fx.ribbon({ name: 'speedLines', segments: 9, dur: end * fx.duration,
          path: (s, t) => {
            const u = t * end;
            return [side * (inner(u) + breadth(u) * (0.8 + 0.12 * Math.abs(lane))
              + hand(u) * (1 - s) * len * (1 - 0.74 * swing(u))),
              rise(u) + hand(u) * (0.7 * lane + 0.12 - 0.1 * (1 - s) ** 2),
              depthLane(side, u) + side * k * 0.28 * (1 - s) * (0.35 + 0.65 * swing(u)) + k * lane * 0.3 * (1 - s)];
          },
          width: t => hand(t * end) * 0.096 * smooth((t * end - approach * 0.28) / 0.1) * smooth((1 - t) * end / 0.16),
          taper: s => Math.sin(Math.PI * s) ** 0.6,
          color: ['secondary', 'accent', 'core'], glow: 0.3,
        });
      }
      fx.shape(waitingPalm, {
        name: 'hands', size: [breadth, hand], pos: u => [side * (inner(u) + 0.5 * breadth(u)), rise(u), depthLane(side, u)],
        facing,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { side, fan, lean: u => tilt * swing(u) },
      });
      const bar = (t: number) => pause * k * smooth((0.8 * t - approach + 0.035) / 0.08) * smooth((1 - t) * 0.8 / 0.11);
      fx.ribbon({ name: 'pauseBars', segments: 6, dur: 0.8 * fx.duration,
        path: (s, u) => [side * 0.29 * bar(u), k * (size * 0.89 + pause * 0.47) + (s - 0.5) * bar(u),
          -0.42 * k - (s - 0.5) * bar(u) * 0.6],
        width: u => 0.35 * bar(u), taper: () => 1, color: 'accent', glow: 0.25,
      });
    }
    fx.sound('whoosh', { at: approach * fx.duration * 0.28, volume: 0.26, pitch: 1.3 });
  },
});
