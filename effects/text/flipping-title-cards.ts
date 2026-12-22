import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { titleLeaf } from '../../shapes/flipping-title-cards.ts';

const duration = 2.4;
const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => unit(x) ** 2 * (3 - 2 * unit(x));

function board(calm: boolean) {
  return function build(fx: Fx) {
    const { width, height, stagger, turn, lettering, rim, gap } = fx.p as Record<
      'width' | 'height' | 'stagger' | 'turn' | 'lettering' | 'rim' | 'gap', number>;
    const letters = Array.from(fx.label.trim() || 'READY');
    const n = letters.length;
    const k = Math.sqrt(fx.intensity);
    const pitch = k * width * Math.min(1.42, 5 / n);
    const half = pitch * (0.53 - gap);
    const tall = height * k * Math.min(1, 6 / n);
    const span = n * pitch * 0.5;
    const light = fx.look.backdrop === 'light';
    const sweep = calm ? 0 : stagger;
    const arrive = (u: number) => smooth(u * duration / 0.21);
    const leave = (u: number) => smooth((2.23 - u * duration) / 0.32);

    // The axle is visible through the gaps and stays put as the cards turn.
    const retract = (u: number) => calm ? 0 : smooth((u * duration - 1.79) / (0.15 + 0.32 * sweep));
    const axleLife = calm ? 2.23 : 1.94 + 0.32 * sweep;
    fx.ribbon({ name: 'axle', dur: axleLife, path: (s, age) => {
      const u = age * axleLife / duration;
      const edge = (span + 0.15 * k) * arrive(u) * (calm ? leave(u) : 1);
      return [edge * (1 - 2 * (1 - s) * (1 - retract(u))), 0];
    },
      width: age => {
        const u = age * axleLife / duration;
        return 0.085 * k * arrive(u) * leave(u) * (1 - retract(u));
      }, taper: () => 1,
      color: ['accent', 'secondary', 'accent'], segments: 8, glow: 0 });

    for (const [i, letter] of Array.from(letters.entries()).filter(([, glyph]) => glyph.trim())) {
      const x = (i - (n - 1) / 2) * pitch;
      const order = i / Math.max(1, n - 1);
      const delay = order * sweep;
      const phase = fx.rand.next() * 1.3 - 0.65;
      const start = 0.17 + delay;
      const exit = 1.58 + 0.32 * delay;
      const envelope = (u: number) => calm ? arrive(u) * leave(u)
        : ease.outCubic(unit((u * duration - 0.18 * delay) / 0.23)) * smooth((exit + 0.42 - u * duration) / 0.21);
      const angle = (u: number) => {
        if (calm) return 0;
        const t = u * duration;
        const flip = smooth((t - start) / turn);
        const settle = unit((t - start - turn) / 0.23);
        return Math.PI * (flip - 1 + smooth((t - exit) / 0.35)) + 0.28 * Math.sin(Math.PI * settle);
      };
      const facing = (u: number) => Math.cos(angle(u));
      const depth = (u: number) => 0.065 + 0.935 * Math.abs(facing(u));
      fx.shape(titleLeaf, {
        name: 'cards', pos: [x, 0], size: [u => half * envelope(u), u => tall * depth(u) * envelope(u)],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        p: { phase, rim, front: u => facing(u) > 0 ? 1 : 0,
          tilt: u => 0.115 * Math.sin(angle(u)) * Math.sign(facing(u)),
          shine: u => (1 - depth(u)) ** 2 },
      });
      const cap = Math.min(half * (/^[MW\u3000-\uffff]$/u.test(letter) ? 1.32 : 1.62), tall * 1.12) * lettering;
      fx.text({ name: 'title', text: letter, pos: [x, 0], color: light ? 'primary' : 'core',
        size: u => cap * envelope(u) * Math.max(0, facing(u)),
        alpha: u => facing(u) > 0.1 ? 1 : 0 });
    }
    fx.sound('whoosh', { at: 0.17, volume: 0.48 });
    fx.sound('hit', { at: 0.17 + stagger + turn, volume: 0.36, pitch: 1.32 });
    fx.sound('whoosh', { at: 1.6, volume: 0.34, pitch: 1.24 });
  };
}

export default defineEffect({
  id: 'text.flipping-title-cards', title: 'Flipping title cards', category: 'text',
  use: 'Place at the centre of a round announcement to flip a row of cards from diamond backs to the letters of a short title.',
  find: {
    en: ['title cards flipping', 'flipping title cards', 'flip board letters', 'turn over letter tiles', 'round announcement', 'flip sign reveal'],
    zh: ['标题卡翻转', '翻牌标题', '字母翻牌', '翻转字牌', '回合开始提示'],
  },
  events: ['level.start'], needs: ['text'], timing: 'once', duration, extent: 3, extentMax: 3.65,
  kind: 'glyph', objects: ['cards', 'axle'],
  params: {
    width: { default: 1, min: 0.76, max: 1.28, about: 'Width allotted to each character on a five-letter sign.' },
    height: { default: 0.78, min: 0.52, max: 1.08, about: 'Half-height of each upright card.' },
    stagger: { default: 0.51, min: 0.12, max: 0.73, about: 'Seconds between the first and last cards starting their turns.' },
    turn: { default: 0.46, min: 0.25, max: 0.61, about: 'Seconds for a card to flip from back to front.' },
    lettering: { default: 1, min: 0.68, max: 1.14, about: 'Size of the lettering relative to the face.' },
    rim: { default: 0.1, min: 0.055, max: 0.19, about: 'Thickness of the two-tone bevel around each leaf.' },
    gap: { default: 0.03, min: 0.01, max: 0.12, about: 'Space left between neighbouring cards on the axle.' },
  },
  variants: {
    countdown: { about: 'A compact fast flip for a countdown.', scale: 0.77, speed: 1.5, params: { stagger: 0.13, height: 0.6, turn: 0.3 } },
    marquee: { about: 'Tall red and gold cards roll over slowly for a stage entrance.', colors: ['#fc5249', '#651e54', '#ffbe41', '#fff4cb'], params: { height: 1.02, stagger: 0.71, rim: 0.17 } },
    floating: { about: 'Separate mint tiles turn in the air without a connecting axle.', colors: ['#54dfc1', '#225773', '#96fadb'], parts: { axle: { off: true } }, params: { gap: 0.105, width: 1.16 } },
    inkStamps: { about: 'Separate cream cards turn slowly to reveal blue-black ink stamp faces with a heavy red and gold seal border and no axle.', colors: ['#8c1c22', '#f0e2c4', '#b98a3a', '#1f2a5c'], parts: { axle: { off: true } }, params: { width: 1.12, height: 0.88, stagger: 0.62, turn: 0.54, lettering: 1.06, rim: 0.19, gap: 0.11 } },
    zodiacCalendar: { about: 'Night-blue almanac cards with vermilion faces, gold trim and ivory lettering turn over slowly and wide like a calendar page for a zodiac month.', colors: ['#b3271d', '#1a2456', '#e9b64b', '#fbf0d2'], speed: 0.92, params: { width: 1.08, height: 1, stagger: 0.7, turn: 0.6, lettering: 1.04, rim: 0.16, gap: 0.085 } },
  },
  build: board(false), reduced: board(true),
});
