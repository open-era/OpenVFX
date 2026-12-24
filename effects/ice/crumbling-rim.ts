import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import { rimPool, rimWedge } from '../../shapes/crumbling-rim.ts';

export default defineEffect({
  id: 'ice.crumbling-rim',
  title: 'Frozen rim crumbling into water',
  category: 'ice',
  use: 'Place at the waterline when the ice around a thawing pool fractures and drops into the water piece by piece.',
  find: {
    en: ['crumbling frozen rim into water', 'ice ring breaking into a pool', 'frost edge falling in pieces', 'ice fragments splashing into water'],
    zh: ['冰缘崩碎落水', '冰环碎裂溅起水花', '冰块落入水池', '冰面边缘坍塌'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.3, extent: 2.65, extentMax: 3.55, center: [0, 0.38],
  kind: 'debris', objects: ['pool'], elemental: true,
  params: {
    radius: { default: 1.72, min: 1.2, max: 2.2, about: 'Outer radius of the ice ledge in units.' },
    count: { default: 10, min: 7, max: 12, about: 'Number of interlocking pieces around the opening.' },
    thickness: { default: 0.32, min: 0.2, max: 0.46, about: 'Fraction of the radius covered by the ice.' },
    height: { default: 1.22, min: 0.74, max: 1.64, about: 'Distance from the frozen lip to the water in units.' },
    cascade: { default: 0.87, min: 0.43, max: 1.02, about: 'Seconds for the two cracks to travel around the rim.' },
    tumble: { default: 1.32, min: 0.35, max: 2.7, about: 'Turn of a falling fragment in radians.' },
    spray: { default: 3.1, min: 1.8, max: 4.3, about: 'Launch speed of water beads at each impact.' },
    wake: { default: 0.61, min: 0.36, max: 0.86, about: 'Radius of each expanding impact ripple.' },
  },
  variants: {
    thinCrust: { about: 'A brittle skin of ice breaks into a quick shower of small chips.',
      params: { thickness: 0.2, count: 12, cascade: 0.47, height: 0.8, wake: 0.4 }, speed: 1.16 },
    floes: { about: 'Heavy blocks topple slowly from a thick shelf and kick up broad wakes.',
      params: { radius: 2, count: 8, thickness: 0.45, height: 1.54, wake: 0.83, spray: 4 }, speed: 0.83 },
    quietThaw: { about: 'A little turquoise spring sheds its rim with barely a splash.',
      colors: ['#44cfda', '#115583', '#84f4de', '#eaffff'], scale: 0.81,
      params: { radius: 1.3, height: 0.75, cascade: 1, tumble: 0.45, spray: 1.9 }, parts: { chips: { off: true } } },
    shatterSplash: { about: 'A hard break shatters the ice at once and throws a tall crown of water with broad rings.',
      colors: ['#b8ecff', '#2076c4', '#dcf8ff', '#ffffff'], speed: 1.02,
      params: { radius: 1.52, count: 11, thickness: 0.26, height: 0.74, cascade: 0.43, tumble: 2.55, spray: 4.3, wake: 0.86 },
      parts: { ice: { speed: 1.3 }, chips: { size: 1.3, density: 0.5 }, spray: { size: 1.85, density: 1.35 }, ripples: { size: 1.2 } } },
    cleanCrack: { about: 'A plain circular crack opens in the ice and its thin plates drop away quietly with no water, splash, chips or ripples.',
      colors: ['#eef9ff', '#79b7db', '#123c60', '#ffffff'], speed: 0.85,
      params: { radius: 1.72, count: 12, thickness: 0.24, height: 0.82, cascade: 0.52, tumble: 0.5 },
      parts: { pool: { off: true }, chips: { off: true }, ripples: { off: true }, spray: { off: true } } },
  },
  build(fx) {
    const { radius, count, thickness, height, cascade, tumble, spray, wake } = fx.p as Record<
      'radius' | 'count' | 'thickness' | 'height' | 'cascade' | 'tumble' | 'spray' | 'wake', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const n = Math.round(count);
    const calm = fx.reduced ? 0.52 : 1;
    const h = height * k * calm;
    const step = TAU / n;
    const phase = fx.rand.range(-0.43, 0.43) - Math.PI / 2;
    const depth = 0.34;
    const g = fx.look.gravity;
    const wind = fx.look.wind;
    const flight = Math.min(0.49, Math.sqrt(2 * h / (18 * k * Math.max(0.1, g))));
    const travel = 9 * k * g * flight * flight;
    const hits = travel >= h - 0.001;
    const end = 0.23 + cascade + flight;
    const poolSize = keys([0, 0.88], [0.07, 1], [0.73, 1], [0.84, 0.84], [0.95, 0.32], [1, 0]);
    fx.shape(rimPool, {
      name: 'pool', dur: end + 0.6, size: [u => r * 1.31 * poolSize(u), u => r * 0.47 * poolSize(u)],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { phase, swell: keys([0, 0], [0.28, 0], [0.46, 1], [0.75, 0.8], [1, 0]) },
    });

    const cuts = Array.from({ length: n }, (_, i) => {
      const a = phase + step * (i + fx.rand.range(-0.13, 0.13));
      const b = a + step * fx.rand.range(-0.14, 0.14);
      const outer = r * fx.rand.range(0.96, 1.04);
      const inner = r * (1 - thickness * fx.rand.range(0.85, 1.16));
      return { x: Math.cos(a) * outer, y: Math.sin(a) * outer * depth,
        ix: Math.cos(b) * inner, iy: Math.sin(b) * inner * depth };
    });
    const pieces = cuts.map((a, i) => {
      const b = cuts[(i + 1) % n]!;
      const x = (a.x + b.x + a.ix + b.ix) / 4;
      const y = (a.y + b.y + a.iy + b.iy) / 4;
      const thick = r * thickness * fx.rand.range(0.43, 0.62);
      const box = Math.max(Math.abs(a.x - x), Math.abs(b.x - x), Math.abs(a.ix - x), Math.abs(b.ix - x),
        Math.abs(a.y - y) + thick, Math.abs(b.y - y) + thick, Math.abs(a.iy - y) + thick, Math.abs(b.iy - y) + thick) * 1.08;
      const release = 0.18 + cascade * (2 * Math.min(i, n - i) / n) + fx.rand.range(0, 0.05);
      const spin = tumble * calm * fx.rand.range(0.58, 1.1) * (i % 2 ? 1 : -1);
      const drift = fx.rand.range(0.12, 0.34) * calm;
      const dx = -x * drift + 0.5 * wind * flight * flight;
      const dy = -y * drift - travel;
      return { a, b, x, y, dx, dy, box, thick, release, spin, bias: fx.rand.range(0.22, 0.76) };
    }).sort((a, b) => b.y - a.y);

    for (const { a, b, x, y, dx, dy, box, thick, release, spin, bias } of pieces) {
      const impact = release + flight;
      const dur = impact + 0.19;
      const f = (u: number) => Math.min(1, Math.max(0, (u * dur - release) / flight));
      const shrink = (u: number) => 1 - ease.outCubic(Math.max(0, (u * dur - impact) / 0.19));
      fx.shape(rimWedge, {
        name: 'ice', dur, size: u => box * shrink(u) * (1 - 0.22 * f(u)),
        pos: u => [x + dx * f(u) ** 2, h + y + dy * f(u) ** 2], rot: u => spin * f(u) ** 1.5,
        color: bias > 0.5 ? 'primary' : 'secondary', color2: 'core', color3: 'accent', glow: 0.08,
        p: { ax: (a.x - x) / box, ay: (a.y - y) / box, bx: (b.x - x) / box, by: (b.y - y) / box,
          cx: (b.ix - x) / box, cy: (b.iy - y) / box, dx: (a.ix - x) / box, dy: (a.iy - y) / box,
          depth: thick / box, fault: bias, stress: u => Math.max(0, 1 - Math.abs(u * dur - release) / 0.15) },
      });
    }
    for (const { a, release } of pieces) {
      fx.sprites({ name: 'chips', at: release, count: 3 * fx.intensity, life: [0.18, flight + 0.03],
        from: { shape: 'point', at: [a.ix, h + a.iy] }, sprite: 'shard', speed: [0.35 * k, 1.48 * k * calm],
        gravity: 18 * k, spin: [-9 * calm, 9 * calm], size: [0.043 * k, 0.09 * k], aspect: [1.2, 2.2],
        color: ['core', 'accent', 'primary'], sizeOver: fall(0.57), glow: 0.24 });
    }
    if (hits) for (const { x, y, dx, dy, release, bias } of pieces) {
      const at = release + flight;
      const px = x + dx, py = h + y + dy;
      const w = wake * k * (0.8 + bias * 0.5);
      fx.ribbon({ name: 'ripples', at, dur: 0.54, segments: 26,
        path: (s, u) => {
          const rad = w * (0.12 + 0.88 * ease.outCubic(u));
          return [px + rad * Math.cos(TAU * s), py + rad * 0.33 * Math.sin(TAU * s)];
        },
        taper: s => 0.25 + 0.75 * Math.abs(Math.sin(TAU * s)),
        width: u => 0.096 * k * (1 - u) ** 1.4, color: ['secondary', 'core', 'primary', 'secondary'], glow: 0.21 });
      for (const sign of [-1, 1]) {
        fx.ribbon({ name: 'spray', at, dur: 0.32, segments: 7,
          path: (s, u) => [px + sign * w * (0.13 + 0.48 * s * s) * ease.outCubic(u),
            py + s * spray * k * calm * 0.16 * 4 * u * (1 - u) * (sign === 1 ? bias + 0.5 : 1.4 - bias)],
          taper: s => 1 - 0.87 * s, width: u => 0.17 * k * (1 - u), color: ['primary', 'core'], glow: 0.16 });
      }
    }
    if (hits) for (const { x, y, dx, dy, release } of pieces) {
      const at = release + flight;
      const px = x + dx, py = h + y + dy;
      fx.sprites({ name: 'spray', at, count: 5 * fx.intensity, life: [0.24, 0.45],
        from: { shape: 'point', at: [px, py] }, sprite: 'mote', dir: Math.PI / 2, spread: 1.86,
        speed: [spray * 0.64 * k * calm, spray * k * calm], gravity: 4.7 * spray * k * calm,
        size: [0.045 * k, 0.086 * k], aspect: [1, 1.65], rot: 'velocity', sizeOver: fall(0.46),
        color: ['core', 'accent', 'primary'], glow: 0.38 });
    }
    fx.sound('hit', { at: 0.17, volume: 0.43, pitch: 1.45 });
    fx.sound('sparkle', { at: 0.2 + cascade * 0.43, volume: 0.19, pitch: 1.28 });
    if (hits) fx.sound('rain', { at: 0.18 + flight, volume: 0.46, pitch: 1.12 });
    fx.feel({ at: 0.18, shake: 0.085 });
  },
});
