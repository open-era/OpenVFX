import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { teaLinen } from '../../shapes/tea-linen.ts';

const duration = 2.4;
const turn = (t: number, start: number, span: number) => ease.smooth(clamp01((t - start) / span));

export default defineEffect({
  id: 'ambient.dish-towel-double-fold',
  title: 'Dish towel folds itself twice',
  category: 'ambient',
  use: 'Play at the centre of a dish towel when it folds itself in half lengthwise and then in half across the middle.',
  find: {
    en: ['dish towel folds itself twice', 'self folding tea towel', 'fold kitchen linen in quarters', 'dishcloth folds in half twice'],
    zh: ['洗碗巾自动对折两次', '茶巾折成四层', '厨房毛巾自动折叠', '抹布连续对折'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 1.98, extentMax: 2.52,
  kind: 'deform', objects: [],
  params: {
    width: { default: 1.54, min: 1.24, max: 1.87, about: 'Half width of the open cloth.' },
    height: { default: 1.12, min: 0.92, max: 1.38, about: 'Half height of the open cloth.' },
    stroke: { default: 0.72, min: 0.52, max: 0.81, about: 'Seconds to turn each half over the crease.' },
    pause: { default: 0.19, min: 0.08, max: 0.27, about: 'Seconds the doubled towel rests before the cross fold.' },
    curl: { default: 0.47, min: 0.12, max: 0.81, about: 'Bend in radians as the loose hem follows the crease.' },
    slant: { default: 0.34, min: 0.16, max: 0.53, about: 'Angle of the towel to the viewer in radians.' },
    checks: { default: 3, min: 2, max: 5, about: 'Spacing of the woven checks in thread groups.' },
  },
  variants: {
    bistro: { about: 'A broad cream towel with close red checks folds at a brisk pace.', colors: ['#ffeaca', '#99273b', '#ef6353', '#fffbea'], params: { width: 1.8, checks: 2, stroke: 0.54, pause: 0.1 } },
    napkin: { about: 'A nearly square blue napkin makes two crisp, shallow turns.', colors: ['#bce6ee', '#274075', '#4781ad'], params: { width: 1.28, height: 1.28, curl: 0.14, slant: 0.18 } },
    softLinen: { about: 'A loose sage cloth bows deeply and lingers between folds.', colors: ['#b8d4ae', '#37625d', '#f7d07d'], params: { stroke: 0.8, pause: 0.26, curl: 0.8, checks: 5, slant: 0.49 } },
  },
  build(fx) {
    const { width, height, stroke, pause, curl, slant, checks } = fx.p as Record<
      'width' | 'height' | 'stroke' | 'pause' | 'curl' | 'slant' | 'checks', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const yaw = slant + fx.rand.range(-0.055, 0.055);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const size = Math.sqrt(fx.intensity) * (calm ? 0.82 : 1);
    const first = 0.17, second = first + stroke + pause;
    const spacing = Math.round(checks);
    // Four patches share the same material coordinates. The second hinge takes
    // both plies with it, reversing their order as the lower edge comes forward.
    for (const [name, side, row] of [
      ['back', -1, 1], ['sideFold', 1, 1], ['lowerEdge', -1, -1], ['crossFold', 1, -1],
    ] as const) {
      const envelope = (t: number) => size * (0.32 + 0.68 * ease.outCubic(clamp01(t / 0.16))) * (1 - turn(t, 2.02, 0.32));
      const foldX = (u: number) => side < 0 ? 1 : Math.cos(Math.PI * turn(u * duration, first, stroke));
      const foldY = (u: number) => row > 0 ? 1 : Math.cos(Math.PI * turn(u * duration, second, stroke));
      const lift = (u: number) => Math.sqrt(Math.max(0, 1 - (foldX(u) * foldY(u)) ** 2));
      fx.shape(teaLinen, {
        name, dur: duration, space: 'ground', rot: yaw, glow: 0,
        pos: u => {
          const t = u * duration;
          const x = width * (side * foldX(u) + turn(t, first, stroke)) * 0.5;
          const y = height * (row * foldY(u) - turn(t, second, stroke)) * 0.5;
          return [envelope(t) * (x * cy - y * sy), envelope(t) * (y * cy + x * sy)];
        },
        size: [u => width * 0.654 * Math.abs(foldX(u)) * envelope(u * duration),
          u => height * 0.654 * Math.abs(foldY(u)) * envelope(u * duration)],
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { sx: u => side * Math.sign(foldX(u)), sy: u => row * Math.sign(foldY(u)), checks: spacing, phase,
          shade: u => 1 - 0.25 * lift(u) - 0.08 * (side < 0 ? 1 : 0),
          bow: u => (calm ? 0 : curl * 0.09) * lift(u) },
      });
      if (row < 0 || side > 0) fx.sim({
        name, space: 'ground',
        init: () => 0,
        step() {},
        draw(_, pen, t, io) {
          const scale = envelope(t);
          const rise = lift(t / duration);
          if (scale <= 0 || rise < 0.01 || io.density <= 0) return;
          const a = turn(t, first, stroke), b = turn(t, second, stroke);
          const bend = calm ? 0.06 : curl;
          const nx = Math.max(4, Math.round(6 * Math.sqrt(Math.min(1, io.density))));
          const ny = Math.max(3, Math.round(4 * Math.sqrt(Math.min(1, io.density))));
          const dx = width / nx, dy = height / ny;
          for (let i = 0; i < nx; i++) {
            const u = (i + 0.5) / nx;
            for (let j = 0; j < ny; j++) {
              const v = (j + 0.5) / ny;
              const wave = Math.sin(phase + 4 * u * side + 2 * v * row);
              const f = side < 0 ? 0 : Math.PI * a + bend * Math.sin(Math.PI * a) * (0.65 - u + 0.23 * wave);
              const g = row > 0 ? 0 : Math.PI * b + bend * Math.sin(Math.PI * b) * (0.6 - v + 0.21 * wave);
              const x = side * u * width * Math.cos(f) + a * width * 0.5;
              const z = u * width * Math.sin(f) + (side > 0 ? a * 0.052 : 0) + 0.035 * wave;
              const y = row * v * height * Math.cos(g) + z * Math.sin(g) - b * height * 0.5;
              const front = v * height * Math.sin(g) + z * Math.cos(g) + (row < 0 ? b * 0.13 : 0);
              const hem = nx - i === 1 || ny - j === 1;
              const stripe = nx - i === 3;
              const warp = i % spacing === 0, weft = j % spacing === 0;
              const color = hem ? 'secondary' : stripe ? 'accent' : warp && weft ? 'secondary' : 'primary';
              pen.mark({ sprite: 'square', color, glow: 0,
                x: scale * (x * cy - y * sy), y: scale * (y * cy + x * sy), z: scale * (front + 0.05),
                size: scale * dx * (fx.look.solid ? 0.55 : 1.04) * ease.outCubic(clamp01(rise * 1.7)), aspect: dy / dx, rot: yaw + Math.PI * 0.5,
              });
            }
          }
        },
      });
    }
    for (const at of [first, second]) {
      fx.sound('whoosh', { at: at + stroke * 0.22, pitch: at === first ? 1.22 : 1.09, volume: 0.12 });
      fx.sound('hit', { at: at + stroke, pitch: at === first ? 0.87 : 0.73, volume: 0.1 });
    }
  },
});
