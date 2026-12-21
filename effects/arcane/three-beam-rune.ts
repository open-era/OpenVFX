import { defineEffect, ease, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));
const roles = ['primary', 'secondary', 'accent'] as const;
const rays = ['leftRay', 'rightRay', 'lowerRay'] as const;

export default defineEffect({
  id: 'arcane.three-beam-rune',
  title: 'Three-beam rune',
  category: 'arcane',
  use: 'Place at the seal when three sources of magic converge to inscribe a single floating rune.',
  find: {
    en: ['three colored beams form rune', 'three rays meet and trace a glyph', 'tricolor sigil', 'converging spell beams'],
    zh: ['三色光束汇成符文', '三道光线交汇', '魔法符印绘制'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 1.65, elemental: true,
  extent: 2.55, extentMax: 3.35,
  kind: 'glyph', objects: [],
  params: {
    reach: { default: 2.1, min: 1.75, max: 2.85, about: 'Distance from the three light sources to the knot.' },
    beamWidth: { default: 0.15, min: 0.08, max: 0.24, about: 'Thickness of each incoming ray.' },
    arrival: { default: 0.38, min: 0.26, max: 0.53, about: 'Seconds before all three tips touch.' },
    radius: { default: 1.34, min: 0.92, max: 1.65, about: 'Half the height of the finished rune.' },
    span: { default: 1, min: 0.73, max: 1.27, about: 'Opens the two prongs and the eye of the rune.' },
    stroke: { default: 0.108, min: 0.073, max: 0.15, about: 'Weight of the engraved lines relative to the rune radius.' },
    count: { default: 20, min: 6, max: 38, about: 'Number of flecks thrown out as the rays meet.' },
  },
  variants: {
    prism: { about: 'A broad jewel in three saturated colors for a completed puzzle.',
      colors: ['#ff4177', '#49cbff', '#ffce39'], params: { span: 1.22, radius: 1.58, beamWidth: 0.21 } },
    quickSeal: { about: 'A small narrow mark for a fast spell cast.', speed: 1.35, scale: 0.78,
      params: { reach: 1.8, arrival: 0.28, span: 0.78, count: 8 } },
    etched: { about: 'Thin threads slowly write a tall winter-blue inscription.', speed: 0.79,
      colors: ['#77eeff', '#9277ff', '#418bff'], params: { stroke: 0.077, reach: 2.65, arrival: 0.5, beamWidth: 0.09 } },
  },
  build(fx) {
    const { reach, beamWidth, arrival, radius, span, stroke, count } = fx.p as
      Record<'reach' | 'beamWidth' | 'arrival' | 'radius' | 'span' | 'stroke' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const flat = fx.look.solid > 0;
    const lean = fx.rand.range(-0.09, 0.09);
    const drawTime = 0.46;
    const rayLife = arrival + 0.39;
    const rayWidth = beamWidth * k;
    const rayHead = (u: number) => unit(u * rayLife / arrival) ** 1.4;
    const rayTail = (u: number) => unit((u * rayLife - arrival - 0.08) / 0.31) ** 1.6;

    // Tail-to-tip diamond strokes batch with the shaft and follow the same clock.
    // The rays approach from two different sides of the seal plane and from below it.
    for (let i = 0; i < 3; i++) {
      const color = roles[i]!;
      const name = rays[i]!;
      const angle = (i === 0 ? 5 / 6 : i === 1 ? 1 / 6 : -0.5) * Math.PI + lean + fx.rand.range(-0.05, 0.05);
      const d = reach * k * fx.rand.range(0.95, 1.02);
      const x = Math.cos(angle) * d, y = Math.sin(angle) * d;
      const z = d * (i === 0 ? -0.45 : i === 1 ? 0.52 : 0.16);
      const path = (s: number): [number, number] => [x * (1 - s), y * (1 - s)];
      const tip = (u: number) => path(rayHead(u));
      const band = (u: number) => rayWidth * (1 - rayTail(u)) * (0.74 + 0.26 * rayHead(u));
      fx.ribbon({ name, dur: rayLife, path, head: rayHead, tail: rayTail, segments: 12,
        width: band, taper: s => 0.5 + 0.65 * Math.sin(s * 2.2), color, glow: 0.68 });
      fx.ribbon({ name, dur: rayLife, path, head: rayHead, tail: rayTail, segments: 12,
        width: u => band(u) * 0.24, taper: s => 0.45 + 0.55 * s, color: [color, 'core'], glow: 0.85 });
      if (!flat) fx.shape(glow, { name, dur: rayLife, pos: tip, color, glow: 1,
        size: u => 3.2 * band(u), alpha: u => 0.64 * (1 - rayTail(u)) });
      fx.ribbon({ name, dur: rayLife, color: [color, 'core', color], glow: 0.85,
        path: (s, u) => [tip(u)[0] + (s - 0.5) * band(u) * 2, tip(u)[1]], segments: 4,
        taper: s => 1 - Math.abs(2 * s - 1), width: u => band(u) * 2.4 });
      fx.field({ name: 'threads', from3d: { shape: 'sphere', at: [x, y, z], r: rayWidth * 0.84 },
        dir: angle + Math.PI, tilt: Math.atan2(-z, d), spread: 0.095, speed: Math.hypot(d, z) / arrival,
        count: count * fx.intensity, emit: 0.2, life: arrival, sprite: 'spark', color: [color, color, 'core'],
        size: [rayWidth * 0.16, rayWidth * 0.34], aspect: [1.6, 3.5], sizeOver: keys([0, 0], [0.22, 1], [0.8, 0.9], [1, 0]), glow: 0.85 });
    }

    fx.field({ name: 'sparks', at: arrival, from3d: { shape: 'sphere', r: R * 0.065 },
      sprite: 'mote', count: count * fx.intensity, life: [0.36, 0.68], speed: [2.1 * R, 4.2 * R], drag: 3.1,
      size: [0.035 * R, 0.065 * R], sizeOver: u => (1 - u) ** 1.7, gravity: 0.65,
      color: ['core', 'accent', 'primary'], glow: 0.92 });

    // Each pen travels out from the junction. The two halves of the eye lock at the apex.
    const lines: [number, number, number, number, number, number, number][] = [
      [2, 0, 0, 0, -0.95, 0, 0.83],
    ];
    for (const side of [-1, 1]) {
      const pen = side === -1 ? 0 : 1;
      lines.push([pen, 0, 0, side * 0.36, 0.44, 0, 0.45],
        [pen, side * 0.36, 0.44, 0, 0.94, 0.45, 0.55],
        [pen, 0, -0.32, side * 0.69, 0.19, 0.28, 0.47],
        [pen, side * 0.69, 0.19, side * 0.69, 0.52, 0.75, 0.25],
        [2, 0, -0.6, side * 0.24, -0.78, 0.55, 0.22],
        [2, side * 0.24, -0.78, 0, -0.98, 0.77, 0.23]);
    }
    const vanish = (t: number) => unit((t - 1.14) / 0.4);
    for (const [pen, x, y, endX, endY, start, length] of lines) {
      const at = arrival + start * drawTime;
      const dur = 1.55 - at;
      const color = roles[pen]!;
      const name = pen === 2 ? 'staff' : y < 0 || Math.abs(x) > 0.6 ? 'prongs' : 'eye';
      const path = (s: number): [number, number] => {
        const height = y + s * (endY - y);
        return [R * (span * (x + s * (endX - x)) - lean * height), R * height];
      };
      const head = (u: number) => unit(u * dur / (drawTime * length));
      const tail = (u: number) => unit((vanish(at + u * dur) - start) / length);
      const width = (u: number) => R * stroke * (1 - vanish(at + u * dur) ** 4) * (1.18 - 0.18 * ease.outCubic(unit(u * 4)));
      const travel = drawTime * length;
      const nib = (u: number) => R * stroke * unit((1 - u) * (travel + 0.095) / 0.095);
      fx.ribbon({ name, at, dur: travel + 0.095, color: [color, 'core', color], glow: 0.9,
        path: (s, u) => {
          const [px, py] = path(unit(u * (travel + 0.095) / travel));
          return [px + (s - 0.5) * nib(u) * 1.6, py];
        },
        segments: 4, taper: s => 1 - Math.abs(2 * s - 1), width: u => 1.85 * nib(u) });
      fx.ribbon({ name, at, dur, path, head, tail, width, segments: 4, taper: () => 1, color, glow: 0.57 });
      fx.ribbon({ name, at, dur, path, head, tail, width: u => width(u) * 0.22,
        segments: 4, taper: () => 1, color: 'core', glow: 0.85 });
    }
    fx.sound('rise', { volume: 0.42 });
    fx.sound('sparkle', { at: arrival, volume: 0.65 });
    fx.signal('sealed', arrival + drawTime);
  },
});
