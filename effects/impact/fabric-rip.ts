import { defineEffect, ease } from '../../core/index.ts';
import { tornWeave } from '../../shapes/torn-weave.ts';

const unit = (x: number) => Math.min(1, Math.max(0, x));

export default defineEffect({
  id: 'impact.fabric-rip',
  title: 'Ripping fabric and falling threads',
  category: 'impact',
  use: 'Place at the tear in a banner, sleeve or sail as the weave splits and loose yarn floats down.',
  find: {
    en: ['ripping fabric threads floating down', 'cloth tearing apart', 'frayed textile', 'snapping stitches', 'loose yarn drifting down', 'shredded banner'],
    zh: ['布料撕裂', '断线飘落', '织物裂开', '布边脱线', '碎线头缓缓落下'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.65, extent: 1.86, extentMax: 2.55, center: [0, -0.42],
  kind: 'strips', objects: ['cloth'],
  params: {
    span: { default: 1.56, min: 1.12, max: 1.88, about: 'Half size of the cloth and the line where the yarn breaks.' },
    gap: { default: 0.26, min: 0.14, max: 0.4, about: 'How far the frayed edges recoil from the cut.' },
    ripTime: { default: 0.4, min: 0.26, max: 0.54, about: 'Seconds for the split to travel from hem to hem.' },
    count: { default: 16, min: 8, max: 24, about: 'Number of separate strands released by the tear.' },
    length: { default: 0.56, min: 0.32, max: 0.78, about: 'Length of a loose strand before it curls.' },
    curl: { default: 0.16, min: 0.06, max: 0.28, about: 'Depth of the waves in the freed yarn.' },
    weight: { default: 4.2, min: 2.3, max: 5.5, about: 'Downward acceleration of the yarn and lint.' },
    spread: { default: 1.3, min: 0.65, max: 1.8, about: 'Sideways speed as each snapped thread springs free.' },
  },
  variants: {
    silk: { about: 'Fine long strands drift slowly from a narrow piece of silk.', colors: ['#c68dec', '#684498', '#ffd2ee'], params: { weight: 2.4, length: 0.76, span: 1.22, curl: 0.09, count: 10 }, speed: 0.82 },
    canvas: { about: 'A broad sheet of heavy canvas rips quickly into short coarse fibers.', colors: ['#e6ae71', '#884427', '#fff0b4'], params: { gap: 0.38, ripTime: 0.28, weight: 5.3, length: 0.36, span: 1.8, count: 22 } },
    unravel: { about: 'Show only the curling yarn and lint over an existing piece of fabric.', parts: { cloth: { off: true } }, params: { curl: 0.25, count: 20, spread: 1.6, ripTime: 0.51 } },
  },
  build(fx) {
    const { span, gap, ripTime, count, length, curl, weight, spread } = fx.p as Record<'span' | 'gap' | 'ripTime' | 'count' | 'length' | 'curl' | 'weight' | 'spread', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const clothTime = ripTime + 0.46;
    const size = span * k;
    // The two halves of the cloth fold back from the tear like a pair of flaps, so the rip opens in depth.
    for (const half of [-1, 1]) {
      fx.shape(tornWeave, {
        name: 'cloth', dur: clothTime, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        facing: [half * 0.3, 0, 0.954], pos: [0, 0, 0],
        p: { phase, gap, half, front: u => u * clothTime / ripTime - 0.04,
          roll: u => 1.1 * unit((u * clothTime - ripTime - 0.09) / 0.35) ** 2 },
      });
    }

    // A few stubborn picks stretch across the slit before snapping in two.
    for (let i = 0; i < 6; i++) {
      const row = (i + 0.5) / 6;
      const at = (row + 0.04) * ripTime;
      const y = (0.32 - 0.64 * row) * size;
      const bend = fx.rand.range(-0.08, 0.08) * size;
      const dur = Math.min(ripTime * 0.56, ripTime + 0.16 - at);
      for (const side of [-1, 1]) {
        fx.ribbon({
          name: 'fray', at, dur, segments: 9, color: i % 2 ? ['accent', 'primary'] : ['core', 'secondary'],
          path: (s, u) => {
            const snap = ease.outCubic(unit((u - 0.49) / 0.51));
            const reach = (gap + 0.09) * size * u * u * (3 - 2 * u);
            const x = side * reach * (s + (1 - s) * snap * 0.72);
            // The snapped ends spring out of the weave toward the viewer.
            return [x, y + bend * (1 - s) * (1 - u) - snap * (1 - s) * size * 0.095, size * (0.02 + 0.14 * snap * (1 - s))];
          },
          width: u => 0.033 * k * unit(u * 9) * unit((1 - u) * 4), glow: 0,
        });
      }
    }

    // Track each yarn's centre under drag; a travelling bend down its length
    // lags its roll, so both ends flutter without detaching from the strand.
    const n = Math.max(1, Math.round(count * fx.intensity));
    const yarn = Array.from({ length: n }, (_, i) => {
      const row = (i * 0.618034 + fx.rand.range(0, 0.09)) % 1;
      const side = fx.rand.sign();
      const at = (row + 0.26) * ripTime;
      return { at, life: Math.min(1.57 - at, fx.rand.range(0.83, 1.19)),
        x: side * size * gap * 0.35, y: size * (0.32 - row * 0.64),
        vx: side * spread * fx.rand.range(0.45, 1.3) * k, vy: fx.rand.range(-0.22, 0.48) * k,
        drag: fx.rand.range(1.05, 2.35),
        angle: fx.rand.range(-0.62, 0.62), spin: fx.rand.range(-3.4, 3.4), phase: fx.rand.angle(),
        len: length * k * fx.rand.range(0.62, 1.3),
        width: fx.rand.range(0.021, 0.034) * k * (1 + 0.68 * fx.look.edge),
        color: (['primary', 'secondary', 'accent', 'core'] as const)[i % 4]!,
      };
    });
    fx.sim({
      name: 'threads',
      init: () => yarn.map(thread => ({ ...thread })),
      step(threads, dt, t, _rng, io) {
        for (const q of threads) {
          const age = t - q.at;
          if (age >= 0 && age < q.life) {
            q.vx += (io.wind + 2.9 * k * Math.sin(age * 8 + q.phase) - q.drag * q.vx) * dt;
            q.vy -= (weight * k * io.gravity + q.drag * q.vy) * dt;
            q.x += q.vx * dt;
            q.y += q.vy * dt;
            if (io.floor && q.y < io.floor.y && q.vy < 0) {
              q.y = io.floor.y;
              q.vy *= -io.floor.bounce;
              q.vx *= 1 - io.floor.friction;
            }
          }
        }
      },
      draw(threads, pen, t, io) {
        for (let i = 0; i < Math.round(threads.length * io.density); i++) {
          const q = threads[i]!;
          const age = t - q.at;
          const u = age / q.life;
          if (u > 0 && u < 1) {
            const f = unit(u * 9) * unit((1 - u) * 3.4);
            const turn = q.angle + q.spin * age + 0.38 * Math.sin(age * 6 + q.phase);
            const c = Math.cos(turn), s = Math.sin(turn);
            let x0 = 0, y0 = 0;
            for (let j = 0; j <= 9; j++) {
              const a = j / 9 - 0.5;
              const b = curl * Math.sin(7 * a + q.phase + age * 5) * (0.7 + 0.3 * Math.cos(age * 7));
              const x = q.x + q.len * f * (a * c - b * s);
              const y = Math.max(io.floor?.y ?? -Infinity, q.y + q.len * f * (a * s + b * c));
              if (j > 0) {
                const size = q.width * f * (1 - a * a);
                pen.mark({ x: (x0 + x) / 2, y: (y0 + y) / 2, size, sprite: 'disc', color: q.color,
                  rot: Math.atan2(y - y0, x - x0), aspect: 1.06 + Math.hypot(x - x0, y - y0) / (2 * size), glow: 0 });
              }
              x0 = x;
              y0 = y;
            }
          }
        }
      },
    });
    fx.sprites({
      name: 'lint', sprite: 'mote', count: count * 1.6 * fx.intensity, at: ripTime * 0.27, emit: ripTime,
      from: { shape: 'line', from: [0, -0.25 * size], to: [0, 0.25 * size] }, life: [0.35, 0.82],
      speed: [0.45 * spread * k, 1.85 * spread * k], drag: 3.1, gravity: weight * k,
      depthOffset: p => (p.r[3] - 0.3) * 1.1 * size * (0.3 + 0.7 * p.u),
      size: [0.023 * k, 0.052 * k], sizeOver: u => (1 - u * u), aspect: [1.1, 2.2], spin: [-5, 5],
      color: ['accent', 'primary', 'secondary'], glow: 0.1,
    });
    fx.sound('hit', { at: ripTime * 0.31, volume: 0.27, pitch: 1.5 });
  },
});
