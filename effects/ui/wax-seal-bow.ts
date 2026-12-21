import { defineEffect } from '../../core/index.ts';
import { pressedWax, silkKnot, silkLoops, silkTails } from '../../shapes/wax-seal-bow.ts';

function smooth(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

/** A unit facing normal in effect axes (right, up, toward the viewer). */
function faceNormal(x: number, y: number, z: number): [number, number, number] {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

export default defineEffect({
  id: 'ui.wax-seal-bow', category: 'ui', title: 'Silk bow under a wax seal',
  use: 'Centre on the ribbon knot of a letter or award as its silk pulls tight and a flower is stamped into the wax.',
  find: {
    en: ['silk ribbon knotted under wax', 'wax seal bow', 'tied satin ribbon', 'sealing wax stamp', 'ribbon knot beneath a seal'],
    zh: ['火漆印下的丝带结', '缎带蝴蝶结', '火漆封印', '信封丝带打结'],
  },
  events: ['ui.confirm', 'reward.big'], kind: 'strips', objects: ['wax'], elemental: true,
  timing: 'once', duration: 1.8, extent: 1.9, extentMax: 2.42, center: [0, -0.18],
  params: {
    span: { default: 1.65, min: 1.2, max: 2.14, about: 'Half span of the two folded loops.' },
    length: { default: 1.57, min: 1.02, max: 2.12, about: 'Length of the forked tails below the knot.' },
    width: { default: 0.165, min: 0.11, max: 0.215, about: 'Width of silk in the tails and fullness of the loops.' },
    flare: { default: 0.5, min: 0.27, max: 0.62, about: 'How far apart the ends fan out.' },
    radius: { default: 0.59, min: 0.41, max: 0.78, about: 'Size of the wax puddle sitting above the knot.' },
    petals: { default: 5, min: 3, max: 8, about: 'Number of lobes in the stamped flower.' },
    tighten: { default: 0.29, min: 0.17, max: 0.46, about: 'Seconds to pull the silk tight before the stamp lands.' },
    knot: { default: 0.36, min: 0.27, max: 0.47, about: 'Bulk of the crossing wrap underneath the wax.' },
  },
  variants: {
    imperial: { about: 'Broad gold silk and a large crimson seal for a royal decree.', colors: ['#efa939', '#863516', '#b41b39', '#fff2a4'], params: { span: 2.08, radius: 0.75, length: 1.28, petals: 7, width: 0.2 } },
    keepsake: { about: 'A dainty blush bow with short tails for a personal note.', colors: ['#ff809a', '#90245e', '#9553a8', '#fff0db'], scale: 0.8, params: { length: 1.05, span: 1.3, radius: 0.43, knot: 0.29, flare: 0.59 } },
    charter: { about: 'Long narrow blue ribbons and a four-lobed gold stamp for an official charter.', colors: ['#3186df', '#193164', '#dc8d26', '#fff4be'], params: { length: 2.1, flare: 0.3, width: 0.117, petals: 4, tighten: 0.42 } },
  },
  build(fx) {
    const { span, length, width, flare, radius, petals, tighten, knot } = fx.p as Record<
      'span' | 'length' | 'width' | 'flare' | 'radius' | 'petals' | 'tighten' | 'knot', number>;
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0 : 1;
    const tilt = fx.rand.range(-0.115, 0.115);
    const roll = fx.rand.range(-0.32, 0.32);
    const phase = fx.rand.angle();
    const duration = fx.duration;
    const close = (u: number) => k * (1 - smooth((u - 0.73) / 0.23));
    const open = (u: number) => smooth(u * duration / tighten);
    const settle = (u: number) => motion * Math.sin(22 * (u * duration - tighten)) * Math.exp(-6 * Math.max(0, u * duration - tighten)) * open(u);
    const drape = (u: number) => close(u) * smooth((u * duration - 0.035) / (tighten * 1.24));
    const reach = (u: number) => drape(u) * length * (1 + 0.065 * settle(u)) / 1.79;
    const bow = (u: number) => close(u) * open(u);
    const stamp = (u: number) => smooth((u * duration - tighten) / 0.16);
    const seal = (u: number) => close(u) * radius * stamp(u) * (1 + 0.1 * motion * Math.sin(Math.PI * smooth((u*duration - tighten - 0.09) / 0.24)));
    const faceY = (u: number) => 0.7 * seal(u) + 0.19 * knot * close(u);
    // 3D-first: the bow is a diorama standing in space. The two loops, the tails behind them and
    // the crossing wrap sit on one leaning plane, each its own depth; the stamped wax leans with
    // them in front of the knot, its face toward the viewer. The 2D view ignores depth and facing
    // and draws the same authored x, y and size at every frame.
    const tailFace = faceNormal(-0.22, 0.26, 1);
    const loopFace = faceNormal(-0.28, 0.07, 1);
    const knotFace = faceNormal(-0.14, 0.18, 1);
    const waxFace = faceNormal(-0.16, 0.12, 1);

    fx.shape(silkTails, {
      name: 'tails', color: 'primary', color2: 'secondary', color3: 'accent',
      size: [u => 1.42 * drape(u), reach], pos: u => [0, -0.91 * reach(u), -0.24], facing: tailFace,
      p: { breadth: width, flare: u => flare * (1 + 0.14*settle(u)), bend: 0.054,
        phase: u => phase + motion * (8*u + 0.85*settle(u)) },
    });
    fx.shape(silkLoops, {
      name: 'loops', color: 'primary', color2: 'secondary', color3: 'core',
      pos: [0, 0, -0.17], facing: loopFace,
      size: [u => span * bow(u) * (1 + 0.09*settle(u)), u => (0.57 + 2.65*width) * bow(u)],
      p: { tilt, arch: u => 0.34 + 0.17*settle(u), sweep: u => 0.4 + motion*(1.45*smooth((u - 0.15)/0.48) - 0.53) },
    });
    fx.shape(silkKnot, {
      name: 'knot', color: 'accent', color2: 'secondary', color3: 'core',
      pos: [0, 0, -0.1], facing: knotFace,
      size: u => knot * close(u) * smooth(u*duration/0.14) * (1 - 0.12*settle(u)),
      rot: u => roll - 0.19*settle(u), p: { slant: 0.54 + tilt },
    });
    fx.shape(pressedWax, {
      name: 'wax', color: 'accent', color2: 'secondary', color3: 'core', size: seal,
      pos: u => [0, faceY(u), 0], facing: waxFace,
      p: { petals: Math.round(petals), turn: roll, press: u => smooth((u*duration - tighten - 0.12) / 0.13) },
    });
    fx.sound('hit', { at: tighten + 0.16, volume: 0.38, pitch: 0.83 });
  },
});
