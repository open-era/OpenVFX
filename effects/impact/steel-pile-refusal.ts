import { defineEffect, ease, ramp } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { drivingPipe, rockShelf } from '../../shapes/driving-pipe.ts';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

type Controls = 'height' | 'gauge' | 'drop' | 'kick' | 'frequency' | 'shelf' | 'sparks' | 'throwSpeed';

export default defineEffect({
  id: 'impact.steel-pile-refusal',
  title: 'Steel pile shudder on bedrock',
  category: 'impact',
  use: 'Play at the pile toe when a driven steel piling strikes solid rock, rebounds and rattles in place.',
  find: {
    en: ['steel pile jolts against rock', 'pile driving refusal', 'steel pipe pile shudder', 'piling hits bedrock', 'foundation pile rebounds', 'metal shaft vibrating on stone'],
    zh: ['钢桩撞击岩石震颤', '打桩遇到基岩', '钢管桩反弹', '沉桩拒锤', '金属撞石火花'],
  },
  events: ['hit.heavy'], kind: 'spray', objects: ['pile', 'bedrock'],
  timing: 'once', duration: 1.08, center: [0, 0.92], extent: 1.88, extentMax: 2.65,
  params: {
    height: { default: 1.82, min: 1.32, max: 2.25, about: 'Exposed length of the steel tube from shoe to lip.' },
    gauge: { default: 0.34, min: 0.21, max: 0.48, about: 'Outside radius of the reinforced driving shoe.' },
    drop: { default: 0.65, min: 0.28, max: 0.96, about: 'Clearance above the rock before the driving stroke.' },
    kick: { default: 0.24, min: 0.08, max: 0.38, about: 'Initial deflection in radians and strength of the spring back.' },
    frequency: { default: 5.4, min: 3.3, max: 6.6, about: 'Flex cycles per second after the shoe catches.' },
    shelf: { default: 1.48, min: 1.02, max: 1.85, about: 'Half width of the exposed bedrock shelf.' },
    sparks: { default: 9, min: 3, max: 17, about: 'Number of hot filings ejected from each side of the shoe.' },
    throwSpeed: { default: 6.9, min: 3.5, max: 9.4, about: 'Maximum launch speed of the filings.' },
  },
  variants: {
    sheetPile: {
      about: 'A slender steel section rings rapidly on a small outcrop.',
      params: { height: 2.2, gauge: 0.21, kick: 0.35, frequency: 6.4, shelf: 1.05, sparks: 5 },
      colors: ['#91b4c8', '#293646', '#ffad42', '#fff6cf'],
    },
    caisson: {
      about: 'A wide marine foundation tube bucks slowly with a heavy shower of filings.',
      params: { height: 1.45, gauge: 0.48, shelf: 1.84, sparks: 17, frequency: 3.5, throwSpeed: 8.6 }, speed: 0.84,
    },
    proofTap: {
      about: 'A short testing stroke seats the shoe with little rebound and no pressure ring.',
      params: { drop: 0.28, kick: 0.09, sparks: 4, throwSpeed: 3.6 }, parts: { pressure: { off: true } }, speed: 1.22,
    },
  },
  build(fx) {
    const { height, gauge, drop, kick, frequency, shelf, sparks, throwSpeed } = fx.p as Record<Controls, number>;
    const hit = 0.2;
    const dur = 1;
    const force = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.17 : 1;
    const grain = fx.rand.angle();
    const hand = Math.sin(grain) > 0 ? 1 : -1;
    const show = (t: number) => smooth(t / 0.06) * (1 - smooth((t - 0.74) / 0.26));
    const since = (t: number) => Math.max(0, t - hit);
    const angle = (t: number) => hand * motion * kick * Math.sin(2 * Math.PI * frequency * since(t)) * Math.exp(-4.6 * since(t));
    // Two short bounces, then the toe locks while the upper end keeps ringing.
    const lift = (t: number) => motion * (drop * (1 - clamp(t / hit) ** 2)
      + kick * (0.78 * Math.sin(Math.PI * clamp(since(t) / 0.14))
        + 0.21 * Math.sin(Math.PI * clamp((since(t) - 0.14) / 0.085))));
    const half = height / 1.68;
    const lip = Math.min(0.14, 0.31 * gauge / half);

    fx.shape(rockShelf, {
      name: 'bedrock', space: 'ground', dur, size: [u => shelf * show(u), u => shelf * 0.32 * show(u)],
      color: 'accent', color2: 'secondary', color3: 'primary', glow: 0, p: { seam: grain },
    });
    fx.shape(disc, {
      name: 'bedrock', space: 'ground', dur, color: 'secondary', glow: 0,
      size: [u => (1.4 * gauge + 0.21 * lift(u)) * show(u), u => 0.59 * gauge * show(u)],
      alpha: u => 0.86 - 0.51 * lift(u), p: { hole: -0.1 },
    });
    fx.shape(ring, {
      name: 'pressure', space: 'ground', at: hit, dur: 0.32, color: 'accent', color2: 'core', glow: 0.42,
      size: [shelf * 1.08, shelf * 0.52], alpha: u => 1 - u * u,
      p: { radius: ramp(0.18, 0.91, ease.outCubic), width: ramp(0.14, 0.012) },
    });
    fx.shape(drivingPipe, {
      name: 'pile', dur, size: [u => gauge / 0.9 * show(u), u => half * show(u)], rot: angle,
      pos: u => [-Math.sin(angle(u)) * height * 0.5 * show(u), (lift(u) + Math.cos(angle(u)) * height * 0.5) * show(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { lip, grain, gleam: u => Math.exp(-4 * since(u)) * smooth((u - hit) / 0.04), travel: u => -1 + 9 * since(u) },
    });
    for (const side of [-1, 1]) {
      const x = side * gauge * 0.82;
      const speed = throwSpeed * (fx.reduced ? 0.44 : 1);
      fx.sprites({
        name: 'filings', sprite: 'spark', at: hit, emit: 0.032, count: sparks * fx.intensity,
        from: { shape: 'point', at: [x, 0.03] }, flight: { from3d: { shape: 'sphere', r: 0.055, at: [x, 0.03, 0] }, tilt: side * 0.28, dragZ: 4 },
        dir: side > 0 ? 0.77 : Math.PI - 0.77, spread: 0.96, gravity: 7.6, drag: 3.5, speed: [speed * 0.65, speed],
        life: [0.23, 0.43], size: [0.044 * force, 0.075 * force], aspect: [2.6, 4.4], sizeOver: u => 1 - u * u,
        color: ['core', 'core', 'accent', 'primary'], glow: 0.92,
      });
      fx.sprites({
        name: 'dust', sprite: 'puff', at: hit + 0.04, emit: 0.09, count: sparks * 0.62 * fx.intensity,
        from: { shape: 'point', at: [x, 0] }, flight: { from3d: { shape: 'sphere', r: 0.07, at: [x, 0, 0] }, tilt: -side * 0.38 },
        dir: side > 0 ? 0.2 : Math.PI - 0.2, spread: 0.46, speed: [speed * 0.21, speed * 0.57], gravity: -1.6, drag: 4.8,
        life: [0.29, 0.56], size: [0.065 * force, 0.134 * force], sizeOver: u => (0.55 + 1.4 * u) * (1 - u * u),
        alphaOver: u => 0.8 * (1 - u * u), color: ['accent', 'secondary'], glow: 0,
      });
    }
    fx.light({ name: 'filings', at: hit, dur: 0.14, color: 'accent', intensity: u => force * (1 - u) ** 2, radius: 1.45 });
    fx.feel({ at: hit, shake: 0.26, hitstop: 36 });
    fx.sound('hit', { at: hit, pitch: 0.68 });
    fx.sound('hit', { at: hit + 0.14, volume: 0.34, pitch: 1.36 });
  },
});
