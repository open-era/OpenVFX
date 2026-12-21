import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'shadow.assembler-paths',
  title: 'Waking assembler shadow paths',
  category: 'shadow',
  use: 'Place at the spindle of a dormant assembler as shadow tracks feed it power and the jaws clamp shut.',
  find: {
    en: ['waking assembler shadow paths', 'machine boot sequence', 'shadow tracks converge', 'assembly core waking up', 'power moving along dark circuits'],
    zh: ['装配机苏醒', '暗影路径汇聚', '机械核心启动', '阴影电路充能', '组装机通电'],
  },
  events: ['spawn', 'charge.release'],
  timing: 'once',
  duration: 1.6,
  extent: 3.25,
  extentMax: 4.2,
  kind: 'pathpulse',
  objects: ['jaws'],
  elemental: true,
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of separate tracks feeding the spindle.' },
    reach: { default: 2.85, min: 2.2, max: 3.7, about: 'Distance to the outer contacts.' },
    width: { default: 0.28, min: 0.17, max: 0.38, about: 'Width of each shadow and its lit edge.' },
    bend: { default: 0.44, min: 0.12, max: 0.75, about: 'Sideways step in each circuit track.' },
    hub: { default: 0.7, min: 0.5, max: 0.88, about: 'Radius of the locking head.' },
    travel: { default: 0.68, min: 0.48, max: 0.84, about: 'Seconds for the charge to reach the jaws.' },
    packet: { default: 0.24, min: 0.12, max: 0.4, about: 'Fraction of each path occupied by the moving pulse.' },
  },
  variants: {
    foundry: { about: 'Three thick copper feeds drive a slow heavy press.', colors: ['#ff8935', '#882640', '#ffe489'], params: { count: 3, width: 0.38, hub: 0.87, travel: 0.84 }, speed: 0.85 },
    microchip: { about: 'Fine green traces bring a miniature fabricator online in a hurry.', colors: ['#50ffac', '#135170', '#b5ffed'], params: { count: 8, width: 0.18, bend: 0.19, packet: 0.14 }, scale: 0.75, speed: 1.3 },
    occult: { about: 'Long violet elbows carry broad charges into a disembodied eye.', colors: ['#a27bff', '#412463', '#ff86eb'], params: { count: 5, bend: 0.74, reach: 3.55, packet: 0.39 }, parts: { jaws: { off: true } } },
  },
  build(fx) {
    const { count, reach, width, bend, hub, travel, packet } = fx.p as Record<'count' | 'reach' | 'width' | 'bend' | 'hub' | 'travel' | 'packet', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const phase = fx.rand.range(-0.32, 0.32);
    const lock = travel + 0.15;
    const radius = k * hub;
    const clamp = keys([0, 0], [0.22, 0.78], [0.68, 1], [0.89, 1], [1, 0]);
    const close = keys([0, 1.35], [0.68, 1.16], [0.86, 0.85], [1, 0.94]);
    for (let i = 0; i < n; i++) {
      const a = phase + i * 2 * Math.PI / n;
      const c = Math.cos(a), d = Math.sin(a);
      const outer = reach * fx.rand.range(0.86, 1.02);
      const elbow = fx.rand.range(0.28, 0.42);
      const at = 0.12 * i / n;
      // Each feeder takes one diagonal step on the floor before docking on a radial socket.
      const rail = (s: number, offset: number, z = 0): [number, number, number] => {
        const r = outer + (0.63 * hub - outer) * s;
        const y = bend * Math.min(1, Math.max(0, (elbow + 0.28 - s) / 0.28)) + offset;
        return [k * (r * c - y * d), k * (r * d + y * c), k * z];
      };
      const dur = lock + 0.36 - at;
      const head = (u: number) => Math.min(1, u * dur / (travel * 0.78));
      const tail = (u: number) => {
        const t = Math.min(1, Math.max(0, (u * dur - travel + 0.06) / (dur - travel - 0.01)));
        return t * t * (3 - 2 * t);
      };
      const weight = keys([0, 0], [0.13, 1], [0.68, 1], [1, 0]);
      const contactLife = travel + 0.19;
      fx.ribbon({ name: 'contacts', space: 'ground', at, dur: contactLife, segments: 2,
        path: (s, u) => rail(tail(u * contactLife / dur), (s - 0.5) * width * 1.95 * weight(u), 0.025),
        width: u => width * k * 0.88 * weight(u), taper: () => 1,
        color: ['primary', 'accent', 'primary'], glow: 0.23 });
      fx.ribbon({ name: 'edges', space: 'ground', at, dur, segments: 12, path: s => rail(s, 0.055 * width, 0.01), head, tail, taper: () => 1,
        width: u => k * width * 1.46 * weight(u), color: ['secondary', 'primary', 'secondary'], glow: 0.18 });
      fx.ribbon({ name: 'shadows', space: 'ground', at, dur, segments: 12, path: s => rail(s, 0, 0.03), head, tail, taper: () => 1,
        width: u => k * width * weight(u), color: fx.recoloured('shadows') ? 'secondary' : 'dark', glow: 0 });
      fx.ribbon({ name: 'charge', space: 'ground', at: at + 0.03, dur: travel, segments: 8,
        path: s => rail(s, 0.09 * width, 0.045 + 0.035 * Math.sin(Math.PI * s)),
        head: u => Math.min(1, (1 + packet) * u), tail: u => Math.max(0, (1 + packet) * u - packet),
        width: u => k * width * 0.58 * weight(u), color: ['primary', 'accent', 'core'], glow: 0.65 });
    }

    // The six opposing jaws overshoot their seats on the floor, then recoil to a hard stop.
    const life = 1.49;
    for (let j = 0; j < 6; j++) {
      const a = phase + j * Math.PI / 3;
      const c = Math.cos(a), d = Math.sin(a);
      const jaw = (s: number, u: number, inset: number, z: number): [number, number, number] => {
        const r = (close(Math.min(1, u * life / lock)) + inset) * radius;
        const y = (s - 0.5) * radius * 0.78;
        return [r * c - y * d, r * d + y * c, k * z];
      };
      fx.ribbon({ name: 'jaws', space: 'ground', dur: life, segments: 8, path: (s, u) => jaw(s, u, 0, 0.09),
        width: u => 0.53 * radius * clamp(u), taper: s => 1 - 0.4 * Math.pow(2 * s - 1, 6),
        color: ['secondary', 'primary', 'secondary'], glow: 0 });
      fx.ribbon({ name: 'jaws', space: 'ground', dur: life, segments: 8, path: (s, u) => jaw(s, u, -0.12, 0.14),
        width: u => 0.11 * radius * clamp(u), color: 'accent', glow: 0.3 });
    }
    const gate = keys([0, 0], [0.18, 1], [0.31, 0.78], [0.59, 0.86], [0.92, 0], [1, 0]);
    const iris = (s: number, u: number): [number, number, number] => [radius * (2 * s - 1) * gate(u) * 0.86, 0, 0.16 * k];
    fx.ribbon({ name: 'eye', space: 'ground', segments: 14, at: lock - 0.14, dur: 1.68 - lock, path: iris, taper: s => Math.sin(Math.PI * s),
      width: u => 1.18 * radius * gate(u), color: ['primary', 'accent', 'primary'], glow: 0.35 });
    fx.ribbon({ name: 'eye', space: 'ground', segments: 14, at: lock - 0.14, dur: 1.68 - lock,
      path: (s, u) => [0, (s - 0.5) * 0.94 * radius * gate(u), 0.21 * k], taper: s => Math.sin(Math.PI * s),
      width: u => 0.35 * radius * gate(u), color: 'core', glow: 0.75 });
    fx.sound('hit', { at: lock, volume: 0.54, pitch: 0.76 });
    fx.feel({ at: lock, shake: 0.07 });
  },
});
