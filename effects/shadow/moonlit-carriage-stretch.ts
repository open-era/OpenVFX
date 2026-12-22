import { clamp01, defineEffect, ease, fade, type Fx } from '../../core/index.ts';
import {
  carriageCast, coachWheels, lampPool, lanternGlow, moonlitLane, nightMoon, stageCoach,
} from '../../shapes/moonlit-carriage-stretch.ts';

type Control =
  | 'reach' | 'slant' | 'sweep' | 'coach' | 'moon' | 'spokes' | 'softness' | 'cobbles' | 'lamp' | 'motes';

function build(fx: Fx<Control>) {
  const { reach, slant, sweep, coach, moon, spokes, softness, cobbles, lamp, motes } = fx.p as Record<Control, number>;
  const k = coach;
  const kx = Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;
  const spokeCount = Math.round(spokes);
  const colCount = Math.round(cobbles);
  const grain = fx.rand.range(0.5, 7.5);
  const phase = fx.rand.range(0, 1);
  const spokePhase = fx.rand.range(0, (Math.PI * 2) / Math.max(6, spokeCount));
  const paper = fx.look.backdrop === 'light' ? 1 : 0;

  // The tableau opens and closes about the coach's wheel contact line so every part stays registered.
  const open = (u: number): number => calm
    ? ease.smooth(clamp01(u / 0.22)) * ease.smooth(clamp01((0.97 - u) / 0.24))
    : ease.outCubic(clamp01(u / 0.13)) * ease.smooth(clamp01((0.965 - u) / 0.18));
  // Progress of the moon lowering; the calm build holds it near the end of the sweep.
  const light = (u: number): number => calm ? 0.8 : ease.smooth(clamp01((u - 0.07) / sweep));
  // Shadow shear per coach-local height: x throw and the downward drift toward the viewer.
  const sxAt = (u: number): number => 0.42 + (reach - 0.42) * light(u);
  const syAt = (u: number): number => -slant * sxAt(u);

  const at2 = (x: number, y: number) => (u: number): [number, number] => [x * kx * open(u), y * kx * open(u)];
  const at3 = (x: number, y: number, z: number) => (u: number): [number, number, number] => [x * kx * open(u), y * kx * open(u), z * kx * open(u)];
  const span = (x: number, y: number): [(u: number) => number, (u: number) => number] => [(u) => x * kx * open(u), (u) => y * kx * open(u)];

  // Final cast-shadow bounds in ground units, from the extremes of the coach silhouette under the shear.
  const sxE = reach;
  const syE = -slant * reach;
  const gxMax = k * (0.95 + 1.33 * sxE) + 0.24;
  const gxAt = (s: number): number => k * Math.min(
    -1.05 + 0.69 * s,
    -0.52 + 0.41 * s - 0.41 * Math.sqrt(1 + s * s),
    -0.84 + 0.64 * s,
  );
  const gxMin = Math.min(gxAt(0.42), gxAt(sxE)) - 0.24;
  const gyMin = k * syE * 1.595 - 0.24;
  const gyMax = 0.24;
  const scx = (gxMin + gxMax) / 2;
  const scy = (gyMin + gyMax) / 2;
  const shx = (gxMax - gxMin) / 2;
  const shy = (gyMax - gyMin) / 2;

  // The lit lane carries the whole shadow with a margin and shows its far verge behind the coach.
  const rxMin = gxMin - 0.90;
  const rxMax = gxMax + 0.85;
  const ryMin = gyMin - 0.95;
  const ryMax = Math.max(1.0, 1.24 * k);
  const rcx = (rxMin + rxMax) / 2;
  const rcy = (ryMin + ryMax) / 2;
  const rhx = (rxMax - rxMin) / 2;
  const rhy = (ryMax - ryMin) / 2;

  // 1. The night sky and the full moon behind the lane.
  fx.shape(nightMoon, {
    name: 'moonlight', dur: fx.duration, glow: 0.15, facing: 'upright',
    pos: at3(-1.42, 1.62, -1.4), size: span(0.72, 0.72),
    color: 'core', color2: 'accent', color3: 'secondary',
    p: { moon: moon / 0.72, phase },
  });

  // 2. The moonlit cobbled lane laid on the ground.
  fx.shape(moonlitLane, {
    name: 'road', dur: fx.duration, glow: 0, space: 'ground',
    pos: at2(rcx, rcy), size: span(rhx, rhy),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { cx: rcx, cy: rcy, hx: rhx, hy: rhy, cols: colCount, beam: light, grain, paper },
  });

  // 3. The cast shadow: a wide soft penumbra under the crisp umbra of the coach and its wheels.
  const castParams = {
    cx: scx, cy: scy, hx: shx, hy: shy, k,
    sx: (u: number): number => k * sxAt(u),
    sy: (u: number): number => k * syAt(u),
    spokes: spokeCount, soft: softness,
    tint: fx.recoloured('shadow', true) ? 0.74 : 0,
    paper,
  };
  fx.shape(carriageCast, {
    name: 'shadow', dur: fx.duration, glow: 0, space: 'ground',
    pos: at2(scx, scy), size: span(shx, shy),
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...castParams, fringe: 1 },
  });
  fx.shape(carriageCast, {
    name: 'shadow', dur: fx.duration, glow: 0, space: 'ground',
    pos: at2(scx, scy), size: span(shx, shy),
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...castParams, fringe: 0 },
  });

  // 4. The warm pool of lantern light on the cobbles at the coach's front.
  fx.shape(lampPool, {
    name: 'lantern', dur: fx.duration, glow: 0.22, space: 'ground',
    pos: at2(0.95 * k, -0.10 * k), size: span(0.92 * k, 0.44 * k),
    color: 'accent', color2: 'core', color3: 'primary',
    p: { lamp },
  });

  // 5. The far-side wheels peeking from behind the coach.
  fx.shape(coachWheels, {
    name: 'wheels', dur: fx.duration, glow: 0, facing: 'upright',
    pos: at3(0.13 * k, 0.425 * k, -0.14 * k), size: span(1.03 * k, 0.49 * k),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { spokes: spokeCount, phase: spokePhase + 0.37, tone: 1, paper },
  });

  // 6. The coach itself.
  fx.shape(stageCoach, {
    name: 'coach', dur: fx.duration, glow: 0, facing: 'upright',
    pos: at3(0.29 * k, 0.80 * k, 0), size: span(1.40 * k, 0.84 * k),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { spokes: spokeCount, grain, paper },
  });

  // 7. The near-side wheels in front of the cabin.
  fx.shape(coachWheels, {
    name: 'wheels', dur: fx.duration, glow: 0, facing: 'upright',
    pos: at3(0.01 * k, 0.41 * k, 0.13 * k), size: span(1.03 * k, 0.49 * k),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { spokes: spokeCount, phase: spokePhase, tone: 0, paper },
  });

  // 8. The glowing lantern on the coach's front.
  fx.shape(lanternGlow, {
    name: 'lantern', dur: fx.duration, glow: 0.45, facing: 'upright',
    pos: at3(0.88 * k, 1.22 * k, 0.17 * k), size: span(0.50 * k, 0.50 * k),
    color: 'core', color2: 'accent', color3: 'primary',
    p: { lamp },
  });

  // 9. Moonlit dust motes drifting through the air around the coach.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.10, dur: 3.6, emit: 1.85,
    count: Math.max(1, Math.round(motes * fx.intensity)), life: [1.0, 1.8],
    from3d: { shape: 'box', at: [0.25, 0.95, 0.25], w: 3.6, h: 1.7, d: 1.4 },
    speed: [0.02, 0.10], dir: 0, spread: 3.14159, drag: 0.5, gravity: -0.04,
    size: [0.028, 0.055], sizeOver: (u) => 0.70 + 0.40 * u,
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.22, 0.30), glow: 0.8,
    flow: { strength: 0.06, scale: 0.6, scroll: 0.3, z: 0.03 },
  });

  fx.sound('sweep', { at: 0.18, pitch: 0.55, volume: 0.1 });
}

export default defineEffect({
  id: 'shadow.moonlit-carriage-stretch',
  title: 'Moonlit carriage shadows stretch',
  category: 'shadow',
  use: 'Place at the wheels of a parked coach on a moonlit lane to let a lowering moon stretch its cast shadow across the cobbles.',
  find: {
    en: ['moonlit carriage shadows stretch', 'lengthening coach shadow under moonlight', 'stagecoach silhouette shadow on a road',
      'moonlight stretching carriage and wheel shadows', 'long cast shadow of a horse carriage at night'],
    zh: ['月光下马车影子拉长', '马车与车轮的长影', '月光下拉长的马车投影', '月夜驿马车影子', '马车的长影子'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 4.6,
  center: [1.114, -0.611],
  extent: 3.26,
  extentMax: 4.65,
  kind: 'shadow',
  objects: ['coach', 'wheels', 'lantern', 'road'],
  params: {
    reach: { default: 1.75, min: 1.35, max: 2.15, about: 'Final sideways throw of the cast shadow per unit of coach height.' },
    slant: { default: 0.85, min: 0.55, max: 1.05, about: 'How far the shadow sweeps toward the viewer for each unit of sideways throw.' },
    sweep: { default: 0.62, min: 0.36, max: 0.82, about: 'Share of the play the moon takes to sink and stretch the shadow.' },
    coach: { default: 1, min: 0.82, max: 1.12, about: 'Scale of the coach, its wheels and its shadow.' },
    moon: { default: 0.29, min: 0.15, max: 0.38, about: 'Radius of the moon disc in effect units.' },
    spokes: { default: 12, min: 6, max: 16, about: 'Number of spokes on the coach wheels and in their shadow.' },
    softness: { default: 0.036, min: 0.012, max: 0.07, about: 'Width of the soft penumbra around the cast shadow.' },
    cobbles: { default: 11, min: 6, max: 15, about: 'Number of cobblestone columns across four units of lane.' },
    lamp: { default: 1, min: 0.45, max: 1.55, about: 'Size and strength of the coach lantern glow and its pool on the lane.' },
    motes: { default: 40, min: 12, max: 72, about: 'Number of moonlit dust motes drifting around the coach.' },
  },
  variants: {
    harvest: {
      about: 'A low amber harvest moon drags a long, soft shadow across the lane.',
      colors: ['#f0a35a', '#5c3a56', '#ffe3ad'], speed: 0.86,
      params: { moon: 0.35, reach: 2.0, slant: 0.95, softness: 0.06, cobbles: 8 },
    },
    blueHour: {
      about: 'A small icy moon throws a crisp blue shadow far down the cold lane.',
      colors: ['#86afe8', '#2a3563', '#d6f0ff'], speed: 1.16,
      params: { moon: 0.17, reach: 2.1, slant: 0.7, softness: 0.015, cobbles: 14, motes: 22 },
    },
    lanternVigil: {
      about: 'A bright coach lantern holds a short, warm shadow while the moon stays small.',
      colors: ['#f2b45c', '#4b3247', '#fff0c8'], speed: 0.8,
      params: { reach: 1.42, slant: 0.95, lamp: 1.5, motes: 64, moon: 0.2, softness: 0.034 },
    },
  },
  build, reduced: build,
});
