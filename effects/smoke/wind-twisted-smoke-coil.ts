import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role, SimIo, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Params = 'height' | 'twist' | 'radius' | 'lean' | 'puffs' | 'size' | 'wisps' | 'gust';

/** Seamless loop period in seconds: a whole number of drawings at 15 and 12 fps. */
const PERIOD = 3;
/** Life of one puff in the coil, seconds. It divides PERIOD, so a recycled puff lands on the same phase. */
const LIFE = 1.5;
/** Drag of the wind drift along x, 1/s. */
const WIND_DRAG = 1.15;
const UP = Math.PI / 2;

/** One smoke puff riding the coil: its age on the helical track and a few fixed random choices. */
interface Puff {
  age: number;
  phase: number;
  r0: number;
  r1: number;
  r2: number;
  r3: number;
  wob: number;
  spin: number;
}

/** Shared builder for the full build and the calm reduced-motion build. */
function coil(fx: Fx<Params>, calm: boolean): void {
  const { height, twist, radius, lean, puffs, size, wisps, gust } = fx.p as Record<Params, number>;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(Math.max(0.2, fx.intensity));
  // Flat themes enlarge marks by the theme's chunk; trim that back so the puffs keep the coil's silhouette.
  const puffK = k / Math.pow(Math.max(1, fx.look.chunk), 1.05);
  const H = height;
  const R = radius * (calm ? 0.86 : 1);
  const leanX = 0.95 * lean * (calm ? 0.8 : 1);
  const turns = twist * (calm ? 0.72 : 1);
  const sizeBase = size * puffK;
  const rate = puffs * (calm ? 0.85 : 1) * Math.max(0.35, fx.intensity);
  const seedPhase = fx.rand.range(0, TAU);
  const gustPhase = fx.rand.range(0, TAU);

  // The coil axis: it bends downwind as it climbs (x) and sways gently in depth (z).
  const axisX = (v: number): number => leanX * Math.pow(v, 1.65);
  const axisZ = (v: number): number => (calm ? 0 : 0.09 * lean * Math.sin(TAU * 0.55 * v + seedPhase));
  // The helix opens out as the wind catches the smoke: tight low, wide on top.
  const coilRad = (v: number): number => R * (0.26 + 0.74 * v);
  // Displacement along x of a constant acceleration (the game's wind) with drag.
  const travel = (age: number): number => (age - (1 - Math.exp(-WIND_DRAG * age)) / WIND_DRAG) / WIND_DRAG;

  // Whether the game recoloured the smoke: plain smoke cools from soot to a pale crown, a recoloured one shows
  // every role of the game's colour list.
  const tinted = fx.recoloured('coil');
  const thinRole: Role = tinted ? 'accent' : flat ? 'dark' : 'secondary';
  const wispTinted = fx.recoloured('wisps');
  const streakTinted = fx.recoloured('streak');
  const sootTinted = fx.recoloured('soot');

  // ---- 1. coil: the wind-twisted smoke spiral itself, real puffs on a 3D helix that climbs from the ground

  fx.sim<Puff[]>({
    name: 'coil',
    init(rng: RngLike): Puff[] {
      const n = Math.max(8, Math.round(rate * LIFE));
      const list: Puff[] = [];
      for (let i = 0; i < n; i += 1) {
        const jitter = (rng.next() - 0.5) * (0.45 / n);
        const age = ((((i + 0.5) / n + jitter) % 1 + 1) % 1) * LIFE;
        list.push({
          age,
          phase: rng.next() * TAU,
          r0: rng.next(), r1: rng.next(), r2: rng.next(), r3: rng.next(),
          wob: rng.next() * TAU,
          spin: (rng.next() - 0.5) * 1.6,
        });
      }
      return list;
    },
    step(state: Puff[], dt: number): void {
      for (const p of state) {
        p.age += dt;
        if (p.age >= LIFE) p.age -= LIFE;
      }
    },
    draw(state: Puff[], pen: Pen, t: number, io: SimIo): void {
      const g = Math.max(0, io.gravity);
      const wind = io.wind;
      // The gusts breathe once per period; they make the coil swell and tighten as the wind comes and goes.
      const gustK = 1 + 0.17 * gust * Math.sin((TAU * t) / PERIOD + gustPhase);
      const gustTurns = turns * gustK;
      const baseY = io.floor ? Math.max(0.02, io.floor.y + 0.02) : 0.02;
      let acc = 0;
      for (const p of state) {
        acc += io.density;
        if (acc >= 1) {
          acc -= 1;
          const u = p.age / LIFE;
          const v = Math.min(1, g * Math.pow(u, 0.86));
          const a = p.phase + TAU * gustTurns * v;
          const rad = coilRad(v) * (0.82 + 0.36 * p.r1);
          const x = axisX(v) * (0.92 + 0.16 * p.r0) + rad * Math.cos(a) + wind * travel(p.age);
          const z = axisZ(v) + rad * Math.sin(a);
          let y = baseY + H * v + 0.06 * rad * Math.sin(a * 2 + seedPhase) * v;
          if (io.floor && y < io.floor.y + 0.02) y = io.floor.y + 0.02;
          const b = clamp01(u / 0.3);
          const grow = 0.42 + 0.58 * b * (2 - b);
          const death = soft ? 1 : Math.pow(clamp01((1 - u) / 0.32), 0.85);
          const aIn = soft ? clamp01(u / 0.09) : 1;
          const aOut = soft ? Math.pow(clamp01((1 - u) / 0.42), 1.25) : 1;
          const alpha = (soft ? 0.62 : 1) * aIn * aOut;
          const sz = sizeBase * (0.78 + 0.44 * p.r3) * grow * death;
          if (alpha >= 0.012 && sz >= 0.004) {
            const rot = p.wob + p.spin * (p.age - LIFE * 0.5) * (calm ? 0.3 : 1) * (soft ? 1 : 0.55);
            const role: Role = u < 0.4 ? 'secondary' : u < 0.7 ? 'primary' : thinRole;
            pen.mark({ x, y, z, size: sz, rot, sprite: 'puff', color: role, alpha, glow: soft ? 0.09 : 0 });
            if (soft) {
              // A smaller sunlit lobe carries the volume on soft themes; flat themes keep the single solid mark.
              const inner: Role = u < 0.55 ? 'primary' : tinted ? 'accent' : 'core';
              pen.mark({
                x: x + rad * 0.2 * Math.cos(a - 0.8), y: y + sz * 0.1, z: z + rad * 0.2 * Math.sin(a - 0.8),
                size: sz * 0.54, rot: rot + 0.7, sprite: 'puff', color: inner, alpha: alpha * 0.7, glow: 0.22,
              });
            }
          }
        }
      }
    },
  });

  // ---- 2. wisps: loose smoke torn off the coil, drifting through the air in depth

  fx.field({
    name: 'wisps', sprite: 'puff',
    rate: wisps * (calm ? 0.6 : 1) * (flat ? 0.85 : 1) * Math.max(0.25, fx.intensity),
    life: [1.0, 1.5],
    from3d: { shape: 'box', w: 2 * R * 1.1 + leanX * 0.7, h: H * 0.82, d: 2 * R * 1.15 + 0.3, at: [leanX * 0.5, H * 0.42, 0] },
    dir: UP, spread: 0.85, tilt: 0.3,
    speed: [0.1, 0.45],
    gravity: [0.16, -0.34], drag: 0.85, dragZ: 0.85,
    size: [0.17 * puffK, 0.32 * puffK],
    sizeOver: keys([0, 0.3], [0.28, 0.92], [0.62, 1.06], [1, 0]),
    alpha: soft ? 0.48 : 1,
    alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.85], [1, 0]),
    flow: { strength: 0.45 * gust * (calm ? 0.5 : 1), scale: 0.8, scroll: 0.8, z: 0.16 },
    color: wispTinted ? ['secondary', 'primary', 'accent'] : ['secondary', 'primary', flat ? 'dark' : 'secondary'],
    glow: soft ? 0.1 : 0,
    close: { size: keys([0, 1], [0.6, 0], [1, 0]) },
  });

  // ---- 3. streak: thin wind streaks winding up along the coil, in 3D

  const streakW = 0.1 * gust * (calm ? 0.7 : 1);
  const streaks = [
    { phase: fx.rand.range(0, TAU), spin: calm ? 0.45 : 1.15, radK: 1.16, wK: 1.0, climb: 1.35, span: 0.4, twK: 1.0 },
    { phase: fx.rand.range(0, TAU), spin: calm ? 0.3 : 0.7, radK: 1.42, wK: 0.62, climb: 1.05, span: 0.55, twK: 0.88 },
  ];
  for (const st of streaks) {
    fx.ribbon({
      name: 'streak',
      width: u => streakW * st.wK * Math.pow(Math.abs(Math.sin(Math.PI * u)), 0.7),
      head: u => clamp01(u * st.climb),
      tail: u => clamp01(u * st.climb - st.span),
      taper: s => Math.pow(Math.abs(Math.sin(Math.PI * s)), 0.55),
      path: (s, u): Vec3 => {
        const a = st.phase + TAU * turns * st.twK * s + TAU * st.spin * u;
        const rad = coilRad(s) * st.radK;
        return [
          axisX(s) + rad * Math.cos(a),
          0.06 + H * s,
          axisZ(s) + rad * Math.sin(a),
        ];
      },
      color: streakTinted ? ['primary', 'accent'] : ['secondary', 'primary'],
      alpha: soft ? 0.42 : 1,
      glow: soft ? 0.24 : 0,
      segments: 40,
      close: { size: keys([0, 1], [0.55, 0], [1, 0]), alpha: keys([0, 1], [0.6, 0], [1, 0]) },
    });
  }

  // ---- 4. soot: the wind-blown soot and a faint contact ring on the ground where the coil roots

  const sootR = 0.3 + 0.22 * R + 0.1 * leanX;
  const sootRole: Role = sootTinted ? 'secondary' : 'dark';
  fx.shape(disc, {
    name: 'soot', space: 'ground', pos: [0.03, 0, 0.012], size: sootR,
    color: sootRole, color2: sootRole, alpha: soft ? 0.4 : 0.5, glow: 0,
    p: { radius: 0.82, hole: -0.12, bloom: 1 },
    close: { size: keys([0, 1], [0.68, 0], [1, 0]) },
  });
  fx.shape(ring, {
    name: 'soot', space: 'ground', pos: [0.03, 0, 0.02], size: sootR * 1.35,
    color: sootRole, color2: sootTinted ? 'accent' : 'dark', alpha: soft ? 0.45 : 0.55, glow: 0,
    p: { radius: keys([0, 0.78], [0.5, 0.68], [1, 0.78]), width: keys([0, 0.11], [0.5, 0.15], [1, 0.11]), bloom: 0.8 },
    close: { size: keys([0, 1], [0.68, 0], [1, 0]) },
  });

  fx.sound('wind', { loop: true, pitch: 0.72, volume: 0.34 });
}

export default defineEffect({
  id: 'smoke.wind-twisted-smoke-coil',
  title: 'Wind-twisted rising smoke coil',
  category: 'smoke',
  kind: 'vortex',
  objects: [],
  use: 'Loop a wind-twisted coil of rising smoke at a chimney, brazier or windy vent, and stop it when the smoke dies away.',
  find: {
    en: ['wind twisted rising smoke spiral', 'wind-twisted smoke coil', 'rising smoke coil', 'corkscrew smoke column', 'smoke spiral in the wind', 'wind twists rising smoke'],
    zh: ['风吹起的螺旋烟柱', '风卷上升的烟螺旋', '螺旋烟雾', '被风扭曲的上升烟柱'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.9,
  extent: 2.25,
  extentMax: 2.85,
  center: [0.45, 1.7],
  params: {
    height: { default: 3.2, min: 2.0, max: 3.8, about: 'How high the smoke coil climbs, in units.' },
    twist: { default: 1.6, min: 0.75, max: 3.0, about: 'Turns the coil makes as it rises: 0.75 a lazy bend, 3 a tight corkscrew.' },
    radius: { default: 0.62, min: 0.25, max: 0.85, about: 'Radius of the spiralling coil at its widest, in units.' },
    lean: { default: 1.0, min: 0.25, max: 1.5, about: 'How far the wind bends the column downwind, in units.' },
    puffs: { default: 13, min: 8, max: 28, about: 'Smoke puffs born along the coil each second.' },
    size: { default: 0.36, min: 0.22, max: 0.5, about: 'Size of each smoke puff, as a share of the usual.' },
    wisps: { default: 10, min: 0, max: 26, about: 'Loose wisps of smoke torn off the coil each second; 0 for none.' },
    gust: { default: 1, min: 0, max: 1.6, about: 'Strength of the wind streaks and gusts twisting round the coil; 0 for none.' },
  },
  variants: {
    gentle: {
      about: 'A slow lazy breeze: wide loose coils, fat puffs and a few drifting wisps.',
      params: { twist: 0.9, radius: 0.78, size: 0.44, lean: 0.65, puffs: 10, wisps: 18 },
    },
    fierce: {
      about: 'A sharp gale: a tight corkscrew whipped far downwind with many loose wisps.',
      params: { twist: 2.7, lean: 1.45, height: 3.6, puffs: 24, size: 0.28, wisps: 24, gust: 1.55 },
    },
    ember: {
      about: 'Warm coal smoke: a heavy dark coil edged in ember orange, thicker and slower.',
      colors: ['#9a6a4a', '#3d2f2a', '#ff9b3d'],
      params: { twist: 1.35, puffs: 20, size: 0.44, wisps: 8, lean: 0.9 },
    },
    tower: {
      about: 'A tall thin tower of smoke: small tight puffs twisting high into the air.',
      params: { height: 3.8, radius: 0.34, size: 0.24, twist: 2.3, lean: 0.55, puffs: 16 },
    },
  },
  build(fx) { coil(fx, false); },
  reduced(fx) { coil(fx, true); },
});
