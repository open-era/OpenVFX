import { defineEffect, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';

type Controls = 'count' | 'span' | 'sag' | 'length' | 'width' | 'sway' | 'curl' | 'cycles';

function garland(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, span, sag, length, width, sway, curl, cycles } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const spacing = span / n;
    const strength = Math.sqrt(fx.intensity);
    const room = Math.min(1, spacing / (length * sway + curl));
    const breadth = width * Math.min(1, 0.55 + 0.45 * spacing / 0.53) * strength;
    const edge = fx.look.theme.pixel > 0 ? 0.46 : 0.31;
    const start = fx.rand.angle();
    const beat = TAU * (calm ? 1 : Math.round(cycles));
    const air = (calm ? 0.12 : 1) * strength;
    const close = {
      size: keys([0, 1], [0.16, 0.9], [0.34, 0.57], [0.49, 0], [1, 0]),
      alpha: keys([0, 1], [0.34, 1], [0.49, 0], [1, 0]),
    };
    // The support ends stay fixed while the cord lifts a little under each gust.
    const height = (t: number, u: number) => -4 * sag * t * (1 - t)
      * (1 + 0.14 * air * Math.sin(beat * u + start - 1.1 * t));
    fx.ribbon({
      name: 'cord', width: (fx.look.theme.pixel > 0 ? 0.115 : 0.087) * strength, color: ['secondary', 'primary', 'secondary'],
      path: (t, u) => [span * (t - 0.5), height(t, u)], segments: 28, taper: () => 1, glow: 0, close,
    });

    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = span * (t - 0.5);
      const drop = length * (i % 2 ? 0.74 : 1) * fx.rand.range(0.91, 1.04);
      const phase = start - (1.1 + 1.7 * room) * t + room * fx.rand.range(-0.16, 0.16);
      const twist = fx.rand.angle();
      const w = breadth * fx.rand.range(0.9, 1.07);
      const first = fx.rand.range(0.22, 0.35), second = fx.rand.range(0.64, 0.79);
      const face = (['primary', 'accent', 'secondary'] as const)[i % 3]!;
      const back = (['secondary', 'primary', 'accent'] as const)[i % 3]!;
      // The breeze crosses the cord before it reaches the loose ends. Only the
      // displacement grows down the strip; the fold over the cord never drifts.
      const point = (s: number, u: number): Vec2 => {
        const a = beat * u + phase - 1.28 * s;
        const lean = air * sway * (0.82 * Math.sin(a) + 0.18 * Math.sin(2 * a + phase));
        const ripple = curl * (0.4 + 0.6 * room) * Math.sin(s * TAU * 1.48 + twist - air * 0.72 * Math.sin(2 * a));
        return [x + s * (drop * lean + ripple), height(t, u) - drop * s * (1 - 0.46 * lean * lean)];
      };
      // Each half twist turns edge-on, then exposes the other side of the paper.
      for (const [from, to, reverse] of [[0, first, false], [first, second, true], [second, 1, false]] as const) {
        fx.ribbon({
          name: i % 2 ? 'shortStrips' : 'longStrips', segments: 12, width: w, glow: 0, close,
          path: (v, u) => point(from + (to - from) * v, u),
          taper: v => edge + (1 - edge) * (from === 0 ? Math.cos(v * Math.PI / 2)
            : to === 1 ? Math.sin(v * Math.PI / 2) : Math.sin(v * Math.PI)),
          color: reverse ? [face, back, back, back, face] : [back, face, face, face, face],
        });
      }
      fx.ribbon({
        name: 'folds', width: w * 1.06, color: ['core', face, back], segments: 4,
        path: (v, u) => [x, height(t, u) + w * (0.21 - v * 0.77)], taper: v => 0.91 + 0.09 * Math.sin(Math.PI * v),
        glow: 0, close,
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.065, pitch: 1.55 });
  };
}

export default defineEffect({
  id: 'celebration.hanging-paper-streamers', title: 'Hanging paper streamers', category: 'celebration',
  use: 'Place the midpoint between the two cord supports above a party or victory stage to hang swaying strips of twisted paper.',
  find: {
    en: ['paper streamers sway overhead', 'hanging paper streamers', 'crepe paper garland', 'party ribbons fluttering on a string', 'festival ceiling decorations'],
    zh: ['头顶飘动的纸彩带', '悬挂彩纸条', '派对拉花', '节庆彩带随风摇摆'],
  },
  events: ['victory'], timing: 'loop', duration: 4, release: 0.58,
  center: [0, -1.72], extent: 2.94, extentMax: 4.45, kind: 'strips', objects: ['cord'],
  params: {
    count: { default: 7, min: 4, max: 11, about: 'Number of paper strips folded over the cord.' },
    span: { default: 4.7, min: 3.4, max: 5.9, about: 'Distance between the two overhead supports.' },
    sag: { default: 0.36, min: 0.06, max: 0.8, about: 'Dip of the cord at the centre.' },
    length: { default: 3.1, min: 1.65, max: 4, about: 'Hanging length of the longer strips.' },
    width: { default: 0.245, min: 0.18, max: 0.36, about: 'Width of an untwisted strip before fitting it to its spacing.' },
    sway: { default: 0.23, min: 0.055, max: 0.37, about: 'Sideways swing as a fraction of the hanging length.' },
    curl: { default: 0.13, min: 0.025, max: 0.22, about: 'Depth of the smaller ripples along the crepe paper.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Whole swings in each four-second loop.' },
  },
  variants: {
    fiesta: { about: 'A dense curtain of bright paper for a lively street party.', colors: ['#ff485c', '#16c8bc', '#ffce47'], params: { count: 11, span: 5.6, cycles: 3, sway: 0.31 } },
    bunting: { about: 'Short broad ribbons on a deeply dipping cord leave room above a doorway.', params: { length: 1.65, width: 0.36, sag: 0.78, curl: 0.05, count: 6 } },
    ballroom: { about: 'Long slender streamers move slowly in the draught of a tall hall.', colors: ['#ffd378', '#b77651', '#ffe9bb'], params: { count: 5, length: 3.95, width: 0.18, sway: 0.12, cycles: 1, sag: 0.11 } },
  },
  build: garland(false), reduced: garland(true),
});
