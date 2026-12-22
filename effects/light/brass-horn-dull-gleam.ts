import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { hornBrass, hornGleam, hornSolid, hornTarnish } from '../../shapes/brass-horn-dull-gleam.ts';

type Params = 'size' | 'creep' | 'hold' | 'clear' | 'sheen' | 'glints' | 'sparkSize' | 'dust';

const DURATION = 3;
/** Seconds after the start before the tarnish begins to creep over the horn. */
const TARNISH_START = 0.08;

/** Shared builder for the normal and reduced-motion versions, so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  // 3D-first: a curved solid brass horn stands on the floor in view space (x right, y up, z toward the viewer).
  // A solid tarnish shell creeps over it (an eroding shell grows in), holds, then clears as a bright gleam shell
  // flashes over the polished brass; glints twinkle in a shallow depth pocket and a dull dust of flakes sheds off.
  const S0 = p.size * k;
  const creep = p.creep;
  const hold = p.hold;
  const clear = p.clear;
  const tDull = TARNISH_START + creep;
  const tClear = tDull + hold;
  const T = creep + hold + clear;
  const c0 = creep / T;
  const c1 = (creep + hold) / T;
  const tail = 0.45;
  const gleamDur = clear + tail;

  // Everything closes before the end of the play, so flat themes leave no ghost and the effect ends empty.
  const closeAll = (u: number): number => (u <= 0.86 ? 1 : u >= 0.985 ? 0 : 1 - ease.inCubic((u - 0.86) / 0.125));
  const globalU = (at: number, dur: number, u: number): number => (at + u * dur) / DURATION;

  // Tarnish erode: 0 covers the horn, 1 gone. Creeps in from 1 to 0, holds, then clears from 0 to 1.
  const cutTarnish = (u: number): number => {
    if (u <= 0) return 1;
    if (u < c0) return 1 - ease.inOut(u / c0);
    if (u < c1) return 0;
    return ease.inOut(Math.min(1, (u - c1) / Math.max(1e-4, 1 - c1)));
  };
  // Gleam erode: flashes on, holds, then erodes away.
  const cutGleam = (u: number): number => {
    if (u <= 0) return 1;
    if (u < 0.20) return 1 - ease.outCubic(u / 0.20);
    if (u < 0.52) return 0;
    return ease.inOut(Math.min(1, (u - 0.52) / 0.48));
  };
  const hornAt = (u: number): number => closeAll(u);
  const shellAt = (at: number, dur: number) => (u: number): number => closeAll(globalU(at, dur, u));

  // Bell mouth position in view space, in multiples of the horn height.
  const bell = [0.331 * S0, 0.811 * S0, 0.058 * S0] as const;
  const lean = fx.rand.range(-0.22, 0.22);
  const yaw = fx.rand.range(-0.2, 0.2);

  // 1. Contact shadow lying on the floor under the horn.
  fx.shape(disc, {
    name: 'shadow', dur: DURATION, space: 'ground', pos: [-0.1 * S0, 0, 0.006],
    size: (u) => (0.46 * S0 * closeAll(u)) / 0.82,
    color: 'dark', color2: 'dark', glow: 0, alpha: 0.38,
    p: { radius: 0.82, hole: -0.1, bloom: 0.7 },
  });

  // 2. The solid brass horn: bright brass, turning slowly in space.
  fx.mesh({
    name: 'horn', dur: DURATION, space: 'view', geometry: hornSolid,
    size: (u) => S0 * hornAt(u), tilt: (u) => yaw + (calm ? 0.05 : 0.22) * u,
    color: 'gold', color2: 'secondary', color3: 'core', rim: 0.58, emissive: 0.34, variation: 0,
    fallback: {
      shape: hornBrass,
      spec: {
        name: 'horn', dur: DURATION, pos: [0, 0.5 * S0, 0], size: (u) => 0.75 * S0 * hornAt(u),
        color: 'gold', color2: 'secondary', color3: 'core', glow: soft ? 0.28 : 0.08,
        p: { shine: 1 },
      },
    },
  });

  // 3. The dull tarnish film: a shell over the horn that creeps in, holds, then clears with a lit front.
  fx.mesh({
    name: 'tarnish', at: TARNISH_START, dur: T, space: 'view', geometry: hornSolid,
    size: (u) => S0 * 1.012 * shellAt(TARNISH_START, T)(u), erode: cutTarnish,
    color: 'secondary', color2: 'secondary', color3: 'core', rim: 0.36, emissive: 0.1, variation: 0,
    fallback: {
      shape: hornTarnish,
      spec: {
        name: 'tarnish', at: TARNISH_START, dur: T, pos: [0, 0.5 * S0, 0], size: 0.75 * S0 * 1.012,
        color: 'secondary', color2: 'secondary', color3: 'core', glow: soft ? 0.25 : 0.06,
        p: { cut: cutTarnish, grain: 1, edge: 1 },
      },
    },
  });

  // 4. The bright gleam shell: polished light flashes on as the tarnish clears, then erodes away.
  fx.mesh({
    name: 'gleam', at: tClear, dur: gleamDur, space: 'view', geometry: hornSolid,
    size: (u) => S0 * 1.024 * shellAt(tClear, gleamDur)(u), erode: cutGleam,
    color: 'core', color2: 'accent', color3: 'gold', rim: 0.85, emissive: 0.48, variation: 0,
    fallback: {
      shape: hornGleam,
      spec: {
        name: 'gleam', at: tClear, dur: gleamDur, pos: [0, 0.5 * S0, 0], size: 0.75 * S0 * 1.024,
        color: 'core', color2: 'accent', color3: 'gold', glow: soft ? 0.4 : 0.1,
        p: { cut: cutGleam, grain: 1.15, sweep: (u) => ease.inOut(u) },
      },
    },
  });

  // 5. A four-point gleam star flares at the bell mouth, and a soft halo swells behind it.
  const flareAt = tClear + clear * 0.18;
  const flareDur = clear * 0.75 + 0.15;
  const flareR = 0.66 * p.sheen * k * (calm ? 0.7 : 1);
  const pulse = (u: number): number => (u < 0.22 ? ease.outCubic(u / 0.22) : 1 - ease.inOut((u - 0.22) / 0.78));
  fx.shape(burst, {
    name: 'gleam', at: flareAt, dur: flareDur, pos: [bell[0], bell[1], bell[2]],
    size: (u) => flareR * pulse(u), rot: (u) => lean + (calm ? 0.04 * u : 0.24 * u),
    color: 'core', color2: 'accent', glow: soft ? 0.9 : 0.35,
    p: { radius: 0.88, spikes: 4, sharp: 2.4, inner: 0.04, jitter: 0.22 },
  });
  const haloR = 0.7 * p.sheen * k * (calm ? 0.85 : 1);
  fx.shape(glow, {
    name: 'gleam', at: tClear, dur: gleamDur, pos: [bell[0], bell[1], 0.02 * S0],
    size: (u) => haloR * pulse(u), color: 'accent', color2: 'core', glow: soft ? 0.55 : 0.15,
    p: { radius: 0.92, power: 2.2 },
  });

  // 6. Light from the gleam spills onto the floor around the horn's foot.
  const spillR = 0.4 * S0 * (0.55 + 0.45 * p.sheen);
  fx.shape(disc, {
    name: 'gleam', at: tClear, dur: gleamDur, space: 'ground', pos: [-0.1 * S0, 0, 0.015],
    size: spillR / 0.82, color: 'accent', color2: 'gold', glow: soft ? 0.25 : 0.08,
    alpha: keys([0, 0], [0.15, 0.66], [0.58, 0.48], [1, 0]),
    p: { radius: 0.82, hole: -0.1, bloom: 1 },
  });

  // 7. Sparkling gleam glints twinkle around the polished horn, spread through a shallow depth pocket.
  const glintN = Math.max(1, Math.round(p.glints * fx.intensity));
  fx.sprites({
    name: 'glints', sprite: 'flare', at: tClear + clear * 0.05, count: glintN, emit: 0.35, life: [0.4, 0.75],
    from: { shape: 'disc', r: 0.52 * S0, at: [0.16 * S0, 0.52 * S0] },
    speed: calm ? [0.02, 0.1] : [0.05, 0.34], drag: 2.4,
    size: [0.7 * p.sparkSize * k, 1.15 * p.sparkSize * k], aspect: [1.1, 1.8],
    sizeOver: keys([0, 0], [0.14, 1], [0.6, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.65, 0.9], [1, 0]),
    rot: [0, Math.PI], spin: [-1.5, 1.5],
    color: ['core', 'accent', 'gold'], glow: 0.9,
    depthOffset: (q) => (q.r[3] - 0.5) * 0.55 * S0,
  });

  // 8. Dull specks flake off and settle while the tarnish creeps over the brass; 0 draws none.
  if (p.dust > 0) {
    const dustN = Math.max(1, Math.round(p.dust * fx.intensity));
    fx.sprites({
      name: 'dust', sprite: 'mote', at: TARNISH_START, count: dustN, emit: creep * 0.8, life: [0.5, 0.9],
      from: { shape: 'box', w: 1.05 * S0, h: 0.85 * S0, at: [0.04 * S0, 0.56 * S0] },
      dir: Math.PI / 2, spread: 1.4, speed: calm ? [0.02, 0.14] : [0.05, 0.34],
      gravity: 1.5, drag: 0.9,
      size: [0.045 * k, 0.085 * k],
      sizeOver: keys([0, 0], [0.18, 1], [0.75, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 1], [0.7, 0.8], [1, 0]),
      color: ['secondary', 'accent'], glow: 0.3,
      depthOffset: (q) => (q.r[3] - 0.5) * 0.5 * S0,
    });
  }

  fx.sound('hiss', { at: TARNISH_START, volume: 0.12, pitch: 0.85 });
  fx.sound('sparkle', { at: tClear + clear * 0.2, volume: 0.26, pitch: 1.08 });
  fx.sound('chime', { at: tClear + clear * 0.35, volume: 0.18, pitch: 1.4 });
}

export default defineEffect({
  id: 'light.brass-horn-dull-gleam',
  title: 'Brass horn dulls then gleams',
  category: 'light',
  use: 'Place on a brass horn prop when a dull tarnish film spreads over the brass and then clears into a bright polish gleam.',
  find: {
    en: ['brass horn dulls then gleams', 'tarnished brass horn shining again', 'brass horn polish gleam', 'dull horn brightens', 'brass horn tarnish clears'],
    zh: ['黄铜号角暗淡后发光', '铜号生锈又闪亮', '黄铜角变得光亮', '铜角失去光泽再闪亮'],
  },
  events: ['pickup.item', 'reward.big'],
  timing: 'once', duration: DURATION,
  center: [0, 0.72], extent: 1.45, extentMax: 2.1,
  kind: 'creep', objects: ['horn'],
  params: {
    size: { default: 1.65, min: 1.25, max: 2.05, about: 'Height of the brass horn in effect units.' },
    creep: { default: 0.85, min: 0.5, max: 1.0, about: 'Seconds for the tarnish film to creep over the horn.' },
    hold: { default: 0.3, min: 0.05, max: 0.5, about: 'Seconds the horn stays fully dull before the gleam clears it.' },
    clear: { default: 0.75, min: 0.4, max: 0.9, about: 'Seconds for the tarnish to clear into the gleam.' },
    sheen: { default: 1, min: 0.55, max: 1.6, about: 'Reach and brightness of the gleam star and halo at the bell.' },
    glints: { default: 16, min: 5, max: 32, about: 'Number of sparkle glints twinkling on the polished horn.' },
    sparkSize: { default: 0.09, min: 0.05, max: 0.14, about: 'Size of each gleam glint.' },
    dust: { default: 14, min: 0, max: 24, about: 'Dull specks flaking off as the brass tarnishes; 0 for none.' },
  },
  variants: {
    quickWipe: {
      about: 'A swift polish that clears thin tarnish almost at once and flashes a small gleam.',
      speed: 1.2,
      params: { creep: 0.5, hold: 0.05, clear: 0.4, sheen: 0.75, glints: 8, sparkSize: 0.065, dust: 5 },
    },
    verdigris: {
      about: 'Slow green tarnish creeps deep over a heavy horn before a broad pale gleam clears it.',
      colors: ['#74a982', '#3d5a48', '#c9f2d0'],
      speed: 0.85,
      params: { size: 1.85, creep: 1, hold: 0.45, clear: 0.85, sheen: 1.15, dust: 24, glints: 14, sparkSize: 0.095 },
    },
    heirloom: {
      about: 'A large gleaming golden heirloom horn with a brief tarnish and a wide brilliant flash.',
      colors: ['#ffd45e', '#b46a22', '#fff3b0', '#ffffff'],
      params: { size: 1.95, sheen: 1.45, glints: 30, sparkSize: 0.12, dust: 4, creep: 0.6, hold: 0.2, clear: 0.62 },
    },
    faint: {
      about: 'A hushed dim tarnish on a small horn with a quiet pale glimmer and no dust.',
      colors: ['#b7a26a', '#6d5a3c', '#e6d9a8'],
      speed: 0.9,
      params: { size: 1.25, sheen: 0.55, glints: 5, sparkSize: 0.055, dust: 0, creep: 0.75, hold: 0.35, clear: 0.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
