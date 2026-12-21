import { defineEffect, ease } from '../../core/index.ts';
import { foldedLeaf, letterPaper, penLines } from '../../shapes/paper-flap-reveal.ts';

const duration = 2.6;
const unit = (t: number) => Math.max(0, Math.min(1, t));

export default defineEffect({
  id: 'ui.paper-flap-reveal',
  title: 'Paper flap reveals a secret note',
  category: 'ui', kind: 'peel', objects: ['paper'],
  use: 'Place the fold at the centre of a clue when the player lifts a paper flap to read the writing underneath.',
  find: {
    en: ['paper flap uncovers hidden writing', 'lift the flap', 'folded letter opens', 'handwritten clue reveal', 'secret note under a flap', 'flip up paper cover'],
    zh: ['翻开纸页露出隐藏文字', '掀起纸片', '折叠信纸展开', '手写线索', '揭开密信'],
  },
  events: ['ui.confirm', 'pickup.key'],
  timing: 'once', duration, extent: 2.15, extentMax: 2.7,
  params: {
    pageSize: { default: 2, min: 1.35, max: 2.5, about: 'Half-size of the open letter in scene units.' },
    depth: { default: 0.76, min: 0.56, max: 0.86, about: 'Depth of each half of the paper relative to its size.' },
    liftTime: { default: 1.12, min: 0.63, max: 1.52, about: 'Seconds for the flap to swing back on its crease.' },
    angle: { default: 145, min: 112, max: 176, about: 'Angle in degrees at which the opened flap rests.' },
    curl: { default: 0.5, min: 0.1, max: 1, about: 'How much the free corner leads the middle of the fold.' },
    lines: { default: 3, min: 2, max: 4, about: 'Number of handwritten rows, rounded to the nearest line.' },
    pen: { default: 1, min: 0.7, max: 1.45, about: 'Relative breadth of the pen nib.' },
    tilt: { default: -0.06, min: -0.21, max: 0.21, about: 'Turn of the entire note in radians.' },
  },
  variants: {
    parchment: { about: 'A long cream letter with a russet cover opens slowly and lies almost flat.',
      colors: ['#e9af62', '#603728', '#bd4330', '#fff2c4'], params: { lines: 4, angle: 173, liftTime: 1.48, depth: 0.85 } },
    pocketNote: { about: 'A small, sharply folded note snaps up to show two broad lines of writing.',
      params: { pageSize: 1.42, lines: 2, depth: 0.58, liftTime: 0.66, pen: 1.38, tilt: 0.17, angle: 119 } },
    midnight: { about: 'A violet flap with a deep curl opens on a blue letter with fine strokes.',
      colors: ['#719fdc', '#22194b', '#9946d8', '#cceeff'], params: { curl: 1, tilt: 0.1, pen: 0.78, angle: 132 } },
  },
  build(fx) {
    const { pageSize, depth, liftTime, angle, curl, lines, pen, tilt } = fx.p as Record<
      'pageSize' | 'depth' | 'liftTime' | 'angle' | 'curl' | 'lines' | 'pen' | 'tilt', number>;
    const calm = fx.reduced;
    const hand = fx.rand.range(0, 25);
    const turn = tilt + fx.rand.range(-0.034, 0.034);
    const lift = (u: number) => unit((u * duration - 0.31) / liftTime);
    const phase = (u: number) => {
      const t = lift(u);
      const bend = ease.smooth(t);
      if (calm) return 0.88 + (1.92 - 0.88) * bend;
      const settle = unit((u * duration - 0.31 - liftTime) / 0.4);
      return angle * Math.PI / 180 * bend + 0.09 * Math.sin(2 * Math.PI * settle) * (1 - settle);
    };
    const size = (u: number) => pageSize * Math.sqrt(fx.intensity) * ease.outCubic(unit(u / 0.105))
      * (1 - ease.smooth(unit((u - 0.78) / 0.19)));
    const rot = (u: number) => turn + (calm ? 0 : 0.038 * Math.sin(Math.PI * lift(u)));
    const shared = { size, rot, dur: duration, glow: 0 };
    const fold = { depth, phase, curl: calm ? 0.05 : curl };
    fx.shape(letterPaper, { ...shared, name: 'paper', color: 'core', color2: 'primary', color3: 'secondary', p: fold });
    fx.shape(penLines, { ...shared, name: 'writing', color: 'secondary', color2: 'accent', color3: 'primary',
      p: { depth, lines: Math.round(lines), pen, hand } });
    fx.shape(foldedLeaf, { ...shared, name: 'flap', color: 'primary', color2: 'accent', color3: 'secondary', p: fold });
    fx.sound('hit', { at: 0.31, volume: 0.13, pitch: 1.8 });
    fx.sound('hit', { at: 0.31 + liftTime, volume: 0.09, pitch: 1.4 });
  },
});
