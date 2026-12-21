import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { loomCard } from '../../shapes/loom-card.ts';

type Control = 'cardSize' | 'fan' | 'height' | 'sweep' | 'turns' | 'width' | 'unwind' | 'glint';
const smooth = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'light.card-weave',
  title: 'Cards weaving into light strands',
  category: 'light',
  use: 'Place at the centre of a card fusion to unravel three fanned cards into a rising braid of light.',
  find: {
    en: ['cards weaving into light strands', 'playing cards unravel into glowing threads', 'card fusion braid', 'cards turn into interwoven ribbons of light'],
    zh: ['卡牌编织成光丝', '纸牌化作交织的光带', '卡牌融合', '扑克牌分解成发光丝线'],
  },
  events: ['spell.cast', 'pickup.powerup'],
  timing: 'once', duration: 1.85, extent: 2.28, extentMax: 2.85,
  kind: 'trail', objects: ['cards'], elemental: true,
  params: {
    cardSize: { default: 0.8, min: 0.59, max: 1, about: 'Half-height of each card including its margin.' },
    fan: { default: 0.86, min: 0.62, max: 1.14, about: 'Spacing and tilt of the outer cards.' },
    height: { default: 1.82, min: 1.24, max: 2.35, about: 'Height of the knot above the centre.' },
    sweep: { default: 0.76, min: 0.42, max: 1.07, about: 'Reach of each loop to either side of the braid.' },
    turns: { default: 1.12, min: 0.7, max: 1.65, about: 'Number of full turns each card thread makes.' },
    width: { default: 0.135, min: 0.085, max: 0.2, about: 'Thickness of a single woven ribbon.' },
    unwind: { default: 0.4, min: 0.31, max: 0.49, about: 'Share of the play spent drawing the thread from each card.' },
    glint: { default: 0.21, min: 0.13, max: 0.33, about: 'Radius of the star guiding the end of each thread.' },
  },
  variants: {
    royalFlush: { about: 'Broad gold ribbons rise from a wide fan of crimson cards.', colors: ['#ffbf38', '#ad234d', '#ff7850'], params: { fan: 1.1, width: 0.19, turns: 0.78, cardSize: 0.96 } },
    silverLace: { about: 'Fine silver and blue threads lace a tall, tight knot for a rare draw.', colors: ['#81dfff', '#6350d9', '#d7ffef'], params: { height: 2.3, turns: 1.56, width: 0.095, sweep: 0.54 }, speed: 0.82 },
    quickFuse: { about: 'A small hand folds into a short, bright braid for a rapid combo.', params: { height: 1.26, cardSize: 0.62, fan: 0.67, unwind: 0.32, glint: 0.29 }, speed: 1.4 },
    galaxyKnit: { about: 'Starry violet and blue filaments reach across a broken braid and knit into one knot for galaxy-scale reconnection.', colors: ['#cdb8ff', '#3d4df0', '#ff7edb'], params: { cardSize: 0.64, fan: 1.1, height: 2.3, sweep: 1.06, turns: 1.38, width: 0.1, unwind: 0.32, glint: 0.33 }, speed: 1, parts: { cards: { off: true } } },
    sunriseSilk: { about: 'Warm rose-gold silk threads heavy with bright dew glints unfold slowly and fade into the sunrise light.', colors: ['#ff9a4a', '#e85d75', '#ffe9a8'], params: { cardSize: 0.76, fan: 1.02, height: 2.18, sweep: 1.03, turns: 1.42, width: 0.09, unwind: 0.4, glint: 0.33 }, speed: 0.72, glow: 1.35, parts: { cards: { opacity: 0.78 }, guides: { glow: 1.8, size: 1.3 }, silk: { glow: 1.5 } } },
  },
  build(fx) {
    const { cardSize, fan, height, sweep, turns, width, unwind, glint } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity), calm = fx.reduced, flat = fx.look.solid > 0;
    const phase = fx.rand.range(-0.32, 0.32);
    const dur = fx.duration * 0.95;
    const open = (u: number) => calm ? 1 : ease.outCubic(clamp01(u / 0.19));
    const finish = (u: number) => 1 - smooth((u - 0.75) / 0.24);
    for (const side of [-1, 1, 0]) {
      const shade = side < 0 ? 'secondary' : side > 0 ? 'accent' : 'primary';
      const trim = side < 0 ? 'primary' : side > 0 ? 'secondary' : 'accent';
      const start = 0.135 + (side + 1) * 0.034;
      const peel = (u: number) => smooth((u - start) / unwind);
      const cut = (u: number) => 1.16 - 2.25 * peel(u);
      const tilt = fx.rand.range(-0.045, 0.045) - side * fan * 0.44;
      const angle = (u: number) => tilt * open(u);
      const size = (u: number) => k * cardSize * (calm ? smooth(u / 0.17) : open(u));
      const centre = (u: number): Vec2 => [side * fan * open(u) * k, k * (-1.16 - 0.14 * Math.abs(side) + 0.19 * peel(u))];
      fx.shape(loomCard, {
        name: 'cards', dur, pos: centre, rot: angle, size: u => size(u) * (1 - smooth((u - start - unwind) / 0.04)),
        color: shade, color2: trim, color3: 'core', p: { cut, foil: u => 2.5 * clamp01(u / 0.32) - 1.25 },
      });

      // Feed the centre of the cut edge into a three-strand plait. Each strand
      // passes behind one neighbour and in front of the next on each turn.
      const wave = (s: number) => TAU * (s * turns + side / 3) + phase;
      const path = (s: number, u: number): Vec2 => {
        const [x, y] = centre(u);
        const edge = size(u) * Math.max(-0.89, Math.min(0.85, cut(u) - 0.047 * Math.sin(6 * cut(u)) - 0.055));
        const root = x - Math.sin(angle(u)) * edge;
        const lace = Math.sin(wave(s)) * sweep * k * (1 - smooth((s - 0.79) / 0.21));
        return [lerp(root, lace, smooth(s / 0.32)), lerp(y + Math.cos(angle(u)) * edge, height * k, s)];
      };
      const head = (u: number) => calm ? 1 : ease.out(clamp01((u - start) / (unwind + 0.1)));
      const tail = (u: number) => calm ? 0 : smooth((u - start - unwind + 0.018) / (0.98 - start - unwind));
      const taper = (s: number) => {
        const a = wave(s);
        const behind = smooth((-Math.sin(2 * a) - 0.32) / 0.48);
        const crossing = 1 - smooth(Math.abs(Math.abs(Math.sin(a)) - 0.5) / 0.36);
        return 1 - 0.64 * behind * crossing * smooth(s / 0.3) * (1 - smooth((s - 0.8) / 0.15));
      };
      const weight = (u: number) => width * k * smooth((u - start) / 0.13) * finish(u);
      const strand = {
        dur, segments: 64,
        path: (s: number, u: number) => path(lerp(tail(u), head(u), s), u),
        taper: (s: number) => taper(s) * (0.19 + 0.81 * smooth(s / 0.085)),
      };
      fx.ribbon({ ...strand, name: 'strands', color: shade, width: u => weight(u) * 1.28, glow: 0.32 });
      fx.ribbon({ ...strand, name: 'silk', color: [trim, 'core', shade, 'core'], width: u => weight(u) * 0.48, glow: flat ? 0 : 0.88 });
      fx.shape(burst, {
        name: 'guides', dur, pos: u => path(head(u), u), color: shade, color2: 'core', glow: 0.55,
        size: u => k * glint * smooth((u - start) / 0.1) * finish(u) *
          (side === 0 ? 1 + 0.6 * peel(u) : 1 - smooth((head(u) - 0.87) / 0.13)),
        p: { spikes: 4, inner: 0.29, sharp: 2, jitter: 0 },
      });
    }
    fx.sound('sweep', { at: 0.18, volume: 0.28, pitch: 1.4 });
  },
});
