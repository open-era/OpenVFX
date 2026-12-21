import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { climbPool, dippingStick, wetSleeve } from '../../shapes/liquid-stick-climb.ts';

type Controls = 'tilt' | 'stickRadius' | 'poolRadius' | 'thickness' | 'reach' | 'riseTime' | 'lobes' | 'gloss';

function build(fx: Fx<Controls>, calm = false) {
  const { tilt, stickRadius, poolRadius, thickness, reach, riseTime, lobes, gloss } = fx.p;
  const k = 1.65 * Math.sqrt(fx.intensity);
  const seed = fx.rand.next() * 6.28;
  // Build in 3D first: the puddle lies flat on the floor, the drawn stick stands as a plate fixed
  // in space above it (yawed and pitched back from the camera), and the glossy coat sits proud of
  // the shaft as a second plate in front of it. The origin of the drawings' waterline sits at
  // y = -0.72 of the quad, so the plates stand forward on the floor where the puddle was drawn.
  // Flat hosts ignore z and facing, so the 2D projection is drawn exactly as before.
  const anchor = 0.72 * k;
  const yaw = 0.80;
  const pitch = -0.30;
  const cp = Math.cos(pitch);
  const face: [number, number, number] = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
  const size = (u: number) => k * ease.outCubic(clamp01(u / 0.105)) * (1 - ease.smooth(clamp01((u - 0.77) / 0.21)));
  const progress = (u: number) => ease.smooth(clamp01((u - 0.055) / riseTime));
  const front = (u: number) => {
    const t = progress(u);
    const travel = calm ? 0.38 + 0.5*t : t + 0.019*Math.sin(16*t)*Math.sin(Math.PI*t);
    return 0.1 + (reach - 0.1)*travel;
  };
  const phase = (u: number) => seed + (calm ? 1.6 : 12) * (0.55*progress(u) + 0.45*u);

  fx.shape(climbPool, {
    name: 'pool', size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    space: 'ground', pos: [0, 0, 0.012],
    p: { radius: u => poolRadius * (1 - 0.13*progress(u)), phase, shine: gloss },
  });
  fx.shape(dippingStick, {
    name: 'stick', size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    pos: [0, 0, anchor], facing: face,
    p: { radius: stickRadius, tilt },
  });
  fx.shape(wetSleeve, {
    name: 'coating', size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    pos: [0, 0, anchor + 0.02], facing: face,
    p: { tilt, radius: stickRadius, film: thickness, front, phase, lobes, shine: gloss },
  });
  fx.sound('pop', { at: 0.12, pitch: 0.72, volume: 0.22 });
  fx.sound('pop', { at: (riseTime + 0.055)*fx.duration, pitch: 1.28, volume: 0.15 });
}

export default defineEffect({
  id: 'liquid.stick-climb',
  title: 'Glossy liquid climbing a stick',
  category: 'liquid',
  use: 'Center on a dipping stick as a sticky puddle pulls itself up the shaft in a glistening sleeve.',
  find: {
    en: ['glossy liquid crawling up stick', 'viscous fluid climbing a rod', 'syrup creeping up a stirrer', 'rising meniscus', 'rod climbing effect', 'slime coating a stick'],
    zh: ['光亮液体沿木棒向上爬', '黏液爬杆效应', '糖浆沿搅拌棒上升', '液面攀升', '黏稠液体包裹木棍'],
  },
  events: ['pickup.powerup'],
  timing: 'once', duration: 2.4, extent: 1.65, extentMax: 1.65,
  kind: 'liquid', objects: ['stick'], elemental: true,
  params: {
    tilt: { default: 0.23, min: -0.36, max: 0.39, about: 'Sideways lean of the stick and its coating per unit of height.' },
    stickRadius: { default: 0.079, min: 0.052, max: 0.115, about: 'Radius of the bare shaft as a fraction of the frame half-width.' },
    poolRadius: { default: 0.76, min: 0.55, max: 0.87, about: 'Starting radius of the pool as a fraction of the frame half-width.' },
    thickness: { default: 0.087, min: 0.046, max: 0.14, about: 'Thickness of the wet layer around the shaft.' },
    reach: { default: 1.31, min: 0.78, max: 1.52, about: 'Distance the leading edge climbs above the pool in frame half-heights.' },
    riseTime: { default: 0.62, min: 0.36, max: 0.73, about: 'Fraction of the play spent drawing liquid up the stick.' },
    lobes: { default: 2.6, min: 1.4, max: 4.2, about: 'Number of travelling swells per half-height of the frame.' },
    gloss: { default: 1, min: 0.45, max: 1.65, about: 'Breadth of the curved highlights on the liquid.' },
  },
  variants: {
    honey: { about: 'A thick amber coat creeps slowly up a broad wooden stirrer.', colors: ['#ffc232', '#9c410e', '#e49957', '#fff9cc'], speed: 0.78, params: { tilt: -0.18, thickness: 0.14, stickRadius: 0.105, riseTime: 0.72, lobes: 1.5 } },
    quicksilver: { about: 'A thin silver film races almost to the tip of an upright probe.', colors: ['#99d6fa', '#28425e', '#798ea3', '#fcffff'], speed: 1.28, params: { tilt: 0, reach: 1.51, thickness: 0.051, riseTime: 0.38, stickRadius: 0.055, gloss: 1.45 } },
    ooze: { about: 'Lumpy green slime bunches low on a sharply angled twig.', colors: ['#a0ed31', '#176549', '#b38d65', '#f2ffc7'], params: { tilt: -0.34, reach: 0.92, thickness: 0.13, lobes: 4, poolRadius: 0.86 } },
  },
  build,
  reduced(fx) { build(fx, true); },
});
