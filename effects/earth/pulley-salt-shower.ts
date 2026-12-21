import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { saltCable, saltDrift } from '../../shapes/salt-pulley.ts';

const D = 3.1;
const ROLL_START = 0.06;
const EMIT_START = 0.12;
const SHRINK_START = 2.45;
const SHRINK_END = 2.85;
const CABLE_HALF = 1.95;

type Controls = 'travel' | 'wheel' | 'height' | 'rate' | 'grain' | 'fall' | 'spread' | 'dust' | 'pour';

interface Grain {
  born: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  r: number; spin: number; rot: number; kind: number; seed: number;
  rest: number; landed: number; bounces: number;
}

interface Puff {
  born: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  r: number; rise: number; life: number; seed: number;
}

interface State {
  gi: number;
  pi: number;
  grains: Grain[];
  puffs: Puff[];
}

export default defineEffect({
  id: 'earth.pulley-salt-shower',
  title: 'Salt shower from a moving pulley',
  category: 'earth',
  use: 'Place along an overhead cable when a salt-caked pulley block rolls across and sheds a running shower of white salt grains onto the floor.',
  find: {
    en: ['salt shower from moving pulley', 'salt falling from a rolling pulley', 'salt spilling off a travelling sheave', 'salt grains shed by a moving cable pulley', 'salt sprinkle from a pulley block'],
    zh: ['移动滑轮撒落盐粒', '滑轮漏出盐雨', '盐粒从移动滑轮落下', '滚动滑轮撒盐', '滑轮盐 shower'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: D,
  center: [0, 1.32],
  extent: 2.1,
  extentMax: 2.1,
  kind: 'grains',
  objects: ['pulley', 'cable'],
  params: {
    travel: { default: 0.85, min: 0.45, max: 1.1, about: 'Half the distance the pulley block rolls along the cable.' },
    wheel: { default: 0.46, min: 0.34, max: 0.58, about: 'Radius of the salt-crusted sheave wheel.' },
    height: { default: 1.72, min: 1.35, max: 2, about: 'Height of the wheel axle above the floor.' },
    rate: { default: 120, min: 45, max: 200, about: 'Salt grains poured per second while the block rolls.' },
    grain: { default: 0.052, min: 0.034, max: 0.074, about: 'Half-width of a coarse salt crystal.' },
    fall: { default: 8.6, min: 5.5, max: 11.5, about: 'Downward acceleration of the falling grains.' },
    spread: { default: 1, min: 0.55, max: 1.5, about: 'Sideways and depth fan of the falling shower.' },
    dust: { default: 0.8, min: 0.25, max: 1.2, about: 'Size and amount of the salt dust puffs and floor drift.' },
    pour: { default: 1.8, min: 1.1, max: 2, about: 'Seconds the pulley rolls along the cable pouring salt.' },
  },
  variants: {
    rockSalt: {
      about: 'A coarse pink rock salt tumbles from a large slow wheel in a wide low dump.',
      colors: ['#e89a80', '#7a4146', '#ffd0b6', '#fff6ee'],
      params: { wheel: 0.54, travel: 0.68, rate: 72, grain: 0.07, fall: 10.2, spread: 1.25, dust: 0.45, pour: 1.45 },
    },
    sift: {
      about: 'A fine pale blue sift drifts from a small high wheel in a slow narrow veil with more dust.',
      colors: ['#a9c7e6', '#3c4d85', '#dff0ff', '#f7fbff'],
      params: { rate: 190, grain: 0.036, fall: 5.8, spread: 0.6, dust: 1.15, pour: 2, travel: 0.6, wheel: 0.4, height: 1.85 },
    },
    dump: {
      about: 'A quick heavy dump throws a few big crystals off a large block in a short wide burst.',
      params: { rate: 52, grain: 0.073, fall: 11.2, spread: 1.5, dust: 0.9, pour: 1.15, travel: 0.92, wheel: 0.56, height: 1.95 },
    },
  },
  build(fx) {
    const { travel, wheel, height, rate, grain, fall, spread, dust, pour } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const R = wheel * k;
    const H = height;
    const rollEnd = ROLL_START + pour;
    const move = (t: number): number => ease.smooth(clamp01((t - ROLL_START) / pour));
    const xAt = (t: number): number => -travel + 2 * travel * move(t);
    fx.motion(age => [xAt(age), 0]);

    const show = (u: number): number => 1 - ease.smooth(clamp01((u * D - SHRINK_START) / (SHRINK_END - SHRINK_START)));
    const grow = (u: number): number => ease.out(clamp01((u * D - (EMIT_START + 0.3)) / 0.55));
    const cableY = H + R + 0.032;

    // The floor drift sits under the landing line, a little behind the block; the cable stands still in the
    // world, so its local position cancels the travel the whole effect makes.
    const driftW = 0.34 + 0.3 * dust;
    const lag = 0.38;
    fx.shape(saltDrift, {
      name: 'drift', space: 'ground', dur: D,
      pos: u => [xAt(u * D - lag) - xAt(u * D), 0],
      size: [u => driftW * grow(u) * show(u), u => driftW * 0.44 * grow(u) * show(u)],
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.02,
      p: { grain: 0.5 + 0.35 * dust, spread: 1.45 },
    });
    fx.shape(saltCable, {
      name: 'cable', dur: D,
      pos: u => [-xAt(u * D), cableY],
      size: [u => CABLE_HALF * show(u), u => 0.16 * show(u)],
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0.08,
      p: { crust: 0.85 },
    });

    // Sheave wheel, rim, axle, hanger and trolley clamp: a solid block that rides the cable.
    fx.mesh({
      name: 'pulley', geometry: 'dome', dur: D, pos: [0, 0, H],
      rot: Math.PI / 2, tilt: -Math.PI / 2, variation: 0,
      size: u => R * 0.42 * show(u),
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.06,
      fallback: { shape: disc, spec: { dur: D, pos: [0, H], size: u => R * 0.42 * show(u), color: 'primary', color2: 'secondary', color3: 'core', glow: 0.05 } },
    });
    fx.mesh({
      name: 'pulley', geometry: 'ring3', dur: D, pos: [0, 0, H],
      rot: Math.PI / 2, tilt: -Math.PI / 2, variation: 0,
      size: u => R * 0.62 * show(u),
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.45, emissive: 0.05,
      fallback: { shape: ring, spec: { dur: D, pos: [0, H], size: u => R * 0.62 * show(u), color: 'secondary', color2: 'core', color3: 'primary', p: { radius: 0.9, width: 0.2 }, glow: 0.04 } },
    });
    fx.mesh({
      name: 'pulley', geometry: 'ring3', dur: D, pos: [0, 0, H],
      rot: Math.PI / 2, tilt: -Math.PI / 2, variation: 0,
      size: u => R * 1.02 * show(u),
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.35, emissive: 0.12,
      fallback: { shape: ring, spec: { dur: D, pos: [0, H], size: u => R * 1.02 * show(u), color: 'accent', color2: 'core', color3: 'secondary', p: { radius: 0.84, width: 0.2 }, glow: 0.06 } },
    });
    const hubLen = 0.95 * R;
    fx.mesh({
      name: 'pulley', geometry: 'column', dur: D, pos: [0, -hubLen * 0.45, H],
      rot: Math.PI / 2, tilt: Math.PI / 2, variation: 0,
      size: u => hubLen * show(u),
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.4, emissive: 0.08, fallback: 'none',
    });
    const stemLen = 0.5 * R + 0.032;
    fx.mesh({
      name: 'pulley', geometry: 'column', dur: D, pos: [0, 0, H + 0.5 * R],
      size: u => stemLen * show(u), variation: 0,
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.45, emissive: 0.06, fallback: 'none',
    });
    const clampLen = 0.72 * R + 0.08;
    fx.mesh({
      name: 'pulley', geometry: 'column', dur: D, pos: [-clampLen * 0.5, 0, cableY],
      rot: 0, tilt: Math.PI / 2, variation: 0,
      size: u => clampLen * show(u),
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.05, fallback: 'none',
    });

    // Salt poured from the lower rim as the block rolls: coarse crystals, fine grains and glints.
    const emitEnd = rollEnd;
    const span = Math.max(0.2, emitEnd - EMIT_START);
    const nGrain = Math.max(1, Math.round(rate * span * fx.intensity));
    const grains: Grain[] = [];
    for (let i = 0; i < nGrain; i++) {
      const born = EMIT_START + ((i + fx.rand.next() * 0.85) / nGrain) * span;
      const xc = xAt(born);
      const a = Math.PI * (1.18 + fx.rand.next() * 0.64);
      const rr = R * fx.rand.range(0.45, 0.9);
      const pick = fx.rand.next();
      const kind = pick < 0.42 ? 1 : pick < 0.93 ? 0 : 2;
      const sizeMul = kind === 1 ? fx.rand.range(0.95, 1.5) : kind === 2 ? fx.rand.range(0.66, 0.96) : fx.rand.range(0.52, 0.88);
      grains.push({
        born,
        x: xc + Math.cos(a) * rr,
        y: H + Math.sin(a) * rr,
        z: fx.rand.range(-0.34, 0.36) * R,
        vx: fx.rand.range(-0.45, 0.14) * spread,
        vy: fx.rand.range(-0.95, -0.15),
        vz: fx.rand.range(-0.45, 0.45) * spread,
        r: grain * k * sizeMul,
        spin: fx.rand.range(-7, 7),
        rot: fx.rand.range(0, TAU),
        kind, seed: fx.rand.next(),
        rest: fx.rand.range(0.16, 0.34),
        landed: -1, bounces: 0,
      });
    }

    // Low salt dust puffs lift where the grains strike the floor behind the block.
    const nPuff = Math.max(1, Math.round(9 * dust * span * fx.intensity));
    const puffStart = EMIT_START + 0.42;
    const puffSpan = Math.max(0.25, rollEnd + 0.32 - puffStart);
    const puffs: Puff[] = [];
    for (let i = 0; i < nPuff; i++) {
      const born = puffStart + ((i + fx.rand.next() * 0.9) / nPuff) * puffSpan;
      puffs.push({
        born,
        x: xAt(Math.min(born - 0.4, rollEnd)) + R * fx.rand.range(-0.42, 0.36),
        y: 0.03,
        z: fx.rand.range(-0.32, 0.32),
        vx: fx.rand.range(-0.22, 0.14),
        vy: 0,
        vz: fx.rand.range(-0.2, 0.2),
        r: (0.12 + 0.12 * dust) * k,
        rise: fx.rand.range(0.1, 0.3),
        life: fx.rand.range(0.5, 0.86),
        seed: fx.rand.next(),
      });
    }

    fx.sim<State>({
      name: 'shower',
      init: (): State => ({ gi: 0, pi: 0, grains: [], puffs: [] }),
      step(state, dt, t, rng, io) {
        while (state.gi < grains.length && grains[state.gi]!.born <= t) {
          const g0 = grains[state.gi++]!;
          const take = rng.next() < io.density;
          if (!io.stopped && take) state.grains.push({ ...g0 });
        }
        while (state.pi < puffs.length && puffs[state.pi]!.born <= t) {
          const p0 = puffs[state.pi++]!;
          const take = rng.next() < io.density;
          if (!io.stopped && take) state.puffs.push({ ...p0 });
        }
        const floorY = io.floor ? io.floor.y : 0;
        const g = fall * io.gravity;
        const drag = Math.exp(-1.15 * dt);
        const vdrag = Math.exp(-0.12 * dt);
        for (const p of state.grains) {
          if (p.landed < 0) {
            p.vx = (p.vx + io.wind * dt) * drag;
            p.vz *= drag;
            p.vy = (p.vy - g * dt) * vdrag;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            if (p.y <= floorY && p.vy < 0) {
              if (p.kind === 1 && p.bounces === 0 && -p.vy > 1.3) {
                p.bounces = 1;
                p.y = floorY;
                p.vy = -p.vy * 0.26;
                p.vx *= 0.55;
                p.vz *= 0.55;
              } else {
                p.y = floorY;
                p.landed = t;
                p.vx = 0;
                p.vy = 0;
                p.vz = 0;
              }
            }
          }
        }
        const pd = Math.exp(-1.8 * dt);
        for (const q of state.puffs) {
          q.vx = (q.vx + io.wind * 0.6 * dt) * pd;
          q.vz *= pd;
          q.vy += (q.rise * io.gravity - 1.9 * q.vy) * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          q.z += q.vz * dt;
          if (q.y < floorY + 0.01) q.y = floorY + 0.01;
        }
        state.grains = state.grains.filter(p => !(p.landed >= 0 && t - p.landed > p.rest + 0.24));
        state.puffs = state.puffs.filter(q => t - q.born < q.life);
      },
      draw(state, pen, t) {
        const endT = D - 0.04;
        const endEnv = clamp01((endT - t) / 0.26);
        if (endEnv <= 0) return;
        const shift = -xAt(t);
        for (const q of state.puffs) {
          const f = (t - q.born) / q.life;
          if (f > 0 && f < 1) {
            const env = Math.sin(Math.PI * f) ** 0.6;
            const size = q.r * (0.55 + 0.95 * f) * env * endEnv;
            if (size > 0.002) {
              const tint: Role = q.seed < 0.5 ? 'core' : q.seed < 0.82 ? 'primary' : 'accent';
              pen.mark({ x: q.x + shift, y: q.y + q.r * 0.25 + 0.08 * f, z: q.z, size, sprite: 'puff', color: tint, rot: q.seed * 2.4, glow: 0.14 });
            }
          }
        }
        for (const p of state.grains) {
          const age = t - p.born;
          if (age >= 0) {
            let size = p.r;
            let y = p.y;
            if (p.landed >= 0) {
              const since = t - p.landed;
              if (since > p.rest) size *= clamp01(1 - (since - p.rest) / 0.22);
              y = p.y + p.r * 0.3;
            } else {
              size *= clamp01(age / 0.04);
            }
            size *= endEnv;
            if (size > 0.0015) {
              const x = p.x + shift;
              if (p.kind === 2) {
                const tw = 0.78 + 0.28 * Math.sin(age * 30 + p.seed * 9);
                pen.mark({ x, y, z: p.z, size: size * tw, sprite: 'flare', color: 'core', rot: p.rot + age * p.spin, aspect: 1.2, glow: 0.72 });
              } else if (p.kind === 1) {
                const tint: Role = p.landed >= 0 ? (p.seed < 0.55 ? 'core' : p.seed < 0.82 ? 'primary' : 'accent') : p.seed < 0.72 ? 'core' : p.seed < 0.9 ? 'primary' : 'accent';
                pen.mark({ x, y, z: p.z, size, sprite: 'shard', color: tint, rot: p.rot + age * p.spin, aspect: 1.25, glow: p.landed >= 0 ? 0.06 : 0.3 });
              } else {
                const tint: Role = p.landed >= 0 ? (p.seed < 0.55 ? 'core' : p.seed < 0.82 ? 'primary' : 'accent') : p.seed < 0.58 ? 'core' : p.seed < 0.85 ? 'primary' : 'accent';
                if (p.landed < 0 && p.seed < 0.32) {
                  const ang = Math.atan2(p.vy, p.vx);
                  pen.mark({ x, y, z: p.z, size: size * 0.85, sprite: 'spark', color: tint, rot: ang, aspect: 1.7, glow: 0.2 });
                } else {
                  pen.mark({ x, y, z: p.z, size: size * 0.92, sprite: 'mote', color: tint, rot: 0, glow: p.landed >= 0 ? 0.05 : 0.16 });
                }
              }
            }
          }
        }
      },
    });

    fx.sound('whoosh', { at: ROLL_START, pitch: 0.82, volume: 0.28 });
    fx.sound('hiss', { at: EMIT_START + 0.05, pitch: 1.22, volume: 0.3 });
  },
});
