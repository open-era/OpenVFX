import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { gatheredFilm } from '../../shapes/plastic-bag-tie.ts';

function smooth(a: number, b: number, t: number) {
  const v = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return v * v * (3 - 2 * v);
}

const duration = 2.4;

export default defineEffect({
  id: 'ambient.plastic-bag-tie', category: 'ambient', title: 'Plastic bag swelling and tying',
  use: 'Play at the centre of a bag as it fills with air and a cord pulls its mouth into a tight knot.',
  find: {
    en: ['plastic bag swelling and tying', 'inflate a plastic bag', 'cinch a bag shut', 'tie off a bulging sack', 'drawstring bow knot'],
    zh: ['塑料袋鼓起后扎紧', '塑料袋充气', '收紧袋口', '袋口打结', '扎口袋'],
  },
  timing: 'once', duration, extent: 1.5, extentMax: 1.95,
  kind: 'deform', objects: ['film'], events: ['pickup.item', 'ui.confirm'],
  params: {
    size: { default: 1.45, min: 1, max: 1.9, about: 'Half-size of the bag and its cord together.' },
    breadth: { default: 0.7, min: 0.52, max: 0.86, about: 'Width of the inflated belly relative to its height.' },
    mouth: { default: 0.44, min: 0.28, max: 0.56, about: 'Spread of the open rim before gathering.' },
    inflate: { default: 0.43, min: 0.3, max: 0.52, about: 'Share of the play before the tie begins to pull shut.' },
    pleats: { default: 5, min: 3, max: 8, about: 'Number of wrinkles across the gathered plastic.' },
    gloss: { default: 0.92, min: 0.32, max: 1.3, about: 'Strength of the reflections along the folded film.' },
    loop: { default: 0.34, min: 0.22, max: 0.47, about: 'Reach of each loop of the bow from the knot.' },
    cord: { default: 0.073, min: 0.048, max: 0.098, about: 'Thickness of the tie relative to the bag.' },
  },
  variants: {
    sandwich: { about: 'A small clear sandwich bag with a short, fine tie.', scale: 0.7, colors: ['#83dcf5', '#3176a0', '#fa634d'], params: { inflate: 0.3, loop: 0.23, cord: 0.05, pleats: 4 } },
    refuse: { about: 'A broad dark refuse sack cinched with a thick yellow drawstring.', colors: ['#415465', '#192938', '#ffbc42'], params: { breadth: 0.85, mouth: 0.55, gloss: 0.45, cord: 0.074, inflate: 0.51 } },
    favor: { about: 'A narrow cellophane party bag with long bright bow loops.', colors: ['#ff91ba', '#922775', '#ffda78'], params: { breadth: 0.53, loop: 0.46, pleats: 7, gloss: 1.25 }, speed: 1.2 },
  },
  build(fx) {
    const { size, breadth, mouth, inflate, pleats, gloss, loop, cord } = fx.p as Record<
      'size' | 'breadth' | 'mouth' | 'inflate' | 'pleats' | 'gloss' | 'loop' | 'cord', number>;
    const phase = fx.rand.range(0, Math.PI * 2);
    const tilt = fx.rand.range(-0.045, 0.045);
    const calm = fx.reduced;
    const scale = size * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const end = inflate + 0.18;
    const tie = end + 0.12;
    const envelope = (u: number) => scale * smooth(0, 0.085, u) * (1 - smooth(0.84, 0.985, u));
    const cordAlpha = (u: number) => 1 - smooth(0.9, 0.974, u);
    const pinch = (u: number) => smooth(inflate, end, u);
    const span = (u: number) => mouth + (0.082 - mouth) * pinch(u);
    const puff = (u: number) => {
      const fill = smooth(0.06, inflate + 0.045, u);
      if (calm) return 0.45 + 0.55 * fill;
      return fill + 0.075 * Math.sin(Math.PI * smooth(inflate, end, u)) - 0.04 * Math.sin(Math.PI * smooth(end, tie, u));
    };
    const bellyZ = (u: number) => (0.045 + 0.1 * puff(u)) * (1 - 0.48 * pinch(u)) * envelope(u);
    fx.shape(gatheredFilm, {
      name: 'film', facing: 'upright', pos: u => [0, 0, bellyZ(u)], dur: duration, size: envelope,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { puff, pinch, breadth, mouth, pleats, phase, gloss },
    });
    fx.shape(gatheredFilm, {
      name: 'film', facing: 'upright', pos: u => [0, 0, -bellyZ(u)], dur: duration, size: envelope,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      alpha: flat ? 1 : 0.72,
      p: { puff, pinch, breadth, mouth, pleats, phase, gloss },
    });
    // Open-mouth oval rim joining the swelling front and back sheets across the top edge.
    fx.ribbon({
      name: 'film', dur: duration * 0.94, segments: 24, head: 1, tail: 0, taper: () => 1,
      path: (s, u) => {
        const gu = u * 0.94;
        const k = envelope(gu);
        const a = s * Math.PI * 2;
        const rimW = (span(gu) * 0.82 + 0.015 * pinch(gu)) * k;
        const rimZ = bellyZ(gu) * (0.95 - 0.65 * pinch(gu));
        return [Math.cos(a) * rimW, 0.79 * k, Math.sin(a) * rimZ];
      },
      width: u => envelope(u * 0.94) * Math.max(0.025, cord * 0.62) * (1 - 0.85 * pinch(u * 0.94)),
      alpha: u => flat ? 1 : 0.75 * (1 - pinch(u * 0.94)) * (1 - smooth(0.88, 0.98, u)),
      color: ['secondary', 'accent', 'secondary'], glow: 0,
    });

    // The cord first wraps around the open neck in 3D. Both loose ends slide out
    // as the film bunches, then fold back into sculpted 3D loops around the knot.
    const wrap = (u: number) => smooth(inflate - 0.1, inflate + 0.015, u);
    const knot = (u: number) => smooth(end - 0.015, tie, u);
    fx.ribbon({
      name: 'cinch', dur: duration, alpha: cordAlpha, segments: 20, taper: () => 1, head: wrap, tail: 0,
      path: (s, u) => {
        const k = envelope(u);
        return [(2 * s - 1) * (span(u) + 0.026) * k, (0.46 - 0.028 * Math.sin(Math.PI * s)) * k,
          (bellyZ(u) + 0.04 * k) * Math.sin(Math.PI * s)];
      },
      width: u => envelope(u) * cord * 1.5 * wrap(u), color: ['secondary', 'accent', 'accent', 'secondary'], glow: 0,
    });
    for (const sign of [-1, 1]) {
      fx.ribbon({
        name: 'tails', dur: duration, alpha: cordAlpha, segments: 16, head: 1, tail: 0, taper: s => 1.1 - 0.32 * s,
        path: (s, u) => {
          const k = envelope(u);
          const pull = pinch(u);
          const bow = knot(u);
          const reach = (0.12 + pull * 0.34 - bow * 0.18) * (1 + sign * tilt * 3);
          const bend = (calm ? 0 : 0.09) * Math.sin(Math.PI * pull);
          const x = span(u) * (1 - bow) + s * reach + 0.033 * bow * Math.sin(5 * s);
          const curl = Math.sin(Math.PI * s) * (0.09 - 0.052 * bow) * (0.84 + 0.16 * sign);
          const y = 0.45 + s * (bend + sign * tilt - 0.24 * bow) - 0.055 * s * s + curl;
          const z = bellyZ(u) * (0.35 + 0.65 * bow) + (0.04 + 0.14 * s * (0.6 + 0.4 * Math.sin(s * 3.1 + sign))) * k;
          return [sign * x * k, y * k, z];
        },
        width: u => envelope(u) * cord * smooth(inflate - 0.02, inflate + 0.06, u),
        color: ['secondary', 'accent', 'accent'], glow: 0,
      });
      fx.ribbon({
        name: 'bow', dur: duration, alpha: cordAlpha, segments: 32, head: 1, tail: 0, taper: s => 0.8 + 0.4 * Math.sin(Math.PI * s),
        path: (s, u) => {
          const k = envelope(u);
          const arc = Math.sin(Math.PI * s);
          const length = loop * knot(u) * (1 + sign * tilt);
          const x = arc * length;
          const y = 0.45 + x * (0.24 + sign * tilt) + length * 0.28 * Math.sin(2 * Math.PI * s);
          const z = bellyZ(u) + 0.05 * k + arc * length * 0.68 * k * (0.6 + 0.4 * Math.cos(Math.PI * 2 * s));
          return [sign * x * k, y * k, z];
        },
        width: u => envelope(u) * cord * knot(u), color: ['secondary', 'accent', 'core', 'accent', 'secondary'], glow: 0,
      });
    }
    fx.shape(disc, {
      name: 'cinch', facing: 'upright', dur: duration, pos: u => [0, 0.45 * envelope(u), bellyZ(u) + 0.055 * envelope(u)],
      size: u => envelope(u) * knot(u) * cord * 1.7, rot: u => 0.3 * knot(u),
      color: 'accent', color2: 'core', p: { radius: 0.85, hole: -0.1, bloom: 0 }, glow: 0,
    });
    fx.sound('hiss', { at: 0.09 * duration, volume: 0.18, pitch: 0.9 });
    fx.sound('whoosh', { at: inflate * duration, volume: 0.14, pitch: 1.6 });
    fx.sound('click', { at: tie * duration, volume: 0.22, pitch: 1.25 });
    fx.signal('tied', tie * duration);
  },
});
