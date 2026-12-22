import { defineEffect, ease, keys } from '../../core/index.ts';
import { ashNet } from '../../shapes/earth-mesh-ash-slide.ts';

type Controls = 'span' | 'sag' | 'depth' | 'cells' | 'thread' | 'slide' | 'count' | 'grain' | 'fall';

export default defineEffect({
  id: 'earth.mesh-ash-slide',
  title: 'Ash sliding off sagging mesh',
  category: 'earth',
  use: 'Place at the low point of a slack screen when a jolt sends ash down the weave and over the near cord.',
  find: {
    en: ['ash sliding off sagging mesh', 'soot slipping off a bowed net', 'shake ash off wire mesh', 'cinders spilling over a slack screen'],
    zh: ['灰烬从下垂的网面滑落', '铁丝网抖落积灰', '烟灰沿弯曲的网面滑下', '灰渣从松弛的筛网洒落'],
  },
  events: ['hit.light'], timing: 'once', duration: 2,
  extent: 1.98, extentMax: 2.54, center: [0, 0.06],
  kind: 'grains', objects: ['mesh'],
  params: {
    span: { default: 1.72, min: 1.28, max: 2.24, about: 'Distance from the centre of the net to each binding.' },
    sag: { default: 0.98, min: 0.48, max: 1.25, about: 'Drop from the supports to the low point of the loaded net.' },
    depth: { default: 0.74, min: 0.5, max: 0.91, about: 'Visible depth of the mesh from front cord to back cord.' },
    cells: { default: 10, min: 6, max: 14, about: 'Number of diamond openings along the net.' },
    thread: { default: 0.032, min: 0.022, max: 0.046, about: 'Thickness of the wire and its rolled edges.' },
    slide: { default: 0.79, min: 0.5, max: 0.98, about: 'Seconds for the outermost flakes to cross the weave.' },
    count: { default: 36, min: 15, max: 62, about: 'Number of ash scales with a proportional dusting of fines.' },
    grain: { default: 0.075, min: 0.05, max: 0.1, about: 'Half-width of a broad flake of ash.' },
    fall: { default: 8.8, min: 5, max: 10.6, about: 'Downward acceleration of the ash after it clears the cord.' },
  },
  variants: {
    sieve: { about: 'A tightly stretched fine sieve sheds a thin curtain of powder.', params: { sag: 0.49, cells: 14, thread: 0.022, count: 60, grain: 0.051, fall: 5.2 }, colors: ['#909aa0', '#485263', '#d4c9b8', '#f8f3e8'] },
    clinker: { about: 'A deep coarse sling tips out a handful of heavy charred flakes.', params: { span: 1.36, sag: 1.23, cells: 6, grain: 0.1, count: 18, thread: 0.045, fall: 10.6 }, colors: ['#af794e', '#523731', '#ff9a4d', '#edd3af'] },
    snap: { about: 'A broad net snaps clear in a single brisk shake.', speed: 1.28, params: { span: 2.22, depth: 0.56, slide: 0.5, cells: 12, count: 49 } },
  },
  build(fx) {
    const { span, sag, depth, cells, thread, slide, count, grain, fall } = fx.p as Record<Controls, number>;
    const calm = fx.reduced;
    const flex = keys([0, 0], [0.18, 0.12], [0.55, 0.04], [0.92, -0.23], [1.12, -0.12], [1.45, -0.16]);
    const bow = (t: number) => sag * (1 + (calm ? 0.26 : 1) * flex(t / slide));
    const release = (0.33 + 1.04 * slide) / fx.duration;
    const show = keys([0, 1], [release, 1], [release + 0.07, 0.93], [release + 0.28, 0], [1, 0]);
    const h = (sag + depth) * 0.5;
    // Match ashNet's exact s^2 = show(u) shrink (quad size * s / p_show = constant, cropped/scaled around [0, h]).
    const netPoint = (x: number, yNet: number, zOff: number, u: number): [number, number, number] => {
      const s = show(u);
      return [x * s, h + (yNet - h) * s, zOff * s];
    };
    const cordAlpha = (u: number) => (show(u) <= 0.002 ? 0 : 1);
    fx.shape(ashNet, {
      name: 'mesh', dur: fx.duration, pos: [0, h, 0], facing: 'upright', glow: 0,
      size: [u => (span + 0.22) * Math.sqrt(show(u)), u => (h + 0.34) * Math.sqrt(show(u))],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { span, sag, bow: u => bow(u * fx.duration), depth, cells: Math.round(cells), thread,
        show: u => Math.sqrt(show(u)), mute: fx.recoloured('mesh') ? 0 : 0.56 },
    });
    const halfD = depth * 0.22;
    const cordW = (u: number) => thread * 2.4 * show(u);
    const netCord = (yOff: number, zOff: number) => {
      fx.ribbon({
        name: 'mesh', dur: fx.duration, segments: 20, glow: 0,
        color: 'accent', taper: () => 1, width: cordW, alpha: cordAlpha,
        path: (t, u) => {
          const xn = -1 + 2 * t;
          const lip = sag - bow(u * fx.duration) * (1 - xn * xn);
          return netPoint(span * xn, lip + yOff, zOff, u);
        },
      });
    };
    netCord(0, halfD);
    netCord(depth, -halfD);
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'mesh', dur: fx.duration, segments: 6, glow: 0,
        color: 'accent', taper: () => 1,
        width: u => thread * 3.0 * show(u), alpha: cordAlpha,
        path: (t, u) => netPoint(side * span, sag + depth * t, halfD - 2 * halfD * t, u),
      });
    }

    // Each little bank straddles a few wires. Its grains separate as the net springs back.
    const banks = Array.from({ length: 7 }, (_, i) => ({
      x: (i - 3) * 0.26 + fx.rand.range(-0.075, 0.075),
      y: fx.rand.range(0.23, 0.76), delay: fx.rand.range(0.055, 0.23),
    }));
    for (const name of ['flakes', 'fines'] as const) {
      const fine = name === 'fines';
      const amount = Math.round(count * fx.intensity * (fine ? 2 : 1));
      const tinted = fx.recoloured(name, true);
      fx.sim({
        name,
        init(rng) {
          return Array.from({ length: amount }, (_, i) => {
            const bank = banks[i % banks.length]!;
            const start = bank.delay + rng.range(0, 0.09);
            const x = bank.x + rng.range(-0.13, 0.13);
            const y = bank.y + rng.range(-0.16, 0.16);
            const drift = fine ? 0.86 : 0.4;
            const end = x * (calm ? 0.78 : rng.range(0.18, fine ? 0.72 : 0.56)) + rng.range(-0.08, 0.08);
            const release = start + slide * (0.22 + 0.45 * Math.abs(x) + 0.4 * y);
            return {
              x, y, end, start, release, size: grain * rng.range(0.45, 1.05) * (fine ? 0.53 : 1) / Math.sqrt(fx.look.chunk),
              life: rng.range(0.51, 0.68), rot: rng.range(-0.55, 0.55), spin: rng.range(-7, 7),
              vx: ((end - x) * span * 0.67 + rng.range(-drift, drift)) * (calm ? 0.4 : 1), vy: 0,
              dx: 0, dy: 0, drag: fine ? rng.range(1.5, 2.7) : rng.range(0.35, 0.9), shade: rng.next(),
            };
          });
        },
        step(grains, dt, t, _rng, io) {
          for (const g of grains) {
            if (t > g.release && t < g.release + g.life) {
              const step = Math.min(dt, t - g.release);
              const damping = Math.exp(-g.drag * step);
              g.vx = (g.vx + io.wind * step) * damping;
              g.vy = (g.vy - fall * io.gravity * step * (calm ? 0.48 : 1)) * damping;
              g.dx += g.vx * step;
              g.dy += g.vy * step;
              if (io.floor) {
                const floor = io.floor.y - sag + bow(g.release) * (1 - g.end * g.end);
                if (g.dy < floor && g.vy < 0) {
                  g.dy = floor;
                  g.vy *= -io.floor.bounce;
                  g.vx *= 1 - io.floor.friction;
                }
              }
            }
          }
        },
        draw(grains, pen, t, io) {
          for (let i = 0; i < Math.round(grains.length * io.density); i++) {
            const g = grains[i]!;
            const air = Math.max(0, t - g.release);
            if (air < g.life) {
              const u = Math.min(1, Math.max(0, (t - g.start) / (g.release - g.start)));
              const run = ease.in(u);
              const lane = g.x + (g.end - g.x) * run;
              const lip = sag - bow(Math.min(t, g.release)) * (1 - lane * lane);
              const x = span * lane + g.dx;
              const y = lip + depth * g.y * (1 - run) + g.dy;
              const size = g.size * ease.out(Math.min(1, (1 - air / g.life) * 3.2));
              const rot = g.rot + Math.atan2(2 * sag * lane, span) + g.spin * air * (calm ? 0.15 : 1);
              const aspect = fine ? 1 : 1.22 + 0.4 * Math.sin(rot * 2);
              if (!fine) pen.mark({ x, y: y - size * 0.25, size: size * 1.13, rot, aspect, sprite: 'shard', color: 'secondary', glow: 0 });
              pen.mark({ x, y, size, rot, aspect, sprite: fine ? 'disc' : 'shard', glow: 0,
                color: tinted ? 'primary' : g.shade < 0.26 ? 'secondary' : g.shade < 0.4 ? 'accent' : 'core' });
            }
          }
        },
      });
    }
    fx.sound('whoosh', { at: slide * 0.55, pitch: 0.8, volume: 0.22 });
  },
});
