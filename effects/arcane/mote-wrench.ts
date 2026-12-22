import { defineEffect, TAU } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { moteWrench, orbitBeads } from '../../shapes/mote-wrench.ts';

function smooth(t: number): number {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

// One point per bead, distributed by arc length along the eye, two rails and open jaw.
function seat(i: number, n: number): [number, number] {
  const eye = Math.round(n * 0.23);
  const rails = 2 * Math.round(n * 0.21);
  if (i < eye) {
    const a = TAU * i / eye;
    return [-0.7 + 0.143 * Math.cos(a), 0.143 * Math.sin(a)];
  }
  if (i < eye + rails) {
    const row = Math.floor((i - eye) / 2);
    return [-0.47 + 0.75 * row / (rails / 2 - 1), i % 2 ? 0.069 : -0.069];
  }
  const a = 0.91 + (TAU - 1.82) * (i - eye - rails) / (n - eye - rails - 1);
  return [0.57 + 0.255 * Math.cos(a), 0.255 * Math.sin(a)];
}

export default defineEffect({
  id: 'arcane.mote-wrench',
  title: 'Orbiting motes form a wrench',
  category: 'arcane',
  use: 'Play at a crafting station or over an item slot when a repair tool materializes.',
  find: {
    en: ['orbiting motes forming a tool', 'particles assemble a wrench', 'summon repair tool', 'magic spanner', 'crafting wrench reveal'],
    zh: ['环绕光点凝聚成工具', '粒子汇聚成扳手', '召唤维修工具', '魔法扳手', '合成工具特效'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 2, extent: 1.8, extentMax: 2.4, elemental: true,
  kind: 'motes', objects: ['wrench'],
  params: {
    count: { default: 32, min: 22, max: 42, about: 'Number of beads that make up the wrench.' },
    radius: { default: 1.48, min: 1.05, max: 2, about: 'Outer radius of the circling strands.' },
    spin: { default: 1.05, min: 0.45, max: 1.6, about: 'Turns per second before the beads peel away.' },
    bead: { default: 0.098, min: 0.068, max: 0.134, about: 'Half-size of the travelling lights.' },
    length: { default: 1.65, min: 1.2, max: 2.1, about: 'Scale of the finished tool and its bead pattern in units.' },
    angle: { default: 0.78, min: 0.18, max: 1.38, about: 'Angle of the handle above horizontal in radians.' },
    lock: { default: 1.13, min: 0.92, max: 1.32, about: 'Seconds until the last bead joins the open jaw.' },
    flare: { default: 0.35, min: 0.19, max: 0.5, about: 'Radius of the spark on the last tooth to lock.' },
  },
  variants: {
    pocket: { about: 'A small, quick assembly for a toolbar slot.', scale: 0.75, speed: 1.35,
      params: { count: 22, radius: 1.08, angle: 1.18, lock: 0.94 } },
    copper: { about: 'Thick amber beads forge a long wrench for a workshop upgrade.',
      colors: ['#ffb450', '#a94b32', '#ffe992', '#fffcdf'], params: { length: 2, angle: 0.35, bead: 0.13, spin: 0.62 } },
    frost: { about: 'Two wide streams of ice blue lights slowly crystallize into a tool.',
      colors: ['#52deff', '#3858cd', '#a0fff2', '#f1ffff'], speed: 0.76, params: { radius: 1.98, count: 40, spin: 1.4, lock: 1.3 } },
  },
  build(fx) {
    const { count, radius, spin, bead, length, angle, lock, flare } = fx.p as Record<
      'count' | 'radius' | 'spin' | 'bead' | 'length' | 'angle' | 'lock' | 'flare', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const phase = fx.rand.angle();
    const tilt = angle + (fx.rand.next() - 0.5) * 0.07;
    const c = Math.cos(tilt), s = Math.sin(tilt);
    const point = (x: number, y: number): [number, number] => [length * (x * c - y * s), length * (x * s + y * c)];
    const start = lock - 0.41;
    const end = 1.93;
    const close = (t: number) => 1 - smooth((t - 1.59) / (end - 1.59));

    // Weld from the ring end to the jaws just behind the settling lights.
    fx.shape(moteWrench, {
      name: 'wrench', pos: [0, 0, 0], facing: 'upright',
      at: start, dur: end - start, color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0.22, size: u => length * close(start + u * (end - start)),
      p: { angle: tilt, edge: u => Math.min(1, -0.93 + 1.58 * u * (end - start) / 0.41),
        shine: u => calm ? -2 : -1.1 + (start + u * (end - start) - lock) * 6 },
    });
    const box = Math.max(radius, length * 0.85) + 2.6 * bead * k;
    const flight = lock + 0.36;
    const colors = ['accent', 'primary', 'secondary'] as const;
    // Funnel bead batches and their ribbon tails together from staggered Z planes onto the wrench at z = 0.
    const zOfBatch = (batchIdx: number, t: number): number => {
      const zSpread = ((batchIdx % 3) - 1) * 0.45 + (batchIdx % 2 ? 0.14 : -0.14);
      return zSpread * radius * 0.58 * (1 - smooth((t - lock + 0.52) / 0.52));
    };
    let batch: Record<string, (u: number) => number> = {};
    for (let i = 0; i < n; i++) {
      const [x, y] = seat(i, n);
      const [tx, ty] = point(x, y);
      const arrive = start + 0.41 * (x + 0.85) / 1.58;
      const orbit = radius * ((i % 2 ? 0.97 : 0.73) + 0.06 * (fx.rand.next() - 0.5));
      const a = phase + i * 2.39996 + fx.rand.next() * 0.18;
      const rate = spin * TAU * (i % 2 ? 1 : -0.85);
      const size = bead * (0.84 + fx.rand.next() * 0.44) * k * (1 + 0.18 * fx.look.solid);
      const color = i % 3 === 0 ? 'accent' : i % 3 === 1 ? 'primary' : 'secondary';
      const batchIdx = Math.floor(i / 5);
      const pos = (t: number): [number, number] => {
        const f = 1 - smooth((t - arrive + 0.35) / 0.35);
        if (calm) return [tx + Math.cos(a) * f * 0.18, ty + Math.sin(a) * f * 0.18];
        const theta = a + rate * t;
        return [tx + (orbit * Math.cos(theta) - tx) * f, ty + (orbit * 0.85 * Math.sin(theta) - ty) * f];
      };
      const born = fx.rand.next() * 0.12;
      const life = arrive + 0.35 - born;
      if (!calm && i % 7 === 0) {
        const trailTime = Math.min(0.078, 0.49 / Math.abs(rate));
        fx.ribbon({ name: 'tails', at: born, dur: arrive - born, segments: 8,
          path: (v, u) => {
            const t = born + u * (arrive - born) - (1 - v) * trailTime;
            const [px, py] = pos(t);
            return [px, py, zOfBatch(batchIdx, t)];
          },
          width: u => size * (0.88 + 0.36 * fx.look.solid) * smooth(u * 6) * smooth((1 - u) * 6), taper: v => Math.sqrt(v),
          color: ['secondary', color], glow: 0.65 });
      }
      const j = i % 5;
      batch[`x${j}`] = u => pos(u * flight)[0] / box;
      batch[`y${j}`] = u => pos(u * flight)[1] / box;
      batch[`r${j}`] = u => size / box * smooth((u * flight - born) * 7 / life) * smooth((born + life - u * flight) / 0.35);
      if (j === 4 || i === n - 1) {
        const first = i - j;
        const firstBatch = Math.floor(first / 5);
        fx.shape(orbitBeads, { name: 'motes', dur: flight, size: box, glow: 0.54, p: batch,
          pos: u => [0, 0, zOfBatch(firstBatch, u * flight)], facing: 'upright',
          color: colors[first % 3]!, color2: colors[(first + 1) % 3]!, color3: colors[(first + 2) % 3]! });
        batch = {};
      }
    }
    const [gx, gy] = point(0.73, 0.21);
    fx.shape(burst, { name: 'glint', at: lock - 0.04, dur: 0.31, pos: [gx, gy, 0.06],
      size: u => flare * k * smooth(u * 4) * smooth((1 - u) * 1.4), rot: tilt,
      color: 'accent', color2: 'core', glow: 0.78, p: { spikes: 4, sharp: 3, inner: 0.13, jitter: 0 } });
    fx.sound('hit', { at: lock, pitch: 1.6, volume: 0.42 });
    fx.signal('assembled', lock);
  },
});
