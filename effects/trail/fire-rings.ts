import { clamp01, defineEffect, ease, keys, materialPaint, materialShape, TAU } from '../../core/index.ts';
import { wakeFlame } from '../../shapes/wake-flame.ts';
import { smokeTorus } from '../../shapes/smoke-ring.ts';

type Param = 'reach' | 'count' | 'radius' | 'tube' | 'life' | 'width' | 'curl' | 'embers';

export default defineEffect({
  id: 'trail.fire-rings', title: 'Burning trail with smoke rings', category: 'trail',
  use: 'Play at the start of a fiery dash facing along its course to leave a row of widening smoke rings behind it.',
  find: {
    en: ['burning trail spits smoke rings', 'fire dash blowing smoke hoops', 'flaming wake with rolling smoke rings', 'puffing fire streak'],
    zh: ['燃烧的尾迹喷出烟圈', '火焰冲刺烟环', '喷吐烟圈的火尾', '烈焰拖尾'],
  },
  timing: 'once', duration: 1.75, center: [2.7, 0], extent: 3.65, extentMax: 4.9,
  events: ['dash', 'projectile.fire'], kind: 'rings', objects: [], elemental: true,
  params: {
    reach: { default: 5.4, min: 4.2, max: 6.5, about: 'Distance the flame travels along the dash.' },
    count: { default: 4, min: 3, max: 6, about: 'Number of smoke rings shed along the path.' },
    radius: { default: 0.79, min: 0.55, max: 1.04, about: 'Radius of a fully opened smoke ring.' },
    tube: { default: 0.18, min: 0.12, max: 0.23, about: 'Thickness of the rolling smoke around each opening.' },
    life: { default: 0.81, min: 0.58, max: 0.94, about: 'Seconds each smoke ring hangs in the wake.' },
    width: { default: 0.66, min: 0.44, max: 0.9, about: 'Girth of the burning head and trailing tongues.' },
    curl: { default: 0.32, min: 0.09, max: 0.58, about: 'Height of the arcing path and its curling edges.' },
    embers: { default: 8, min: 3, max: 15, about: 'Cinders kicked out as each ring opens.' },
  },
  variants: {
    sputter: { about: 'A thin jet spits a quick succession of small smoke rings.', params: { radius: 0.56, count: 6, width: 0.48, life: 0.61, curl: 0.12 } },
    bonfire: { about: 'A broad, slow flame throws heavy smoke hoops and showers of cinders.', speed: 0.8, params: { width: 0.9, count: 3, tube: 0.22, radius: 1.02, embers: 15 } },
    ghostFire: { about: 'A high, pale blue arc leaves long-lived wisps in the air.', colors: ['#43c6ff', '#42468e', '#93ffef'], params: { life: 0.94, tube: 0.13, curl: 0.58, embers: 3 } },
  },
  build(fx) {
    const { reach, count, radius, tube, life, width, curl, embers } = fx.p as Record<Param, number>;
    const calm = fx.reduced;
    const phase = TAU * fx.rand.next();
    const strength = Math.sqrt(fx.intensity);
    const girth = width * strength;
    const flight = 0.93;
    const advance = (u: number) => 0.72 * u + 0.28 * ease.out(u);
    const height = (s: number) => curl * Math.sin(Math.PI * s) * (calm ? 0.38 : 1);
    const taper = keys([0, 0], [0.08, 1], [0.77, 1], [0.9, 0.62], [1, 0]);
    const dash = (u: number) => reach * advance(u);
    const n = Math.round(count);
    const spacing = reach * (advance(0.785) - advance(0.095)) / (n - 1);
    const opening = Math.max(0.34, Math.min(0.7, 0.46 * spacing / radius));

    // Freeze each outlet on the path at the instant the burning tip crosses it.
    for (let i = 0; i < n; i++) {
      // Invert the eased travel so the final rings do not bunch up as the tip slows.
      const station = advance(0.095) + spacing * i / reach;
      const t = 2 * station / (1.28 + Math.sqrt(1.28 ** 2 - 1.12 * station));
      const at = flight * t;
      const x = reach * station, y = height(station);
      const spin = fx.rand.next();
      const r = radius * strength * (0.94 + 0.12 * fx.rand.next());
      const lean = (spin - 0.5) * 0.36;
      const nx = 0.62;
      const ny = (spin - 0.5) * 0.14;
      const nz = 0.78;
      const nl = Math.hypot(nx, ny, nz);
      fx.shape(smokeTorus, {
        name: 'smokeRings', facing: [nx / nl, ny / nl, nz / nl], at, dur: life, material: 'smoke',
        pos: u => [x - 0.28 * ease.outCubic(u), y + lean * u, (spin - 0.5) * 0.22 * ease.outCubic(u)], rot: lean,
        size: u => r * (0.32 + 1.34 * ease.outCubic(u)),
        color: 'accent', color2: 'primary', color3: 'secondary',
        alpha: fx.look.solid ? 1 : keys([0, 0.64], [0.12, 1], [0.53, 0.87], [1, 0]),
        p: {
          radius: 0.6, tube: u => tube * (1.15 - 0.46 * u), tilt: u => opening * (0.81 + 0.19 * u),
          phase: spin, roll: u => (calm ? 0.24 : 1.45) * ease.out(u),
          wobble: u => (calm ? 0.1 : 0.42) * u, wobPhase: u => u * 0.9,
          breakup: u => ease.inOut(clamp01((u - 0.5) / 0.45)),
        },
      });
      fx.sprites({
        name: 'embers', at, count: embers * fx.intensity, emit: 0.04, life: [0.22, 0.46],
        from: { shape: 'ring', at: [x, y], r: r * 0.24 },
        depthOffset: pt => (pt.r[0] - 0.5) * r * 1.1,
        sprite: 'spark',
        spread: 0.34, speed: calm ? [0.52, 1.5] : [1.6, 3.7], drag: 2.5, gravity: -1.9,
        size: [0.055, 0.105], aspect: [1.2, 2.9], sizeOver: u => 1 - u * u,
        color: materialPaint('embers'), glow: 0.7,
      });
      fx.sound('pop', { at, volume: 0.21, pitch: 0.68 + 0.24 * spin });
    }

    // Two uneven, forked tongues feed into a bright spine, tapering by width at shutdown.
    for (const side of [-1, 1, 0]) {
      const length = side === 0 ? 0.57 : side < 0 ? 0.69 : 0.52;
      fx.ribbon({
        name: side ? 'tongues' : 'spine', dur: flight, segments: 36,
        path: (s, u) => {
          const f = advance(u) * (1 - length * (1 - s) * (1 - u ** 6));
          const ang = phase + 10 * s - u * (calm ? 3 : 19) + side;
          const flick = Math.sin(ang);
          const swirlZ = (1 - s) * (side * girth * 0.34 + curl * Math.cos(ang) * (calm ? 0.08 : 0.36));
          return [reach * f, height(f) + (1 - s) * (side * girth * 0.41 + curl * flick * (calm ? 0.08 : 0.42)), swirlZ];
        },
        width: u => girth * (side ? 0.64 : 0.39) * taper(u), taper: s => Math.sqrt(s) * (1 - 0.58 * s ** 8),
        color: side ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'core'], glow: side ? 0.26 : 0.65,
      });
    }
    fx.shape(wakeFlame, {
      name: 'flame', facing: 'upright', dur: flight, ...materialShape('fire'), rot: Math.PI / 2,
      pos: u => [dash(u) - 0.69 * girth * taper(u), height(advance(u)), 0],
      size: [u => 1.28 * girth * taper(u), u => 1.42 * girth * taper(u)],
      p: { sway: calm ? 0.12 : 0.46, speed: calm ? 0.45 : 2.7, width: 0.46 }, glow: 0.32,
    });
    fx.sound('whoosh', { volume: 0.58, pitch: 0.86 });
  },
});
