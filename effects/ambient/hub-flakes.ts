import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { axleHub, curledFlake } from '../../shapes/ambient-hub-flakes.ts';

function drift(fx: Fx, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.23, 0.86], [0.68, 0]) };
  const start = fx.rand.angle();
  const total = Math.round(p.count! * k * (calm ? 0.65 : 1));
  const n = Math.max(4, Math.round(total / 3 + 2));
  const r = p.radius! * k;
  const hub = p.hubSize! * k;
  const turn = (u: number) => calm ? 0.06 * Math.sin(TAU * u) : TAU * u;

  fx.shape(axleHub, {
    name: 'hub', size: hub, color: 'primary', color2: 'secondary', color3: 'accent',
    rot: u => start + turn(u), p: { bore: p.bore! }, glow: 0, close,
  });

  // Stagger the lanes so two flakes passing in angle can still be read separately.
  for (let i = 0; i < n; i++) {
    const phase = start + (i + fx.rand.range(-0.3, 0.3)) * TAU / n;
    const wave = fx.rand.angle();
    const lane = (i * 0.618034 + fx.rand.range(0, 0.13)) % 1;
    const base = hub + (r - hub) * (0.23 + 0.7 * lane);
    const width = k * p.size! * fx.rand.range(0.79, 1.24);
    const tilt = fx.rand.range(-1.3, 1.3);
    const cycles = 1 + fx.rand.int(3);
    const ripple = (u: number) => Math.sin(TAU * u * cycles + wave);
    const swing = (calm ? 0.06 : 1) * p.flutter!;
    const face = (u: number) => 0.72 + swing * 0.32 * ripple(u);
    fx.shape(curledFlake, {
      name: 'flakes',
      pos: u => {
        const a = phase + turn(u) + swing * 0.13 * Math.cos(TAU * u + wave);
        const radius = base + swing * 0.10 * (r - hub) * ripple(u);
        return [radius * Math.cos(a), radius * Math.sin(a)];
      },
      rot: u => phase + turn(u) + tilt + swing * 0.79 * ripple(u),
      size: [width, u => width * face(u)],
      color: i % 3 === 0 ? 'accent' : 'primary', color2: 'secondary',
      color3: i % 3 === 0 ? 'primary' : 'accent', glow: 0,
      p: { bend: fx.rand.range(-0.35, 0.35), fold: fx.rand.range(0.28, 0.68) }, close,
    });
  }

  const speed = (calm ? 0.08 : 1) * p.speed!;
  // Batch the smaller loose pieces together; only the larger folds need individual faces.
  fx.sprites({
    name: 'flakes', sprite: 'shard', rate: p.count! * fx.intensity * 0.39, life: [1.5, 2],
    from: { shape: 'ring', r: 0.79 * r }, orbit: [0.7 * speed, 1.1 * speed],
    speed: [0, 0.09 * r * speed], rot: [0, TAU], spin: [-speed * p.flutter!, speed * p.flutter!],
    size: [p.size! * k * 0.45, p.size! * k * 0.72], aspect: [1.1, 1.55],
    color: ['secondary', 'accent', 'primary'], glow: 0,
    sizeOver: keys([0, 0], [0.16, 1], [0.76, 0.9], [1, 0]),
    close: { size: keys([0, 1], [0.35, 0]) },
  });
  fx.sprites({
    name: 'crumbs', sprite: 'shard', rate: 0.65 * p.count! * fx.intensity, life: [1.2, 2],
    from: { shape: 'ring', r: r * 0.61 }, orbit: [speed * 0.63, speed * 1.35],
    speed: [0, r * 0.21 * speed], drag: 0.7, rot: [0, TAU], spin: [-speed, speed],
    size: [p.size! * k * 0.22, p.size! * k * 0.43], aspect: [1, 1.7],
    color: ['secondary', 'primary', 'accent'], glow: 0,
    sizeOver: keys([0, 0], [0.23, 1], [0.66, 0.85], [1, 0]),
    close: { size: keys([0, 1], [0.32, 0]) },
  });
  fx.sound('rain', { loop: true, volume: 0.08, pitch: 0.68 });
}

export default defineEffect({
  id: 'ambient.hub-flakes', title: 'Flakes drifting around a hub', category: 'ambient',
  use: 'Place at the axle of a worn wheel to keep loose chips circling it, using brown for rust or bark.',
  find: {
    en: ['brown flakes drifting around hub', 'rust flakes around an axle', 'orbiting chips', 'swirling wheel debris'],
    zh: ['棕色碎屑绕轮毂飘动', '轴心周围的铁锈片', '环绕旋转的碎片'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 6, release: 0.65,
  extent: 2, extentMax: 2.75, kind: 'orbit', objects: ['hub'],
  params: {
    count: { default: 20, min: 10, max: 32, about: 'Approximate number of circling flakes, also setting the rate of fine crumbs.' },
    radius: { default: 1.65, min: 1.22, max: 2.22, about: 'Outer reach of the drifting lanes around the axle.' },
    size: { default: 0.17, min: 0.11, max: 0.23, about: 'Half-length of a typical flake before it turns edge-on.' },
    hubSize: { default: 0.46, min: 0.28, max: 0.63, about: 'Size of the central hub and the clearance inside the drift.' },
    bore: { default: 0.28, min: 0.14, max: 0.39, about: 'Radius of the open socket as a fraction of the hub size.' },
    flutter: { default: 1, min: 0.3, max: 1.5, about: 'How far each flake rocks, narrows and wanders between lanes.' },
    speed: { default: 1.1, min: 0.45, max: 1.65, about: 'Angular speed of the smaller crumbs swept along by the wheel.' },
  },
  variants: {
    brown: {
      about: 'Chestnut flakes with dark umber undersides and tawny curled edges for a rusty hub.',
      colors: ['#ac6435', '#643820', '#e7ac69'], params: { size: 0.19, flutter: 1.2 },
    },
    filings: {
      about: 'A dense, close stream of fine silver filings around a machine bearing.',
      colors: ['#8bafc5', '#425875', '#e3fafc'], params: { count: 32, size: 0.12, radius: 1.3, speed: 1.6 },
    },
    husks: {
      about: 'A few broad, slow straw husks circle a wide empty space around a mill spindle.',
      colors: ['#d49938', '#905020', '#ffe39b'], speed: 0.65,
      params: { count: 11, radius: 2.1, size: 0.22, hubSize: 0.33, flutter: 0.55 },
    },
    wreckage: {
      about: 'Large charred hull shards tumble slowly in a wide orbit with no hub showing, for wreckage drifting through space.',
      colors: ['#9fb0bf', '#2e2825', '#dd6b28'],
      parts: { hub: { off: true } },
      params: { count: 18, radius: 2.12, size: 0.23, hubSize: 0.63, flutter: 1.5, speed: 0.55 },
    },
  },
  build(fx) { drift(fx, false); },
  reduced(fx) { drift(fx, true); },
});
