import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { coilBrush, woundWire } from '../../shapes/coil-brush-clean.ts';

const duration = 3.2;
const tau = 2 * Math.PI;
function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'tech.coil-brush-clean',
  title: 'Brushing a metal coil clean',
  category: 'tech',
  use: 'Place at the centre of a dirty coil during a repair to scrub each turn down to bright metal.',
  find: {
    en: ['brush scraping metal coil clean', 'wire brush on spiral spring', 'remove rust from a heating coil', 'scrub tarnished winding', 'polish coiled wire'],
    zh: ['刷净金属线圈', '钢丝刷除锈', '清理螺旋弹簧', '擦亮盘管', '刷掉加热线圈上的污垢'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.34, extentMax: 4.1, center: [0.41, 0.27],
  kind: 'trace', objects: ['coil', 'brush'],
  params: {
    radius: { default: 1.78, min: 1.32, max: 2.14, about: 'Radius of the spiral including space around the outer cut.' },
    turns: { default: 2.45, min: 1.65, max: 3.15, about: 'Windings traversed from the loose end to the centre.' },
    gauge: { default: 0.62, min: 0.4, max: 0.74, about: 'Fraction of the winding pitch occupied by round wire.' },
    pass: { default: 2.16, min: 1.6, max: 2.36, about: 'Seconds the brush spends in contact with the wire.' },
    brushSize: { default: 0.49, min: 0.35, max: 0.56, about: 'Size of the hand brush relative to the coil.' },
    grit: { default: 13, min: 5, max: 24, about: 'Grain frequency of the crust on the winding.' },
    chips: { default: 62, min: 26, max: 105, about: 'Number of rust flakes kicked out by the bristles.' },
    flick: { default: 1.32, min: 0.72, max: 1.96, about: 'Outward chip speed in coil radii per second.' },
  },
  variants: {
    copper: { about: 'A broad brush knocks thick verdigris off an open copper spiral.', colors: ['#f18d47', '#683622', '#50afa0', '#fff6ce'], params: { turns: 1.8, chips: 98, grit: 6, brushSize: 0.52 } },
    watchSpring: { about: 'A fine tool follows the tight turns of a small silver spring.', colors: ['#adccdf', '#38465b', '#af754b', '#f8ffff'], scale: 0.78, params: { gauge: 0.46, turns: 3.12, brushSize: 0.36, chips: 30, pass: 2.36 } },
    quickScrub: { about: 'A fast pass flings coarse scale from a stout industrial coil.', speed: 1.24, params: { pass: 1.68, gauge: 0.73, flick: 1.88, chips: 92, grit: 8 }, hue: 50 },
  },
  build(fx) {
    const { radius, turns, gauge, pass, brushSize, grit, chips, flick } = fx.p as Record<
      'radius' | 'turns' | 'gauge' | 'pass' | 'brushSize' | 'grit' | 'chips' | 'flick', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const start = fx.rand.range(-3.4, -2.8);
    const phase = fx.rand.range(0, tau);
    const calm = fx.reduced;
    const contact = 0.21;
    const finish = contact + pass;
    const size = (u: number) => r * smooth(u * duration / 0.17) * smooth((3.12 - u * duration) / 0.43);
    const wire = { turns, start, gauge: gauge * 0.36 / turns };
    // A slight hesitation between pushes, without scrubbing backwards over clean metal.
    const sweep = (t: number) => t - (calm ? 0 : 0.011) * Math.sin(10 * tau * t);
    const angle = (t: number) => start + tau * turns * sweep(t);
    const reach = (t: number) => r * (0.86 - 0.72 * sweep(t));
    fx.shape(woundWire, {
      name: 'coil', space: 'ground', pos: [0, 0, 0.02], size, dur: duration, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { ...wire, gleam: u => calm ? -2 : -1.28 + 2.56 * smooth((u * duration - finish) / 0.44) },
    });
    // Raised gleaming highlight ribbon traces the freshly scrubbed spiral just above the coil floor plane.
    fx.ribbon({
      name: 'coil', space: 'ground', dur: duration, segments: 72,
      path: (s, u): Vec3 => {
        const sc = size(u) / Math.max(0.001, r);
        const a = start + tau * turns * s;
        const rad = r * (0.86 - 0.72 * s) * sc;
        return [rad * Math.cos(a), rad * Math.sin(a), 0.065 * r * sc];
      },
      head: u => Math.max(0, Math.min(1, sweep((u * duration - contact) / pass))),
      tail: 0,
      width: u => 0.75 * wire.gauge * size(u),
      taper: s => 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, s))) ** 0.4,
      color: ['primary', 'core', 'primary'],
      alpha: u => smooth((u * duration - contact) / 0.12) * smooth((3.12 - u * duration) / 0.35),
      glow: 0.35,
    });
    fx.shape(woundWire, {
      name: 'scale', space: 'ground', pos: [0, 0, 0.045], size, dur: duration, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
      p: { ...wire, crust: 1, grit, clean: u => sweep((u * duration - contact) / pass) },
    });

    const tilt = (t: number) => 0.64 + (calm ? 0 : 0.13 * Math.cos(angle(t)) + 0.035 * Math.sin(phase + 10 * tau * t));
    const toolPass = calm ? pass * 0.065 : pass;
    const grip = (t: number) => r * brushSize * smooth((t * pass + 0.1) / 0.14) * smooth((toolPass - t * pass + 0.16) / 0.16);
    const time = (u: number) => (u * (toolPass + 0.26) - 0.10) / pass;
    const point = (u: number) => Math.max(0, Math.min(toolPass / pass, time(u)));
    fx.shape(coilBrush, {
      name: 'brush', space: 'ground', at: contact - 0.10, dur: toolPass + 0.26, size: u => 1.25 * grip(time(u)),
      pos: (u): Vec3 => {
        const t = point(u);
        const offset = 0.82 * grip(time(u));
        return [reach(t) * Math.cos(angle(t)) + offset * Math.cos(tilt(t)),
          reach(t) * Math.sin(angle(t)) + offset * Math.sin(tilt(t)),
          0.11 * r];
      },
      rot: u => tilt(point(u)), color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { bend: u => calm ? 0 : -0.11 * Math.cos(angle(point(u)) - tilt(point(u))), fan: 0.29 + gauge * 0.26 },
    });
    // Short bursts originate on the centreline at their actual emission times and arc up off the coil.
    const sprays = Math.ceil(turns * 10);
    const speed = r * flick * (calm ? 0.32 : 1);
    for (let i = 0; i < sprays; i++) {
      const t = (i + fx.rand.range(0.2, 0.8)) / sprays;
      const a = angle(t);
      const x = reach(t) * Math.cos(a);
      const y = reach(t) * Math.sin(a);
      fx.sprites({
        name: 'chips', space: 'ground', at: contact + t * pass, count: chips * fx.intensity / sprays,
        from: { shape: 'disc', at: [x, y], r: 0.043 * r }, sprite: 'shard',
        depthOffset: p => (0.07 + p.r[3]! * 0.18 + Math.sin(p.u * Math.PI) * 0.42) * r,
        dir: a + 0.46, spread: 1.38, speed: [0.85 * speed, 1.36 * speed], gravity: 3.8 * r, drag: 2.55,
        life: [0.17, 0.285], size: [0.031 * r, 0.057 * r], aspect: [1.1, 1.85],
        sizeOver: u => 1 - smooth(u), color: ['accent', 'primary', 'secondary'], glow: 0,
      });
    }
    for (let i = 0; i < 5; i++) {
      fx.sound('sweep', { at: contact + i * pass / 5, volume: 0.18, pitch: 1.06 + i * 0.084 });
    }
    fx.signal('clean', finish);
    fx.sound('hit', { at: finish, pitch: 1.72, volume: 0.16 });
  },
});
