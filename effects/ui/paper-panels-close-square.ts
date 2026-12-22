import { defineEffect } from '../../core/index.ts';
import { foldStamp, paperLeaf } from '../../shapes/paper-panels-close-square.ts';

function smooth(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

const duration = 1.48;

function panels(quiet: boolean) {
  return function build(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0]) {
    const { radius, stagger, turn, hem, stamp, opening, grain } = fx.p as Record<
      'radius' | 'stagger' | 'turn' | 'hem' | 'stamp' | 'opening' | 'grain', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const last = 0.12 + 3 * stagger + turn;
    const foldEnd = 0.91;
    const size = (u: number) => r * smooth(u / 0.115) * (1 - smooth((u - 0.74) / (foldEnd - 0.74)));
    const hingeSize = (u: number) => size(u * foldEnd);
    const colours = ['primary', 'accent', 'secondary', 'primary'] as const;
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const;
    for (let i = 0; i < 4; i++) {
      const [x, y] = corners[i]!;
      const [endX, endY] = corners[(i + 1) % 4]!;
      // Front and recessed back rims give the square frame cardstock depth in 3D while projecting identically in 2D.
      fx.ribbon({ name: 'hinges', dur: duration * foldEnd, color: ['secondary', 'core', 'primary'],
        path: (s, u) => [hingeSize(u) * (x + (endX - x) * s), hingeSize(u) * (y + (endY - y) * s), -0.095 * hingeSize(u)],
        width: u => 0.066 * hingeSize(u), glow: 0 });
      fx.ribbon({ name: 'hinges', dur: duration * foldEnd, color: ['secondary', 'core', 'primary'],
        path: (s, u) => [hingeSize(u) * (x + (endX - x) * s), hingeSize(u) * (y + (endY - y) * s), 0],
        width: u => 0.066 * hingeSize(u), glow: 0 });
    }
    const flapReach = (i: number, u: number) => {
      const start = 0.12 + i * stagger;
      const t = smooth((u * duration - start) / turn);
      return quiet ? 0.52 + 0.48 * t : t - opening * (1 - t);
    };
    for (let i = 0; i < 4; i++) {
      fx.shape(paperLeaf, {
        name: i % 2 === 0 ? 'endFlaps' : 'sideFlaps', facing: 'upright', dur: duration,
        pos: u => {
          const r = flapReach(i, u);
          const arc = Math.sqrt(Math.max(0, 1 - Math.min(1, r * r)));
          return [0, 0, (0.022 + 0.026 * i + 0.025 * arc) * size(u)];
        },
        rot: -i * Math.PI / 2, size: u => size(u) / 0.49,
        color: colours[i]!, color2: colours[(i + 1) % 4]!, color3: 'core', glow: 0,
        p: {
          reach: u => flapReach(i, u),
          hem, tooth: grain, crease: i % 2 ? 0.48 : -0.32,
        },
      });
    }
    fx.shape(foldStamp, { name: 'seal', facing: 'upright', dur: duration, color: 'accent', color2: 'core', color3: 'secondary',
      pos: u => {
        const t = u * duration - last;
        const press = smooth((t + 0.055) / 0.13);
        return [0, 0, (0.24 - 0.11 * press) * size(u)];
      },
      size: u => {
        const t = u * duration - last;
        return stamp * size(u) * smooth((t + 0.055) / 0.13) * (quiet ? 1 : 1.18 - 0.18 * smooth((t - 0.075) / 0.1));
      }, rot: Math.PI / 4, glow: 0 });
    fx.sound('hit', { at: last, volume: 0.24, pitch: 1.6 });
    fx.signal('closed', last);
  };
}

export default defineEffect({
  id: 'ui.paper-panels-close-square',
  title: 'Paper panels close into a square',
  category: 'ui',
  use: 'Play over a tile or letter as four paper panels fold inward and seal it shut.',
  find: {
    en: ['paper panels close square', 'fold paper flaps inward', 'origami square', 'envelope seal', 'paper tile closing'],
    zh: ['纸片合成正方形', '四面折纸合拢', '信封封口', '纸板向内折叠'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 2.25, extentMax: 3,
  kind: 'peel', objects: [],
  params: {
    radius: { default: 1.05, min: 0.75, max: 1.35, about: 'Half the width of the folded square.' },
    stagger: { default: 0.105, min: 0.055, max: 0.14, about: 'Seconds between neighbouring flaps starting to turn.' },
    turn: { default: 0.42, min: 0.26, max: 0.49, about: 'Seconds for each flap to fold flat.' },
    hem: { default: 0.15, min: 0.06, max: 0.31, about: 'Share of each sheet turned back along the diagonal.' },
    stamp: { default: 0.32, min: 0.18, max: 0.54, about: 'Size of the seal relative to the square.' },
    opening: { default: 0.75, min: 0.34, max: 0.94, about: 'How far the paper tips spread outside the hinges before folding.' },
    grain: { default: 0.1, min: 0.025, max: 0.24, about: 'Contrast of the paper fibres.' },
  },
  variants: {
    parchment: { about: 'Slow cream and ochre folds with a broad red seal for a letter.',
      colors: ['#f6dcab', '#a45e37', '#c43129', '#fff2d2'], speed: 0.8, params: { stamp: 0.49, grain: 0.18, turn: 0.48 } },
    mint: { about: 'Small mint paper flaps snap shut together for a quick menu dismissal.',
      colors: ['#67dfbd', '#147876', '#ffe4a0'], scale: 0.78, speed: 1.25, params: { stagger: 0.055, turn: 0.28, hem: 0.09 } },
    indigo: { about: 'Wide contrasting hems interlock without a seal on an indigo puzzle tile.',
      colors: ['#6255ae', '#302166', '#e296d6'], parts: { seal: { off: true } }, params: { hem: 0.29, opening: 0.93 } },
  },
  build: panels(false),
  reduced: panels(true),
});
