import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cornCartRig } from '../../shapes/corn-cart-sag.ts';

type Params = 'sag' | 'bounce' | 'rock' | 'heap' | 'ears' | 'spill' | 'dust' | 'size';

const DURATION = 2.2;
const IMPACT = 0.32;
const CLOSE_AT = 1.55;
const CLOSE_FOR = 0.6;
// The shape is authored on a square quad of half-size Q centred at (CX, CY) in the cart's own frame.
const Q = 2.0;
const CX = 0.12;
const CY = 1.16;

function cart(fx: Fx<Params>, calm: boolean) {
  const { sag, bounce, rock, heap, ears, spill, dust, size } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const s = size;
  const beat = calm ? 0 : bounce;
  const rockAmt = calm ? 0 : rock;
  const jitter = fx.rand.range(0, 1);
  const phase = fx.rand.range(0, TAU);

  // Body drop over time: a quick plunge at impact, then a damped spring recoil to the settled sag.
  const dropAt = (t: number): number => {
    if (calm) return ease.inOut(clamp01(t / (IMPACT + 0.35))) * sag * 0.86;
    if (t <= IMPACT) return ease.outCubic(clamp01(t / IMPACT)) * sag;
    const tau = t - IMPACT;
    const rest = sag * (1 - 0.32 * beat);
    return rest + (sag - rest) * Math.exp(-3.2 * tau) * Math.cos(8.2 * tau);
  };
  const wob = (t: number): number => {
    if (calm || t <= IMPACT) return 0;
    const tau = t - IMPACT;
    return rockAmt * Math.exp(-2.8 * tau) * Math.sin(7 * tau);
  };
  const closeAt = (t: number): number => 1 - ease.in(clamp01((t - CLOSE_AT) / CLOSE_FOR));
  const sagCurve = (u: number) => dropAt(u * DURATION);
  const squashCurve = (u: number) => Math.min(1, dropAt(u * DURATION) / Math.max(sag, 0.001));
  const bowCurve = (u: number) => 0.055 * squashCurve(u);
  const heapCurve = (u: number) => heap * (1 - 0.07 * squashCurve(u)) * s;
  const rockCurve = (u: number) => wob(u * DURATION);
  const shrinks = (u: number) => closeAt(u * DURATION);
  const quadSize = (u: number) => Q * s * shrinks(u);
  const quadPos = (u: number): readonly [number, number] => [CX * s * shrinks(u), CY * s * shrinks(u)];
  const quadRot = rockCurve;

  // Draw order, back to front: corn heap, cart bed, near wheels, leaf-spring frame.
  fx.shape(cornCartRig, {
    name: 'cargo', size: quadSize, pos: quadPos, rot: quadRot,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { part: 1, sag: sagCurve, heap: heapCurve, ears: Math.round(ears), jitter },
  });
  fx.shape(cornCartRig, {
    name: 'bed', size: quadSize, pos: quadPos, rot: quadRot,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { part: 0, sag: sagCurve, bow: bowCurve },
  });
  fx.shape(cornCartRig, {
    name: 'wheels', size: quadSize, pos: quadPos,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { part: 2, squash: squashCurve, phase },
  });
  fx.shape(cornCartRig, {
    name: 'frame', size: quadSize, pos: quadPos, rot: quadRot,
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: { part: 3, sag: sagCurve },
  });

  // Dust puffs kicked out from under each wheel as the load lands on them.
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'dust', sprite: 'puff', at: IMPACT - 0.02, emit: calm ? 0.32 : 0.26,
      count: Math.max(1, Math.round((dust * 0.5 * fx.intensity))),
      from: { shape: 'disc', r: 0.16 * s, at: [side * 0.98 * s, 0.07 * s] },
      dir: side < 0 ? Math.PI : 0, spread: 0.9,
      speed: [0.4 * s, 1.15 * s], gravity: -0.3 * s, drag: 2.8,
      life: [0.45, 0.95], size: [0.12 * k * s, 0.22 * k * s], aspect: [0.85, 1.3],
      rot: [0, TAU], spin: [-1.2, 1.2],
      sizeOver: keys([0, 0.35], [0.28, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 0.85], [0.55, 0.6], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.12,
    });
  }

  // Loose kernels knocked off the heap, tumbling down over the rim.
  fx.sprites({
    name: 'kernels', sprite: 'shard', at: IMPACT - 0.14, emit: 0.34,
    count: Math.max(1, Math.round(spill * fx.intensity)),
    from: { shape: 'box', w: 1.75 * s, h: 0.22 * s, at: [0, (1.46 + heap * 0.72) * s] },
    dir: Math.PI / 2, spread: 2.5,
    speed: [0.35 * s, 1.45 * s], gravity: 6.0 * s, drag: 1.6,
    life: [0.42, 0.72], size: [0.055 * k * s, 0.095 * k * s], aspect: [0.8, 1.15],
    rot: [0, TAU], spin: [-7, 7],
    sizeOver: keys([0, 0.6], [0.2, 1], [0.8, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.65, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.3,
  });

  fx.sound('tick', { at: 0.03, pitch: 0.58, volume: 0.32 });
  fx.sound('heavy', { at: IMPACT, pitch: 0.6, volume: 0.5 });
  fx.sound('pop', { at: IMPACT + 0.42, pitch: 0.52, volume: 0.22 });
  fx.feel({ at: IMPACT, shake: 0.09 });
}

export default defineEffect({
  id: 'vehicle.corn-cart-sag',
  title: 'Corn cart sagging under load',
  category: 'vehicle',
  use: 'Play on a farm cart when a fresh load of corn drops it onto its springs and the cart settles on its wheels.',
  find: {
    en: ['corn cart sags under weight', 'cart settling on its wheels', 'overloaded corn cart', 'cart springs compress under corn', 'carthorse sagging under load', 'harvest cart heavy with corn'],
    zh: ['玉米车被压沉', '装满玉米的马车下沉', '板车承重下陷', '车辕压弯', '粮车压在地面上'],
  },
  events: ['pickup.item', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 1.88,
  extentMax: 2.5,
  center: [0.14, 1.16],
  kind: 'jolt',
  objects: ['bed', 'cargo', 'wheels', 'frame'],
  params: {
    sag: { default: 0.28, min: 0.12, max: 0.34, about: 'Depth in units the cart body sinks on its springs under the corn.' },
    bounce: { default: 0.7, min: 0, max: 1, about: 'Rebound of the springs after the load drops; 0 settles without a bounce.' },
    rock: { default: 0.05, min: 0, max: 0.12, about: 'Sideways rock of the loaded body on its springs in radians.' },
    heap: { default: 0.85, min: 0.55, max: 1.15, about: 'Height of the heaped corn above the cart rim in units.' },
    ears: { default: 5, min: 3, max: 7, about: 'Number of corn ears visible in the heap.' },
    spill: { default: 10, min: 3, max: 22, about: 'Loose kernels knocked off the heap and tumbling down.' },
    dust: { default: 10, min: 2, max: 18, about: 'Dust puffs kicked out from under the wheels on impact.' },
    size: { default: 1, min: 0.82, max: 1.28, about: 'Overall size of the cart and its load.' },
  },
  variants: {
    overloaded: {
      about: 'A dangerously heaped cart bottoms out on flattened springs with a rain of kernels and dust.',
      params: { sag: 0.34, heap: 1.12, ears: 7, spill: 20, dust: 16, bounce: 0.35, rock: 0.09 },
      colors: ['#f7b32b', '#b5541a', '#ffe07a', '#fff8d6'], speed: 0.9,
    },
    freshLoad: {
      about: 'A light first load of corn barely dips the cart and drops a few kernels.',
      params: { sag: 0.12, heap: 0.55, ears: 3, spill: 3, dust: 2, bounce: 0.9, rock: 0.025, size: 1.05 },
      colors: ['#ffd35c', '#8c4a1f', '#fff2a8', '#ffffff'], speed: 1.25,
    },
    spill: {
      about: 'A hard jolt throws a stream of kernels off a rocking cart with a cloud of dust.',
      params: { sag: 0.30, heap: 0.95, ears: 6, spill: 22, dust: 18, bounce: 1, rock: 0.12 },
      colors: ['#ffb347', '#7a3b12', '#ffe9a3', '#fffbe8'], speed: 0.8,
    },
  },
  build(fx) { cart(fx, false); },
  reduced(fx) { cart(fx, true); },
});
