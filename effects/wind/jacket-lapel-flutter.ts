import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tailoredJacket, notchedLapel } from '../../shapes/jacket-lapel-flutter.ts';

type Cut = 'size' | 'shoulders' | 'breadth' | 'lift' | 'curl' | 'beats' | 'trim' | 'button' | 'draft';

function tailoring(calm: boolean) {
  return function build(fx: Fx<Cut>) {
    const { size, shoulders, breadth, lift, curl, beats, trim, button, draft } = fx.p as Record<Cut, number>;
    const phase = fx.rand.range(-0.4, 0.4);
    const lag = fx.rand.range(0.55, 1.08);
    const cycles = calm ? 1 : Math.round(beats);
    const strength = Math.min(1.15, Math.sqrt(fx.intensity));
    const close = { size: (u: number) => 1 - ease.smooth(Math.min(1, u / 0.88)) };
    // The near facing catches the first puff. The other one lags, with less lift in the lee.
    const gust = (u: number, delay: number) => {
      const t = TAU * u + phase;
      const wave = cycles * t - delay;
      const puff = 0.5 - 0.5 * Math.cos(wave + 0.43 * Math.sin(wave));
      const flutter = calm ? 1 : 0.87 + 0.13 * Math.sin(3 * wave + phase);
      return lift * strength * (calm ? 0.20 : 1) * puff * flutter * (0.73 + 0.27 * Math.sin(t - delay));
    };
    fx.shape(tailoredJacket, {
      name: 'jacket', facing: 'upright', pos: [0, 0, -0.06], size, color: 'secondary', color2: 'core', color3: 'accent', glow: 0,
      p: { shoulders, button }, close,
    });
    fx.shape(notchedLapel, {
      name: 'lapels', facing: 'upright',
      pos: u => [0, 0, 0.08 + 0.16 * Math.max(gust(u, 0), 0.68 * gust(u, lag))],
      size, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0,
      p: { left: u => gust(u, 0), right: u => 0.68 * gust(u, lag), breadth, curl, trim },
      close: { ...close, p: { left: u => (1 - u) ** 4, right: u => (1 - u) ** 4 } },
    });
    // A passing pair of tapered air strokes traces the gust in front of the shoulders without covering the roll line.
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const y = fx.rand.range(0.28, 0.41) + i * 0.20;
      const passage = (u: number) => TAU * cycles * u + phase * cycles - i * lag;
      fx.ribbon({
        name: 'breeze', color: ['secondary', 'accent', 'core'], glow: 0.12,
        width: u => size * draft * strength * (calm ? 0.43 : 1) * (0.5 - 0.5 * Math.cos(passage(u))) ** 2,
        head: 1, tail: 0, taper: s => Math.sin(Math.PI * s), segments: 18,
        path: (s, u) => {
          const advance = (calm ? 0.018 : 0.11) * Math.sin(passage(u) - Math.PI);
          return [
            size * (side * 0.82 + 0.56 * (s - 0.5) + advance),
            size * (y + 0.09 * s + 0.041 * Math.sin(TAU * s + 0.8 * side + advance * 9)),
            size * (0.18 + 0.42 * Math.sin(Math.PI * s) + 0.12 * advance),
          ];
        }, close: { size: u => 1 - ease.smooth(Math.min(1, u / 0.44)), alpha: u => 1 - ease.smooth(Math.min(1, u / 0.48)) },
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.12, pitch: 1.28 });
  };
}

export default defineEffect({
  id: 'wind.jacket-lapel-flutter', category: 'wind', title: 'Jacket lapel flutter',
  use: 'Place at the centre of a suited chest to let the breeze lift each notched lapel and settle it back against the coat.',
  find: {
    en: ['jacket lapel flutters in breeze', 'suit collar blowing in wind', 'folded coat lapels lifting', 'blazer fabric flutter'],
    zh: ['微风吹动西装翻领', '外套衣领随风翻起', '夹克领口飘动'],
  },
  events: ['weather.storm'], timing: 'loop', duration: 3, release: 0.5,
  extent: 1.84, extentMax: 2.46, kind: 'deform', objects: ['jacket'],
  params: {
    size: { default: 1.5, min: 1, max: 2, about: 'Half-size of the tailored chest panel.' },
    shoulders: { default: 1, min: 0.87, max: 1.09, about: 'Width of the coat through the shoulders and sleeves.' },
    breadth: { default: 0.9, min: 0.64, max: 1.05, about: 'Width of fabric between the roll line and the free edge.' },
    lift: { default: 0.85, min: 0.24, max: 1, about: 'How high each gust flips the outer corner.' },
    curl: { default: 0.68, min: 0.15, max: 1, about: 'How tightly the edge rolls back to show its lining.' },
    beats: { default: 4, min: 2, max: 6, about: 'Number of gusts in each three-second loop.' },
    trim: { default: 0.012, min: 0.005, max: 0.024, about: 'Half-width of the contrasting piping along each fold.' },
    button: { default: 0.046, min: 0.028, max: 0.078, about: 'Radius of the fastening at the foot of the lapels.' },
    draft: { default: 0.034, min: 0.016, max: 0.065, about: 'Thickness of the breeze strokes at the shoulders.' },
  },
  variants: {
    tweed: { about: 'Heavy brown wool with broad lapels barely stirring in a slow draft.', colors: ['#b88558', '#633c34', '#edc77e', '#fff4df'], params: { breadth: 1.04, lift: 0.32, beats: 2, curl: 0.22 } },
    squall: { about: 'A sharp crosswind flicks narrow lapels up in quick succession.', params: { breadth: 0.70, beats: 6, lift: 1, curl: 1, draft: 0.06 }, speed: 1.15 },
    dinnerJacket: { about: 'A dark dinner jacket with wide satin piping and a bright shirt for a formal entrance.', colors: ['#486894', '#283451', '#e9b459', '#fff9ec'], params: { trim: 0.021, button: 0.060, shoulders: 1.08, beats: 3 } },
  },
  build: tailoring(false), reduced: tailoring(true),
});
