import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, RngLike, Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { drapedShawl, shawlFlame } from '../../shapes/draped-shawl.ts';

type Params = 'count' | 'arc' | 'spread' | 'emberLife' | 'emberSize' | 'shawlWidth' | 'drape' | 'folds' | 'fireGlow';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  g: number;
  size: number;
  slip: number;
  side: number;
  fabricLife: number;
  phase: number;
  flight: number;
  landX: number;
  landY: number;
  onFabric: number;
  dead: boolean;
}

interface SparkState {
  sparks: Spark[];
  acc: number;
}

/** Three seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel), so the loop never stutters. */
const PERIOD = 3;
const RELEASE = 1.4;
const GRAV = 5.6;
const LAUNCH_ANGLE = 1.22;
const SOURCE: readonly [number, number] = [-1.55, -0.86];
const SHAWL_POS: readonly [number, number] = [0.14, -0.26];
const HALF_W = 1.5;
const HALF_H = 1.04;
const FLIGHT_MAX = 3.4;
const BOUND = { xMin: -1.85, xMax: 1.8, yMin: -1.5, yMax: 1.85 };
// Built in space: the shawl hangs upright in the scene plane, the campfire burns in front of it toward the viewer
// with its coal bed lying flat at its own depth and the flame tongues standing upright a little nearer and further
// back. Flat hosts ignore z and facing, so the 2D view keeps the exact same projection.
const SHAWL_Z = 0;
const FIRE_Z = 0.64;
// The shawl turns its face a touch toward the fire on its left and leans back slightly, so the drape stands in space.
const SHAWL_FACING: readonly [number, number, number] = [-0.1, 0.025, 1];

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, arc, spread, emberLife, emberSize, shawlWidth, drape, folds, fireGlow } = fx.p;
  const soft = fx.look.edge > 0.2;
  const halfW = HALF_W * shawlWidth;
  const halfH = HALF_H * drape;
  const shawlX = SHAWL_POS[0];
  const shawlY = SHAWL_POS[1];
  const settleDur = 0.30 * emberLife;

  // Where a descending spark meets the front of the draped shawl (uv.y around 0.16, sloping up at the shoulders).
  const surfaceAt = (x: number): number => {
    const u = (x - shawlX) / halfW;
    return shawlY + (0.1 - 0.08 * u * u) * halfH;
  };
  const canLandAt = (x: number): boolean => Math.abs((x - shawlX) / halfW) <= 0.88;

  // ---- 1. The shawl: a draped cloth with shoulder peaks, folds, a stitched hem band and fringe.
  const swayPhase = fx.rand.next() * TAU;
  fx.shape(drapedShawl, {
    name: 'shawl',
    pos: [shawlX, shawlY, SHAWL_Z],
    facing: SHAWL_FACING,
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: { folds, fringe: 15, sway: (u: number) => Math.sin(TAU * 2 * u + swayPhase) },
    close: { size: keys([0, 1], [0.25, 1], [0.6, 0]) },
  });

  // ---- 2. The campfire at the lower-left corner: warm halo, glowing coals, two flame tongues and a light.
  const fireX = SOURCE[0];
  const fireY = SOURCE[1];
  const haloPhase = fx.rand.next();
  if (soft) {
    fx.shape(glow, {
      name: 'campfire',
      pos: [fireX + 0.02, -0.82, FIRE_Z - 0.02],
      size: [0.47 * fireGlow, 0.44 * fireGlow],
      color: 'bad',
      color2: 'gold',
      glow: 1,
      alpha: (u: number) => 0.48 + 0.1 * Math.sin(TAU * 3 * u + haloPhase * TAU),
      p: { radius: 1, power: 2.2 },
      close: { size: keys([0, 1], [0.25, 1], [0.6, 0]), alpha: keys([0, 1], [0.4, 1], [0.78, 0]) },
    });
  }
  const coalCount = 4;
  for (let i = 0; i < coalCount; i += 1) {
    const along = coalCount > 1 ? i / (coalCount - 1) - 0.5 : 0;
    const cx = fireX + along * 0.45 * fireGlow + fx.rand.range(-0.025, 0.025);
    const cy = -1.0 + fx.rand.range(-0.028, 0.028) - 0.045 * Math.abs(along);
    const cw = fx.rand.range(0.17, 0.23) * fireGlow;
    const ch = fx.rand.range(0.085, 0.115) * fireGlow;
    // The coals lie flat on the fire bed in front of the cloth, staggered across its depth.
    const coalZ = FIRE_Z + Math.sin((i + 0.5) * 2.1) * 0.15 * fireGlow;
    fx.shape(disc, {
      name: 'campfire',
      pos: [cx, cy, coalZ],
      facing: 'floor',
      rot: along * 0.55,
      size: [cw, ch],
      color: 'bad',
      color2: 'gold',
      glow: 0.55,
      p: { radius: 0.58, hole: -0.45, bloom: 0 },
      close: { size: keys([0, 1], [0.25, 1], [0.6, 0]) },
    });
  }
  const flamePhase = fx.rand.next() * TAU;
  const flameSway = calm ? 0.3 : 1;
  fx.shape(shawlFlame, {
    name: 'campfire',
    pos: [fireX + 0.03, -0.62, FIRE_Z + 0.05],
    facing: 'upright',
    size: [0.22 * fireGlow, 0.34 * fireGlow],
    rot: 0.08,
    color: 'bad',
    color2: 'gold',
    color3: 'core',
    glow: 0.7,
    p: { width: 0.42, lean: 0.14, sway: flameSway, phase: flamePhase },
    close: { size: keys([0, 1], [0.25, 1], [0.6, 0]) },
  });
  fx.shape(shawlFlame, {
    name: 'campfire',
    pos: [fireX - 0.08, -0.67, FIRE_Z - 0.04],
    facing: 'upright',
    size: [0.16 * fireGlow, 0.26 * fireGlow],
    rot: -0.13,
    color: 'bad',
    color2: 'gold',
    color3: 'core',
    glow: 0.7,
    p: { width: 0.36, lean: -0.1, sway: flameSway * 0.85, phase: flamePhase + 1.9 },
    close: { size: keys([0, 1], [0.25, 1], [0.6, 0]) },
  });
  fx.light({
    name: 'campfire',
    pos: [fireX + 0.02, -0.7],
    color: 'gold',
    intensity: (u: number) => (0.52 + 0.1 * Math.sin(TAU * 3 * u + haloPhase * TAU)) * fireGlow,
    radius: 3.4 * fireGlow,
    close: { alpha: keys([0, 1], [0.3, 1], [0.62, 0]) },
  });

  // ---- 3. Sparks: flung up from the coals in an arc, settling onto the shawl, glowing hot, then cooling to
  //         small dark specks that shrink away.
  const spawn = (state: SparkState, rng: RngLike): void => {
    const speed = 3.7 * arc * (calm ? 0.84 : 1) * rng.range(0.86, 1.08);
    const angle = LAUNCH_ANGLE + (rng.next() * 2 - 1) * 0.2 * spread;
    const x = SOURCE[0] + (rng.next() * 2 - 1) * 0.09;
    const y = SOURCE[1] + (rng.next() * 2 - 1) * 0.05;
    state.sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      g: GRAV * rng.range(0.88, 1.12),
      size: emberSize * (0.076 + 0.05 * rng.next()),
      slip: 0.08 + 0.32 * rng.next(),
      side: (rng.next() - 0.5) * 0.1,
      fabricLife: (0.95 + 0.55 * rng.next()) * emberLife,
      phase: rng.next() * TAU,
      flight: -1,
      landX: x,
      landY: y,
      onFabric: 0,
      dead: false,
    });
  };

  fx.sim<SparkState>({
    name: 'sparks',
    init(rng) {
      return { sparks: [], acc: rng.next() };
    },
    step(state, dt, _t, rng, io) {
      const rate = (count * io.intensity * (calm ? 0.9 : 1)) / PERIOD;
      if (!io.stopped) {
        state.acc += dt * rate;
        let guard = 0;
        while (state.acc >= 1 && guard < 4) {
          state.acc -= 1;
          guard += 1;
          spawn(state, rng);
        }
        if (state.acc > 3) state.acc = 0;
      }
      for (const s of state.sparks) {
        if (!s.dead) {
          if (s.flight < 0) {
            s.age += dt;
            s.vy -= s.g * io.gravity * dt;
            s.vx += (io.wind + Math.sin(s.age * 7.5 + s.phase) * 0.8 * (calm ? 0.25 : 1)) * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            if (s.vy < 0 && s.y <= surfaceAt(s.x) && canLandAt(s.x)) {
              s.flight = s.age;
              s.landX = s.x;
              s.landY = surfaceAt(s.x);
              s.y = s.landY;
              s.vx = 0;
              s.vy = 0;
            } else {
              const floor = io.floor;
              if (floor && s.y < floor.y && s.vy < 0) {
                s.y = floor.y;
                s.vy = -s.vy * floor.bounce;
                s.vx *= 1 - floor.friction;
                if (s.vy < 0.35) s.vy = 0;
              }
              if (
                s.age > FLIGHT_MAX ||
                s.x < BOUND.xMin ||
                s.x > BOUND.xMax ||
                s.y < BOUND.yMin ||
                s.y > BOUND.yMax
              ) {
                s.dead = true;
              }
            }
          } else {
            s.onFabric += dt;
            s.age += dt;
            if (s.onFabric >= s.fabricLife) s.dead = true;
          }
        }
      }
      let kept = 0;
      for (let i = 0; i < state.sparks.length; i += 1) {
        const s = state.sparks[i];
        if (s && !s.dead) {
          state.sparks[kept] = s;
          kept += 1;
        }
      }
      state.sparks.length = kept;
    },
    draw(state, pen, t, io) {
      const density = clamp01(io.density);
      const total = state.sparks.length;
      const keep = density >= 1 ? total : Math.round(total * density);
      const paint = (s: Spark): void => {
        if (s.flight < 0) {
          const env = Math.min(
            clamp01((BOUND.xMax - s.x) / 0.14),
            clamp01((s.x - BOUND.xMin) / 0.14),
            clamp01((BOUND.yMax - s.y) / 0.14),
            clamp01((s.y - BOUND.yMin) / 0.14),
            clamp01((FLIGHT_MAX - s.age) / 0.35),
          );
          const size = s.size * env * (1 - 0.16 * clamp01(s.age / 1.8));
          if (env > 0.03 && size >= 0.004) {
            const speed = Math.hypot(s.vx, s.vy);
            const rot = Math.atan2(s.vy, s.vx);
            const aspect = 1.7 + Math.min(1.5, speed * 0.3);
            const heat = clamp01(s.age / 1.5);
            const role: Role = heat < 0.34 ? 'core' : heat < 0.74 ? 'gold' : 'bad';
            pen.mark({ x: s.x, y: s.y, size, aspect, rot, sprite: 'spark', color: role, glow: 0.82 });
            if (soft) {
              pen.mark({
                x: s.x,
                y: s.y,
                size: size * 3.1,
                sprite: 'glow',
                color: heat < 0.5 ? 'gold' : 'bad',
                alpha: 0.32 * env,
                glow: 1,
              });
            }
          }
        } else {
          const p = clamp01(s.onFabric / s.fabricLife);
          const eased = 1 - (1 - clamp01(s.onFabric / settleDur)) ** 3;
          const px = s.landX + s.side * halfW * eased;
          const py = s.landY - s.slip * halfH * eased;
          let shrink: number;
          if (p < 0.12) shrink = 1.18 - 0.18 * (p / 0.12);
          else if (p < 0.74) shrink = 1 - 0.16 * ((p - 0.12) / 0.62);
          else if (p < 0.86) shrink = 0.84 - 0.06 * ((p - 0.74) / 0.12);
          else shrink = 0.78 * (1 - (p - 0.86) / 0.14);
          let size = s.size * 1.05 * shrink;
          if (p < 0.6) size *= 1 + 0.07 * Math.sin(t * 17 + s.phase) * (1 - p / 0.6);
          if (size >= 0.004) {
            const role: Role = p < 0.1 ? 'core' : p < 0.3 ? 'gold' : p < 0.5 ? 'bad' : p < 0.72 ? 'secondary' : 'dark';
            const halo = p < 0.3 ? 0.9 : p < 0.52 ? 0.5 : 0.1;
            pen.mark({ x: px, y: py, size, aspect: 1.08, sprite: 'mote', color: role, glow: halo });
            if (soft && p < 0.56) {
              const fade = p < 0.1 ? 0.5 : 0.36 * (1 - (p - 0.1) / 0.46);
              pen.mark({
                x: px,
                y: py,
                size: size * 3,
                sprite: 'glow',
                color: p < 0.3 ? 'gold' : 'bad',
                alpha: Math.max(0, fade),
                glow: 1,
              });
            }
          }
        }
      };
      for (let k = 0; k < keep; k += 1) {
        const idx = keep === total ? k : Math.floor((k * total) / keep);
        const s = state.sparks[idx];
        if (s) paint(s);
      }
    },
  });

  fx.sound('fire', { loop: true, volume: calm ? 0.26 : 0.34, pitch: 0.95 });
}

export default defineEffect({
  id: 'fire.shawl-sparks',
  title: 'Campfire sparks on a shawl',
  category: 'fire',
  use: 'Play over a shawl or draped cloth beside a campfire as sparks arc across, settle on the fabric and cool to dark specks.',
  find: {
    en: ['campfire sparks fading on shawl', 'sparks settling on fabric', 'embers going dark on cloth', 'campfire sparks landing on shawl', 'glowing sparks settling on shawl'],
    zh: ['篝火火星落在披肩上', '火星落在织物上变暗', '篝火余烬沾在披肩', '火星落布熄灭'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 1.95,
  extentMax: 2.2,
  center: [-0.1, -0.05],
  kind: 'motes',
  objects: ['shawl', 'campfire'],
  elemental: true,
  params: {
    count: { default: 20, min: 8, max: 36, about: 'Sparks flung from the fire in each three-second cycle.' },
    arc: { default: 1, min: 0.7, max: 1.35, about: 'Height and length of each spark arc; higher throws them further across the cloth.' },
    spread: { default: 1, min: 0.55, max: 1.45, about: 'How wide a fan of sparks the fire scatters onto the shawl.' },
    emberLife: { default: 1, min: 0.6, max: 1.6, about: 'How long a landed ember glows and darkens on the cloth before it shrinks away.' },
    emberSize: { default: 1, min: 0.7, max: 1.45, about: 'Size of each flying spark and the ember it leaves on the fabric.' },
    shawlWidth: { default: 1, min: 0.78, max: 1.25, about: 'Width of the draped shawl.' },
    drape: { default: 1, min: 0.78, max: 1.28, about: 'How far the shawl hangs and how long its folds and fringe are.' },
    folds: { default: 4, min: 2, max: 7, about: 'Number of creases running down the shawl.' },
    fireGlow: { default: 1, min: 0.65, max: 1.35, about: 'Size and reach of the campfire’s flames, coals and warm halo.' },
  },
  variants: {
    breeze: {
      about: 'A steady night wind sweeps a wide fan of sparks across the cloth.',
      wind: 3.2,
      speed: 1.05,
      params: { count: 26, spread: 1.32, arc: 1.1 },
    },
    banked: {
      about: 'A low banked fire throws fewer, larger sparks that glow long and darken slowly on the cloth.',
      speed: 0.85,
      params: { count: 10, arc: 0.8, emberLife: 1.45, emberSize: 1.32, fireGlow: 1.18 },
    },
    sparksOnly: {
      about: 'Only the sparks and the dark specks they leave, for a scene with its own shawl and fire.',
      parts: { shawl: { off: true }, campfire: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
