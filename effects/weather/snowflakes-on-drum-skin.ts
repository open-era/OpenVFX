import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { snowDrum } from '../../shapes/snow-drum.ts';

const DURATION = 3.2;
const HEIGHT_UNIT = 1.8;
const FALL_UNIT = 1.05;
const RIPPLE_DUR = 0.82;
const RIPPLE_COUNT = 4;

type Controls = 'radius' | 'count' | 'size' | 'height' | 'speed' | 'sway' | 'spread' | 'ripple';

interface Puff {
  a: number;
  v: number;
  rise: number;
  s: number;
}

interface Flake {
  born: number;
  fall: number;
  lx: number;
  ly: number;
  ox: number;
  oy: number;
  h: number;
  r: number;
  spin: number;
  tilt: number;
  phase: number;
  wob: number;
  puffs: Puff[];
}

interface Anchor {
  t: number;
  x: number;
  y: number;
  reach: number;
}

export default defineEffect({
  id: 'weather.snowflakes-on-drum-skin',
  title: 'Snowflakes landing on a drum skin',
  category: 'weather',
  use: 'Play on a drumhead when a slow hush of snowflakes drifts down and each one settles with a soft ripple across the skin.',
  find: {
    en: ['snowflakes landing on drum skin', 'snow settling on a drumhead', 'flakes touching a drum skin', 'winter snow on a drum', 'porch drum in falling snow'],
    zh: ['雪花落在鼓面上', '雪落鼓皮', '雪花轻敲鼓面', '鼓面上的雪', '鼓皮飘雪'],
  },
  events: ['hit.light', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.24,
  extentMax: 1.6,
  kind: 'motes',
  objects: ['drumhead'],
  elemental: true,
  params: {
    radius: { default: 1.15, min: 0.85, max: 1.45, about: 'Half-width of the drumhead and its hoop in units.' },
    count: { default: 18, min: 6, max: 28, about: 'Number of snowflakes drifting down onto the skin.' },
    size: { default: 0.085, min: 0.04, max: 0.11, about: 'Half-width of a snowflake crystal.' },
    height: { default: 1.8, min: 1, max: 2.6, about: 'Height above the skin where each flake starts its fall.' },
    speed: { default: 1, min: 0.65, max: 1.45, about: 'How fast the flakes settle onto the skin.' },
    sway: { default: 0.28, min: 0, max: 0.55, about: 'Sideways drift of each flake as it falls; 0 drops them straight down.' },
    spread: { default: 0.85, min: 0.4, max: 1, about: 'Share of the drum radius across which flakes land.' },
    ripple: { default: 0.42, min: 0.22, max: 0.5, about: 'Reach of each membrane ripple away from its landing spot.' },
  },
  variants: {
    heavyFlurry: {
      about: 'A thick, fast flurry of small icy flakes sweeps across the whole skin.',
      colors: ['#bfe6ff', '#3f6fa8', '#ffd98c', '#ffffff'],
      params: { count: 27, size: 0.048, height: 1.55, speed: 1.35, sway: 0.48, spread: 0.98, ripple: 0.36 },
    },
    firstTouch: {
      about: 'A handful of large slow flakes drifts down one at a time and each ripple is wide.',
      params: { count: 6, size: 0.105, height: 2.5, speed: 0.68, sway: 0.14, spread: 0.6, ripple: 0.5 },
      speed: 0.9,
    },
    smallSnare: {
      about: 'A compact, taut hand drum takes quick small flakes with tight ripples.',
      colors: ['#e9dcc2', '#8a5a36', '#ffb85c', '#fff7e2'],
      params: { radius: 0.88, count: 13, size: 0.055, height: 1.1, speed: 1.25, sway: 0.18, spread: 0.8, ripple: 0.3 },
      speed: 1.1,
    },
  },
  build(fx) {
    const { radius, count, size, height, speed, sway, spread, ripple } = fx.p as Record<Controls, number>;
    const calm = fx.reduced === true;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const rng = fx.rand;

    // ---- The drumhead, built as real solids on the ground: a lathe-turned skin disc, a rolled hoop torus and
    // eight tension lugs around the hoop. Its top face is the membrane shader drawn flat on the floor plane.
    const env = (u: number): number =>
      ease.outCubic(clamp01((u * DURATION) / 0.28)) * ease.smooth(clamp01((DURATION - 0.03 - u * DURATION) / 0.34));
    const drumScale = (u: number): number => R * env(u);

    fx.mesh({
      name: 'drumhead', geometry: { kind: 'lathe', segments: 36, profile: [[0, 0], [0.93, 0], [0.93, 0.055], [0, 0.055]] },
      size: drumScale, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.35, emissive: 0.06, fallback: 'none',
    });
    fx.mesh({
      name: 'drumhead', geometry: 'ring3', size: (u: number) => R * 1.03 * env(u),
      pos: (u: number): [number, number, number] => [0, 0, 0.082 * R * env(u)],
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.12, fallback: 'none',
    });
    const baseAngle = rng.angle();
    fx.mesh({
      name: 'drumhead',
      geometry: { kind: 'lathe', segments: 6, profile: [[0.062, 0], [0.05, 0.025], [0.05, 0.125], [0.06, 0.15]] },
      count: 8, size: drumScale, radius: (u: number) => R * 0.97 * env(u), rot: baseAngle,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.08, fallback: 'none',
    });

    // ---- Landing schedule, shared by the falling flakes, the powder they kick up and the four ripple rings.
    // Flakes fall in real ground-space height: z is the height above the drum skin, so every view sees the same
    // landing spots and ripples on the skin at the same floor positions.
    const maxFt = FALL_UNIT * Math.sqrt(Math.max(0.2, height) / HEIGHT_UNIT) * 1.14 / Math.max(0.2, speed);
    const lastLand = DURATION - 0.12 - RIPPLE_DUR;
    const firstLand = Math.min(0.95, Math.max(0.35, lastLand - 0.6));
    const spots = spread * 0.84;
    const total = Math.max(RIPPLE_COUNT, Math.round(count * fx.intensity));
    const anchors: Anchor[] = [];
    const flakes: Flake[] = [];

    const nextFall = (): number =>
      (FALL_UNIT * Math.sqrt(Math.max(0.2, height) / HEIGHT_UNIT) * rng.range(0.86, 1.14)) / Math.max(0.2, speed);
    const addFlake = (born: number, fall: number, lx: number, ly: number): void => {
      const h = height * k * rng.range(0.86, 1.12);
      const r = size * k * rng.range(0.78, 1.16) * (calm ? 1.08 : 1);
      const dir = rng.angle();
      const drift = sway * R * rng.range(0.35, 0.95) * (calm ? 0.55 : 1);
      let ox = Math.cos(dir) * drift;
      let oy = Math.sin(dir) * drift;
      const sx = lx + ox;
      const sy = ly + oy;
      const sd = Math.hypot(sx, sy);
      const cap = 0.95 * R;
      if (sd > cap) {
        ox -= sx - (sx * cap) / sd;
        oy -= sy - (sy * cap) / sd;
      }
      const puffs = Array.from({ length: calm ? 2 : 3 }, () => ({
        a: rng.angle(), v: rng.range(0.9, 2.4) * r, rise: rng.range(0.35, 0.95) * r * 3.4, s: r * rng.range(0.2, 0.36),
      }));
      flakes.push({
        born, fall, lx, ly, ox, oy, h, r,
        spin: rng.range(-2.4, 2.4) * (calm ? 0.3 : 1), tilt: rng.angle(), phase: rng.angle(), wob: rng.range(0.6, 1.4), puffs,
      });
    };

    for (let j = 0; j < RIPPLE_COUNT; j++) {
      const t = firstLand + ((lastLand - firstLand) * (j + 0.5)) / RIPPLE_COUNT;
      const fall = Math.min(nextFall(), Math.max(0.16, t - 0.06));
      const born = t - fall;
      const ang = baseAngle + (j / RIPPLE_COUNT) * TAU + rng.range(-0.42, 0.42);
      const dist = (0.08 + 0.22 * rng.next()) * (spread / 0.85) * R;
      const lx = Math.cos(ang) * dist;
      const ly = Math.sin(ang) * dist;
      const reach = Math.min(ripple * R, Math.max(0.1 * R, 0.82 * R - dist));
      anchors.push({ t, x: lx, y: ly, reach });
      addFlake(born, fall, lx, ly);
    }
    for (let i = RIPPLE_COUNT; i < total; i++) {
      const born = 0.06 + rng.next() * Math.max(0.02, lastLand - 0.06 - maxFt);
      const fall = Math.min(nextFall(), Math.max(0.2, lastLand - born - 0.02));
      const ang = rng.angle();
      const dist = Math.sqrt(rng.next()) * spots * R;
      addFlake(born, fall, Math.cos(ang) * dist, Math.sin(ang) * dist);
    }

    // ---- The drum membrane on the ground plane, wobbling with each landing pulse.
    const wob = (u: number): number => {
      const t = u * DURATION;
      let sum = 0;
      for (const a of anchors) {
        const dt = t - a.t;
        if (dt > 0 && dt < 1.9) sum += Math.exp(-dt * 2.6) * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(dt * TAU * 2.8)));
      }
      return (0.06 + 0.92 * sum) * (calm ? 0.6 : 1);
    };
    fx.shape(snowDrum, {
      name: 'drumhead', space: 'ground', dur: DURATION,
      pos: (u: number): [number, number, number] => [0, 0, 0.07 * R * env(u)],
      size: (u: number) => R * 1.11 * env(u),
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0,
      p: {
        radius: 0.85, hoop: 0.1, rings: 5, wobble: wob,
        phase: (u: number) => u * 5.5,
        sheen: (u: number) => 0.44 + 0.16 * Math.sin(u * 2.6 + 0.7),
      },
    });

    // ---- Four membrane ripple rings expanding on the skin where anchor flakes land. They lie flat in the ground
    // plane at the exact floor spot of each contact, so the 2D squash and the 3D floor view agree.
    anchors.forEach((a) => {
      fx.shape(ring, {
        name: 'ripples', space: 'ground', at: a.t, dur: RIPPLE_DUR,
        pos: [a.x, a.y, 0.082 * R] as [number, number, number],
        size: (u: number) => Math.max(0.001, (a.reach / 0.78) * (0.1 + 0.9 * ease.outCubic(u))),
        color: 'accent', color2: 'core',
        alpha: keys([0, 0], [0.08, 0.95], [0.5, 0.68], [1, 0]),
        glow: 0.25,
        p: { radius: 0.78, width: keys([0, 0.22], [0.26, 0.15], [0.66, 0.07], [1, 0.012]), bloom: 0.22 },
      });
    });

    // ---- Falling crystals: each flake drifts in on a curved path through real height z above the skin, grows as it
    // descends, touches down and rests upright on the membrane until the flurry ends.
    fx.sim<Flake[]>({
      name: 'flakes', space: 'ground',
      init() { return flakes; },
      step() {},
      draw(list, pen, t, io) {
        const shown = Math.min(list.length, Math.round(list.length * io.density));
        if (shown <= 0) return;
        const endFade = clamp01((DURATION - 0.04 - t) / 0.5);
        if (endFade <= 0) return;
        const g = io.gravity;
        const wind = io.wind;
        for (let i = 0; i < shown; i++) {
          const f = list[i]!;
          const age = t - f.born;
          if (age > 0) {
            const tLand = g > 0 ? f.fall / Math.sqrt(g) : Infinity;
            const landed = age >= tLand;
            const p = landed ? 1 : clamp01(age / Math.max(1e-4, tLand));
            const q = p * p * (3 - 2 * p);
            const restZ = Math.max(0.018 * R, f.r * 0.92);
            const z = restZ + (f.h - restZ) * (1 - p * p);
            const windShift = wind !== 0 ? (wind * (age - (1 - Math.exp(-2 * age)) / 2)) / 2 : 0;
            const sway = Math.sin(f.phase + age * 2.7) * f.r * 0.55 * f.wob * (1 - p);
            const x = f.lx + f.ox * (1 - q) + sway + windShift * (1 - q);
            const y = f.ly + f.oy * (1 - q) + Math.cos(f.phase + age * 2.1) * f.r * 0.4 * (1 - p);
            const inFade = clamp01(age / 0.2);
            const landAge = age - tLand;
            const pop = landed ? 1 + 0.22 * Math.max(0, 1 - landAge / 0.16) : 1;
            const grow = 0.52 + 0.48 * ease.out(p);
            const alpha = inFade * endFade * (0.55 + 0.45 * p);
            if (alpha > 0.004) {
              const sz = f.r * grow * pop;
              const rot = f.tilt + f.spin * age;
              const mz = landed ? restZ + 0.004 : z;
              pen.mark({ x, y, z: mz, sprite: 'glow', size: sz * 1.9, rot: rot * 0.6, color: 'primary', alpha: alpha * 0.34, glow: 0.5 });
              pen.mark({ x, y, z: mz + 0.002, sprite: 'star', size: sz, rot, color: 'core', alpha, glow: 0.2 });
            }
          }
        }
      },
    });

    // ---- Snow powder kicked up where each flake touches the skin: a few motes that hop in real height and settle.
    fx.sim<Flake[]>({
      name: 'powder', space: 'ground',
      init() { return flakes; },
      step() {},
      draw(list, pen, t, io) {
        const shown = Math.min(list.length, Math.round(list.length * io.density));
        if (shown <= 0 || io.gravity <= 0) return;
        const g = Math.sqrt(Math.min(2, io.gravity));
        for (let i = 0; i < shown; i++) {
          const f = list[i]!;
          const dt = t - (f.born + f.fall / Math.sqrt(io.gravity));
          if (dt > 0 && dt < 0.42) {
            const u = dt / 0.42;
            const baseZ = Math.max(0.02 * R, f.r * 0.9);
            for (const pf of f.puffs) {
              const alpha = (1 - u) * 0.85;
              if (alpha > 0.004) {
                const d = (pf.v * (1 - Math.exp(-4 * dt))) / 4;
                const z = baseZ + pf.rise * g * Math.sin(Math.PI * u);
                pen.mark({
                  x: f.lx + Math.cos(pf.a) * d, y: f.ly + Math.sin(pf.a) * d, z,
                  sprite: 'glow', size: pf.s * (1 - 0.45 * u), color: 'primary', alpha, glow: 0.4,
                });
              }
            }
          }
        }
      },
    });

    fx.sound('wind', { volume: 0.16, pitch: 1.25 });
    anchors.forEach((a, j) => fx.sound('tick', { at: a.t - 0.01, volume: 0.16, pitch: 1.15 + 0.07 * j }));
  },
});
