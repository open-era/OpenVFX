import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dryingSock, sockPeg } from '../../shapes/hanging-socks.ts';

type Controls = 'count' | 'length' | 'spacing' | 'sag' | 'swing' | 'beats' | 'foot' | 'stripe';

function laundry(motion: number) {
  return function build(fx: Fx<Controls>) {
    const { count, length, spacing, sag, swing, beats, foot, stripe } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const phase = TAU * fx.rand.next();
    const breeze = motion * Math.min(1.15, Math.sqrt(fx.intensity));
    const cycle = (u: number) => TAU * u * Math.round(beats) + phase;
    const halfGap = spacing * 0.5;
    const pitch = 1.43 + 0.35 * spacing;
    const span = halfGap + 1.39 + (n - 2) * pitch * 0.5;
    const lineY = (x: number, u: number) => {
      const weight = 1 - (x / span) ** 2;
      return 1.28 - weight * (sag + 0.046 * breeze * Math.sin(cycle(u) - x * 0.48));
    };
    const close = { size: keys([0, 1], [0.17, 0.92], [0.58, 0]) };
    const threadClose = { size: keys([0, 1], [0.38, 0.85], [0.64, 0]), alpha: keys([0, 1], [0.50, 1], [0.64, 0]) };
    const sockClose = { p: { hang: close.size }, size: keys([0, 1], [0.58, 1], [0.59, 0]) };

    // Short tapered eddies trace the air beneath the washing, even on a game-supplied line.
    for (let j = 0; j < 2; j++) {
      fx.ribbon({ name: 'breeze', segments: 26, color: ['secondary', 'primary', 'accent'],
        path: (s, u) => {
          const a = cycle(u) - j * 0.77;
          const x = span * (0.69 * (s - 0.5) + 0.26 * breeze * Math.sin(a) + 0.15 - j * 0.36);
          return [x, -0.05 - length - 0.15 * j + 0.081 * Math.sin(5.6 * s - j + 0.9 * breeze * Math.sin(a))];
        },
        width: u => (fx.look.theme.pixel > 0 ? 0.115 : 0.084) * (1 - j * 0.25) * (0.88 + 0.12 * breeze * Math.cos(cycle(u))),
        taper: s => Math.sin(Math.PI * s), glow: 0, close: threadClose,
      });
    }
    fx.ribbon({ name: 'line', segments: 36, color: ['secondary', 'primary', 'secondary'],
      path: (s, u) => {
        const x = span * (2 * s - 1);
        return [x, lineY(x, u)];
      },
      width: fx.look.theme.pixel > 0 ? 0.09 : 0.064, taper: () => 1, glow: 0, close: threadClose,
    });

    const yarn: readonly Role[] = ['primary', 'accent', 'secondary'];
    for (let i = 0; i < n; i++) {
      const side = i < n / 2 ? -1 : 1;
      const x = n === 3 ? (i - 1) * (pitch * 0.5 + halfGap + 0.22)
        : side * (halfGap + (Math.abs(i - (n - 1) * 0.5) - 0.5) * pitch);
      const h = length * (0.94 + fx.rand.next() * 0.065);
      const w = 1.32 + (h - 1.4) * 0.19;
      const lag = x * 0.49 + fx.rand.next() * 0.18;
      const lean = (u: number) => cycle(u) - lag;
      const amplitude = swing * breeze * (0.86 + 0.14 * fx.rand.next());
      fx.shape(dryingSock, {
        name: i % 2 === 0 ? 'leftSock' : 'rightSock', size: [w, h],
        pos: u => [x + 0.16 * side * w, lineY(x, u) - 0.70 * h],
        color: yarn[i % 3]!, color2: i % 3 === 2 ? 'primary' : 'secondary', color3: 'core', glow: 0, close: sockClose,
        p: { facing: side, foot, stripe, hang: 1,
          swing: u => amplitude * (0.86 * Math.sin(lean(u)) + 0.14 * Math.sin(TAU * u + phase)),
          curl: u => amplitude * 0.21 * Math.sin(lean(u) * 2 - 1.2),
        },
      });
      fx.shape(sockPeg, { name: 'pegs', pos: u => [x, lineY(x, u) + 0.048],
        size: [0.19, 0.205], rot: -0.15 * side, color: 'accent', color2: 'primary', color3: 'secondary', glow: 0, close });
    }
    fx.sound('whoosh', { loop: true, volume: 0.075 });
  };
}

export default defineEffect({
  id: 'wind.hanging-socks', category: 'wind', title: 'Socks swaying on a clothesline',
  use: 'Place at the centre of a drying rack or across a balcony to let a breeze rock the pegged socks.',
  find: {
    en: ['hanging socks swaying gently', 'socks drying on a clothesline', 'striped socks in a breeze', 'washing line', 'laundry fluttering'],
    zh: ['轻轻摇摆的袜子', '晾衣绳上的袜子', '条纹袜随风摆动', '晾晒袜子', '微风吹动衣物'],
  },
  events: ['weather.storm'], timing: 'loop', duration: 6, release: 0.6, attack: 0,
  extent: 2.2, extentMax: 4.45, kind: 'strips', objects: ['line', 'pegs', 'leftSock', 'rightSock'],
  params: {
    count: { default: 2, min: 2, max: 4, about: 'Number of socks clipped to the line.' },
    length: { default: 1.46, min: 1.12, max: 1.72, about: 'Length of the knit from the cuff down to the heel.' },
    spacing: { default: 1.03, min: 0.86, max: 1.54, about: 'Gap between the two innermost pegs in units.' },
    sag: { default: 0.31, min: 0.08, max: 0.52, about: 'Distance the centre of the clothesline dips below its ends.' },
    swing: { default: 0.139, min: 0.04, max: 0.18, about: 'Sideways travel of the ankle relative to the cuff.' },
    beats: { default: 2, min: 1, max: 3, about: 'Number of full sways in each six-second loop.' },
    foot: { default: 0.515, min: 0.35, max: 0.55, about: 'Reach of the foot from the back of the heel to the toe.' },
    stripe: { default: 0.076, min: 0.032, max: 0.126, about: 'Thickness of each of the two bands below the folded cuff.' },
  },
  variants: {
    ankle: { about: 'A short pair of ankle socks on a taut line.', params: { length: 1.12, foot: 0.45, sag: 0.09, stripe: 0.04 } },
    winter: { about: 'Long wool stockings rock slowly under their own weight.', params: { length: 1.72, beats: 1, swing: 0.08, stripe: 0.125 }, colors: ['#bd3448', '#592349', '#369288', '#ffe9be'] },
    washDay: { about: 'Two pairs dry side by side in a livelier breeze.', params: { count: 4, beats: 3, swing: 0.17, sag: 0.45 }, scale: 0.54 },
  },
  build: laundry(1), reduced: laundry(0.14),
});
