import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { dapple } from '../../shapes/sunbeam-grass-slope.ts';

type Params = 'rays' | 'breadth' | 'fan' | 'sweep' | 'patch' | 'flicker' | 'dapple' | 'blades' | 'height' | 'motes';

const DURATION = 2.4;
// Where the sun breaks through the canopy, upper left and set back in depth.
const SKY: readonly [number, number, number] = [-1.78, 2.18, -0.68];
// Sweep of the landing patch over the slope at sweep = 1, in world coordinates (x right, z toward the viewer).
const SLOPE_X = 0.72;
const SLOPE_Z = 0.39;

// One upright grass blade: a slim solid extruded outline, rooted on the ground and curving to a tip.
const blade = {
  kind: 'extrude',
  outline: [[-0.18, 0], [-0.14, 0.36], [-0.02, 0.72], [0.14, 1], [0.16, 0.62], [0.18, 0]],
  depth: 0.07,
} as const;

function compose(fx: Fx<Params>, calm: boolean): void {
  const { rays, breadth, fan, sweep, patch, flicker, dapple: shadowAmt, blades, height, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(rays));
  const flickAmt = flicker * (calm ? 0.22 : 1);

  // ---- timeline: the light opens at the gap, its beams reach the ground, then the patch sweeps down the slope.
  const grow = keys([0, 0.06], [0.075, 0.55], [0.2, 1]);
  const env = keys([0, 0], [0.045, 1], [0.85, 1], [0.975, 0]);
  const land = (u: number, lag: number): readonly [number, number] => {
    const raw = clamp01((u - 0.13 - lag) / (0.68 - lag));
    const t = calm ? 0.44 + 0.16 * ease.inOut(raw) : ease.inOut(raw);
    return [-SLOPE_X * sweep + 2 * SLOPE_X * sweep * t, -0.2 * sweep + SLOPE_Z * sweep * t];
  };
  const slopeTurn = Math.atan2(-(SLOPE_Z * sweep), 2 * SLOPE_X * sweep);

  // ---- roles: warm sunlight by default, the game's own colours when recoloured.
  const shaftsTint = fx.recoloured('shafts');
  const poolTint = fx.recoloured('dapple');
  const grassTint = fx.recoloured('grass');
  const moteTint = fx.recoloured('motes');
  const sunTint = fx.recoloured('sun');

  // ---- 1. Dappled pool of sunlight lying on the grass, gliding down the slope with the beams.
  const pool = (u: number): Vec3 => {
    const [lx, lz] = land(u, 0.015);
    return [lx, -lz, 0.02];
  };
  fx.shape(dapple, {
    name: 'dapple', space: 'ground', dur: DURATION, pos: pool,
    size: [patch * 1.15 * k, patch * 0.86 * k], rot: slopeTurn,
    color: poolTint ? 'primary' : 'gold',
    color2: 'core',
    color3: poolTint ? 'accent' : 'secondary',
    alpha: keys([0, 0], [0.09, 1], [0.84, 0.94], [0.98, 0]),
    glow: 0.55,
    p: { shadow: shadowAmt, scale: 2.2 / Math.max(0.55, patch), drift: calm ? 0.2 : 0.85 },
  });

  // ---- 2. The grass slope itself: two clusters of solid blades standing on the ground, and a sunlit tuft that glides with the beam.
  const bladeCount = Math.max(4, Math.round(blades));
  const grassFade = keys([0, 0], [0.05, 1], [0.88, 1], [0.96, 0]);
  const grassSize = (u: number): number =>
    height * k * (0.8 + 0.2 * ease.out(clamp01(u / 0.2))) * (1 - ease.in(clamp01((u - 0.87) / 0.12)));
  const patches = [
    { pos: [-0.55, 0.34, 0] as Vec3, radius: 1.05, count: Math.max(2, Math.round(bladeCount * 0.56)), phase: 0.7 },
    { pos: [0.56, -0.28, 0] as Vec3, radius: 1.12, count: Math.max(2, Math.round(bladeCount * 0.44)), phase: 2.2 },
  ];
  for (const c of patches) {
    fx.mesh({
      name: 'grass', geometry: blade, count: c.count, size: grassSize,
      pos: c.pos, radius: c.radius * k, variation: 0.85,
      tilt: u => 0.1 + (calm ? 0.015 : 0.045) * Math.sin(TAU * 1.3 * u + c.phase),
      color: grassTint ? 'secondary' : 'good', color2: grassTint ? 'primary' : 'gold', color3: grassTint ? 'accent' : 'gold',
      rim: 0.85, emissive: 0.1, alpha: grassFade,
      fallback: 'none',
    });
  }
  const litCount = Math.max(3, Math.round(bladeCount * 0.55));
  fx.mesh({
    name: 'grass', geometry: blade, count: litCount,
    size: u => height * k * 0.82 * (0.45 + 0.55 * ease.out(clamp01(u / 0.25))) * (1 - ease.in(clamp01((u - 0.88) / 0.1))),
    pos: u => { const [lx, lz] = land(u, 0.02); return [lx, -lz, 0]; },
    radius: 0.56 * k, variation: 0.78, tilt: 0.15,
    color: grassTint ? 'primary' : 'gold', color2: 'core', color3: grassTint ? 'accent' : 'gold',
    rim: 1, emissive: 0.55, alpha: keys([0, 0], [0.07, 1], [0.86, 1], [0.975, 0]),
    fallback: 'none',
  });

  // ---- 3. Spatial sunbeams: a slatted bundle of nearly parallel shafts sliding down the slope.
  const bodyPaint: readonly Role[] = shaftsTint ? ['primary', 'primary', 'accent'] : ['gold', 'gold', 'gold'];
  const corePaint: readonly Role[] = shaftsTint ? ['core', 'primary', 'primary'] : ['core', 'gold', 'gold'];
  const beamTaper = (s: number): number => 0.45 + 0.68 * s ** 1.1;
  const spineTaper = (s: number): number => 0.4 + 0.72 * s ** 1.1;
  for (let i = 0; i < n; i++) {
    const slot = n > 1 ? ((i + 0.5) / n - 0.5) * 2 : 0;
    const off = slot * fan * 1.02 + fx.rand.range(-0.06, 0.06);
    const lag = fx.rand.range(0, 0.08);
    const ph1 = fx.rand.range(0, TAU), ph2 = fx.rand.range(0, TAU), ph3 = fx.rand.range(0, TAU);
    const jx = fx.rand.range(-0.07, 0.07), jy = fx.rand.range(-0.06, 0.06), jz = fx.rand.range(-0.06, 0.06);
    const start: Vec3 = [SKY[0] + off * 0.56 + jx, SKY[1] + off * 0.14 + jy, SKY[2] + off * 0.22 + jz];
    const flick = (u: number): number => {
      const w = 0.32 + 0.26 * Math.sin(TAU * 3.1 * u + ph1) + 0.18 * Math.sin(TAU * 6.3 * u + ph2) + 0.1 * Math.sin(TAU * 10.7 * u + ph3);
      return Math.max(0.16, 1 - flickAmt * w);
    };
    const path = (s: number, u: number): Vec3 => {
      const [lx, lz] = land(u, lag);
      const drift = 0.88 + 0.12 * ease.out(clamp01((u - 0.12 - lag) / 0.4));
      const ox = lx + off * 0.92 * drift;
      const oz = lz + off * 0.34 * drift;
      const bow = 0.04 * Math.sin(Math.PI * s) * slot;
      return [
        start[0] + (ox - start[0]) * s + bow,
        start[1] + (0.015 - start[1]) * s,
        start[2] + (oz - start[2]) * s + bow * 0.35,
      ];
    };
    const widthAt = (u: number): number => {
      const open = 0.35 + 0.65 * ease.out(clamp01(u / 0.15));
      return breadth * 0.95 * k * env(u) * flick(u) * open;
    };
    fx.ribbon({
      name: 'shafts', dur: DURATION, path, head: grow, tail: 0, segments: 9,
      width: u => widthAt(u), taper: beamTaper, color: bodyPaint,
      alpha: keys([0, 0], [0.045, 0.62], [0.84, 0.54], [0.975, 0]), glow: 0.5,
    });
    fx.ribbon({
      name: 'shafts', dur: DURATION, path, head: grow, tail: 0, segments: 9,
      width: u => widthAt(u) * 0.32, taper: spineTaper, color: corePaint,
      alpha: keys([0, 0], [0.045, 0.85], [0.84, 0.8], [0.975, 0]), glow: 0.9,
    });
  }

  // ---- 4. Dust motes hanging in the beams: a spatial cloud that drifts and settles slowly.
  const motePaint: readonly Role[] = moteTint ? ['core', 'primary', 'accent'] : ['core', 'gold', 'gold'];
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.max(1, Math.round(motes * fx.intensity)),
    emit: 1.15, life: [0.55, 1.05],
    from3d: { shape: 'box', w: 2.5 * k, h: 1.9 * k, d: 1.35 * k, at: [-0.2, 1.25 * k, -0.08] },
    speed: [0.04, 0.22], gravity: 0.26, gravityZ: 0.05, drag: 1.1, dragZ: 0.9,
    flow: { strength: calm ? 0.08 : 0.24, z: 0.12, scale: 0.7, scroll: 0.9 },
    size: [0.036, 0.08],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.72, 0.9], [1, 0.15]),
    alphaOver: keys([0, 0], [0.16, 1], [0.68, 0.85], [1, 0]),
    color: motePaint, glow: 0.9,
  });

  // ---- 5. The bright gap of sky where the beam breaks through the leaves.
  const sunPh = fx.rand.range(0, TAU);
  const sunEnv = keys([0, 0], [0.06, 1], [0.84, 1], [0.98, 0]);
  const sunFlick = (u: number): number => 1 - flickAmt * 0.35 * (0.5 + 0.5 * Math.sin(TAU * 4.1 * u + sunPh));
  fx.shape(disc, {
    name: 'sun', dur: DURATION, pos: [SKY[0], SKY[1], SKY[2]],
    size: u => 0.3 * k * sunEnv(u) * sunFlick(u),
    color: sunTint ? 'primary' : 'gold', color2: 'core',
    glow: 0.95, alpha: keys([0, 0], [0.05, 0.95], [0.85, 0.9], [0.975, 0]),
    p: { radius: 0.52, hole: -0.1, bloom: 0.65 },
  });

  fx.sound('sparkle', { at: 0.02, pitch: 0.78, volume: 0.34 });
  fx.sound('sweep', { at: 0.3, pitch: 0.7, volume: 0.22 });
}

export default defineEffect({
  id: 'light.sunbeam-grass-slope',
  title: 'Sunbeam sweeping down a grassy slope',
  category: 'light',
  kind: 'lightcast',
  objects: ['grass'],
  use: 'Place on a grassy slope in daylight when a break in the leaves lets a warm shaft slide down the grass and rain dappled light across it.',
  find: {
    en: ['sunbeam sweeping down grassy slope', 'sunlight sweeping down a grassy slope', 'beams of sun sliding down meadow grass', 'dappled sunlight sweeping downhill', 'sun shaft gliding over grass', 'flickering sunbeams on a slope'],
    zh: ['阳光扫下草坡', '光束扫过草地斜坡', '草坡上闪烁的光束', '阳光沿草坡滑落', '草地上的斑驳日光', '斜坡上的阳光'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.45,
  center: [0.12, 0.4],
  params: {
    rays: { default: 4, min: 2, max: 5, about: 'Number of sunbeams fanning down from the gap.' },
    breadth: { default: 0.62, min: 0.38, max: 1, about: 'Width of each sunbeam and its bright spine.' },
    fan: { default: 1, min: 0.35, max: 1.6, about: 'How far the beams fan apart across the slope.' },
    sweep: { default: 1.45, min: 0.7, max: 2.15, about: 'Distance the light sweeps down the slope.' },
    patch: { default: 1.1, min: 0.7, max: 1.55, about: 'Size of the dappled pool of light on the grass.' },
    flicker: { default: 0.65, min: 0, max: 1, about: 'Depth of the flicker as leaves shade the light; 0 for steady beams.' },
    dapple: { default: 0.8, min: 0, max: 1, about: 'Strength of the wavering grass-blade shadow in the pool; 0 for a plain patch.' },
    blades: { default: 32, min: 10, max: 38, about: 'Number of grass blades standing on the slope.' },
    height: { default: 0.72, min: 0.45, max: 0.95, about: 'Height of the tallest grass blade in units.' },
    motes: { default: 46, min: 8, max: 80, about: 'Number of dust motes drifting in the sunlight.' },
  },
  variants: {
    lowSun: {
      about: 'A low amber sun rakes long shafts down a steep, wide sweep of tall grass.',
      colors: ['#ffc45a', '#ff7d2e', '#fff6d6'],
      params: { sweep: 1.95, fan: 1.25, height: 0.92, breadth: 0.82, blades: 36, motes: 26, flicker: 0.45 },
    },
    cloudBreak: {
      about: 'A sudden break in the cloud throws short, sharp, strongly flickering shafts across a small patch.',
      params: { sweep: 0.95, patch: 0.78, flicker: 1, breadth: 0.48, height: 0.55, motes: 64 },
      speed: 1.15,
    },
    stillAir: {
      about: 'Calm steady beams drift slowly down the slope with no flicker and a thick dapple.',
      params: { flicker: 0, dapple: 1, sweep: 1.65, breadth: 0.85, blades: 36 },
      speed: 0.85,
    },
    dusk: {
      about: 'Cool violet beams slide down the far slope past sparse dark grass and a few motes.',
      colors: ['#b9a6ff', '#5c56d6', '#fff3ff'],
      params: { rays: 2, breadth: 0.55, fan: 0.55, sweep: 1.15, blades: 16, motes: 18, dapple: 0.5 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
