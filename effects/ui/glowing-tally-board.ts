import { defineEffect, ease, fall, keys, type Fx } from '../../core/index.ts';
import { TALLY_SLAB, tallySlate, tallyStroke } from '../../shapes/ui-glowing-tally-board.ts';

type Params = 'count' | 'spacing' | 'height' | 'thickness' | 'pace' | 'rim' | 'sparks' | 'glint';

function tally(fx: Fx<Params>, calm: boolean) {
  const { spacing, height, thickness, pace, rim, sparks, glint } = fx.p;
  const count = Math.round(fx.p.count);
  const k = Math.sqrt(fx.intensity);
  const size = 1.6 * k;
  const board = keys([0, 0], [0.055, 0.96], [0.09, 1], [0.79, 1], [0.85, 0.85], [0.93, 0]);
  const boardSize = (u: number) => board(u) * size * (0.86 + 0.14 * spacing);
  // Local half-thickness of the slab, scaled with the board: the writing plane sits on its front face.
  const SLAB_HALF = 0.11;
  const faceZ = (u: number) => SLAB_HALF * boardSize(u) + 0.004;
  const writingZ = (u: number) => faceZ(u) + 0.008;
  fx.mesh({
    name: 'board', dur: fx.duration, size: boardSize, geometry: TALLY_SLAB,
    color: 'primary', color2: 'accent', color3: 'accent', emissive: 0.18, rim: 0.5, fallback: 'none',
  });
  fx.shape(tallySlate, {
    name: 'board', dur: fx.duration, size: boardSize,
    pos: (u: number): [number, number, number] => [0, 0, faceZ(u)], facing: 'upright',
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { rim },
  });

  // Four upright strokes occupy four columns. The fifth travels across them.
  const columns = Math.min(4, count);
  for (let i = 0; i < count; i++) {
    const slash = i === 4;
    const x = slash ? 0 : (i - (columns - 1) / 2) * 0.32 * spacing;
    const dx = slash ? 0.62 * spacing : fx.rand.range(-0.065, -0.018);
    const dy = height * (slash ? 0.84 : -fx.rand.range(0.91, 1.04));
    const start = 0.17 + i * pace;
    const draw = pace * (slash ? 1.15 : 0.73);
    const dur = fx.duration - start;
    const scale = (u: number) => size * board((start + u * dur) / fx.duration);
    fx.shape(tallyStroke, {
      name: 'ticks', at: start, dur, pos: (u: number): [number, number, number] => [x * scale(u), 0, writingZ(u)],
      facing: 'upright',
      size: u => scale(u) * (slash ? 1 : 0.64) * (calm ? Math.min(1, u * dur / 0.09) : 1),
      color: slash ? 'accent' : 'primary', color2: 'core', color3: slash ? 'accent' : 'primary', glow: 0.42,
      p: {
        x: dx, y: dy, span: slash ? 1 : 0.64, pen: thickness * (slash ? 1.14 : 1),
        reach: calm ? 1 : u => ease.out(Math.min(1, u * dur / draw)),
        glint: calm ? 0 : u => glint * Math.sin(Math.PI * Math.min(1, u * dur / (draw + 0.13))),
        bloom: thickness * 2.8,
      },
    });
    if (!calm) {
      fx.sprites({
        name: 'sparks', sprite: 'flare', at: start + draw * 0.75,
        from: { shape: 'point', at: [(x + dx) * size, dy * size] },
        count: sparks * fx.intensity, life: [0.16, 0.32], speed: [0.55 * k, 2.1 * k],
        drag: 3, size: [glint * size * 0.3, glint * size * 0.58], sizeOver: fall(0.22),
        color: ['core', 'accent', 'primary'], glow: 0.8,
        depthOffset: SLAB_HALF * size * (0.86 + 0.14 * spacing) + 0.03,
      });
    }
    fx.sound(slash ? 'sparkle' : 'pop', { at: start, pitch: 0.85 + i * 0.12, volume: 0.35 });
  }
}

export default defineEffect({
  id: 'ui.glowing-tally-board',
  title: 'Glowing tally board',
  category: 'ui',
  use: 'Center on a score panel to count up a streak and strike through the fifth point.',
  find: {
    en: ['glowing count marks on board', 'tally marks', 'streak counter', 'five bar score'],
    zh: ['发光计数板', '划线计数', '连续得分', '计分板'],
  },
  events: ['score.gain', 'combo'],
  timing: 'once',
  duration: 2,
  extent: 1.66,
  extentMax: 1.75,
  kind: 'glyph',
  objects: ['board'],
  params: {
    count: { default: 5, min: 2, max: 5, about: 'Number of marks with a diagonal fifth stroke.' },
    spacing: { default: 1, min: 0.72, max: 1.14, about: 'Distance between upright ticks.' },
    height: { default: 0.31, min: 0.2, max: 0.35, about: 'Half the length of each tick relative to the slate.' },
    thickness: { default: 0.047, min: 0.028, max: 0.068, about: 'Weight of the luminous pen strokes.' },
    pace: { default: 0.2, min: 0.12, max: 0.25, about: 'Seconds between consecutive marks.' },
    rim: { default: 0.1, min: 0.07, max: 0.14, about: 'Width of the beveled frame.' },
    sparks: { default: 5, min: 1, max: 12, about: 'Sparkles released as each mark finishes.' },
    glint: { default: 0.14, min: 0.08, max: 0.21, about: 'Size of the writing star and its sparks.' },
  },
  variants: {
    sparklingTicks: {
      about: 'Four gold ticks sparkle in sequence over an existing score display.',
      colors: ['#ffbd35', '#c94e0e', '#ffef82'], parts: { board: { off: true } },
      params: { count: 4, glint: 0.2, sparks: 12, pace: 0.25 },
    },
    quickPair: {
      about: 'Two thick mint marks appear in quick succession for a double score.',
      colors: ['#47ffc0', '#103f50', '#befe62'], speed: 1.4,
      params: { count: 2, thickness: 0.067, spacing: 1.14, pace: 0.12 },
    },
    redFive: {
      about: 'A heavy red frame holds five thin crimson scratches for the final strike.',
      colors: ['#ff5340', '#601257', '#ffaa48'],
      params: { thickness: 0.032, rim: 0.14, spacing: 0.78, sparks: 2 },
    },
    tiltedBoard: {
      about: 'The whole tally board leans at a clear angle with its marks as a final score settles.',
      parts: {
        board: { rotation: 0.18 },
        ticks: { rotation: 0.18 },
        sparks: { rotation: 0.18 },
      },
    },
  },
  build(fx) { tally(fx, false); },
  reduced(fx) { tally(fx, true); },
});
