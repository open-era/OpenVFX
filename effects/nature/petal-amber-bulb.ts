import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { amberHalo, bulbHeart, petalBulb } from '../../shapes/petal-amber-bulb.ts';

type Params = 'size' | 'curl' | 'bulbSize' | 'glow' | 'veins' | 'bend' | 'motes' | 'ignite' | 'flare';

/** Both builds share one builder: `calm` is the reduced-motion version, still and steady. */
function bloom(fx: Fx<Params>, calm: boolean): void {
  const { size, curl, bulbSize, glow, veins, bend, motes, ignite, flare } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const S = 1.5 * size * k;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const seed = fx.rand.next();
  const phase = fx.rand.next();
  const lean = (fx.rand.next() - 0.5) * 0.08;
  const sway = calm ? 0 : 1;

  // Timing shares of the play: the petal rolls in, swells into the bulb, then lights.
  const curlStart = 0.04;
  const curlEnd = Math.max(0.18, ignite - 0.16);
  const curlAt = (u: number) => curl * ease.inOut(clamp01((u - curlStart) / Math.max(0.10, curlEnd - curlStart)));
  const bulbAt = (u: number) => ease.outCubic(clamp01((u - (ignite - 0.19)) / 0.17));
  const warmAt = (u: number) => ease.out(clamp01((u - (ignite - 0.03)) / 0.11));
  const end = (u: number) => clamp01((0.965 - u) / 0.12);
  const appear = (u: number) => 0.62 + 0.38 * ease.outCubic(clamp01(u / 0.15));

  const bulbY = 0.10 * S;

  // ---- 1. Soft amber halo behind the bulb, blooming as it lights.
  const haloScale = S * (flat ? 0.56 + 0.24 * glow : 0.62 + 0.30 * glow);
  fx.shape(amberHalo, {
    name: 'halo',
    dur: D,
    pos: [0, bulbY],
    size: (u: number) => haloScale * (0.55 + 0.45 * ease.outCubic(warmAt(u))) * (0.55 + 0.45 * end(u)),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: (u: number) => warmAt(u) * end(u),
    glow: soft ? 0.5 : 0,
    p: { radius: 0.92, power: 2.1, ring: 0.72, bright: 1 },
  });
  fx.light({
    name: 'halo',
    at: D * (ignite - 0.03),
    dur: D * (1.03 - ignite),
    pos: [0, bulbY],
    radius: 0.9 * haloScale,
    color: 'primary',
    intensity: (u: number) => 0.85 * ease.out(clamp01(u / 0.12)) * (1 - ease.in(clamp01((u - 0.58) / 0.36))),
  });

  // ---- 2. The single petal: upright, its margins roll inward, then it swells into the bulb.
  fx.shape(petalBulb, {
    name: 'petal',
    dur: D,
    size: (u: number) => S * appear(u) * (1 + 0.05 * ease.outBack(bulbAt(u))) * (0.55 + 0.45 * end(u)),
    rot: (u: number) => lean + sway * 0.022 * Math.sin(TAU * u * 0.8 + phase * TAU) * (1 - 0.5 * bulbAt(u)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: end,
    glow: soft ? 0.18 : 0,
    p: { curl: curlAt, bulb: bulbAt, warm: warmAt, veins: Math.round(veins), bend, seed, bulbSize },
  });

  // ---- 3. The bright inner heart that lights inside the bulb.
  const heartScale = S * 0.52 * bulbSize;
  fx.shape(bulbHeart, {
    name: 'heart',
    dur: D,
    pos: [0, bulbY],
    size: (u: number) => heartScale * (0.55 + 0.45 * ease.outBack(warmAt(u))) * (0.5 + 0.5 * end(u)),
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    alpha: (u: number) => warmAt(u) * clamp01(end(u) * 2),
    glow: soft ? 0.55 : 0.06,
    p: { wick: 1 },
  });

  // ---- 4. Two expansion rings at the moment the bulb lights, thinner and wider.
  const flareShape = flat ? solidRing : ring;
  const flareAt = D * Math.max(0.05, ignite - 0.02);
  const flareDur = D * 0.24;
  fx.shape(flareShape, {
    name: 'flare',
    at: flareAt,
    dur: flareDur,
    pos: [0, bulbY],
    size: S * (0.58 + 0.18 * flare),
    color: 'core',
    color2: 'accent',
    alpha: 1,
    glow: soft ? 0.7 : 0,
    p: { radius: ramp(0.22, 0.80, ease.outCubic), width: keys([0, 0.14], [0.45, 0.065], [0.85, 0.018], [1, 0]) },
  });
  fx.shape(flareShape, {
    name: 'flare',
    at: flareAt + D * 0.045,
    dur: flareDur * 1.1,
    pos: [0, bulbY],
    size: S * (0.82 + 0.20 * flare),
    color: 'accent',
    color2: 'primary',
    alpha: 1,
    glow: soft ? 0.55 : 0,
    p: { radius: ramp(0.18, 0.80, ease.out), width: keys([0, 0.10], [0.5, 0.05], [0.9, 0.014], [1, 0]) },
  });

  // ---- 5. Buoyant amber motes and a few sparks rising as the bulb lights.
  const motesAt = D * Math.max(0.02, ignite - 0.02);
  const tail = Math.max(0.12, 0.83 - ignite);
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: motesAt,
    emit: D * 0.08,
    count: Math.max(4, Math.round(motes * fx.intensity)),
    life: [D * tail * 0.62, D * tail],
    from: { shape: 'disc', r: 0.42 * S * bulbSize, at: [0, bulbY] },
    speed: [0.25 * S, 1.05 * S],
    drag: 1.9,
    gravity: -1.1 * S,
    ...(calm ? {} : { wobble: { amp: 0.09, freq: 2.2 } }),
    size: [0.06, 0.115],
    sizeOver: (u: number) => 0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, u)),
    alphaOver: (u: number) => Math.sin(Math.PI * Math.min(1, u)),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });
  fx.sprites({
    name: 'motes',
    sprite: 'spark',
    at: motesAt,
    emit: D * 0.05,
    count: Math.max(2, Math.round(motes * 0.4 * fx.intensity)),
    life: [D * tail * 0.35, D * tail * 0.62],
    from: { shape: 'disc', r: 0.5 * S * bulbSize, at: [0, bulbY] },
    speed: [0.9 * S, 2.4 * S],
    drag: 2.6,
    gravity: -0.6 * S,
    size: [0.034, 0.064],
    aspect: [2.4, 4.2],
    sizeOver: (u: number) => 1 - u * u,
    alphaOver: (u: number) => 1 - u * u,
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
  });

  fx.feel({ at: D * ignite, zoom: 0.03, shake: calm ? 0 : 0.03 });
  fx.sound('sweep', { at: D * 0.05, volume: 0.32, pitch: 0.85 + 0.15 * size });
  fx.sound('sparkle', { at: D * ignite, volume: 0.8, pitch: 1.1 });
  fx.sound('chime', { at: D * (ignite + 0.04), volume: 0.5, pitch: 1.25 });
}

export default defineEffect({
  id: 'nature.petal-amber-bulb',
  title: 'Petal to amber bulb',
  category: 'nature',
  use: 'Place on a single glowing petal when it should curl shut and swell into a luminous amber bulb, such as a spell charge or blossoming pickup.',
  find: {
    en: ['petal becomes glowing amber bulb', 'petal curls into glowing bulb', 'petal turns into light bulb', 'curling petal lantern', 'amber flower bulb'],
    zh: ['花瓣卷成发光琥珀灯泡', '花瓣变成琥珀色灯泡', '花瓣卷曲发光', '琥珀光球花朵'],
  },
  events: ['spell.cast', 'pickup.item', 'spawn'],
  timing: 'once',
  duration: 1.9,
  extent: 1.75,
  extentMax: 2.5,
  center: [0, 0.05],
  kind: 'deform',
  objects: [],
  elemental: true,
  params: {
    size: { default: 1.15, min: 0.85, max: 1.5, about: 'Overall half-size of the petal and bulb in effect units.' },
    curl: { default: 0.9, min: 0.55, max: 1, about: 'How tightly the petal margins roll inward before it swells; 1 closes them over the midrib.' },
    bulbSize: { default: 1, min: 0.7, max: 1.3, about: 'Size of the round bulb and its inner heart relative to the petal.' },
    glow: { default: 1, min: 0.5, max: 1.6, about: 'Reach and spread of the amber halo around the lit bulb.' },
    veins: { default: 5, min: 3, max: 8, about: 'Number of side veins along the petal.' },
    bend: { default: 0.06, min: -0.2, max: 0.2, about: 'Sideways lean of the petal midrib.' },
    motes: { default: 16, min: 6, max: 30, about: 'Number of buoyant motes and sparks released when the bulb lights.' },
    ignite: { default: 0.52, min: 0.4, max: 0.7, about: 'Share of the play by which the bulb has closed and lights up.' },
    flare: { default: 1, min: 0.4, max: 1.8, about: 'Size and spread of the bright expansion rings at ignition.' },
  },
  variants: {
    amber: {
      about: 'Golden amber petals roll slowly into a wide glowing bulb with drifting lantern motes.',
      colors: ['#ffb347', '#b35a12', '#ffd97a', '#fff6dc'],
      speed: 0.85,
      params: { glow: 1.25, curl: 0.94, motes: 22, bulbSize: 1.08 },
    },
    quick: {
      about: 'A snappy petal snaps shut and flashes into a bright bulb in an instant.',
      speed: 1.45,
      params: { ignite: 0.42, curl: 1, glow: 1.1, flare: 1.3, motes: 20 },
    },
    pale: {
      about: 'A cool pale-blue bulb with a soft calm halo and only a few motes for quiet night scenes.',
      colors: ['#a9c8ff', '#4a63a8', '#dff0ff', '#ffffff'],
      speed: 0.8,
      params: { glow: 1.15, motes: 8, curl: 0.85, flare: 0.7 },
    },
    great: {
      about: 'A large ceremonial bulb that fills the space, with a wide halo and a shower of golden motes.',
      scale: 1.3,
      params: { size: 1.35, bulbSize: 1.2, glow: 1.4, flare: 1.5, motes: 28 },
    },
    stitched: {
      about: 'A cream stitched-thread flower petal laced with red seams stays open like embroidery, then curls into a warm glowing lantern.',
      colors: ['#f6e7c8', '#9a5a34', '#b83a4a', '#fff6de'],
      speed: 0.95,
      params: { veins: 8, curl: 0.55, ignite: 0.58, glow: 1.2, bulbSize: 1.05, flare: 0.9, motes: 14, bend: 0.03 },
    },
  },
  build(fx) { bloom(fx, false); },
  reduced(fx) { bloom(fx, true); },
});
