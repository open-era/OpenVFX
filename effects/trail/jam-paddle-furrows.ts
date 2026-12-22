import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { jamPool } from '../../shapes/jam-pool.ts';

type Params = 'poolSize' | 'reach' | 'furrowLength' | 'furrowWidth' | 'curl' | 'paddleSize' | 'flicks' | 'lift';

const DURATION = 3;
const RELEASE = 0.7;
/** Downward pull on the heavy jam blobs, before the game's gravity multiplier. */
const GRAV = 7.4;

/** A rounded paddle blade in [radial, height] coordinates, its bottom just above the jam. */
function bladeOutline(): Vec2[] {
  const pts: Vec2[] = [];
  const n = 26;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const height = 0.36 + 0.34 * sa;
    const half = 0.34 * (1 - 0.22 * (0.5 + 0.5 * sa));
    pts.push([half * ca, height]);
  }
  return pts;
}

/** The turned handle: a slim tapered shaft with a rounded knob at the top, standing on local z = 0. */
const SHAFT = {
  kind: 'lathe' as const,
  profile: [
    [0, 0], [0.062, 0.02], [0.054, 0.28], [0.044, 0.72], [0.06, 0.84],
    [0.086, 0.91], [0.062, 1.0], [0, 1.05],
  ] as Vec2[],
  segments: 12,
};

interface Blob {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; size: number; rot: number; spin: number; landed: number;
}
interface Splash { blobs: Blob[]; carry: number }

/** Standard and reduced-motion versions share one builder so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { poolSize, reach, furrowLength, furrowWidth, curl, paddleSize, flicks, lift } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const a0 = fx.rand.angle();
  const wobPhase = fx.rand.angle();
  const sc = paddleSize * k;
  const flat = fx.look.solid > 0;

  const vanish = {
    size: (e: number): number => 1 - ease.in(clamp01(e / 0.82)),
    alpha: (e: number): number => Math.max(0, 1 - clamp01(e / 0.9)),
  };
  const shrink = { size: vanish.size };

  /** Angle of the paddle around the pot at layer time u; still in the calm build. */
  const stirAngle = (u: number): number => (calm ? a0 : a0 + TAU * u);

  /** Stirring radius at world angle phi: a gently wandering loop, curved by `curl`. */
  const orbitR = (phi: number): number => reach * k * (1 + curl * (0.14 * Math.sin(2 * phi + wobPhase) + 0.07 * Math.sin(3 * phi + a0)));
  const groundAt = (phi: number, shift: number): Vec2 => {
    const r = orbitR(phi) + shift;
    return [r * Math.cos(phi), r * Math.sin(phi)];
  };

  // ---- 1. The thick jam pool on the ground, its swirl turning under the paddle.
  fx.shape(jamPool, {
    name: 'jam', space: 'ground', rot: a0, size: poolSize * k,
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: 1, glow: 0.04,
    p: { swirl: curl, wobble: 0.55 + 0.55 * curl, gloss: 1, phase: (u: number): number => (calm ? 0 : TAU * u) },
    close: vanish,
  });

  // ---- 2. Curved furrows: a shadowed trough with two raised glossy lips behind the blade. They linger
  //         along the lap and close smoothly to a point as the old end heals.
  const span = furrowLength * TAU;
  const taper = (s: number): number => {
    const close = ease.smooth(clamp01(s / 0.3));
    const round = s > 0.965 ? Math.sqrt(Math.max(0, (1 - s) / 0.035)) : 1;
    return close * round;
  };
  const furrowPath = (z: number, shift: number) => (s: number, u: number): Vec3 => {
    const phi = stirAngle(u) - span * (1 - s);
    const [x, y] = groundAt(phi, shift);
    return [x, y, z];
  };
  const fw = furrowWidth * k;
  fx.ribbon({
    name: 'furrows', space: 'ground', segments: 48, close: vanish,
    path: furrowPath(0.012, 0), width: fw * 2.2, taper,
    color: ['secondary', 'secondary', 'primary', 'primary'], alpha: 1, glow: 0.02,
  });
  fx.ribbon({
    name: 'furrows', space: 'ground', segments: 48, close: vanish,
    path: furrowPath(0.05, fw * 0.6), width: fw * 0.95, taper,
    color: ['secondary', 'primary', 'primary', 'accent'], alpha: 1, glow: 0.18,
  });
  fx.ribbon({
    name: 'furrows', space: 'ground', segments: 48, close: vanish,
    path: furrowPath(0.075, fw * 0.66), width: fw * 0.3, taper,
    color: ['primary', 'accent', 'accent', 'core'], alpha: 1, glow: 0.5,
  });

  // ---- 3. The stirring paddle: a flat blade standing in the jam and a turned handle leaning inward.
  const zBase = (u: number): number => 0.03 + (calm ? 0 : 0.024 * Math.sin(TAU * u + 0.8));
  const bladePos = (u: number): Vec3 => {
    const [x, y] = groundAt(stirAngle(u), 0);
    return [x, y, zBase(u)];
  };
  const shaftPos = (u: number): Vec3 => {
    const [x, y] = groundAt(stirAngle(u), 0.05 * sc);
    return [x, y, zBase(u) + 0.56 * sc];
  };
  fx.mesh({
    name: 'paddle', geometry: { kind: 'extrude', outline: bladeOutline(), depth: 0.05, bevel: 0.012 },
    count: 1, variation: 0, size: sc, pos: bladePos, rot: (u: number): number => stirAngle(u) - 0.1, tilt: 0.08,
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.08,
    close: shrink, fallback: 'none',
  });
  fx.mesh({
    name: 'paddle', geometry: SHAFT,
    count: 1, variation: 0, size: sc, pos: shaftPos, rot: stirAngle, tilt: -0.1,
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.06,
    close: shrink, fallback: 'none',
  });

  // ---- 4. Heavy jam blobs flicked up behind the blade, arcing through the air and dropping back in.
  if (calm) {
    fx.sound('splash', { volume: 0.1, pitch: 1.1 });
  } else {
    const rate = flicks * fx.intensity / DURATION;
    fx.sim<Splash>({
      name: 'drops', space: 'ground',
      init: () => ({ blobs: [], carry: 0 }),
      step(state, dt, t, rng, io) {
        const list = state.blobs;
        for (let i = list.length - 1; i >= 0; i -= 1) {
          const q = list[i]!;
          q.age += dt;
          if (q.landed > 0) {
            q.landed += dt;
            if (q.landed > 0.22) list.splice(i, 1);
          } else if (q.age >= q.life) {
            list.splice(i, 1);
          } else {
            const drag = Math.exp(-1.7 * dt);
            q.vx = q.vx * drag + io.wind * dt;
            q.vy = q.vy * drag;
            q.vz -= GRAV * io.gravity * dt;
            q.x += q.vx * dt;
            q.y += q.vy * dt;
            q.z += q.vz * dt;
            const floorY = io.floor ? Math.max(0.02, io.floor.y) : 0.02;
            if (q.z <= floorY && q.vz < 0) {
              q.z = floorY;
              q.vx = 0;
              q.vy = 0;
              q.vz = 0;
              q.landed = 0.001;
            }
          }
        }
        if (io.stopped) return;
        state.carry += rate * io.density * dt;
        while (state.carry >= 1) {
          state.carry -= 1;
          const phase = (((t / DURATION) % 1) + 1) % 1;
          const phi = a0 + TAU * phase;
          const cx = Math.cos(phi);
          const sy = Math.sin(phi);
          const tx = -sy;
          const ty = cx;
          const r1 = rng.next(), r2 = rng.next(), r3 = rng.next(), r4 = rng.next();
          const rad = orbitR(phi) + (r1 - 0.5) * 0.4 * sc;
          const back = r2 * 0.16 * sc;
          const outV = (0.35 + r3 * 1.05) * (0.7 + 0.6 * lift) * k;
          const tanV = (0.25 + r4 * 0.75) * k;
          const peak = lift * (0.35 + 0.9 * r4);
          list.push({
            x: rad * cx - back * tx,
            y: rad * sy - back * ty,
            z: 0.06 + 0.16 * r1 + (r4 - 0.5) * 0.08 * sc,
            vx: cx * outV + tx * tanV,
            vy: sy * outV + ty * tanV,
            vz: Math.sqrt(2 * GRAV * Math.max(0.04, peak)),
            age: 0,
            life: 0.62 + 0.32 * r2,
            size: (0.078 + 0.06 * r3) * k,
            rot: r1 * TAU,
            spin: (r2 - 0.5) * 2.4,
            landed: 0,
          });
        }
      },
      draw(state, pen, _t, _io) {
        for (const q of state.blobs) {
          const age = Math.min(1, q.age / q.life);
          const grow = q.landed > 0
            ? Math.max(0, 1 - q.landed / 0.22)
            : Math.min(1, 0.35 + q.age / 0.06);
          const size = q.size * grow * (1 - 0.22 * age);
          if (size > 0.004) {
            const color = q.landed > 0 ? 'secondary' : q.age < 0.16 ? 'core' : q.age < 0.42 ? 'primary' : 'secondary';
            pen.mark({
              x: q.x, y: q.y, z: q.z, size, sprite: 'mote', color,
              alpha: flat ? 1 : 0.95, rot: q.rot + q.spin * q.age, glow: 0.45,
            });
          }
        }
      },
    });
    for (let i = 0; i < 4; i += 1) {
      fx.sound('splash', { at: ((i + 0.5) / 4) * DURATION, volume: 0.13, pitch: 1.02 + i * 0.04 });
    }
  }
}

export default defineEffect({
  id: 'trail.jam-paddle-furrows',
  title: 'Jam paddle furrows',
  category: 'trail',
  use: 'Place on a pot or patch of thick jam where a stirring paddle should circle endlessly, dragging lingering curved furrows that slowly close behind it.',
  find: {
    en: ['looping paddle trails in jam', 'stirring paddle in thick jam', 'jam furrow swirl', 'thick jam stir wake', 'paddle swirl trails'],
    zh: ['果酱搅拌桨拖尾', '果酱里的桨轨', '搅拌果酱漩涡', '厚果酱搅拌纹'],
  },
  events: ['objective'],
  timing: 'loop', duration: DURATION, release: RELEASE,
  extent: 2.1, extentMax: 2.9,
  kind: 'trail', objects: ['paddle', 'jam'],
  params: {
    poolSize: { default: 1.62, min: 1.15, max: 1.95, about: 'Half-size of the jam pool on the ground.' },
    reach: { default: 0.82, min: 0.55, max: 1.1, about: 'Radius of the paddle\'s circling path.' },
    furrowLength: { default: 0.62, min: 0.32, max: 0.9, about: 'Fraction of a lap each furrow trails behind the paddle before it closes.' },
    furrowWidth: { default: 0.22, min: 0.13, max: 0.32, about: 'Width of the furrow trough and its raised lips.' },
    curl: { default: 0.5, min: 0.15, max: 1, about: 'How wavy the stirring path and the pool swirl are.' },
    paddleSize: { default: 1, min: 0.78, max: 1.28, about: 'Size of the stirring paddle.' },
    flicks: { default: 18, min: 6, max: 34, about: 'Jam blobs flicked up per lap.' },
    lift: { default: 0.55, min: 0.28, max: 0.9, about: 'How high the flicked jam blobs arc above the pool.' },
  },
  variants: {
    thick: {
      about: 'A slow, heavy pot of deep red jam with broad furrows that close slowly and hardly any flicks.',
      colors: ['#c0271f', '#5a0d16', '#ff7a59', '#ffe1c8'],
      speed: 0.75,
      params: { furrowLength: 0.82, furrowWidth: 0.27, flicks: 6, curl: 0.35, lift: 0.32 },
    },
    whirl: {
      about: 'A quick golden-orange stir with slim winding furrows and many flying blobs.',
      colors: ['#ffb300', '#8f4a00', '#ffe066', '#fff9d6'],
      speed: 1.35,
      params: { furrowLength: 0.42, furrowWidth: 0.13, flicks: 28, lift: 0.8, curl: 0.9 },
    },
    berry: {
      about: 'A purple berry jam with a smaller pot, long lingering grooves and a lively scatter of blobs.',
      colors: ['#7b2d8e', '#38104a', '#d98bff', '#fbe6ff'],
      params: { poolSize: 1.45, furrowLength: 0.7, flicks: 18, paddleSize: 0.9 },
    },
    mini: {
      about: 'A small green apple pot for a compact bowl with a short paddle and few blobs.',
      colors: ['#4caf50', '#1b5e20', '#a5d6a7', '#f1f8e9'],
      params: { poolSize: 1.2, reach: 0.6, paddleSize: 0.82, furrowWidth: 0.14, flicks: 8, curl: 0.4 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
