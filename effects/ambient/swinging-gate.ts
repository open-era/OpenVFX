import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { gateSwingLeaf, gateSwingShadow, gateSwingSlab } from '../../shapes/gate-swing.ts';

type Controls = 'swing' | 'swingTime' | 'gateWidth' | 'gateHeight' | 'bars' | 'gauge' | 'shadowReach' | 'dust' | 'sparks';

// Layout of the scene in effect units: a concrete slab fills the lower frame and an iron gate is hinged at (HX, HY).
const FRAME = 2.5;
const HX = -1.66;
const HY = -0.32;
const KY = 0.22;
const KZ = 0.085;
const START = 0.12;

function play(fx: Fx<Controls>, calm: boolean): void {
  const { swing, swingTime, gateWidth, gateHeight, bars, gauge, shadowReach, dust, sparks } = fx.p as Record<Controls, number>;
  const dur = fx.duration;
  const W = gateWidth;
  const H = gateHeight;
  const nBars = Math.round(bars);
  const amp = calm ? swing * 0.5 : swing;
  const tSwing = calm ? Math.min(dur * 0.78, swingTime * 1.25) : swingTime;

  // The angle of the leaf over time (seconds): a heavy push out, then a small recoil at the latch stop.
  const angleAt = (t: number): number => {
    const s = ease.outCubic(clamp01(t / tSwing));
    const dt = t - tSwing;
    const recoil = calm || dt <= 0 ? 0 : 0.028 * Math.sin(dt * 20) * Math.exp(-dt * 8);
    return START + amp * s - recoil;
  };
  const theta = (u: number): number => angleAt(u * dur);
  const scale = (u: number): number => ease.smooth(clamp01((0.985 - u) / 0.075));

  // Foot of the leaf's free corner on the slab, in effect units.
  const groundAt = (t: number): readonly [number, number] => {
    const th = angleAt(t);
    const Z = W * Math.sin(th);
    return [HX + W * Math.cos(th), HY - KY * Z];
  };
  const tipAt = (u: number): readonly [number, number] => {
    const th = theta(u);
    const Z = W * Math.sin(th);
    return [HX + W * Math.cos(th), HY - KY * Z + H * (1 + KZ * Z)];
  };
  const t0 = 0.03;
  const emitDur = Math.min(tSwing * 0.82, 0.95);
  const [ax, ay] = groundAt(t0 + emitDur * 0.15);
  const [bx, by] = groundAt(t0 + emitDur * 0.85);
  const [lx, ly] = groundAt(tSwing);
  const tl = tSwing / dur;

  // The concrete slab the gate swings over.
  fx.shape(gateSwingSlab, {
    name: 'concrete', dur, size: (u) => FRAME * scale(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { grain: fx.rand.range(0, 9), wear: fx.rand.range(0.35, 0.65) },
  });

  // The latticed cast shadow the swinging leaf throws across the concrete.
  fx.shape(gateSwingShadow, {
    name: 'shadow', dur, size: (u) => FRAME * scale(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      hingeX: HX, hingeY: HY, width: W, height: H, angle: theta, bars: nBars, gauge, ky: KY,
      sx: 0.55 * shadowReach, sz: -0.25 * shadowReach,
    },
  });

  // The iron gate leaf and its fixed hinge post.
  fx.shape(gateSwingLeaf, {
    name: 'gate', dur, size: (u) => FRAME * scale(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { hingeX: HX, hingeY: HY, width: W, height: H, angle: theta, bars: nBars, gauge, ky: KY, kz: KZ },
  });

  // A bright glint riding the free top corner as it sweeps and latches.
  fx.shape(burst, {
    name: 'gate', dur,
    pos: (u) => {
      const [x, y] = tipAt(u);
      const k = scale(u);
      return [x * k, y * k];
    },
    size: keys([0, 0.1], [tl * 0.7, 0.3], [tl, 0.2], [tl + 0.1, 0]),
    rot: (u) => 0.25 + 0.5 * Math.sin(u * 7),
    color: 'core', color2: 'accent',
    alpha: keys([0, 0.55], [tl * 0.7, 1], [tl, 0.85], [tl + 0.1, 0], [1, 0]),
    glow: 0.95, p: { spikes: 4, sharp: 2.6, inner: 0.05, jitter: 0.35 },
  });

  // Concrete dust lifted along the path the leaf edge sweeps.
  fx.sprites({
    name: 'dust', sprite: 'puff', at: t0, emit: emitDur,
    count: Math.round(dust * fx.intensity), life: [0.4, 0.66],
    from: { shape: 'line', from: [ax, ay + 0.03], to: [bx, by + 0.03] },
    dir: Math.PI / 2, spread: 2.4, speed: [0.35, 1.15], gravity: 0.6, drag: 2.2,
    size: [0.09, 0.19], sizeOver: keys([0, 0.35], [0.15, 1], [0.55, 0.95], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.45, 0.8], [1, 0]),
    color: ['primary', 'secondary', 'accent'], glow: 0.15,
  });

  // Scrape sparks dragged off the slab as the leaf sweeps, then a burst at the latch stop.
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: t0, emit: emitDur,
    count: Math.round(sparks * fx.intensity * 0.62), life: [0.22, 0.44],
    from: { shape: 'line', from: [ax, ay + 0.04], to: [bx, by + 0.04] },
    dir: Math.PI / 2, spread: 1.9, speed: [1.7, 3.9], gravity: 6.5, drag: 2.0,
    size: [0.05, 0.1], aspect: [2.6, 5.0], rot: 'velocity',
    sizeOver: keys([0, 0.7], [0.15, 1], [0.7, 0.5], [1, 0]),
    alphaOver: keys([0, 1], [0.55, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 1,
  });
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: tSwing,
    count: Math.round(sparks * fx.intensity * 0.38), life: [0.22, 0.44],
    from: { shape: 'point', at: [lx, ly + 0.06] },
    dir: Math.PI / 2, spread: 2.4, speed: [1.8, 4.0], gravity: 6.6, drag: 1.9,
    size: [0.05, 0.1], aspect: [2.6, 5.0], rot: 'velocity',
    sizeOver: keys([0, 0.75], [0.15, 1], [0.7, 0.5], [1, 0]),
    alphaOver: keys([0, 1], [0.55, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  fx.feel({ at: tSwing, shake: calm ? 0.06 : 0.14 });
  fx.sound('click', { at: 0, pitch: 1.15, volume: 0.4 });
  fx.sound('whoosh', { at: 0.03, pitch: 0.72, volume: 0.7 });
  fx.sound('heavy', { at: tSwing, pitch: 1.1, volume: 0.82 });
}

export default defineEffect({
  id: 'ambient.swinging-gate',
  title: 'Metal gate swinging over concrete',
  category: 'ambient',
  use: 'Place on a concrete slab beside a hinge post when a heavy iron gate swings open over the ground and latches.',
  find: {
    en: ['metal gate swinging over concrete', 'iron gate swinging open', 'heavy gate swing', 'gate sweeping over gravel floor', 'hinged iron gate over slab'],
    zh: ['铁门在水泥地上摆动', '金属大门甩动', '铁栅栏门打开扫过地面', '水泥地上的铁门'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'once', duration: 2.0, extent: 2.5,
  kind: 'jolt', objects: ['concrete', 'gate'],
  params: {
    swing: { default: 1.02, min: 0.5, max: 1.15, about: 'Angle in radians the gate swings open from its start.' },
    swingTime: { default: 1.15, min: 0.7, max: 1.35, about: 'Seconds the main swing takes before the gate hits its stop.' },
    gateWidth: { default: 2.3, min: 1.6, max: 2.5, about: 'Length of the gate leaf from its hinge in units.' },
    gateHeight: { default: 1.9, min: 1.35, max: 2.05, about: 'Height of the gate leaf in units.' },
    bars: { default: 6, min: 3, max: 10, about: 'Number of upright bars across the gate leaf.' },
    gauge: { default: 1, min: 0.65, max: 1.35, about: 'Thickness of the bars, rails and hinge post.' },
    shadowReach: { default: 1, min: 0.55, max: 1.45, about: 'How far the cast shadow stretches across the concrete.' },
    dust: { default: 16, min: 0, max: 36, about: 'Concrete dust puffs kicked up by the swing; 0 for none.' },
    sparks: { default: 24, min: 0, max: 44, about: 'Scrape sparks thrown off the gate edge; 0 for none.' },
  },
  variants: {
    heavyCast: {
      about: 'A tall, wide cast-iron estate gate swings slowly open under long shadows.',
      speed: 0.78, colors: ['#9fb0bd', '#2c3a4b', '#f0c36a'],
      params: { gateWidth: 2.45, gateHeight: 2.02, gauge: 1.27, bars: 4, swing: 1.04, swingTime: 1.3, shadowReach: 1.32, dust: 30, sparks: 26 },
    },
    serviceGate: {
      about: 'A narrow light steel gate flicks open fast with fine bars and little dust.',
      speed: 1.18, colors: ['#7fb7c9', '#2f4460', '#ffe08a'],
      params: { gateWidth: 1.72, gateHeight: 1.42, bars: 9, gauge: 0.72, swing: 0.62, swingTime: 0.7, shadowReach: 0.7, dust: 10, sparks: 8 },
    },
    rustSlam: {
      about: 'A rust-orange gate slams shut in a burst of sparks and concrete dust.',
      speed: 1.05, colors: ['#d97a3c', '#5a2a22', '#ffdc86'],
      params: { gauge: 1.22, bars: 5, swing: 1.15, swingTime: 0.7, shadowReach: 1.42, dust: 34, sparks: 44 },
    },
    bareSteel: {
      about: 'A pale polished gate with many thin bars throws a bright sweep of sparks.',
      colors: ['#e3edf5', '#4a5d77', '#b8f0ff'],
      params: { gauge: 0.85, bars: 10, shadowReach: 0.85, dust: 6, sparks: 32 },
    },
    drainSplash: {
      about: 'A wet drain gate swings open and throws a wide sheet of pale aqua spray over the concrete.',
      speed: 0.9, colors: ['#4f7f94', '#123846', '#d9f7ff'],
      params: { gateWidth: 2.05, gateHeight: 1.78, bars: 5, gauge: 1.16, swing: 0.98, swingTime: 1.28, shadowReach: 0.78, dust: 36, sparks: 18 },
      parts: {
        dust: { colors: ['#d9f7ff', '#6fd0ea', '#f6feff'], size: 2.5, opacity: 0.96, density: 1.6, glow: 0.4, sprite: 'drop' },
        sparks: { colors: ['#eaffff', '#9be8ff', '#ffffff'], size: 1.0, sprite: 'drop' },
      },
    },
  },
  build(fx) { play(fx, false); },
  reduced(fx) { play(fx, true); },
});
