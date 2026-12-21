import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { topplingTower } from '../../shapes/toppling-tower.ts';

type Param = 'height' | 'spire' | 'topple' | 'warn' | 'fall' | 'rubble' | 'dust' | 'scatter' | 'grit';

const DURATION = 2.75;
const BREAK = 0.5;
const TAU = Math.PI * 2;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Shared builder for the plain play and the calm (reduced-motion) one. */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const H = p.height * k;
  const sp = p.spire * k;
  const Ht = H + sp;
  const dustR = p.dust * k;
  const speedK = p.scatter * k;
  // The whole play fits inside DURATION even with the longest warning and slowest fall.
  const rawWarn = p.warn * (calm ? 1.12 : 1);
  const rawFall = p.fall * (calm ? 1.28 : 1);
  const squeeze = Math.min(1, 1.95 / (rawWarn + rawFall));
  const warn = rawWarn * squeeze;
  const fall = rawFall * squeeze;
  const impact = warn + fall;
  const breakDur = calm ? BREAK + 0.12 : BREAK;
  const towerDur = impact + breakDur;
  const remain = Math.max(0.36, DURATION - impact - 0.04);
  const topple = p.topple * (calm ? 0.84 : 1) * fx.rand.range(0.985, 1.015);

  // Lean about the base: a creeping tilt and tremble while the base cracks, then an accelerating tip that slams flat.
  const leanAt = (t: number): number => {
    const w = clamp01(t / warn);
    const q = clamp01((t - warn) / fall);
    const creep = 0.055 * w * w;
    const tip = topple * q * q * q;
    const tremble = calm ? 0 : 0.011 * Math.sin(t * 43) * Math.sin(w * Math.PI) * (1 - q);
    return creep + tip + tremble;
  };
  const crumbleAt = (t: number): number => smooth((t - (impact - 0.04)) / (breakDur + 0.04));

  const crackTurn = fx.rand.range(-0.24, 0.24);
  const landTurn = fx.rand.range(-1.1, 1.1);
  const ringTurn = fx.rand.angle();

  // ---- 1. The tower: a solid shaft and a spire cone that share its base pivot and tip over as one piece.
  // The spire is laid first so the shaft covers the cone where they meet in hosts that paint in layer order.
  const tower = {
    at: 0,
    dur: towerDur,
    pos: [0, 0, 0] as [number, number, number],
    variation: 0,
    tilt: (u: number) => leanAt(u * towerDur),
    erode: (u: number) => crumbleAt(u * towerDur),
    rim: 0.55,
    emissive: 0.05,
  };
  fx.mesh({
    name: 'tower', geometry: 'spikes', ...tower, size: Ht,
    color: 'secondary', color2: 'accent', color3: 'core',
    fallback: 'none',
  });
  fx.mesh({
    name: 'tower', geometry: 'column', ...tower, size: H,
    color: 'primary', color2: 'secondary', color3: 'accent',
    fallback: {
      shape: topplingTower,
      spec: {
        at: 0, dur: towerDur,
        pos: (u: number): [number, number] => {
          const a = leanAt(u * towerDur);
          return [0.5 * Ht * Math.sin(a), 0.5 * Ht * Math.cos(a)];
        },
        rot: (u: number) => -leanAt(u * towerDur),
        size: [0.5 * Ht, 0.5 * Ht],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: {
          shaft: H / Ht,
          crack: (u: number) => 0.08 + 0.92 * smooth((u * towerDur) / impact),
          crumble: (u: number) => crumbleAt(u * towerDur),
        },
      },
    },
  });
  // A cut stone collar around the foot on the same pivot, turning with the shaft.
  fx.mesh({
    name: 'tower', geometry: 'ring3', at: 0, dur: towerDur,
    pos: [0, 0, 0], variation: 0,
    tilt: (u: number) => leanAt(u * towerDur),
    erode: (u: number) => crumbleAt(u * towerDur),
    size: 0.22 * Ht + 0.045,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.6, emissive: 0.04,
    fallback: 'none',
  });

  // ---- 2. Floor marks: cracks creeping out from the foot and opening where the shaft lands.
  const crackLen = H * 0.52;
  const crackAt = 0.04;
  const crackDur = DURATION - crackAt;
  fx.mesh({
    name: 'cracks', geometry: 'cracks', at: crackAt, dur: crackDur,
    pos: [0.04, 0, 0.012], rot: crackTurn, variation: 0,
    size: (u: number) => {
      const t = crackAt + u * crackDur;
      const grow = 0.16 + 0.84 * ease.outCubic(clamp01((t - crackAt) / Math.max(0.22, impact - crackAt)));
      return crackLen * grow * (1 - smooth((t - (DURATION - 0.5)) / 0.5));
    },
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.5, emissive: 0.08,
    fallback: 'none',
  });
  const landCrackAt = impact - 0.03;
  const landCrackDur = Math.max(0.3, DURATION - landCrackAt);
  fx.mesh({
    name: 'cracks', geometry: 'cracks', at: landCrackAt, dur: landCrackDur,
    pos: [H * 0.58, 0.02, 0.012], rot: landTurn, variation: 0,
    size: (u: number) => crackLen * 0.66 * ease.outCubic(clamp01(u * 2.4)) * (1 - smooth((u - 0.62) / 0.38)),
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.5, emissive: 0.08,
    fallback: 'none',
  });

  // ---- 3. Impact ring: a low dust ring rolling out over the floor where the tower slams down.
  const ringAt = impact - 0.03;
  const ringDur = Math.min(0.8, Math.max(0.32, remain - 0.02));
  fx.mesh({
    name: 'ring', geometry: 'ring3', at: ringAt, dur: ringDur,
    pos: [H * 0.46, 0, 0.05], rot: ringTurn, variation: 0,
    size: (u: number) => (0.3 + 1.28 * ease.outCubic(u)) * (H / 2.6),
    erode: (u: number) => smooth((u - 0.26) / 0.74),
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.06,
    fallback: 'none',
  });

  // ---- 4. Rubble: masonry blocks and chips burst out along the fallen shaft.
  const rubAt = impact - 0.04;
  const rubDur = Math.min(1.05, Math.max(0.36, remain - 0.02));
  fx.mesh({
    name: 'rubble', geometry: 'chunks', count: Math.ceil(p.rubble * fx.intensity),
    at: rubAt, dur: rubDur,
    pos: [H * 0.46, 0, 0.11], radius: H * 0.34,
    speed: 1.9 * speedK, lift: (calm ? 0.9 : 1.6) * k, gravity: 6.2, drag: 2.1,
    spin: calm ? 3 : 6.5, variation: 0.5,
    size: (u: number) => 0.15 * k * (1 - smooth((u - 0.38) / 0.44)),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.42, emissive: 0.05,
    fallback: 'none',
  });
  const rubLife = Math.max(0.34, Math.min(0.86, remain * 0.82));
  const rubBurstAt = impact - 0.02;
  const rubEmit = Math.min(0.14, Math.max(0.02, DURATION - 0.06 - rubBurstAt - rubLife));
  fx.field({
    name: 'rubble', sprite: 'shard', count: Math.ceil(p.rubble * 2.2 * fx.intensity),
    at: rubBurstAt, emit: rubEmit,
    from3d: { shape: 'box', at: [H * 0.5, 0.24, 0], w: H * 0.86, h: 0.28, d: 1.35 },
    dir: Math.PI / 2, spread: 2.4, tilt: 0.16,
    speed: [0.7 * speedK, 2.9 * speedK], gravity: 7.2, drag: 1.1,
    life: [rubLife * 0.5, rubLife],
    size: [0.036 * k, 0.076 * k], aspect: [1.35, 2.2], rot: [0, TAU], spin: [-9, 9],
    sizeOver: (u: number) => 1 - smooth((u - 0.5) / 0.46),
    alphaOver: (u: number) => 1 - smooth((u - 0.48) / 0.48),
    color: ['core', 'accent', 'primary'], glow: 0.14,
  });

  // ---- 5. Dust: a seeping bank while the base gives way, a thick plume where the tower lands, and loose puffs.
  const seepLife = Math.max(0.34, Math.min(0.8, fall * 0.9 + 0.12));
  const seepAt = Math.max(0.04, warn * 0.55);
  const seepEmit = Math.max(0.06, Math.min(fall + 0.1, DURATION - 0.08 - seepAt - seepLife));
  fx.field({
    name: 'dust', sprite: 'puff', count: Math.ceil(20 * p.dust * fx.intensity),
    at: seepAt, emit: seepEmit,
    from3d: { shape: 'box', at: [H * 0.07, 0.16, 0], w: H * 0.34, h: 0.2, d: 1.2 },
    dir: Math.PI / 2, spread: 3.0,
    speed: [0.22 * speedK, 0.8 * speedK], drag: 2.2, gravity: -0.26,
    flow: { strength: 0.12, scale: 0.4, scroll: 0.6, z: 0.18 },
    life: [seepLife * 0.55, seepLife],
    size: [0.13 * dustR, 0.24 * dustR], aspect: [1.05, 1.4], rot: [0, TAU], spin: [-0.8, 0.8],
    sizeOver: keys([0, 0.5], [0.2, 1.0], [0.7, 1.2], [1, 0.8]),
    alphaOver: keys([0, 0.08], [0.12, 1], [0.62, 0.8], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.05,
  });
  const plumeLife = Math.max(0.36, Math.min(1.05, remain * 0.9));
  const plumeAt = impact - 0.03;
  const plumeEmit = Math.min(0.2, Math.max(0.03, DURATION - 0.1 - plumeAt - plumeLife));
  fx.field({
    name: 'dust', sprite: 'puff', count: Math.ceil(64 * p.dust * fx.intensity),
    at: plumeAt, emit: plumeEmit,
    from3d: { shape: 'box', at: [H * 0.5, 0.22, 0], w: H * 0.88, h: 0.28, d: 1.5 },
    dir: Math.PI / 2, spread: 2.7, tilt: 0.22,
    speed: [0.6 * speedK, 2.8 * speedK], drag: 2.0, gravity: -0.3,
    flow: { strength: 0.22, scale: 0.65, scroll: 0.9, z: 0.34 },
    life: [plumeLife * 0.6, plumeLife],
    size: [0.18 * dustR, 0.38 * dustR], aspect: [1.05, 1.4], rot: [0, TAU], spin: [-1.1, 1.1],
    sizeOver: keys([0, 0.5], [0.14, 1.0], [0.6, 1.35], [1, 0.85]),
    alphaOver: keys([0, 0.05], [0.1, 1], [0.58, 0.9], [1, 0]),
    color: ['core', 'accent', 'secondary'], glow: 0.05,
  });
  const bankAt = impact - 0.02;
  const bankDur = Math.max(0.36, Math.min(1.6, remain - 0.02));
  fx.volume({
    name: 'dust', material: 'earth', fallback: billow,
    at: bankAt, dur: bankDur,
    pos: (u: number): [number, number] => [H * (0.42 + 0.18 * ease.outCubic(u)), 0.34 + 0.5 * ease.outCubic(u)],
    size: [
      (u: number) => H * (0.34 + 0.5 * ease.outCubic(u)),
      (u: number) => (0.46 + 0.56 * ease.outCubic(u)) * (0.72 + 0.28 * dustR),
    ],
    thickness: 0.9, density: 1.7, turbulence: 0.95, flow: 0.55,
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.04,
    alpha: (u: number) => smooth(u / 0.08) * (1 - smooth((u - 0.55) / 0.45)),
    p: { age: (u: number) => u, light: (u: number) => 1.55 * (1 - smooth(u / 0.45)) },
  });

  // ---- 6. Grit: chips and mortar knocked loose from the masonry as it goes over.
  const gritLife: [number, number] = [0.3, 0.56];
  const gritAt = Math.max(0.05, warn * 0.85);
  const gritEmit = Math.max(0.08, Math.min(fall * 0.9, DURATION - 0.08 - gritAt - gritLife[1]));
  fx.field({
    name: 'grit', sprite: 'shard', count: Math.ceil(p.grit * fx.intensity),
    at: gritAt, emit: gritEmit,
    from3d: { shape: 'box', at: [H * 0.16, H * 0.36, 0], w: H * 0.36, h: H * 0.64, d: 0.85 },
    dir: Math.PI / 2, spread: 2.9, tilt: 0.18,
    speed: [0.35 * speedK, 1.7 * speedK], gravity: 8.6, drag: 0.5,
    life: gritLife,
    size: [0.028 * k, 0.064 * k], aspect: [1.3, 2.2], rot: [0, TAU], spin: [-8, 8],
    sizeOver: (u: number) => 1 - smooth((u - 0.55) / 0.45),
    alphaOver: (u: number) => 1 - smooth((u - 0.5) / 0.5),
    color: ['core', 'accent', 'secondary'], glow: 0.12,
  });

  // ---- 7. Sound and camera weight.
  fx.sound('hit', { at: Math.max(0.04, warn * 0.3), pitch: 0.58, volume: 0.42 });
  fx.sound('whoosh', { at: Math.max(0.05, warn * 0.92), pitch: 0.55, volume: calm ? 0.22 : 0.3 });
  fx.sound('heavy', { at: impact, pitch: 0.52, volume: calm ? 0.7 : 0.95 });
  fx.sound('hit', { at: impact + 0.02, pitch: 0.5, volume: calm ? 0.55 : 0.78 });
  fx.feel({ at: impact, shake: 0.34, hitstop: 28 });
  fx.signal('impact', impact);
}

export default defineEffect({
  id: 'destruction.toppling-tower',
  title: 'Tower toppling from its base',
  category: 'destruction',
  use: 'Play at the foot of a stone tower or steeple when its base gives way and the whole tower tips over in one piece to crash on the ground.',
  find: {
    en: ['tower toppling from base', 'tower pivoting at its base', 'whole tower tipping over', 'steeple falling in one piece', 'base topple crash', 'campanile coming down'],
    zh: ['塔从底座倾倒', '整座塔倾倒', '塔楼从基座倒塌', '塔身整体倒下', '高塔倾倒'],
  },
  events: ['break.stone', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 3.15,
  extentMax: 4.35,
  center: [1.45, 1.75],
  kind: 'debris', objects: ['tower'],
  params: {
    height: { default: 2.6, min: 2.15, max: 3.35, about: 'Height of the masonry shaft.' },
    spire: { default: 0.85, min: 0.35, max: 1.35, about: 'Height of the pointed spire above the shaft.' },
    topple: { default: 1.5, min: 1.2, max: 1.6, about: 'Angle in radians the tower tips through before it breaks on the ground.' },
    warn: { default: 0.42, min: 0.22, max: 0.7, about: 'Seconds the base cracks and trembles before the tower starts to go over.' },
    fall: { default: 0.92, min: 0.62, max: 1.25, about: 'Seconds the tower takes to tip from upright to the ground.' },
    rubble: { default: 18, min: 8, max: 32, about: 'Number of masonry blocks thrown out at the impact.' },
    dust: { default: 0.85, min: 0.55, max: 1.2, about: 'Size of the dust clouds.' },
    scatter: { default: 1, min: 0.65, max: 1.35, about: 'Outward speed of the rubble and dust.' },
    grit: { default: 28, min: 10, max: 48, about: 'Number of chips shed from the masonry during the fall.' },
  },
  variants: {
    campanile: { about: 'A tall pale campanile with a long spire tips slowly and spits only a few heavy blocks.', colors: ['#d9dee8', '#4c5a86', '#ffbf5e'], speed: 0.88, params: { height: 3.1, spire: 1.25, fall: 1.12, rubble: 12, dust: 0.66, grit: 18, topple: 1.56 } },
    demolition: { about: 'A fast hard topple that throws a wide spray of rubble and a thick bank of dust.', colors: ['#e8a85c', '#6e3a24', '#fff0c0'], speed: 1.14, params: { fall: 0.68, rubble: 32, scatter: 1.32, dust: 1.16, grit: 44, warn: 0.28 } },
    quiet: { about: 'The base gives way slowly: cracks spread, the tower leans over at a steep angle and drops in a compact cloud with no chips in the air.', params: { warn: 0.68, fall: 1.22, topple: 1.28, rubble: 10, dust: 0.7, scatter: 0.72 }, parts: { grit: { off: true } } },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
  reduced(fx) {
    make(fx, true);
  },
});
