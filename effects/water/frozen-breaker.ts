import { defineEffect, ease } from '../../core/index.ts';

const unit = (x: number) => Math.max(0, Math.min(x, 1));
const smooth = (x: number) => ease.smooth(unit(x));
const cubic = (a: number, b: number, c: number, d: number, t: number) => {
  const v = 1 - t;
  return a * v ** 3 + 3 * b * v * v * t + 3 * c * v * t * t + d * t ** 3;
};

export default defineEffect({
  id: 'water.frozen-breaker',
  title: 'Surf freezing mid-curl',
  category: 'water',
  use: 'Place at the waterline when a cold spell arrests a breaking wave and turns its whitecap into ice.',
  find: {
    en: ['surf slows to frozen foam', 'wave freezing mid curl', 'breaking wave stops', 'icy whitecap', 'frost locks the surf'],
    zh: ['浪花减速冻结', '海浪凝固', '冰封浪尖', '冻结的泡沫', '卷浪结冰'],
  },
  events: ['spell.cast'], elemental: true, timing: 'once', duration: 2.4,
  extent: 2.15, extentMax: 2.85, center: [0, 1], kind: 'sweep', objects: [],
  params: {
    span: { default: 1, min: 0.76, max: 1.25, about: 'Horizontal reach of the breaker and its wake.' },
    height: { default: 1.85, min: 1.35, max: 2.3, about: 'Height of the whitecap above the waterline.' },
    curl: { default: 0.54, min: 0.32, max: 0.69, about: 'Fraction of the wave height rolled back under the lip.' },
    brake: { default: 1.18, min: 0.88, max: 1.48, about: 'Seconds until the moving crest comes to rest.' },
    foam: { default: 0.24, min: 0.15, max: 0.34, about: 'Thickness of the scalloped cap of froth.' },
    count: { default: 42, min: 15, max: 85, about: 'Number of loose droplets flung from the crest.' },
    frost: { default: 0.42, min: 0.21, max: 0.65, about: 'Length of the crystal teeth along the frozen lip.' },
  },
  variants: {
    shorebreak: { about: 'A low, broad wave freezes quickly in the shallows.', params: { span: 1.24, height: 1.38, brake: 0.93, curl: 0.37 }, speed: 1.15 },
    glacier: { about: 'A towering blue wall takes longer to lock into tall ice crystals.', colors: ['#50bcec', '#164280', '#b7f6ff', '#f6ffff'], params: { height: 2.27, frost: 0.64, brake: 1.46, foam: 0.31 }, speed: 0.8 },
    spindrift: { about: 'A narrow barrel throws a cloud of spray off a thin foamy edge.', params: { span: 0.82, count: 82, foam: 0.16, curl: 0.67 }, parts: { spray: { size: 1.35 } } },
  },
  build(fx) {
    const { span, height, curl, brake, foam, count, frost } = fx.p as Record<'span' | 'height' | 'curl' | 'brake' | 'foam' | 'count' | 'frost', number>;
    const phase = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.32 : 1;
    const stop = brake / fx.duration;
    const roll = (u: number) => 1 - calm * (1 - unit(u / stop)) ** 2;
    const ebb = (u: number) => 1 - smooth((u - 0.76) / 0.2);
    const body = (u: number) => smooth(u / 0.12) * ebb(u);
    // Two joined cubics: an accelerating slope and a lip folding back on itself.
    // The water and its foam share one decelerating clock; the ice stays on that contour.
    const face = (s: number, u: number, inset = 0): [number, number] => {
      const r = roll(u);
      const t = s < 0.58 ? s / 0.58 : (s - 0.58) / 0.42;
      const h = height * (0.19 + 0.81 * r) - inset;
      const x = s < 0.58 ? cubic(-1.96, -0.62, -1.03 + inset, 0.34, t)
        : cubic(0.34, 1.55 - inset, 1.37 - inset, 0.76 + 0.5 * (1 - r), t);
      const y = s < 0.58 ? cubic(0, 0.08, h, h, t) : h - height * curl * r * cubic(0, 0, 1.17, 0.97, t);
      return [span * (x - (1 - r) * 1.35 * s), y * ebb(u)];
    };
    for (let i = 0; i < 3; i++) {
      fx.ribbon({ alpha: ebb, name: 'wash', space: 'ground', segments: 24, color: i === 0 ? 'secondary' : 'primary',
        width: u => (i === 0 ? 0.39 : 0.09) * body(u) * k,
        taper: s => Math.sin(Math.PI * s) ** 0.6,
        path: (s, u) => [span * (-1.98 + (2.58 + 1.31 * roll(u)) * s),
          (0.23 * i + 0.085 * Math.sin(13 * s + phase - 6 * roll(u) + i)) * ebb(u)] });
    }
    for (let i = 0; i < 3; i++) {
      fx.ribbon({ alpha: ebb, name: i === 0 ? 'swell' : 'current', segments: 44,
        path: (s, u) => face(s, u, i === 1 ? 0.09 : i === 2 ? -0.14 : 0),
        width: u => [0.91, 0.42, 0.11][i]! * body(u) * k * (0.45 + 0.55 * roll(u)),
        taper: s => Math.sin(Math.PI * s) ** 0.64 * (1.57 - 1.38 * s),
        color: i === 0 ? ['secondary', 'secondary', 'primary'] : i === 1 ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'core'],
      });
    }
    for (let i = 0; i < 2; i++) {
      fx.ribbon({ alpha: ebb, name: 'whitecap', segments: 58, color: i ? 'core' : 'accent',
        width: u => foam * (i ? 0.83 : 1.7) * smooth((u - 0.045) / 0.2) * ebb(u) * k,
        taper: s => (0.78 + 0.19 * Math.cos(51 * s + phase) + 0.12 * Math.sin(79 * s)) * smooth(s * 5) * smooth((1 - s) * 12),
        path: (s, u) => {
          const [x, y] = face(0.35 + 0.65 * s, u, -foam * (i ? 0.48 : 0.28));
          return [x, y + foam * 0.14 * Math.sin(35 * s - 9 * roll(u) + phase) * ebb(u)];
        },
      });
    }
    // Spray peels away from the still-moving lip in successive, slower fans.
    for (let i = 0; i < 3; i++) {
      const at = brake * (0.29 + i * 0.19);
      const [x, y] = face(0.63 + 0.07 * i, at / fx.duration, -foam * 0.4);
      const v = (1.1 - 0.25 * i) * calm;
      fx.field({ name: 'spray', at, count: count * fx.intensity / 3, emit: 0.12, life: [0.28, 0.58],
        from3d: { shape: 'box', w: 0.37 * span, h: foam, d: 0.74 * span, at: [x, y, 0] },
        sprite: 'mote', size: [0.035, 0.085], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'],
        dir: 0.91, spread: 1.52, tilt: (i - 1) * 0.53, speed: [0.64 * v, 2.6 * v], drag: 1.6, gravity: 4.8 * calm,
        flow: { strength: 0.13 * calm, z: 0.45 * calm },
      });
    }
    // The lock travels over the crown and down to the hooked tip.
    for (let i = 0; i < 10; i++) {
      const s = 0.445 + i * 0.058;
      const [x, y] = face(s, stop, -foam * 0.44);
      const a = stop - 0.035 + i * 0.009;
      const length = Math.min(frost * fx.rand.range(0.66, 1.17) * k, y * 0.44);
      const depth = fx.rand.range(-0.15, 0.15);
      const lean = (s - 0.57) * 5.7 + fx.rand.range(-0.24, 0.24);
      const lock = (u: number) => smooth((u - a) / 0.073) * (1 - smooth((u - 0.74) / 0.089));
      const dx = 0.32 * Math.sin(lean);
      fx.ribbon({ alpha: ebb, name: 'rime', segments: 4, color: ['accent', 'core', 'primary'],
        width: u => 0.58 * length * lock(u), taper: t => 1 - t,
        path: (t, u) => [x + dx * t * length * lock(u), (y - (0.1 + 1.67 * t * lock(u)) * length) * ebb(u)],
      });
      // Three clusters stand proud of the finer icicles on the underside.
      if (i % 3 === 2) fx.mesh({ name: 'rime', geometry: 'spikes', count: 3, radius: 0.075, variation: 0.32,
        pos: [x, depth, y + 0.11], rot: 1.57, tilt: lean,
        size: u => 1.24 * length * lock(u),
        color: 'accent', color2: 'primary', color3: 'core', rim: 0.7, emissive: 0.15, fallback: 'none' });
    }
    fx.sound('water', { volume: 0.6, pitch: 0.87 });
    fx.sound('sparkle', { at: brake, volume: 0.36, pitch: 1.31 });
  },
});
