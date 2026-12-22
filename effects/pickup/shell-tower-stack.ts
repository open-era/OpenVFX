import { clamp01, defineEffect, ease, keys, lerp, ramp } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

const DURATION = 2.1;
/** Height of the scallop outline above its hinge, in local outline units. */
const SHELL_H = 1.06;

/** Scallop fan cut from a flat outline: hinge tabs at the bottom, four-lobed rim, real thickness. */
function shellSolid(): { kind: 'extrude'; outline: [number, number][]; depth: number; bevel: number } {
  const outline: [number, number][] = [[0, -0.05], [-0.13, -0.05], [-0.2, 0]];
  const steps = 24;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const a = ((138 - 96 * t) * Math.PI) / 180;
    const r = 0.92 + 0.075 * Math.cos(t * 4 * Math.PI * 2);
    outline.push([Math.cos(a) * r, 0.07 + Math.sin(a) * r]);
  }
  outline.push([0.2, 0], [0.13, -0.05]);
  return { kind: 'extrude', outline, depth: 0.17, bevel: 0.026 };
}
const SHELL = shellSolid();

function smooth(t: number): number {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'pickup.shell-tower-stack',
  title: 'Shell tower stack',
  category: 'pickup',
  use: 'Play on the ground where gathered shells fly in and stack one on another into a small tower.',
  find: {
    en: ['shells stacking into small tower', 'shell stack', 'seashell tower', 'shell pile assemble'],
    zh: ['贝壳叠成小塔', '贝壳堆叠', '贝壳塔', '贝壳叠放'],
  },
  events: ['pickup.item', 'achievement'],
  timing: 'once', duration: DURATION, center: [0, 0.5], extent: 1.7, extentMax: 2.3,
  kind: 'growth', objects: [],
  params: {
    shells: { default: 4, min: 3, max: 5, about: 'Number of shells stacked into the tower.' },
    size: { default: 0.6, min: 0.45, max: 0.78, about: 'Size of the bottom shell; each shell above is a little smaller.' },
    height: { default: 1.3, min: 0.95, max: 1.8, about: 'Height of the finished tower.' },
    spread: { default: 0.92, min: 0.55, max: 1.35, about: 'How far the loose shells start out on the ground.' },
    gather: { default: 1.15, min: 0.82, max: 1.5, about: 'Seconds until the top shell settles into the tower.' },
    flare: { default: 0.9, min: 0.5, max: 1.35, about: 'Reach of the glint that lands on the finished tower.' },
    glints: { default: 16, min: 6, max: 28, about: 'Sparkles scattered around the finished tower.' },
  },
  variants: {
    charm: {
      about: 'Three small shells hurry together into a low stack.',
      params: { shells: 3, size: 0.52, height: 0.95, spread: 0.66, gather: 0.88, flare: 0.62, glints: 9 },
    },
    spire: {
      about: 'Five shells climb into a tall slender tower with a wide bright flare.',
      params: { shells: 5, size: 0.68, height: 1.75, spread: 1.28, gather: 1.42, flare: 1.3, glints: 26 },
      speed: 1.1,
    },
    shore: {
      about: 'Pale sand-worn shells drift in slowly and settle with a soft puff of dust.',
      colors: ['#f2c9a0', '#8d6a4d', '#fff1dd'],
      params: { shells: 4, size: 0.66, height: 1.12, spread: 1.2, gather: 1.38, flare: 0.6, glints: 10 },
      speed: 0.82, glow: 0.6, parts: { dust: { density: 2, size: 1.6 }, flare: { opacity: 0.7 } },
    },
  },
  build(fx) {
    const { shells, size, height, spread, gather, flare, glints } = fx.p as Record<
      'shells' | 'size' | 'height' | 'spread' | 'gather' | 'flare' | 'glints', number
    >;
    const n = Math.round(shells);
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const rnd = (a: number, b: number): number => a + (b - a) * fx.rand.next();
    const phase = fx.rand.next() * Math.PI * 2;
    const flight = gather * 0.54;
    const stagger = n > 1 ? (gather - flight) / (n - 1) : 0;
    const travel = calm ? 0.3 : 1;

    // Tower seats in space: each shell nests a little higher, smaller, and turned off the front plane.
    const sizeOf = (i: number): number => size * (1 - 0.17 * i);
    const topHinge = Math.max(0.12, height - SHELL_H * sizeOf(n - 1));
    const seatZ = (i: number): number => (n > 1 ? (i / (n - 1)) * topHinge : 0);
    const seatX = (i: number): number => rnd(-0.05, 0.05) * (size / 0.6);
    const seatY = (i: number): number => (i % 2 ? 1 : -1) * (0.045 + rnd(0, 0.045)) * (size / 0.6);
    const seatYaw = (i: number): number => (i % 2 ? 1 : -1) * (0.16 + rnd(0, 0.16));
    const seatLean = (i: number): number => rnd(-0.09, 0.09);
    const baseAng = fx.rand.next() * Math.PI * 2;
    const leaveStart = Math.min(DURATION - 0.42, gather + 0.45);
    const leaveDur = Math.max(0.22, DURATION - leaveStart - 0.02 * (n - 1) - 0.04);

    for (let i = 0; i < n; i += 1) {
      const rank = n > 1 ? i / (n - 1) : 0;
      const s = sizeOf(i);
      const sX = seatX(i);
      const sY = seatY(i);
      const sZ = seatZ(i);
      const sYaw = seatYaw(i);
      const sLean = seatLean(i);
      const seat = [sX, sY, sZ] as const;
      const ang = baseAng + (i * Math.PI * 2) / n + rnd(-0.28, 0.28);
      const r0 = spread * rnd(0.68, 1.02);
      const start = [Math.cos(ang) * r0, Math.sin(ang) * r0, 0.045] as const;
      const yaw0 = sYaw + rnd(-0.9, 0.9);
      const tilt0 = (i % 2 ? 1 : -1) * rnd(0.55, 0.95);
      const arcH = 0.22 + 0.16 * rank + 0.35 * s;
      const startT = i * stagger;
      const landT = startT + flight;
      const layerDur = DURATION - startT;
      const settleAt = (t: number): number => Math.max(0, t - flight);
      const leaveAt = (t: number): number => smooth((t - leaveStart - 0.02 * i) / leaveDur);

      // Each shell is a real solid that arcs through space from the ground onto its seat on the tower.
      fx.mesh({
        name: 'shells', at: startT, dur: layerDur, geometry: SHELL,
        size: (u: number) => {
          const t = u * layerDur;
          return s * ease.outCubic(clamp01(t / 0.1)) * (1 - leaveAt(t));
        },
        pos: (u: number) => {
          const t = u * layerDur;
          const p = clamp01(t / flight);
          const e = ease.outCubic(p);
          const settleT = settleAt(t);
          const settle = Math.exp(-settleT * 11) * Math.sin(settleT * 26) * 0.024;
          const arc = arcH * Math.sin(Math.PI * Math.pow(p, 0.85));
          const drift = 0.03 * Math.sin(phase + i + t * 4);
          const sink = 0.12 * leaveAt(t);
          return [
            lerp(start[0], seat[0], e) + travel * drift * (1 - e),
            lerp(start[1], seat[1], e),
            lerp(start[2], seat[2], e) + (calm ? 0.35 : 1) * arc + settle - sink,
          ];
        },
        rot: (u: number) => {
          const t = u * layerDur;
          const e = ease.outCubic(clamp01(t / flight));
          const settleT = settleAt(t);
          return lerp(yaw0, sYaw, e) + Math.exp(-settleT * 10) * Math.sin(settleT * 24) * 0.08;
        },
        tilt: (u: number) => {
          const t = u * layerDur;
          const e = ease.outCubic(clamp01(t / flight));
          const settleT = settleAt(t);
          return lerp(tilt0, sLean, e) + Math.exp(-settleT * 12) * Math.sin(settleT * 28) * 0.09;
        },
        spin: 0, variation: 0,
        color: i % 3 === 1 ? 'secondary' : i % 3 === 2 ? 'accent' : 'primary',
        color2: i % 3 === 1 ? 'accent' : 'secondary', color3: 'core',
        rim: 0.62, emissive: soft ? 0.1 : 0.18,
        fallback: 'none',
      });

      // A little puff of sand kicked up around the seat each time a shell lands, spread in depth.
      const zLand = seat[2] + 0.11 * s;
      fx.sprites({
        name: 'dust', sprite: 'puff', at: landT, count: Math.max(3, Math.round(6 * fx.intensity)), life: [0.38, 0.68],
        from: { shape: 'disc', r: 0.1 * s + 0.04, at: [seat[0], zLand] },
        speed: [0.14 * k * travel, 0.6 * k * travel], drag: 3.2, gravity: 1.15,
        size: [0.058 * k, 0.125 * k],
        sizeOver: keys([0, 0.28], [0.16, 1], [0.66, 0.85], [1, 0]),
        alphaOver: keys([0, 0], [0.1, 0.9], [0.62, 0.72], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: soft ? 0.3 : 0,
        depthOffset: (p) => seat[1] + (p.r[3] - 0.5) * 0.44 * (0.35 + 0.65 * p.u),
      });
      fx.sound('pop', { at: landT, pitch: 0.72 + 0.14 * i, volume: 0.24 });
    }

    // Contact ring on the ground as the last shell locks the tower together.
    const ringSize = spread * 0.62 + 0.42 * size + 0.28;
    fx.shape(ring, {
      name: 'ring', space: 'ground', at: gather, dur: 0.6, size: ringSize,
      color: 'secondary', color2: 'core', glow: soft ? 0.55 : 0,
      alpha: keys([0, 0.95], [0.5, 0.9], [0.85, 0], [1, 0]),
      p: { radius: ramp(0.14, 0.95, ease.outCubic), width: ramp(0.16, 0.02, ease.out), bloom: 1 },
    });

    // Completion flare hovering over the top shell, with a star burst that every theme draws.
    const topPos: [number, number, number] = [0, height + 0.03, 0.05];
    const reach = flare * (0.7 + 0.3 * k) * (calm ? 0.7 : 1);
    const flareEnv = (u: number): number => ease.outCubic(clamp01(u / 0.22)) * (1 - smooth((u - 0.26) / 0.74));
    if (soft) fx.shape(glow, {
      name: 'flare', at: gather, dur: 0.64, pos: topPos, size: (u: number) => reach * 0.66 * flareEnv(u),
      color: 'accent', color2: 'core', glow: 1, alpha: 0.72, p: { radius: 0.94, power: 2 },
    });
    fx.shape(burst, {
      name: 'flare', at: gather, dur: 0.64, pos: topPos, size: (u: number) => reach * 0.62 * flareEnv(u),
      color: 'accent', color2: 'core', glow: 0.7,
      p: { radius: 0.9, spikes: 8, sharp: 1.7, inner: 0.22, jitter: 0.45 },
    });

    // Sparkles rising off the finished tower, fanned through depth.
    fx.sprites({
      name: 'glints', sprite: 'spark', at: gather, count: Math.max(4, Math.round(glints * fx.intensity)),
      life: [0.42, 0.8], from: { shape: 'disc', r: 0.14, at: [0, height - 0.05] },
      speed: [0.35 * k * (calm ? 0.5 : 1), 1.35 * k * (calm ? 0.5 : 1)], drag: 2.4, gravity: -1.25,
      size: [0.035 * k, 0.072 * k], aspect: [1.4, 2.6], rot: 'velocity',
      sizeOver: keys([0, 0.2], [0.12, 1], [0.68, 0.82], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.6, 0.85], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: 0.85,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.8 * (0.25 + 0.75 * p.u),
    });

    fx.signal('stacked', gather);
    fx.sound('chime', { at: gather, volume: 0.32 });
    fx.feel({ at: gather, shake: 0.06 });
  },
});
