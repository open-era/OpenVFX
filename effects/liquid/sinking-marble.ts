import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { sinkingMarble } from '../../shapes/sinking-marble.ts';

export default defineEffect({
  id: 'liquid.sinking-marble', title: 'Sinking marble dye trails', category: 'liquid',
  use: 'Place at the waterline when a glass marble sinks, leaving twisting ribbons of dye suspended above it.',
  find: {
    en: ['colored liquid trails sinking marble', 'glass marble in water', 'sinking ball dye wake', 'underwater ink ribbons', 'marble trailing paint'],
    zh: ['玻璃弹珠下沉彩色拖尾', '弹珠入水', '彩墨飘带', '水下染料尾迹', '彩色液体拖尾'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.4, elemental: true,
  center: [0, -1.5], extent: 2.08, extentMax: 2.78, kind: 'trail', objects: ['marble'],
  params: {
    radius: { default: 0.39, min: 0.27, max: 0.52, about: 'Radius of the glass marble in units.' },
    depth: { default: 3.05, min: 2.25, max: 3.7, about: 'Distance the marble sinks in still water.' },
    drag: { default: 1.15, min: 0.75, max: 1.75, about: 'How slowly the marble picks up speed below the surface.' },
    width: { default: 0.19, min: 0.11, max: 0.29, about: 'Thickness of the individual dye streams.' },
    spread: { default: 0.5, min: 0.24, max: 0.82, about: 'Separation of the two outer plumes from the central thread.' },
    curl: { default: 0.24, min: 0.07, max: 0.39, about: 'Sideways roll of the liquid in the wake.' },
    beads: { default: 9, min: 3, max: 15, about: 'Number of loose drops of pigment beside the wake.' },
    ripple: { default: 1.22, min: 0.7, max: 1.66, about: 'Reach of the entry ripple across the surface.' },
  },
  variants: {
    lampOil: { about: 'A heavy amber marble drags a broad, slow veil through oil.', speed: 0.75,
      colors: ['#ff9635', '#972836', '#ffda61'], params: { width: 0.27, radius: 0.5, drag: 1.65, curl: 0.12, beads: 4 } },
    lagoon: { about: 'A small bead cuts quickly through turquoise water with a narrow wake.', speed: 1.35,
      colors: ['#17ddcd', '#2442ae', '#92fbd9'], params: { radius: 0.28, spread: 0.27, width: 0.12, depth: 3.6, drag: 0.8 } },
    inkBloom: { about: 'Violet and coral dye curls far out into the water in loose eddies.',
      colors: ['#ba5aff', '#5244da', '#ff6473'], params: { spread: 0.78, curl: 0.36, beads: 15, depth: 2.7 } },
    gourdSpirit: { about: 'A green-gold orb floats up off the surface and drifts on the breeze, trailing wide swirling ribbons.',
      gravity: -0.4, wind: 3, speed: 0.8, colors: ['#9fe36a', '#3d7f3a', '#ffd76a'],
      params: { curl: 0.39, spread: 0.82, width: 0.25, depth: 3.0, drag: 0.95, beads: 4, ripple: 0.95 } },
  },
  build(fx) {
    const { radius, depth, drag, width, spread, curl, beads, ripple } = fx.p as Record<
      'radius' | 'depth' | 'drag' | 'width' | 'spread' | 'curl' | 'beads' | 'ripple', number>;
    const calm = fx.reduced;
    const size = Math.sqrt(fx.intensity);
    const phase = TAU * fx.rand.next();
    const drop = depth * fx.look.gravity * (calm ? 0.55 : 1);
    const sway = curl * (calm ? 0.28 : 1);
    const dur = fx.duration;
    const progress = (u: number) => Math.pow(clamp01(u / 0.91), drag);
    const track = (t: number): Vec2 => [
      0.035 * fx.look.wind * t * t + sway * 0.52 * t * Math.sin(5 * t + phase), -drop * t,
    ];
    const ball = (u: number) => track(progress(u));
    const glass = (u: number) => radius * size * (0.74 + 0.26 * ease.outCubic(clamp01(u * 12)))
      * (1 - ease.smooth(clamp01((u - 0.77) / 0.18)));

    fx.shape(ring, {
      name: 'waterline', dur: 0.94, size: [ramp(radius, ripple, ease.outCubic), ramp(radius * 0.26, ripple * 0.2, ease.outCubic)],
      color: 'primary', color2: 'core', p: { radius: 0.82, width: ramp(0.26, 0), bloom: 0 }, alpha: u => 1 - u * u,
    });

    // Sample older positions along the descent. The oldest dye rolls out into a pair of returning hooks.
    const body = keys([0, 0], [0.13, 1], [0.58, 1], [0.78, 0.82], [0.96, 0]);
    const lanes = [-1, 1, 0];
    for (const lane of lanes) {
      const phi = phase + lane * 2.1 + fx.rand.next() * 0.48;
      const color = lane < 0 ? 'secondary' : lane > 0 ? 'accent' : 'primary';
      const point = (s: number, u: number): Vec2 => {
        const head = progress(u);
        const age = (1 - s) * Math.min(head, 0.71 + 0.07 * lane) * (1 - ease.smooth(clamp01((u - 0.72) / 0.25)));
        const [x, y] = track(head - age);
        const open = ease.outCubic(clamp01(age * 3));
        const roll = (9.2 + 1.2 * lane) * age + u * (calm ? 0.6 : 2.5) + phi;
        const curlBack = Math.sin(8.6 * age + phi) * open;
        return [x + lane * (0.52 * glass(u) * (1 - open) + spread * open * (0.78 + 0.3 * curlBack))
          + sway * open * (Math.sin(roll) + 0.32 * Math.sin(2.3 * roll)),
          y - drop * 0.044 * open * Math.cos(roll) * (1 - s)];
      };
      const taper = (s: number) => Math.sqrt(s) * (1.03 + 0.34 * Math.sin(13 * s + phi)) + 0.43 * Math.sin(Math.PI * s) ** 2;
      const thickness = (u: number) => width * size * body(u) * (lane === 0 ? 1.17 : 1);
      const tail = (u: number) => ease.smooth(clamp01((u - 0.8) / 0.15));
      const alpha = (u: number) => 1 - ease.smooth(clamp01((u - 0.84) / 0.11));
      fx.ribbon({ name: 'dye', dur, path: point, width: thickness, taper, tail, alpha, segments: 36, color, glow: 0.06 });
      fx.ribbon({
        name: 'filaments', dur, segments: 36, taper, tail, alpha, color: [color, 'core', color], glow: 0.12,
        width: u => 0.24 * thickness(u),
        path(s, u) {
          const [x, y] = point(s, u);
          const drift = sway * body(u) * Math.sin(7 * s + phi) * Math.sin(Math.PI * s);
          return [x - 0.27 * taper(s) * thickness(u) + drift, y];
        },
      });
    }

    const count = Math.max(1, Math.round(beads * fx.intensity));
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      const start = 0.1 + 0.54 * (i + fx.rand.next()) / count;
      const [x, y] = ball(start);
      const life = Math.min(0.94 - start, 0.28 + 0.22 * fx.rand.next()) * dur;
      fx.sprites({
        name: 'beads', sprite: 'mote', count: 1, at: start * dur, life,
        from: { shape: 'point', at: [x + side * radius * 0.65, y] },
        dir: side === 1 ? 0 : Math.PI, spread: 0.36, drag: 1.8,
        speed: spread * (1.5 + 1.65 * fx.rand.next()) * (calm ? 0.45 : 1), gravity: -0.26 * depth,
        size: [width * 0.28, width * 0.56], sizeOver: keys([0, 0.28], [0.23, 1], [0.94, 0]),
        color: side === 1 ? ['primary', 'accent'] : ['primary', 'secondary'], glow: 0.12,
      });
    }
    fx.shape(sinkingMarble, {
      name: 'marble', dur, pos: ball, size: u => glass(u) / 0.74,
      color: 'core', color2: 'secondary', color3: 'accent', p: { turn: u => phase + (calm ? 0.2 : 1.8) * progress(u) },
    });
    fx.sound('splash', { volume: 0.28, pitch: 1.28 });
    fx.sound('pop', { at: 0.31, volume: 0.16, pitch: 0.8 });
  },
});
