import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { kernelMound } from '../../shapes/kernel-mound.ts';

type Params = 'heapWidth' | 'heapHeight' | 'kernels' | 'grainSize' | 'pourTime' | 'glintSweeps' | 'glintSize' | 'glintBand' | 'dust';

/** Three seconds: a whole number of drawings at both 15 fps (toon) and 12 fps (pixel), so nothing stutters. */
const DUR = 3;
/** Downward acceleration of the poured kernels in units/s^2. */
const GRAV = 16;
/** Height of the pouring spout above the ground, in units at intensity 1. */
const SPOUT = 2.15;

type Kernel = {
  at: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  away: number;
  tone: number;
  angle: number;
  spin: number;
  roll: number;
  rolling: boolean;
  resting: boolean;
};

/** Shared builder: `calm` runs the reduced-motion version, with steady twinkles instead of travelling glint bands. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { heapWidth, heapHeight, kernels, grainSize, pourTime, glintSweeps, glintSize, glintBand, dust } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const W = heapWidth * k;
  const H = heapHeight * k;
  const spoutY = SPOUT * k;
  const grain = grainSize * k;
  const glintOffset = fx.rand.next();
  const cells = Math.min(24, Math.max(6, Math.round((2 * W) / (grain * 4.0))));

  // The pour timeline: kernels are released over pourTime and the heap fills alongside them.
  const pourEnd = Math.min(DUR - 0.7, pourTime + 0.25);
  const settleT = (t: number) => clamp01(t / pourEnd);
  const growX = (t: number) => 0.3 + 0.7 * ease.outCubic(settleT(t));
  const growY = (t: number) => 0.02 + 0.98 * Math.pow(settleT(t), 0.82);
  const leave = (t: number) => 1 - ease.smooth(clamp01((t - (DUR - 0.55)) / 0.36));
  const widthAt = (t: number) => W * growX(t) * leave(t);
  const heightAt = (t: number) => H * growY(t) * leave(t);
  const halfAt = (t: number) => heightAt(t) / 1.8;
  // The shape quad is a little larger than the heap and sits slightly below the ground, so its border stays empty.
  const quadHalfAt = (t: number) => halfAt(t) * 1.1;
  const quadYAt = (t: number) => halfAt(t) * 0.96;
  // Mound surface height under x, matching the kernel-mound shader profile.
  const surface = (x: number, t: number): number => {
    const xw = Math.max(1e-4, 0.94 * widthAt(t));
    const xn = Math.min(1, Math.abs(x) / xw);
    return heightAt(t) * Math.pow(1 - xn * xn, 0.62);
  };

  // ---- 1. The heap of settled kernels, filling up beneath the pour.
  fx.shape(kernelMound, {
    name: 'heap',
    dur: DUR,
    pos: (u) => [0, quadYAt(u * DUR)],
    size: [u => widthAt(u * DUR), u => quadHalfAt(u * DUR)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { pass: 0, cells, reach: 1, band: glintBand, sweeps: 1, offset: 0, calm: 0, power: 1 },
  });

  // ---- 2. Chaff dust kicked up where the kernels land, buoyant in the air.
  fx.sprites({
    name: 'dust', sprite: 'puff',
    count: Math.round(18 * dust * fx.intensity),
    at: 0.12, emit: Math.max(0.3, pourTime * 0.9),
    life: [0.45, 0.85],
    from: { shape: 'box', w: W * 1.2, h: 0.24 * k, at: [0, 0.3 * k] },
    speed: [0.12 * k, 0.55 * k], gravity: -1.3 * k, drag: 2.2,
    size: [0.11 * k, 0.22 * k],
    sizeOver: keys([0, 0.1], [0.25, 0.9], [1, 0]),
    alpha: flat ? 1 : 0.5, alphaOver: flat ? undefined : keys([0, 0.15], [0.2, 1], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    glow: flat ? 0 : 0.2,
  });

  // ---- 3. The poured kernels: they fall under the game's gravity and settle on the growing heap.
  const n = Math.max(1, Math.round(kernels * fx.intensity));
  const exitAt = (t: number) => 1 - ease.smooth(clamp01((t - (DUR - 0.5)) / 0.3));
  fx.sim<Kernel[]>({
    name: 'kernels',
    init(rng) {
      return Array.from({ length: n }, (_, i) => {
        const at = 0.02 + ((i + rng.next()) / n) * Math.max(0.1, pourTime - 0.02);
        return {
          at,
          x: rng.range(-0.16, 0.16) * k,
          y: spoutY + rng.range(-0.06, 0.06),
          vx: rng.range(-0.25, 0.25) * k,
          vy: 0,
          size: grain * rng.range(0.72, 1.28),
          away: rng.sign(),
          tone: rng.next(),
          angle: rng.angle(),
          spin: rng.range(-5, 5),
          roll: rng.range(0.65, 1.35),
          rolling: false,
          resting: false,
        };
      });
    },
    step(grains, dt, t, _rng, io) {
      const fall = GRAV * io.gravity - fx.look.lift;
      for (const g of grains) {
        if (t >= g.at) {
          if (g.resting) {
            let y = surface(g.x, t) + g.size * 0.55;
            if (io.floor && io.floor.y > y) y = io.floor.y;
            g.y = y;
          } else if (g.rolling) {
            g.vx *= Math.exp(-2.4 * dt);
            g.x += g.vx * dt;
            const edge = 0.9 * widthAt(t);
            if (Math.abs(g.x) > edge) {
              g.x = Math.sign(g.x) * edge;
              g.vx = 0;
            }
            let y = surface(g.x, t) + g.size * 0.55;
            if (io.floor && io.floor.y > y) y = io.floor.y;
            g.y = y;
            g.angle += g.spin * dt;
            if (Math.abs(g.vx) < 0.08) {
              g.rolling = false;
              g.resting = true;
              g.vx = 0;
            }
          } else {
            g.vx += io.wind * dt;
            g.vy -= fall * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            g.angle += g.spin * dt;
            const bed = surface(g.x, t) + g.size * 0.55;
            const fl = io.floor && io.floor.y > bed ? io.floor : null;
            const land = fl ? fl.y : bed;
            if (g.vy < 0 && g.y <= land) {
              g.y = land;
              if (fl) {
                g.vy = Math.abs(g.vy) * fl.bounce;
                g.vx *= 1 - fl.friction;
                if (g.vy < 0.3) {
                  g.resting = true;
                  g.vy = 0;
                  g.vx = 0;
                }
              } else {
                g.rolling = true;
                g.vy = 0;
                g.vx = g.away * g.roll * (1.35 + 0.9 * clamp01(Math.abs(g.x) / Math.max(0.1, 0.55 * widthAt(t))));
              }
            }
          }
        }
      }
    },
    draw(grains, pen, t, io) {
      const limit = Math.round(grains.length * io.density);
      const exit = exitAt(t);
      for (let i = 0; i < limit; i++) {
        const g = grains[i]!;
        if (t >= g.at) {
          const born = ease.smooth(clamp01((t - g.at) / 0.05));
          const size = g.size * born * exit;
          if (size > 0.001) {
            const role = g.tone < 0.5 ? 'primary' : g.tone < 0.82 ? 'secondary' : 'core';
            pen.mark({
              x: g.x, y: g.y, size,
              sprite: g.tone > 0.6 ? 'square' : 'diamond',
              color: role, rot: g.angle, aspect: 0.85 + 0.3 * g.tone,
              glow: flat ? 0 : 0.12,
            });
            if (!flat && g.tone > 0.5 && size > 0.02) {
              pen.mark({
                x: g.x - size * 0.24, y: g.y + size * 0.26, size: size * 0.42,
                sprite: 'square', color: 'core', rot: g.angle, glow: 0.45,
              });
            }
          }
        }
      }
    },
  });

  // ---- 4. Golden glints riding a band of light across the resting kernels.
  const glintStart = 0.18;
  const glintDur = DUR - glintStart;
  const glintTime = (u: number) => glintStart + u * glintDur;
  fx.shape(kernelMound, {
    name: 'glints',
    at: glintStart,
    dur: glintDur,
    pos: (u) => [0, quadYAt(glintTime(u))],
    size: [u => widthAt(glintTime(u)), u => quadHalfAt(glintTime(u))],
    color: fx.recoloured('glints') ? 'primary' : 'gold',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.5,
    p: {
      pass: 1, cells, reach: glintSize, band: glintBand, sweeps: glintSweeps,
      offset: glintOffset, calm: calm ? 1 : 0, power: Math.sqrt(fx.intensity),
    },
  });

  fx.sound('hiss', { at: 0.06, pitch: 1.15, volume: 0.28 });
  fx.sound('sparkle', { at: glintStart + 0.15, pitch: 1.3, volume: 0.18 });
}

export default defineEffect({
  id: 'earth.grain-glint-settle',
  title: 'Golden glints on settling grain',
  category: 'earth',
  use: 'Play where a stream of grain or gravel is poured onto a heap: kernels fall and settle while flashes of gold travel across the resting grain.',
  find: {
    en: ['golden glints across settling grain', 'golden glints on gravel', 'poured grain settling heap', 'settling kernels with gold flashes', 'grain pour sparkle pile', 'gravel heap golden glint'],
    zh: ['金色颗粒沉降闪烁', '倒谷粒堆起金光', '谷物落下闪光', '砂砾上的金色闪光', '金沙堆闪烁'],
  },
  events: ['item.drop', 'land.heavy'],
  timing: 'once',
  duration: DUR,
  extent: 1.8,
  extentMax: 2.4,
  center: [0, 1.0],
  kind: 'glints',
  objects: ['heap'],
  params: {
    heapWidth: { default: 1.55, min: 1.05, max: 2.05, about: 'Half-width of the settled grain heap in units.' },
    heapHeight: { default: 0.9, min: 0.55, max: 1.3, about: 'Height of the heap crest above the ground in units.' },
    kernels: { default: 64, min: 24, max: 120, about: 'Number of kernels poured onto the heap.' },
    grainSize: { default: 0.055, min: 0.038, max: 0.085, about: 'Half-width of one kernel, and how coarse the heap looks.' },
    pourTime: { default: 1.35, min: 0.6, max: 1.8, about: 'Seconds the pour keeps releasing kernels.' },
    glintSweeps: { default: 2, min: 1, max: 4, about: 'How many golden glint bands travel across the heap.' },
    glintSize: { default: 1.3, min: 0.65, max: 1.5, about: 'Size of each star glint relative to a kernel.' },
    glintBand: { default: 0.22, min: 0.1, max: 0.36, about: 'Width of each travelling glint band as a share of the bed.' },
    dust: { default: 1, min: 0, max: 2, about: 'Amount of chaff dust kicked up at the pour; 0 for none.' },
  },
  variants: {
    heavyGravel: {
      about: 'A low wide heap of coarse dark gravel settles slowly under one broad golden flash.',
      colors: ['#a56a2c', '#4a2e1e', '#f0b45a', '#fff0c2'],
      speed: 0.85,
      params: { heapWidth: 1.9, heapHeight: 0.7, kernels: 42, grainSize: 0.082, pourTime: 1.6, glintSweeps: 1, glintSize: 1.35, glintBand: 0.3, dust: 0.6 },
    },
    fineDust: {
      about: 'A tall narrow heap of fine pale sand fills fast while small glints flicker quickly across it.',
      colors: ['#d9c58f', '#8a7a52', '#ffe9a8', '#fffbe6'],
      speed: 1.15,
      params: { heapWidth: 1.2, heapHeight: 1.15, kernels: 112, grainSize: 0.04, pourTime: 1.05, glintSweeps: 4, glintSize: 0.7, glintBand: 0.14, dust: 2 },
    },
    sunbreak: {
      about: 'Warm bright gold kernels settle in a clean pour while one long slow glint sweeps over them.',
      colors: ['#ffcf4a', '#8a5a1e', '#fff2a8', '#ffffff'],
      speed: 0.78,
      params: { heapWidth: 1.7, heapHeight: 0.95, kernels: 58, grainSize: 0.06, pourTime: 1.65, glintSweeps: 1, glintSize: 1.5, glintBand: 0.32, dust: 0.35 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
