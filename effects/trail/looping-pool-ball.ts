import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { poolBall, poolBallShadow } from '../../shapes/looping-pool-ball.ts';

type Params = 'reach' | 'depth' | 'curl' | 'ballSize' | 'wakeLength' | 'wakeWidth' | 'dust' | 'dustRise' | 'roll';

const DURATION = 3;
const RELEASE = 0.6;
// Share of the ball quad taken by the ball itself in the shader.
const BALL_FIT = 0.92;

/** Standard and reduced-motion versions share one builder so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, depth, curl, ballSize, wakeLength, wakeWidth, dust, dustRise, roll } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const reachK = reach * k;
  const depthK = depth * k;
  const r = ballSize * k;
  const w = wakeWidth * k;
  const flat = fx.look.solid > 0;
  const start = fx.rand.angle();
  const rollOffset = fx.rand.angle();
  const turns = Math.max(1, Math.round(roll));

  // The loop lies flat on the felt: a kidney-bent oval when curl is above 0, a plain oval at 0.
  const point = (a: number): Vec2 => [reachK * Math.cos(a), depthK * (Math.sin(a) + curl * 0.38 * Math.sin(2 * a))];
  const tangent = (a: number): Vec2 => {
    const dx = -reachK * Math.sin(a);
    const dy = depthK * (Math.cos(a) + curl * 0.76 * Math.cos(2 * a));
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };
  // Calm build: the ball rests at the head of a still, full loop of light.
  const angleAt = (u: number): number => (calm ? start : start + TAU * u);
  const vanish = {
    size: (e: number): number => 1 - ease.in(clamp01(e / 0.86)),
    alpha: (e: number): number => Math.max(0, 1 - e),
  };

  // ---- 1. Contact shadow on the felt under the ball.
  const ballAt = (u: number): Vec2 => point(angleAt(u));
  const shadowAt = (u: number): Vec2 => {
    const [bx, by] = ballAt(u);
    return [bx + r * 0.17, by - r * 0.15];
  };
  fx.shape(poolBallShadow, {
    name: 'ball', space: 'ground', dur: DURATION, close: vanish,
    pos: shadowAt, size: [r * 1.3, r * 1.15],
    color: 'secondary', color2: 'secondary', color3: 'secondary', alpha: 0.58, glow: 0,
  });

  // ---- 2. Fading wake on the felt: a chalky underlay, the glowing band and its hot core.
  const wakePath = (length: number) => (s: number, u: number): Vec2 => point(angleAt(u) - TAU * length * (1 - s));
  fx.ribbon({
    name: 'chalk', space: 'ground', dur: DURATION, segments: 60, close: vanish,
    path: wakePath(Math.min(0.97, wakeLength + 0.24)),
    width: w * 2.5,
    taper: (s) => s ** 1.05,
    color: ['secondary', 'accent', 'accent'],
    alpha: flat ? 0.5 : 0.44, glow: 0.04,
  });
  fx.ribbon({
    name: 'wake', space: 'ground', dur: DURATION, segments: 56, close: vanish,
    path: wakePath(wakeLength),
    width: w,
    taper: (s) => s ** 1.22,
    color: ['secondary', 'secondary', 'primary', 'primary', 'core'],
    alpha: 1, glow: 0.55,
  });
  fx.ribbon({
    name: 'wake', space: 'ground', dur: DURATION, segments: 48, close: vanish,
    path: wakePath(wakeLength),
    width: w * 0.38,
    taper: (s) => s ** 1.6,
    color: ['primary', 'core', 'core'],
    alpha: 1, glow: 0.9,
  });

  // ---- 3. The billiard ball rolling at the head of the wake.
  fx.shape(poolBall, {
    name: 'ball', space: 'ground', dur: DURATION, close: vanish,
    pos: ballAt, size: r / BALL_FIT,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    p: {
      roll: (u) => rollOffset + TAU * turns * (calm ? 0 : u),
      dirX: (u) => tangent(angleAt(u))[0],
      dirY: (u) => tangent(angleAt(u))[1],
      band: 0.33, cap: 0.4,
    },
  });

  // ---- 4. Chalk dust lifted off the felt behind the rolling ball.
  const lift = dustRise * k;
  const puffBase = r * 0.42;
  if (calm) {
    const [bx, by] = point(start);
    const [tx, ty] = tangent(start);
    fx.field({
      name: 'dust', space: 'ground', sprite: 'puff', rate: Math.max(1, dust * 0.35), life: [0.5, 0.75],
      from: { shape: 'disc', at: [bx, by], r: r * 0.6 },
      from3d: { shape: 'sphere', at: [bx, by, r * 0.35], r: r * 0.6 },
      dir: Math.atan2(ty, tx), spread: 3, tilt: 1,
      speed: [0.12 * k, 0.42 * k], drag: 2.2, gravityZ: -1.2 * k,
      size: [0.075 * k, 0.17 * k],
      sizeOver: keys([0, 0.4], [0.12, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.6], [1, 0]),
      color: ['core', 'accent', 'accent'], glow: 0.14,
    });
    fx.sound('tick', { volume: 0.12, pitch: 1.15 });
  } else {
    const rate = dust * fx.intensity / DURATION;
    interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; rot: number; spin: number }
    interface Dust { puffs: Puff[]; carry: number }
    fx.sim<Dust>({
      name: 'dust', space: 'ground',
      init: () => ({ puffs: [], carry: 0 }),
      step(state, dt, t, rng, io) {
        const list = state.puffs;
        for (let i = list.length - 1; i >= 0; i--) {
          const q = list[i]!;
          q.age += dt;
          if (q.age >= q.life) {
            list.splice(i, 1);
          } else {
            const drag = Math.exp(-2.4 * dt);
            q.vx = q.vx * drag + io.wind * dt;
            q.vy *= drag;
            q.vz -= 3.4 * io.gravity * dt;
            q.x += q.vx * dt;
            q.y += q.vy * dt;
            q.z += q.vz * dt;
            if (q.z < 0) { q.z = 0; if (q.vz < 0) q.vz = 0; }
          }
        }
        if (io.stopped) return;
        state.carry += rate * io.density * dt;
        while (state.carry >= 1) {
          state.carry -= 1;
          const a = start + TAU * (((t / DURATION) % 1 + 1) % 1);
          const [px, py] = point(a);
          const [tx, ty] = tangent(a);
          const side = rng.next() * 2 - 1;
          const r1 = rng.next();
          const r2 = rng.next();
          const r3 = rng.next();
          const sp = (0.4 + r1 * 1.15) * lift;
          list.push({
            x: px + (r2 - 0.5) * r * 0.8,
            y: py + (r3 - 0.5) * r * 0.8,
            z: r * 0.24 + r2 * r * 0.4,
            vx: (-ty * side * 0.9 + tx * 0.22) * sp,
            vy: (tx * side * 0.9 + ty * 0.22) * sp,
            vz: (0.4 + r3 * 0.75) * lift,
            age: 0,
            life: 0.5 + r1 * 0.4,
            size: puffBase * (0.7 + r2 * 0.7),
            rot: r3 * TAU,
            spin: (r1 - 0.5) * 1.6,
          });
        }
      },
      draw(state, pen, _t, _io) {
        for (const q of state.puffs) {
          const u = Math.min(1, q.age / q.life);
          const grow = u < 0.22 ? Math.sin((u / 0.22) * Math.PI * 0.5) : Math.pow(1 - (u - 0.22) / 0.78, 1.35);
          if (grow > 0.02) {
            pen.mark({
              x: q.x, y: q.y, z: q.z, size: q.size * grow,
              sprite: 'puff', rot: q.rot + q.spin * q.age,
              color: u < 0.3 ? 'core' : 'accent',
              alpha: flat ? 1 : 0.72, glow: 0.3,
            });
          }
        }
      },
    });
    for (let i = 0; i < 4; i++) {
      const lap = (i + 0.5) / 4;
      fx.sound('tick', { at: lap * DURATION, volume: 0.14, pitch: 1.1 + i * 0.05 });
    }
  }
}

export default defineEffect({
  id: 'trail.looping-pool-ball',
  title: 'Looping pool ball trail',
  category: 'trail',
  use: 'Place on a pool table or any flat surface where one billiard ball should roll endlessly around a closed loop, leaving a fading wake and chalk dust.',
  find: {
    en: ['looping pool ball trail', 'billiard ball circling with a trail', 'pool ball loop wake', 'rolling pool ball looping path', 'cue ball endless loop trail'],
    zh: ['循环台球拖尾', '台球绕圈轨迹', '台球滚动尾迹', '循环台球路径', '台球环形光轨'],
  },
  events: ['objective'],
  timing: 'loop', duration: DURATION, release: RELEASE,
  extent: 2.45, extentMax: 3.4,
  kind: 'trail', objects: ['ball'],
  params: {
    reach: { default: 2, min: 1.4, max: 2.8, about: 'Horizontal half-width of the loop.' },
    depth: { default: 1.05, min: 0.65, max: 1.5, about: 'Half-depth of the loop across the table.' },
    curl: { default: 0.45, min: 0, max: 1, about: 'Side bend that turns the oval into a kidney loop; 0 for a plain oval.' },
    ballSize: { default: 0.33, min: 0.24, max: 0.44, about: 'Radius of the billiard ball in world units.' },
    wakeLength: { default: 0.66, min: 0.3, max: 0.9, about: 'Fraction of the loop the fading wake trails behind the ball.' },
    wakeWidth: { default: 0.3, min: 0.16, max: 0.46, about: 'Width of the glowing wake at the ball.' },
    dust: { default: 40, min: 12, max: 72, about: 'Chalk puffs kicked up each lap at the turns.' },
    dustRise: { default: 0.5, min: 0.15, max: 0.9, about: 'How high the chalk dust lifts off the felt.' },
    roll: { default: 4, min: 2, max: 7, about: 'Whole turns of the ball pattern per lap.' },
  },
  variants: {
    racer: {
      about: 'A small quick ball races around a tight loop with a short wake and little dust.',
      colors: ['#ff5a36', '#7a1f2b', '#ffd166'],
      speed: 1.35,
      params: { ballSize: 0.24, wakeLength: 0.34, wakeWidth: 0.22, dust: 14, curl: 0.18 },
    },
    comet: {
      about: 'A large glowing wake wraps most of the loop while thick chalk clouds billow up.',
      colors: ['#59f0ff', '#1b4f9c', '#f2fbff'],
      speed: 0.8,
      params: { ballSize: 0.4, wakeLength: 0.88, wakeWidth: 0.42, dust: 68, dustRise: 0.85 },
    },
    dryChalk: {
      about: 'A dry powdery lap leaves a broad pale smear and heavy settled chalk dust.',
      colors: ['#d8c9a3', '#6b5d43', '#fff6d8'],
      params: { wakeWidth: 0.44, wakeLength: 0.72, dust: 60, dustRise: 0.22, roll: 2 },
    },
    quietOrbit: {
      about: 'A slow slim blue loop glides with a long quiet wake and almost no chalk dust.',
      colors: ['#8fa8ff', '#2b3a7a', '#e8f0ff'],
      speed: 0.7,
      params: { wakeLength: 0.85, wakeWidth: 0.18, dust: 14, dustRise: 0.3, curl: 0.85 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
