import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { fanPendant, foldingLeaf } from '../../shapes/folding-fan-sequence.ts';

type FanKey = 'count' | 'radius' | 'spacing' | 'rise' | 'spread' | 'pleats' | 'inset' | 'stagger' | 'tassel';

/** A fan plate's normal in effect axes (right, height, toward the viewer), turned by yaw and pitch. */
const face = (yaw: number, pitch: number): Vec3 => {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
};

function sequence(calm: boolean) {
  return function build(fx: Fx<FanKey>) {
    const { count, radius, spacing, rise, spread, pleats, inset, stagger, tassel } = fx.p as Record<FanKey, number>;
    const n = Math.round(count);
    const scale = radius * Math.sqrt(fx.intensity) * Math.sqrt(3 / n);
    const duration = fx.duration;
    const beat = stagger / (n - 1);
    const swing = Math.min(0.27, beat * 1.18, (0.74 - stagger) / 1.5);
    const soft = fx.look.edge > 0.2;
    // Depth rework: the fans stand upright in space instead of on camera-facing cards. The upper
    // row sits behind the lower row, each leaf turns slightly toward the middle of the row and
    // leans back, the sticks sit just behind the paper, the travelling glint rides just in front
    // of it and the hinged tassel hangs nearest the viewer. Each fan swings forward in z as it
    // opens and recedes as it fades. Flat hosts ignore z and facing, so the 2D sheet keeps its
    // exact place, size, colour and timing.

    // Upper leaves sit behind the lower row. The beat still travels left to right.
    for (let j = 0; j < n; j++) {
      const back = Math.floor(n / 2);
      const i = j < back ? 2 * j + 1 : 2 * (j - back);
      const column = i - (n - 1) / 2;
      const x = column * spacing * scale;
      const y = ((i % 2 ? 0.5 : -0.5) * rise - 0.26) * scale;
      const lean = 0.16 * column + (fx.rand.next() - 0.5) * 0.11;
      const height = scale * (0.96 + 0.07 * fx.rand.next());
      const start = 0.065 + i * beat;
      const exit = 0.74 + 0.07 * i / (n - 1);
      const opening = (u: number) => ease.inOut(clamp01((u - start) / swing));
      const closing = (u: number) => ease.inOut(clamp01((u - exit) / 0.14));
      const size = (u: number) => height * ease.outCubic(clamp01(u / 0.1)) * (1 - closing(u));
      const upper = i % 2 === 1;
      const rowZ = ((upper ? -0.32 : 0.16) + 0.06 * Math.abs(column)) * scale;
      const yaw = 0.10 - 0.30 * column + (upper ? 0.05 : 0);
      const pitch = 0.19 + (upper ? 0.14 : 0.03);
      const leafFace = face(yaw, pitch);
      const leafLift = 0.25 * Math.cos(yaw) * Math.sin(pitch);
      const pendantYaw = yaw * 0.5 + 0.04;
      const pendantFace = face(pendantYaw, 0.05);
      const pendantLift = 0.25 * Math.cos(pendantYaw) * Math.sin(0.05);
      const swingZ = (u: number) => rowZ + scale * (0.16 * (opening(u) - 1) - 0.28 * closing(u));
      const leafZ = (u: number) => swingZ(u) - leafLift * size(u);
      const pos = (u: number): Vec3 => [x, y + 0.25 * size(u), leafZ(u)];
      const ribPos = (u: number): Vec3 => [x, y + 0.25 * size(u), leafZ(u) - 0.075 * size(u)];
      const pendantPos = (u: number): Vec3 => [x, y + 0.25 * size(u), swingZ(u) + 0.13 * scale - pendantLift * size(u)];
      const tilt = (u: number) => lean - (calm ? 0 : 0.46 * (1 - opening(u)));
      const arc = (u: number) => {
        const progress = opening(u);
        const open = calm ? 0.62 + 0.38 * progress : progress;
        return 0.055 + (spread * 0.5 - 0.055) * open * (1 - 0.65 * closing(u));
      };
      const frame = { size, pos, dur: duration, glow: 0 };
      const geometry = { arc, folds: Math.round(pleats), inset, tilt };
      fx.shape(foldingLeaf, {
        ...frame, pos, facing: leafFace, name: 'paper', color: i % 2 ? 'accent' : 'primary', color2: 'secondary',
        color3: i % 2 ? 'primary' : 'accent', p: { ...geometry, pass: 0 },
      });
      fx.shape(foldingLeaf, {
        ...frame, pos: ribPos, facing: leafFace, name: 'ribs', color: 'accent', color2: 'secondary', color3: 'core',
        p: { ...geometry, pass: 1 },
      });
      fx.shape(fanPendant, {
        ...frame, pos: pendantPos, facing: pendantFace, name: 'tassels', color: 'primary', color2: 'secondary', color3: 'core',
        p: { drop: tassel, sway: u => calm ? 0 : 0.34 * Math.sin(7 * clamp01((u - start) / (swing * 1.6))) * (1 - opening(u) * 0.86) },
      });
      const gleam = start + 0.58 * swing;
      const travel = 0.92 * swing;
      const age = (u: number) => gleam + u * travel;
      fx.shape(foldingLeaf, {
        name: 'rimShine', at: gleam * duration, dur: travel * duration,
        size: u => size(age(u)), facing: leafFace,
        pos: (u): Vec3 => [x, y + 0.25 * size(age(u)), leafZ(age(u)) + 0.02 * size(age(u))],
        color: fx.recoloured('rimShine', true) ? 'primary' : 'core',
        color2: 'accent', glow: soft ? 0.48 : 0,
        p: { ...geometry, pass: 2, tilt: u => tilt(age(u)), arc: u => arc(age(u)), glint: u => calm ? 0.5 : ease.inOut(u) },
        alpha: soft ? u => Math.sin(Math.PI * u) : 1,
      });
      fx.sound('whoosh', { at: (start + 0.18 * swing) * duration, volume: 0.23, pitch: 1.24 + 0.18 * i });
    }
  };
}

export default defineEffect({
  id: 'nature.folding-fan-sequence', category: 'nature', title: 'Folding fans open in sequence',
  use: 'Center on a stage or reward panel to unfold a staggered row of paper fans from left to right.',
  find: {
    en: ['folding fans open in sequence', 'paper fans unfold one after another', 'staggered hand fan reveal', 'fan dance flourish'],
    zh: ['折扇依次展开', '一排纸扇逐一打开', '扇舞开扇', '折扇连开'],
  },
  events: ['level.complete'], timing: 'once', duration: 2.35,
  extent: 2.75, extentMax: 4.5, kind: 'peel', objects: ['paper', 'ribs', 'tassels'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of fans in the procession.' },
    radius: { default: 1.2, min: 0.88, max: 1.5, about: 'Length of each fan from hinge to rim before fitting the row.' },
    spacing: { default: 1.19, min: 1.02, max: 1.55, about: 'Horizontal distance between hinges in fan lengths.' },
    rise: { default: 0.92, min: 0.68, max: 1.32, about: 'Height of the back row above the front in fan lengths.' },
    spread: { default: 2.46, min: 1.76, max: 2.86, about: 'Angle between the two open guards in radians.' },
    pleats: { default: 9, min: 5, max: 13, about: 'Number of accordion folds across each leaf.' },
    inset: { default: 0.39, min: 0.28, max: 0.51, about: 'Fraction of the sticks left bare below the paper.' },
    stagger: { default: 0.39, min: 0.26, max: 0.46, about: 'Share of the play between the first and last opening cues.' },
    tassel: { default: 0.34, min: 0.22, max: 0.52, about: 'Length of the knotted fringe in fan lengths.' },
  },
  variants: {
    duet: { about: 'Two broad, slow-opening fans for a paired reveal.', speed: 0.8, params: { count: 2, spread: 2.8, spacing: 1.53, pleats: 12 } },
    quickStep: { about: 'Four narrow fans flick open in quick succession.', speed: 1.26, params: { count: 4, spread: 1.92, stagger: 0.33, rise: 0.75 } },
    lanterns: { about: 'Scarlet and gold leaves with long silk tassels for a festival stage.', colors: ['#ef3838', '#71152f', '#ffc34a'], params: { tassel: 0.52, pleats: 6, inset: 0.3, rise: 1.24 } },
    paperBlooms: { about: 'A slow row of pastel paper fans opens wide like paper flowers blooming in order.', colors: ['#f78fb3', '#fff4e8', '#ffc857'], speed: 0.86, params: { count: 4, spread: 2.86, pleats: 5, inset: 0.28, tassel: 0.22, rise: 1.0, spacing: 1.3, stagger: 0.42 }, parts: { tassels: { off: true } } },
  },
  build: sequence(false), reduced: sequence(true),
});
