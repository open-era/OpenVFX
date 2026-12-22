import { clamp01, defineEffect, ease, fall, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { ballEcho, ballSeam } from '../../shapes/kicked-ball-echo.ts';

type P = 'copies' | 'reach' | 'arc' | 'ballSize' | 'linger' | 'ghostSize' | 'roll' | 'turf' | 'scuff' | 'ringSize';

const D = 1.8;
const T = 1.0;
// Flat 2D hosts tilt the floor 30°: a ground mesh at height h projects to 0.5·away + 0.866·height.
// Pulling the ball away by DPT·height makes that projection equal height, so the arc reads the same in
// the 2D sheet as in the 3D floor view.
const DPT = 2 * (1 - Math.sqrt(0.75));
const SPHERE = {
  kind: 'lathe' as const,
  profile: [
    [0, -1], [0.38, -0.93], [0.71, -0.72], [0.93, -0.38], [1, 0],
    [0.93, 0.38], [0.71, 0.72], [0.38, 0.93], [0, 1],
  ] as readonly [number, number][],
  segments: 16,
};

/** Shared builder for normal and reduced motion: `calm` hangs the ball at its apex with a short fan of echoes, grounding scuffs and a slow landing ripple. */
function make(fx: Fx<P>, calm: boolean): void {
  const { copies, reach, arc, ballSize, linger, ghostSize, roll, turf, scuff, ringSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const { gravity, wind, lift } = fx.look;
  const r = ballSize * k;
  const R = reach * k;
  const A = arc * k;
  const x0 = r + 0.08 * k;
  const gA = (8 * A) / (T * T);
  const xAt = (t: number): number => x0 + (R * t) / T + 0.5 * wind * t * t;
  const yAt = (t: number): number => r + ((4 * A) / T) * t - 0.5 * gA * gravity * t * t + 0.5 * lift * t * t;
  const landT = T;
  const landX = xAt(landT);
  const holdT = T * 0.5;
  const seamPhase = fx.rand.range(0, TAU);
  const rollAt = (t: number): number => seamPhase + (roll * R * (t / T)) / Math.max(r, 0.08);
  const vanish = (u: number): number => ease.smooth(clamp01((u * D - (D - 0.34)) / 0.24));
  const hFrac = (t: number): number => clamp01((yAt(t) - r) / Math.max(A, 0.001));
  const ballT = (u: number): number => (calm ? holdT : Math.min(u * D, T));
  const ballX = (u: number): number => xAt(ballT(u));
  const ballY = (u: number): number => yAt(ballT(u));
  const ballScl = (u: number): number => r * (flat ? 1 - vanish(u) : 1 - 0.1 * vanish(u));
  const ballAlpha = (u: number): number => (flat ? 1 : 1 - vanish(u));

  // 1. Kick scuff: three torn strokes on the floor that fan back from the boot contact.
  const marks = [-1, 0, 1] as const;
  for (const side of marks) {
    const main = side === 0;
    const length = scuff * k * (main ? 1.4 : side < 0 ? 0.95 : 1.1);
    const w0 = (main ? 0.22 : 0.12) * k;
    const cy = side === 0 ? 0.02 * k : side > 0 ? 0.17 * k : -0.1 * k;
    const cx = x0 - r * 0.78;
    fx.ribbon({
      name: 'scuffs', at: main ? 0 : 0.02, dur: calm ? 0.9 : 0.62, space: 'ground', segments: 12,
      path: (s, u) => {
        const grow = 0.5 + 0.5 * ease.outCubic(u);
        const bend = 0.12 * (s - 0.5) * (s - 0.5) * side;
        return [cx - s * length * grow, cy + bend + (side > 0 ? 0.07 : side < 0 ? -0.05 : 0.03) * k * s];
      },
      width: u => w0 * Math.sqrt(Math.max(0, 1 - u * u)),
      taper: s => Math.sqrt(Math.max(0, Math.sin(Math.PI * clamp01(s)))),
      color: (main ? 'accent' : side > 0 ? 'primary' : 'secondary') as Role,
      alpha: flat ? 1 : fall(0.2),
      glow: flat ? 0 : 0.25,
    });
  }

  // 2. Turf chips and dust flung up behind the boot, spread through space.
  fx.sprites({
    name: 'scuffs', sprite: 'shard',
    count: Math.max(1, Math.round(turf * fx.intensity * (calm ? 0.3 : 1))),
    life: calm ? [0.5, 0.85] : [0.2, 0.42],
    from: { shape: 'line', from: [x0 - r * 0.9, r * 0.35], to: [x0 + r * 0.3, r * 0.45] },
    flight: { from3d: { shape: 'sphere', at: [x0 - r * 0.2, r * 0.45, 0], r: 0.2 * k }, tilt: 0.32, dragZ: 2.4, flowZ: 0.04 },
    dir: 2.35, spread: 1.25, speed: calm ? [0.2, 0.5] : [1.35, 2.9],
    gravity: calm ? 0.9 : 8.5, drag: 2.4,
    size: [0.032 * k, 0.062 * k], aspect: [1.2, 2.1],
    sizeOver: (u: number) => 1 - u * u,
    color: ['core', 'accent', 'primary'], glow: 0.35,
  });

  // 3. Contact shadow of the ball on the floor, shrinking as it climbs and vanishing with the ball.
  const shadow: Role = fx.recoloured('ball', true) ? 'primary' : 'dark';
  fx.shape(disc, {
    name: 'ball', space: 'ground', dur: D, pos: u => [ballX(u), 0],
    size: [u => r * (1.16 - 0.34 * hFrac(ballT(u))) * (1 - vanish(u)),
      u => r * (1.16 - 0.34 * hFrac(ballT(u))) * 0.38 * (1 - vanish(u))],
    color: shadow, color2: shadow,
    alpha: flat ? 1 : u => 0.52 * (1 - 0.42 * hFrac(ballT(u))) * (1 - vanish(u)),
    glow: 0, p: { radius: 0.92, hole: -0.2, bloom: 0 },
  });

  // 4. The fading ball silhouettes left along the arc, each a ghost at its own depth through the trail.
  const n = calm ? 2 : Math.round(copies);
  const depthFan = fx.rand.range(-0.16, 0.16) * k;
  for (let i = 0; i < n; i++) {
    const frac = calm ? (0.5 * (i + 0.75)) / (n + 0.75) : (i + 0.7) / (n + 0.2);
    const tj = T * frac;
    const gx = xAt(tj);
    const gy = yAt(tj);
    const depth = -DPT * gy + depthFan + (n > 1 ? (i / (n - 1) - 0.5) * 0.34 * k : 0) * (calm ? 0 : 1);
    const gSize = r * ghostSize * (1 - 0.04 * i);
    const at = calm ? 0 : tj;
    const dur = calm ? D : Math.min(linger, D - tj);
    fx.shape(ballEcho, {
      name: 'echoes', at, dur, pos: [gx, gy, depth] as Vec3, facing: 'upright',
      size: u => gSize * (0.86 + 0.14 * ease.out(clamp01(u * 12)))
        * (flat ? 1 - ease.smooth(clamp01((u - 0.18) / 0.82)) : 1 - 0.12 * u),
      alpha: flat ? 1 : u => 0.94 * ease.out(clamp01(u * 10)) * (1 - u ** 2.1),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.42,
      p: { roll: rollAt(tj), seam: 0.11, radius: 0.84, halo: 0.45, shine: 1 },
    });
  }

  // 5. The solid ball: a lathe sphere at its 3D path point, rolled by the kick.
  fx.mesh({
    name: 'ball', geometry: SPHERE, dur: D, variation: 0,
    pos: (u): Vec3 => [ballX(u), DPT * ballY(u), ballY(u)],
    tilt: u => rollAt(ballT(u)),
    size: ballScl,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.28,
    alpha: ballAlpha,
    fallback: 'none',
  });

  // 6. Rotating seam bands and gloss on the ball, camera-facing at the ball centre.
  fx.shape(ballSeam, {
    name: 'ball', dur: D,
    pos: (u): Vec3 => [ballX(u), ballY(u), -DPT * ballY(u)],
    facing: 'camera', size: u => ballScl(u) * 1.16,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.2,
    alpha: ballAlpha,
    p: { roll: u => rollAt(ballT(u)), seam: 0.12, radius: 0.8, shine: 1 },
  });

  // 7. Landing ripple on the floor where the ball touches down.
  const ringR = ringSize * k;
  const ringEnv = (u: number): number => (calm ? 0.55 + 0.45 * u : 0.35 + 0.75 * ease.outCubic(u));
  fx.shape(ring, {
    name: 'landing', at: calm ? 0.2 : landT, dur: calm ? 1.2 : 0.52, space: 'ground', pos: [landX, 0],
    size: [u => ringR * 1.35 * ringEnv(u), u => ringR * 1.35 * 0.4 * ringEnv(u)],
    color: 'secondary', color2: 'primary',
    alpha: flat ? 1 : u => 0.95 * (1 - u) ** 1.15,
    glow: flat ? 0 : 0.6,
    p: { radius: 0.6, width: u => 0.18 * (1 - u) ** 1.25, bloom: 1 },
  });

  // 8. Puffs of dust and turf lifted on landing, spread through space.
  fx.sprites({
    name: 'landing', sprite: 'puff',
    count: Math.max(1, Math.round(turf * 0.35 * fx.intensity * (calm ? 0.3 : 1))),
    at: calm ? 0.3 : landT + 0.01,
    life: calm ? [0.5, 0.85] : [0.28, 0.5],
    from: { shape: 'line', from: [landX - r * 1.05, 0.05], to: [landX + r * 1.05, 0.05] },
    flight: { from3d: { shape: 'sphere', at: [landX, 0.07, 0], r: r * 0.7 }, tilt: 0.22, dragZ: 1.8 },
    dir: Math.PI / 2, spread: 2.6, speed: calm ? [0.15, 0.35] : [0.55, 1.55],
    gravity: calm ? -0.08 : -0.2, drag: 2.0,
    size: [r * 0.34, r * 0.64], sizeOver: keys([0, 0.45], [0.3, 1], [1, 0.15]),
    alphaOver: fade(0.06, 0.5),
    color: ['secondary', 'primary', 'accent'], glow: 0.12,
  });

  fx.feel({ at: 0, shake: 0.14 });
  fx.sound('hit', { at: 0, volume: 0.5, pitch: 1.08 });
  fx.sound('whoosh', { at: 0.05, volume: 0.16, pitch: 1.12 });
  fx.sound('hit', { at: calm ? 0.5 : landT, volume: 0.34, pitch: 0.78 });
}

export default defineEffect({
  id: 'trail.kicked-ball-afterimages',
  title: 'Kicked ball afterimages',
  category: 'trail',
  use: 'Place at the kick contact on the floor to send a ball along an arc that leaves fading ball silhouettes behind it.',
  find: {
    en: ['fading afterimages behind kicked ball', 'kicked ball ghost trail', 'ball kick afterimage silhouettes', 'soccer kick motion echoes', 'ball launch fading copies'],
    zh: ['踢球后的渐隐残影', '踢出的球残像', '皮球飞踢残影', '球体渐隐幻影'],
  },
  events: ['hit.light'],
  timing: 'once', duration: D,
  extent: 2.5, extentMax: 3.75, center: [1.55, 0.85],
  kind: 'echo', objects: ['ball'], elemental: true,
  params: {
    copies: { default: 3, min: 2, max: 5, about: 'Number of fading ball silhouettes left behind the kick.' },
    reach: { default: 2.4, min: 1.8, max: 3.1, about: 'Horizontal distance the kicked ball travels in units.' },
    arc: { default: 1.15, min: 0.6, max: 1.65, about: 'Apex height of the kick above the ball at rest.' },
    ballSize: { default: 0.38, min: 0.28, max: 0.48, about: 'Radius of the ball in units.' },
    linger: { default: 0.55, min: 0.3, max: 0.78, about: 'Seconds each afterimage stays visible before it fades away.' },
    ghostSize: { default: 1, min: 0.74, max: 1.24, about: 'Size of each afterimage relative to the ball.' },
    roll: { default: 1, min: 0.3, max: 2.2, about: 'Rolling turns of the ball seam over the kick.' },
    turf: { default: 14, min: 6, max: 24, about: 'Pieces of turf and dust kicked up at take-off and landing.' },
    scuff: { default: 0.95, min: 0.4, max: 1.3, about: 'Length of the skid mark torn into the floor at the kick.' },
    ringSize: { default: 0.72, min: 0.4, max: 1.05, about: 'Radius of the ripple spreading on the floor at landing.' },
  },
  variants: {
    skimmer: { about: 'A low fast skid leaves five close amber impressions and a long torn scuff.', colors: ['#ffb144', '#c4511e', '#fff0b8'], params: { arc: 0.7, reach: 3.0, copies: 5, linger: 0.62, scuff: 1.2, roll: 1.7, ringSize: 0.55 }, speed: 1.2 },
    moonball: { about: 'A high slow lob hangs violet-blue afterimages with large soft echoes.', colors: ['#b48cff', '#5b5bd6', '#d8f4ff'], params: { arc: 1.62, reach: 2.8, copies: 3, linger: 0.76, ghostSize: 1.2, ballSize: 0.42, ringSize: 0.62 }, speed: 0.78 },
    cannon: { about: 'A heavy driven kick launches a big ball, two bold afterimages and a wide landing ripple.', colors: ['#ff5a36', '#8f1d2c', '#ffd98a'], params: { copies: 2, ballSize: 0.46, reach: 2.95, arc: 0.95, linger: 0.42, turf: 22, scuff: 1.28, ringSize: 1.0, roll: 1.45 }, speed: 1.06 },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
