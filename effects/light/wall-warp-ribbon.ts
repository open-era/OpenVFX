import { defineEffect } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { wallRefraction } from '../../shapes/wall-warp-ribbon.ts';

const params = {
  reach: { default: 2.8, min: 1.9, max: 3.6, about: 'Distance from the centre to either end of the ribbon.' },
  width: { default: 0.42, min: 0.24, max: 0.64, about: 'Full thickness of the twisting light band.' },
  height: { default: 0.24, min: 0.12, max: 0.32, about: 'Crest height as a fraction of the reach.' },
  waves: { default: 1.12, min: 0.72, max: 1.55, about: 'Number of bends across the wall in full cycles.' },
  bend: { default: 0.22, min: 0.08, max: 0.34, about: 'How strongly the ribbon pulls the wall out of line.' },
  rows: { default: 5, min: 3, max: 7, about: 'Number of courses of brick in one radius of the light.' },
  sweep: { default: 0.46, min: 0.32, max: 0.62, about: 'Share of the play spent drawing the leading edge.' },
};

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function cast(fx: Fx<keyof typeof params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const r = p.reach * k;
  const flat = fx.look.solid > 0;
  const tilt = fx.rand.range(-0.42, 0.42);
  const phase = (u: number) => tilt + (calm ? -0.8 : 0.45 - 3.2 * u);
  const turn = 2 * Math.PI * p.waves;
  const front = (u: number) => calm ? 1 : 1 - (1 - Math.min(1, u / p.sweep)) ** 2;
  const back = (u: number) => calm ? 0 : smooth((u - 0.38) / 0.59);
  const lit = (u: number) => smooth(u / 0.15) * smooth((0.96 - u) / 0.3);
  const field = { turn, phase, height: p.height, front, back, bend: (u: number) => p.bend * lit(u) * (calm ? 0.48 : 1) };
  fx.post(wallRefraction, {
    name: 'ribbon', anchored: true, fallback: 'none', p: { ...field, span: r * 0.29 },
  });
  // Draw just the joints, displacing their vertices opposite to the scene sample.
  const point = (s: number, y: number, u: number): Vec2 => {
    const a = s * turn + phase(u);
    const d = y - p.height * Math.sin(a);
    const pull = Math.exp(-13 * d * d) * field.bend(u);
    return [r * (2 * s - 1 - pull * (0.33 * Math.cos(a) - 0.95 * d)),
      r * (y - pull * (0.63 * Math.sin(a) + 1.25 * d))];
  };
  const wall = (u: number) => lit(u) * smooth((0.83 - u) / 0.22);
  const rows = Math.round(p.rows);
  const end = (s: number) => smooth(s / 0.18) * smooth((1 - s) / 0.18);
  for (let i = 0; i <= rows; i++) {
    const y = (i - rows / 2) / rows;
    const weight = (flat ? 0.029 : 0.035) * r * (1 - Math.abs(y));
    fx.ribbon({
      name: 'wall', path: (s, u) => point(s, y, u), segments: 20,
      head: front, tail: u => Math.max(back(u), front(u) * smooth((u - 0.75) / 0.08)), width: u => weight * wall(u), taper: end,
      color: ['secondary', 'accent', 'secondary'], glow: 0.15,
    });
    for (let j = 0; i < rows && j < rows; j++) {
      const x = (j + (i % 2 ? 0.75 : 0.25)) / rows;
      if (x >= 0.09 && x <= 0.91) fx.ribbon({
        name: 'wall', path: (s, u) => point(x, y + s / rows, u), segments: 2,
        head: u => smooth((0.83 - u) / 0.08),
        width: u => weight * wall(u) * end(x) * smooth((front(u) - x) / 0.1) * smooth((x - back(u)) / 0.1),
        taper: () => 1, color: ['secondary', 'primary'], glow: 0.15,
      });
    }
  }

  // Pull the selvedges past each other twice as the band rolls over.
  const strand = (side: number) => (s: number, u: number): Vec2 => {
    const a = s * turn + phase(u);
    const twist = Math.cos(a * 1.45 - 0.7) * p.width * k * side;
    return [(2 * s - 1) * r, r * p.height * Math.sin(a) + twist];
  };
  const taper = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.55);
  const stroke = (weight: number) => (u: number) => p.width * k * weight * lit(u);
  const sweep = { head: front, tail: back, taper, segments: 32 };
  fx.ribbon({
    ...sweep, name: 'ribbon', path: strand(0), width: stroke(1.1),
    color: ['secondary', 'primary', 'secondary', 'primary'], glow: 0.32,
  });
  fx.ribbon({
    ...sweep, name: 'fold', path: strand(-0.55), width: stroke(0.45),
    color: ['primary', 'accent', 'accent', 'primary'], glow: 0.55,
  });
  fx.ribbon({
    ...sweep, name: 'thread', path: strand(0.28), width: stroke(flat ? 0.31 : 0.24),
    color: ['primary', 'core', 'core', 'primary'], glow: 0.85,
  });
  fx.sound('sweep', { pitch: 0.85, volume: 0.65 });
  fx.sound('sparkle', { at: 0.49, pitch: 1.25, volume: 0.26 });
}

export default defineEffect({
  id: 'light.wall-warp-ribbon',
  title: 'Wall-warping light ribbon',
  category: 'light',
  use: 'Centre on a wall to send a rolling band of light through it, bending the masonry in its wake.',
  find: {
    en: ['blue light ribbon warps walls', 'rippling brickwork', 'refracting light sweep', 'bending wall distortion'],
    zh: ['蓝色光带扭曲墙面', '砖墙波动', '折射光带', '空间扭曲'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 1.35, extent: 3, extentMax: 3.9,
  kind: 'shimmer', objects: ['wall'], needs: ['scene-image'], elemental: true,
  params,
  variants: {
    blue: { about: 'A bright blue fold for a surge of spatial magic.', colors: ['#148cff', '#2433b9', '#45dfff', '#e4ffff'], params: { bend: 0.3, width: 0.5 } },
    filament: { about: 'A quick, fine violet trace over close-set bricks.', colors: '#bc62ff', speed: 1.4, params: { width: 0.25, rows: 7, waves: 1.5 } },
    fault: { about: 'A broad, slow amber heave across large stone blocks.', colors: ['#ff942e', '#bb401d', '#ffd352'], speed: 0.72, params: { width: 0.62, rows: 3, height: 0.3, waves: 0.8 } },
    downpour: {
      about: 'A cool blue pulse that slides down wet bricks in a narrow, wandering streak.',
      colors: ['#0080ff', '#0a3f8f', '#63d4ff', '#e8f9ff'], glow: 1.2,
      params: { width: 0.36, waves: 1.45, height: 0.18, bend: 0.08, rows: 6, sweep: 0.54 },
      parts: {
        ribbon: { rotation: -Math.PI / 2, stretch: [0.5, 1] },
        fold: { rotation: -Math.PI / 2, stretch: [0.5, 1] },
        thread: { rotation: -Math.PI / 2, stretch: [0.5, 1] },
      },
    },
    alarm: {
      about: 'A hot red alert wave that sweeps over a timer panel and ripples its digits as it passes.',
      colors: ['#ff2323', '#8f0d0f', '#ff5a30', '#fff0e6'], glow: 1.15, speed: 1.25,
      params: { reach: 2.7, width: 0.32, height: 0.22, waves: 1.45, bend: 0.34, sweep: 0.42 },
      parts: { wall: { off: true } },
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});
