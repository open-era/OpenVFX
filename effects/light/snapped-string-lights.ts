import { defineEffect, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

const duration = 1.16;
const strandLife = 1.04;
const snap = 0.14;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export default defineEffect({
  id: 'light.snapped-string-lights',
  title: 'Snapped string lights sparking',
  category: 'light',
  use: 'Place the origin at the cut when a strand of festive bulbs snaps and its live ends spit sparks.',
  find: {
    en: ['snapped string lights sparking', 'broken fairy lights', 'severed festoon cable', 'holiday lights short circuit', 'sparks from torn wires'],
    zh: ['灯串断裂冒火花', '彩灯电线断开', '节日灯串短路', '断线电火花'],
  },
  events: ['hit.light', 'break.glass'],
  timing: 'once', duration, extent: 2.55, extentMax: 3.15,
  kind: 'cord', objects: ['bulbs'],
  params: {
    span: { default: 2.24, min: 1.85, max: 2.8, about: 'Distance from the break to either anchor.' },
    sag: { default: 0.72, min: 0.3, max: 1.24, about: 'Height of the anchors above the cut.' },
    gap: { default: 0.52, min: 0.23, max: 0.78, about: 'How far each frayed end pulls back.' },
    radius: { default: 0.15, min: 0.105, max: 0.19, about: 'Size of each hanging glass bulb and its socket.' },
    count: { default: 19, min: 8, max: 34, about: 'Number of sparks in the first shower.' },
    speed: { default: 5.6, min: 3.1, max: 7.5, about: 'Launch speed of the hottest sparks.' },
    arc: { default: 0.34, min: 0.18, max: 0.5, about: 'Seconds the electrical arc bridges the torn ends.' },
  },
  variants: {
    carnival: { about: 'Large candy-coloured bulbs on a deeply draped festival strand.', colors: ['#ff497b', '#5242bc', '#ffcc33'], params: { sag: 1.2, radius: 0.19, span: 2.7 } },
    fuse: { about: 'A tight strand throws a fast blue shower as the fuse blows.', colors: ['#48adff', '#3945bd', '#a9fff4'], speed: 1.3, params: { sag: 0.32, count: 32, speed: 7.4, gap: 0.75 } },
    brownout: { about: 'Small amber lamps go out slowly with just a few sputtering embers.', colors: ['#ff9b36', '#994849', '#ffe283'], speed: 0.78, params: { count: 8, speed: 3.3, radius: 0.115, arc: 0.2, gap: 0.28 } },
    submerged: { about: 'A severed cable underwater throws bright blue arcs while round bubbles rise from the bare ends.', colors: ['#37d3ff', '#155a8f', '#a8f5ff', '#f2feff'], gravity: -3, particleSize: 2.3, glow: 1.5, speed: 0.85, shapes: { spark: 'ring' }, parts: { bulbs: { off: true }, flash: { size: 0.45 } }, params: { count: 22, speed: 3.1, arc: 0.5, gap: 0.72, sag: 0.86, span: 2.45 } },
  },
  build(fx) {
    const { span, sag, gap, radius, count, speed, arc } = fx.p as Record<'span' | 'sag' | 'gap' | 'radius' | 'count' | 'speed' | 'arc', number>;
    const k = Math.sqrt(fx.intensity);
    const skew = fx.rand.range(-0.16, 0.16);
    const tilt = fx.rand.range(-0.22, 0.22);
    const vanish = keys([0, 1], [0.69, 1], [1, 0]);
    const elapsed = (u: number) => Math.max(0, strandLife * u - snap);
    // Measure along the cable from cut to anchor, so the glass and stripped leads share its recoil.
    function cable(side: number, s: number, u: number): [number, number] {
      const t = elapsed(u);
      const recoil = 1 - Math.exp(-8 * t) * Math.cos(17 * t);
      const drop = 1 - Math.exp(-5 * t) * Math.cos(10 * t);
      const curl = Math.sin(22 * t - 3 * s) * Math.exp(-5 * t) * clamp(t * 18);
      return [side * (span * s + (1 - s) * gap * recoil),
        (sag + side * skew) * s * s + (1 - s) * ((side * tilt - 0.42) * drop + side * 0.28 * curl)];
    }
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'cord', dur: strandLife, path: (s, u) => cable(side, s, u), segments: 22,
        head: 1, tail: 0, taper: () => 1, width: u => 0.108 * vanish(u), color: 'secondary', glow: 0 });
      for (const fork of [-1, 1]) {
        fx.ribbon({ name: 'cord', dur: strandLife, segments: 3, width: u => 0.032 * vanish(u),
          path: (s, u) => {
            const [x, y] = cable(side, 0, u);
            const reach = s * clamp(elapsed(u) * 18);
            return [x - side * 0.12 * reach, y + fork * 0.09 * reach * reach];
          }, color: ['secondary', 'accent', 'core'], glow: 0.35 });
      }
      for (let i = 0; i < 3; i++) {
        const s = (i + 0.63) / 3;
        const r = radius * fx.rand.range(0.93, 1.06);
        const shade = (i + (side > 0 ? 1 : 0)) % 2 ? 'accent' : 'primary';
        const swing = (u: number) => side * Math.sin(elapsed(u) * 18) * Math.exp(-4 * elapsed(u)) * (1 - s);
        const lamp = (u: number, depth: number): [number, number] => {
          const [x, y] = cable(side, s, u);
          const d = depth * r * vanish(u);
          return [x - d * swing(u), y - d];
        };
        const lit = (u: number) => clamp(1 - (elapsed(u) - 0.085 * i - (side < 0 ? 0.21 : 0.04)) * 6);
        fx.ribbon({ name: 'bulbs', dur: strandLife, head: 1, tail: 0, taper: () => 1, segments: 2, path: (v, u) => lamp(u, v * 1.55),
          width: u => r * 0.85 * vanish(u), color: 'secondary', glow: 0 });
        // A stack of circular cross-sections keeps the glass and filament in the cable batch.
        const round = (v: number) => Math.sqrt(Math.max(0, 4 * v * (1 - v)));
        fx.ribbon({ name: 'bulbs', dur: strandLife, segments: 12, taper: round,
          path: (v, u) => lamp(u, 0.9 + 2.2 * v), width: u => 2.1 * r * vanish(u),
          color: shade, glow: 0.24 });
        fx.ribbon({ name: 'bulbs', dur: strandLife, segments: 10, taper: round,
          path: (v, u) => lamp(u, 1.9 + (v - 0.5) * 1.37 * lit(u)),
          width: u => 1.3 * r * lit(u) * vanish(u), color: 'core', glow: 0.95 });
      }
    }
    const bends = Array.from({ length: 10 }, () => fx.rand.range(-1, 1));
    const bridge = (s: number, u: number): [number, number] => {
      const age = (snap + u * arc) / strandLife;
      const [x, y] = cable(-1, 0, age);
      const [a, b] = cable(1, 0, age);
      const j = Math.round(s * 9);
      const kink = (bends[j]! + Math.sin(j * 4 + u * 13)) * Math.sin(s * Math.PI);
      return [x + (a - x) * s, y + (b - y) * s + 0.19 * kink];
    };
    for (const color of ['primary', 'core'] as const) {
      fx.ribbon({ name: 'arc', at: snap, dur: arc, segments: 9, path: bridge, color, glow: 0.65,
        taper: () => 1, width: u => (color === 'core' ? 0.052 : 0.126) * k * (1 - u * u) });
    }
    fx.shape(burst, { name: 'flash', at: snap, dur: 0.21, color: 'core', color2: 'accent', glow: 0.9,
      rot: fx.rand.angle(), size: u => 0.88 * k * (1 - u) ** 2, p: { spikes: 7, inner: 0.28 } });
    fx.sprites({ name: 'sparks', at: snap, sprite: 'spark', count: count * fx.intensity,
      life: [0.21, 0.46], speed: [speed * 0.45, speed], drag: 3.2, gravity: 7.5,
      size: [0.056, 0.095], aspect: [1.6, 3.8], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], glow: 0.85 });
    for (const side of [-1, 1]) {
      const at = snap + arc * (side > 0 ? 0.62 : 0.94);
      const tip = cable(side, 0, at / strandLife);
      fx.shape(burst, { name: 'flash', at, dur: 0.18, pos: u => cable(side, 0, (at + 0.18 * u) / strandLife),
        size: u => 0.48 * k * (1 - u),
        color: 'accent', color2: 'core', rot: fx.rand.angle(), p: { spikes: 5 }, glow: 0.85 });
      fx.sprites({ name: 'sparks', at, from: { shape: 'point', at: tip }, sprite: 'spark',
        count: count * 0.44 * fx.intensity, life: [0.2, 0.43], speed: [0.9, speed * 0.63],
        drag: 3, gravity: 9, size: [0.052, 0.086], aspect: [1.4, 2.9], sizeOver: u => 1 - u * u,
        color: ['core', 'primary', 'secondary'], glow: 0.8 });
    }
    fx.feel({ at: snap, shake: 0.09 });
    fx.sound('pop', { at: snap, volume: 0.65, pitch: 1.1 });
    fx.sound('zap', { at: snap + 0.02, volume: 0.55, pitch: 1.35 });
    fx.sound('zap', { at: snap + arc * 0.94, volume: 0.29, pitch: 1.7 });
  },
});
