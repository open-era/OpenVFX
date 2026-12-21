import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

const turn = 2 * Math.PI;
const pivot = 2.82;
const duration = 3;

function smooth(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

// Orthographic view of a horizontal pan. Positive depth is away from the observer.
function project(x: number, y: number, z: number, scale: number): [number, number] {
  return [scale * x, scale * (y + 0.23 * z)];
}

export default defineEffect({
  id: 'ambient.weighing-scale', title: 'Weighing scale rocking to level', category: 'ambient',
  use: 'Place the foot on a counter when a trade or puzzle brings two weights into balance.',
  find: {
    en: ['weighing scale rocking to level', 'two pan balance settling', 'scales of justice', 'equal weights', 'beam balance swinging'],
    zh: ['天平左右摇摆后恢复平衡', '双盘天平', '公平交易', '称重平衡'],
  },
  events: ['ui.confirm'], timing: 'once', duration, extent: 2.7, extentMax: 3.15, center: [0, 1.7],
  kind: 'figure', objects: ['stand', 'beam', 'cords', 'pans', 'pivot'],
  params: {
    arm: { default: 1.73, min: 1.4, max: 2.05, about: 'Length of each arm from the fulcrum to the hook.' },
    drop: { default: 1.28, min: 1, max: 1.45, about: 'Vertical distance from the hook to the pan rim.' },
    radius: { default: 0.68, min: 0.48, max: 0.85, about: 'Radius of the round weighing pans.' },
    tilt: { default: 0.35, min: 0.15, max: 0.42, about: 'Initial beam angle in radians.' },
    swings: { default: 2.4, min: 1.4, max: 3.5, about: 'Number of rocking cycles before the beam comes to rest.' },
    damping: { default: 2.3, min: 1.2, max: 4, about: 'How quickly the beam loses its initial swing.' },
    gauge: { default: 1, min: 0.75, max: 1.45, about: 'Thickness of the post, crossbar and suspension cords.' },
    glints: { default: 9, min: 4, max: 18, about: 'Number of flecks that catch the light at balance.' },
  },
  variants: {
    jeweller: { about: 'A delicate little gold balance with a short precise swing.', scale: 0.8, speed: 1.22,
      colors: ['#ffc85c', '#995333', '#ffefac'], params: { arm: 1.45, radius: 0.5, tilt: 0.18, gauge: 0.8, drop: 1.06 } },
    merchant: { about: 'Large copper bowls swing slowly on a heavy market scale.', speed: 0.8,
      colors: ['#de874a', '#633453', '#7cddd1'], params: { radius: 0.84, gauge: 1.4, swings: 1.6, arm: 2, drop: 1.38 } },
    verdict: { about: 'A wide silver scale rocks sharply and seals the verdict with a shower of glints.',
      colors: ['#b4e5ff', '#4964ad', '#f8d15b'], params: { arm: 2.04, swings: 3.3, damping: 1.45, tilt: 0.42, glints: 18 } },
  },
  build(fx) {
    const { arm, drop, radius, tilt, swings, damping, gauge, glints } = fx.p as Record<
      'arm' | 'drop' | 'radius' | 'tilt' | 'swings' | 'damping' | 'gauge' | 'glints', number>;
    const calm = fx.reduced;
    const initial = fx.rand.sign() * tilt * fx.rand.range(0.91, 1) * (calm ? 0.26 : 1);
    const frequency = turn * (calm ? 0.85 : swings);
    const size = (u: number) => smooth(u / 0.075) * smooth((0.98 - u) / 0.15);
    const time = (u: number) => Math.max(0, (u - 0.065) / 0.635);
    const envelope = (t: number) => initial * Math.exp(-damping * t) * smooth((1 - t) / 0.34);
    const angle = (u: number) => envelope(time(u)) * Math.cos(frequency * time(u));
    const width = (w: number) => (u: number) => size(u) * w;
    const straight = () => 1;
    const coin = { radius: 0.74, hole: -0.1, bloom: 0 };

    fx.shape(disc, { name: 'stand', space: 'ground', size: [width(0.82), width(0.27)], color: 'secondary', p: coin });
    fx.mesh({ name: 'stand', geometry: 'dome', size: width(0.38), color: 'primary', color2: 'secondary',
      color3: 'accent', rim: 0.35, fallback: { shape: disc, spec: { size: [width(0.59), width(0.21)],
        pos: u => [0, 0.17 * size(u)], color: 'secondary', p: coin } } });
    fx.ribbon({ alpha: size, name: 'stand', path: (s, u) => project(0, 0.19 + s * (pivot - 0.19), 0, size(u)),
      width: width(0.25 * gauge), taper: s => 0.6 + 0.72 * (1 - s) ** 3, color: ['secondary', 'primary', 'secondary'], segments: 12 });
    fx.ribbon({ alpha: size, name: 'stand', path: (s, u) => project(-0.034 * gauge, 0.36 + s * (pivot - 0.45), 0, size(u)),
      width: width(0.045 * gauge), taper: straight, color: 'accent', segments: 2 });
    fx.shape(disc, { name: 'stand', pos: u => [0, (pivot - 0.32) * size(u)],
      size: [width(0.29 * gauge), width(0.11)], color: 'accent', p: coin });

    // Rotate a rigid beam about the knife edge. The suspension points stay on its tips.
    const axis = (x: number, y: number, u: number): [number, number] => {
      const a = angle(u);
      return [x * Math.cos(a) - y * Math.sin(a), pivot + x * Math.sin(a) + y * Math.cos(a)];
    };
    for (const side of [-1, 1]) {
      const hook = (u: number) => axis(side * arm, 0, u);
      // A delayed lateral swing and a smaller fore/aft swing share the same fixed length.
      const pan = (u: number): [number, number, number] => {
        const [x, y] = hook(u);
        const t = time(u);
        const sway = envelope(t) * Math.sin(frequency * t);
        const dx = -0.37 * drop * sway;
        const dz = side * 0.23 * drop * sway;
        return [x + dx, y - Math.sqrt(drop * drop - dx * dx - dz * dz), dz];
      };
      const rim = (s: number, u: number) => {
        const [x, y, z] = pan(u);
        return project(x + radius * Math.cos(turn * s), y, z + radius * Math.sin(turn * s), size(u));
      };
      for (const contact of [0.25, 7 / 12, 11 / 12]) {
        const rear = contact === 0.25;
        fx.ribbon({ alpha: size, name: 'cords', width: width((rear ? 0.052 : 0.083) * Math.sqrt(gauge)),
          color: rear ? 'secondary' : ['accent', 'primary', 'accent'],
          taper: straight, segments: 2, path: (s, u) => {
            const [x, y] = hook(u);
            const [a, b] = rim(contact, u);
            return [x * size(u) * (1 - s) + a * s, y * size(u) * (1 - s) + b * s];
          } });
      }
      fx.ribbon({ alpha: size, name: 'pans', segments: 32, color: ['secondary', 'primary', 'secondary'],
        width: width(radius * 0.57), taper: s => Math.sqrt(Math.max(0, 4 * s * (1 - s))),
        path: (s, u) => {
          const [x, y, z] = pan(u);
          return project(x + radius * (2 * s - 1), y - radius * 0.18 * 4 * s * (1 - s), z, size(u));
        } });
      fx.shape(disc, { name: 'pans', pos: u => { const [x, y, z] = pan(u); return project(x, y, z, size(u)); },
        size: [width(radius / coin.radius), width(radius * 0.23 / coin.radius)], color: 'secondary', p: coin });
      fx.ribbon({ alpha: size, name: 'pans', path: rim, width: width(0.066 * gauge), taper: straight,
        color: ['accent', 'primary', 'accent', 'core', 'accent'], segments: 36 });
      fx.shape(disc, { name: 'beam', pos: u => { const [x, y] = hook(u); return project(x, y, 0, size(u)); },
        size: width(0.12 * gauge), color: 'accent', p: coin });
    }
    for (const trim of [false, true]) {
      fx.ribbon({ alpha: size, name: 'beam', width: width((trim ? 0.045 : 0.17) * gauge), taper: s => 0.58 + 0.7 * Math.sin(Math.PI * s),
        color: trim ? 'accent' : ['primary', 'secondary', 'primary'], segments: 28, path: (s, u) => {
          const [x, y] = axis(arm * (2 * s - 1), (trim ? 0.045 * gauge : 0) - 0.09 * Math.sin(turn * s) ** 2, u);
          return project(x, y, 0, size(u));
        } });
    }
    fx.ribbon({ alpha: size, name: 'pivot', path: (s, u) => {
      const [x, y] = axis(0, 0.59 * s, u);
      return project(x, y, 0, size(u));
    }, width: width(0.2 * gauge), taper: s => 1 - s, color: 'accent', segments: 3 });
    for (const [r, color] of [[0.33, 'secondary'], [0.21, 'accent']] as const) {
      fx.shape(disc, { name: 'pivot', size: width(r * Math.sqrt(gauge)), pos: u => [0, pivot * size(u)], color, p: coin });
    }
    const level = duration * 0.7;
    fx.signal('level', level);
    fx.field({ name: 'glints', at: level, sprite: 'spark', count: Math.round(glints * fx.intensity),
      from3d: { shape: 'sphere', at: [0, pivot, 0], r: 0.36 }, speed: calm ? 0.55 : [1.8, 3.1], drag: 2.3,
      life: [0.32, 0.5], size: [0.085, 0.14], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.65 });
    fx.sound('hit', { at: 0.18, pitch: 0.85, volume: 0.16 });
    fx.sound('hit', { at: level, pitch: 1.65, volume: 0.32 });
  },
});
