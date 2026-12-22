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
    const ribbonAlpha = (u: number) => 1 - ease.smooth(unit((u - 0.76) / 0.18));
    const toWorld = (lx: number, ly: number, lz: number, u: number): [number, number, number] => {
      const a = rot(u);
      const ca = Math.cos(a), sa = Math.sin(a);
      const s = size(u);
      return [(lx * ca - ly * sa) * s, (lx * sa + ly * ca) * s, lz * s];
    };
    const flapCurl = calm ? 0.05 : curl;
    const shared = { size, rot, dur: duration, glow: 0, facing: 'upright' as const };
    const fold = { depth, phase, curl: flapCurl };
    const h = depth + 0.058;
    // Rear backing thickness along the bottom and side edges of the note.
    fx.ribbon({
      name: 'paper', dur: duration, segments: 24, color: ['secondary', 'secondary'], glow: 0,
      taper: () => 1,
      width: (u) => Math.max(0.014, 0.055 * size(u)),
      alpha: ribbonAlpha,
      path: (s, u) => {
        if (s < 0.25) return toWorld(-0.865, -0.04 - (h - 0.04) * (s / 0.25), -0.088, u);
        if (s < 0.75) return toWorld(-0.865 + 1.73 * ((s - 0.25) / 0.5), -h, -0.088, u);
        return toWorld(0.865, -0.04 - (h - 0.04) * (1 - (s - 0.75) / 0.25), -0.088, u);
      },
    });
    fx.shape(letterPaper, { ...shared, name: 'paper', pos: [0, 0, -0.04 * pageSize], color: 'core', color2: 'primary', color3: 'secondary', p: fold });
    fx.shape(penLines, { ...shared, name: 'writing', pos: [0, 0, 0.005 * pageSize], color: 'secondary', color2: 'accent', color3: 'primary',
      p: { depth, lines: Math.round(lines), pen, hand } });
    // Crease spine joining the note body and hinged flap.
    fx.ribbon({
      name: 'flap', dur: duration, segments: 12, color: ['secondary', 'secondary'], glow: 0,
      taper: (s) => 0.8 + 0.2 * Math.sin(Math.PI * s),
      width: (u) => Math.max(0.012, 0.04 * size(u)),
      alpha: ribbonAlpha,
      path: (s, u) => toWorld(-0.825 + 1.65 * s, 0, 0.025, u),
    });
    fx.shape(foldedLeaf, { ...shared, name: 'flap', pos: [0, 0, 0.045 * pageSize], color: 'primary', color2: 'accent', color3: 'secondary', p: fold });
    // Leading free edge of the flap hugging the foreshortened lip with subtle 3D curl.
    fx.ribbon({
      name: 'flap', dur: duration, segments: 20, color: ['primary', 'primary'], glow: 0,
      taper: (s) => 0.78 + 0.22 * Math.sin(Math.PI * s),
      width: (u) => Math.max(0.012, 0.032 * size(u)),
      alpha: ribbonAlpha,
      path: (s, u) => {
        const ph = phase(u);
        const swell = Math.sin(ph);
        const flare = 1 + 0.093 * swell;
        const lx = (-0.82 + 1.48 * s) * flare;
        const f = unit(lx * 0.55 + 0.5);
        const lead = flapCurl * swell * (0.46 * f * f - 0.1);
        const ly = -depth * Math.cos(ph + lead);
        const lz = 0.055 + 0.025 * swell * (0.65 + 0.35 * f);
        return toWorld(lx, ly, lz, u);
      },
    });
    fx.sound('hit', { at: 0.31, volume: 0.13, pitch: 1.8 });
    fx.sound('hit', { at: 0.31 + liftTime, volume: 0.09, pitch: 1.4 });
  },
});
