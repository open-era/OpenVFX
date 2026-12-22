import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { brewSurface } from '../../shapes/kombucha-scoby-dip.ts';

type Knob = 'disc' | 'dip' | 'rise' | 'depthTime' | 'reach' | 'crest' | 'wrap' | 'drops' | 'fizz';

const D = 3.6;
const DIP_TIME = 0.58;
const SURF_TIME = 0.62;
const SETTLE_TIME = 0.62;
const DISC_H = 0.56;

// Lathe profile of the pellicle disc [radius, height], bottom to top: flat foot, thick rolled rim, shallow dome.
const PELLICLE: readonly (readonly [number, number])[] = [
  [0, 0], [0.52, 0], [0.86, 0.04], [0.98, 0.14], [1, 0.28],
  [0.93, 0.4], [0.76, 0.48], [0.44, 0.54], [0, DISC_H],
];

/** The u at which ease.smooth reaches target. */
function inverseSmooth(target: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i += 1) {
    const mid = (lo + hi) * 0.5;
    if (ease.smooth(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}

/** Shared builder for the full and the reduced-motion versions. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const { disc, dip, rise, depthTime, reach, crest, wrap, drops, fizz } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = disc * k;
  const brewR = (reach + 0.05) * k;
  const ringQuad = reach * k * 1.06;
  const crestU = crest * k * 1.2;
  const phase = fx.rand.next() * Math.PI * 2;
  const spinDir = fx.rand.next() > 0.5 ? 1 : -1;
  const motion = calm ? 0.45 : 1;

  // Timeline in seconds: float, dip under, hold submerged, break back up, settle.
  const dipBegin = 0.36;
  const dipEnd = dipBegin + DIP_TIME;
  const underEnd = dipEnd + depthTime;
  const surfEnd = underEnd + SURF_TIME;
  const settleEnd = surfEnd + SETTLE_TIME;
  const crossFrac = clamp01((dip - 0.04 * R) / (dip + rise + 0.04 * R + 0.05));
  const cross = underEnd + SURF_TIME * inverseSmooth(crossFrac);
  const fadeBegin = D - 0.26;

  const endFade = (u: number): number => 1 - ease.inOut(clamp01((u * D - fadeBegin) / (D - 0.02 - fadeBegin)));
  const dipP = (t: number): number => ease.smooth(clamp01((t - dipBegin) / DIP_TIME));
  const surfP = (t: number): number => ease.smooth(clamp01((t - underEnd) / SURF_TIME));
  const settleP = (t: number): number => ease.smooth(clamp01((t - surfEnd) / SETTLE_TIME));
  const floatH = (t: number): number => -0.04 * R + 0.012 * motion * Math.sin(t * 4.2 + phase);
  const heightAt = (t: number): number => {
    const float = floatH(t);
    if (t <= underEnd) return lerp(float, -dip, dipP(t));
    const peak = float + rise;
    const risen = lerp(-dip, peak, surfP(t));
    return lerp(risen, float, settleP(t));
  };
  const tiltAt = (t: number): number => {
    const lean = 0.3 * dipP(t) * (1 - surfP(t)) * motion;
    const riseWindow = t > underEnd && t < surfEnd ? 1 : 0;
    const rock = 0.22 * Math.sin(Math.PI * clamp01((t - underEnd) / SURF_TIME)) * riseWindow * motion;
    const settleWindow = t > surfEnd ? 1 : 0;
    const settle = 0.06 * Math.sin((t - surfEnd) * 5.4 + phase) * Math.exp(-Math.max(0, t - surfEnd) * 1.9) * settleWindow * motion;
    return spinDir * lean - spinDir * rock + settle;
  };
  const driftOf = (t: number): Vec2 => {
    const d = dipP(t) * (1 - settleP(t)) * motion;
    return [
      0.07 * R * d * Math.sin((t - dipBegin) * 2.0 + phase),
      0.05 * R * d * Math.cos((t - dipBegin) * 1.6 + phase),
    ];
  };
  const discAlpha = (u: number): number => {
    const t = u * D;
    const sub = clamp01(-heightAt(t) / Math.max(dip, 0.05));
    const inA = ease.out(clamp01(t / 0.12));
    return inA * lerp(1, 0.34, ease.smooth(sub)) * endFade(u);
  };

  // 1. The kombucha brew: a round tea surface lying on the ground, swelling and settling with the dip.
  fx.shape(brewSurface, {
    name: 'brew', space: 'ground', at: 0, dur: D, pos: [0, 0],
    size: brewR / 0.85,
    color: 'primary', color2: 'accent', color3: 'secondary',
    alpha: (u: number): number => ease.out(clamp01((u * D) / 0.18)) * endFade(u),
    glow: 0.04,
    p: {
      radius: 0.85,
      phase,
      wave: (u: number): number => {
        const t = u * D;
        const dipSwell = Math.exp(-(((t - (dipEnd + 0.35)) / 0.5) ** 2));
        const crossSwell = Math.exp(-(((t - (cross + 0.3)) / 0.55) ** 2));
        return clamp01(0.2 + 0.55 * dipSwell + 0.8 * crossSwell);
      },
      fizz: clamp01((fizz / 50) * (calm ? 0.8 : 1)),
      sheen: 1,
    },
  });

  // 2. Ripple rings spreading on the tea where the disc slips under and where it breaks back out.
  const ripple = (at: number, dur: number, scale: number, ox: number, oy: number): void => {
    const life = Math.min(dur, D - 0.06 - at);
    if (life <= 0.2) return;
    fx.shape(ring, {
      name: 'ripples', space: 'ground', at, dur: life, pos: [ox, oy],
      size: ringQuad,
      color: 'accent', color2: 'core', glow: 0.16,
      alpha: keys([0, 0], [0.06, 1], [0.42, 0.78], [1, 0]),
      p: {
        radius: (u: number): number => 0.1 + 0.78 * ease.outCubic(clamp01(u)) * scale,
        width: (u: number): number => (crestU * scale * (1 - 0.62 * clamp01(u))) / ringQuad,
        bloom: 0.55,
      },
    });
  };
  ripple(dipBegin + 0.2, 1.15, 0.7, 0, 0);
  ripple(cross, 1.28, 1.0, 0, 0);
  ripple(cross + 0.22, 1.12, 0.62, R * 0.05 * spinDir, -R * 0.03);

  // 3. The rubbery culture disc itself: a solid lathe pellicle that sinks under the tea and floats back up.
  fx.mesh({
    name: 'scoby', geometry: { kind: 'lathe', profile: PELLICLE, segments: 20 },
    count: 1, variation: 0,
    size: (u: number): number => {
      const t = u * D;
      const bulge = 0.05 * Math.sin(Math.PI * clamp01((t - cross + 0.1) / 0.62));
      return R * (1 + bulge);
    },
    pos: (u: number): Vec3 => {
      const t = u * D;
      const dr = driftOf(t);
      return [dr[0], dr[1], heightAt(t)];
    },
    tilt: (u: number): number => tiltAt(u * D),
    rot: (u: number): number => phase + spinDir * 0.28 * u * D,
    alpha: discAlpha,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.9, emissive: 0.1,
    fallback: 'none',
  });

  // 4. The tea sheet that clings to the raised rim and slides off when the culture breaks back through.
  const sheetRim = (t: number): number => Math.max(0.035, heightAt(t) + DISC_H * R * 0.92);
  const sheetOpen = (t: number): number => ease.smooth(clamp01((t - (cross - 0.06)) / 0.16));
  const sheetClose = (t: number): number => ease.inOut(clamp01((t - (settleEnd - 0.2)) / 0.56));
  const sheetLive = (u: number): number => sheetOpen(u * D) * (1 - sheetClose(u * D));
  const sheetTop = (u: number): number => 0.03 + (sheetRim(u * D) - 0.03) * sheetLive(u);
  fx.ribbon({
    name: 'sheet', at: 0, dur: D, segments: 26,
    path: (s: number, u: number): Vec3 => {
      const t = u * D;
      const live = sheetLive(u);
      const phi = -Math.PI / 2 + wrap * (s - 0.5);
      const radius = R * (1.03 + 0.04 * Math.sin(Math.PI * s) * live + 0.015 * Math.sin(s * 9 + t * 4 + phase));
      const y = 0.04 + (sheetTop(u) - 0.03) * 0.5 + 0.022 * k * Math.sin(Math.PI * s * 2 + t * 3.4 + phase) * live;
      return [radius * Math.cos(phi), y, -radius * Math.sin(phi)];
    },
    width: (u: number): number => Math.max(0, (sheetTop(u) - 0.03) * 1.12),
    taper: (s: number): number => Math.sin(Math.PI * s) ** 0.45,
    color: ['secondary', 'primary', 'primary', 'primary', 'secondary'], alpha: sheetLive, glow: 0.1,
  });
  fx.ribbon({
    name: 'sheet', at: 0, dur: D, segments: 26,
    path: (s: number, u: number): Vec3 => {
      const t = u * D;
      const phi = -Math.PI / 2 + wrap * 0.92 * (s - 0.5);
      const radius = R * (1.05 + 0.02 * Math.sin(Math.PI * s + t * 2.2));
      return [radius * Math.cos(phi), 0.04 + (sheetTop(u) - 0.03) + 0.012 * k, -radius * Math.sin(phi)];
    },
    width: (u: number): number => 0.1 * k * sheetLive(u) * (0.7 + 0.3 * Math.sin(u * D * 5 + phase) ** 2),
    taper: (s: number): number => Math.sin(Math.PI * s) ** 0.4,
    color: ['core', 'accent', 'core'], alpha: sheetLive, glow: 0.26,
  });

  // 5. Tea beads lifted off the rim as the disc slips under and thrown up as it breaks back through.
  fx.sprites({
    name: 'drops', sprite: 'drop', at: dipBegin + 0.06, emit: 0.15,
    count: Math.max(1, Math.round(drops * 0.4 * fx.intensity)),
    life: [0.4, 0.66],
    from: { shape: 'ring', r: 0.82 * R, at: [0, 0.05] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.06, 0], r: 0.32 * R }, tilt: 0.3 },
    dir: Math.PI / 2, spread: 2.1, speed: [0.7, 1.7], gravity: 6.2, drag: 0.8,
    size: [0.04 * k, 0.08 * k], aspect: [1, 1.25], rot: 'velocity',
    sizeOver: keys([0, 0.2], [0.18, 1], [0.62, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.78, 0.9], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.26,
  });
  fx.sprites({
    name: 'drops', sprite: 'drop', at: cross - 0.02, emit: 0.16,
    count: Math.max(2, Math.round(drops * fx.intensity)),
    life: [0.46, 0.82],
    from: { shape: 'ring', r: 0.85 * R, at: [0, 0.06] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.08, 0], r: 0.36 * R }, tilt: 0.35 },
    dir: Math.PI / 2, spread: 2.4, speed: calm ? [0.9, 2.0] : [1.5, 3.2], gravity: 7.0, drag: 0.75,
    size: [0.045 * k, 0.1 * k], aspect: [1, 1.25], rot: 'velocity',
    sizeOver: keys([0, 0.2], [0.16, 1], [0.6, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.76, 0.95], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.3,
  });

  // 6. Fermentation bubbles rising through the tea from the submerged disc.
  const fizzAt = dipBegin + 0.1;
  const fizzEmit = Math.max(0.35, Math.min(underEnd + 0.2, fadeBegin - 1.4) - fizzAt);
  fx.field({
    name: 'fizz', sprite: 'ring', at: fizzAt, emit: fizzEmit,
    count: Math.max(3, Math.round(fizz * fx.intensity)),
    life: [0.72, 1.3],
    from: { shape: 'disc', r: 0.78 * R, at: [0, 0] },
    from3d: { shape: 'box', w: 1.6 * R, h: 0.1, d: 1.6 * R, at: [0, -dip * 0.62, 0] },
    dir: Math.PI / 2, spread: 1.1, speed: [0.08, 0.32],
    gravity: -1.6, drag: 1.15,
    size: [0.03 * k, 0.075 * k],
    sizeOver: keys([0, 0.14], [0.22, 1], [0.76, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.85], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.5,
    flow: { strength: 0.16, scale: 0.5, scroll: 1.1 },
  });

  // 7. Wet glints catching the light on the freshly raised pellicle and the crests.
  fx.sprites({
    name: 'glints', sprite: 'spark', at: cross + 0.05, emit: 0.42,
    count: Math.max(2, Math.round(12 * fx.intensity * (calm ? 0.7 : 1))),
    life: [0.22, 0.42],
    from: { shape: 'disc', r: 0.86 * R, at: [0, 0.12] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.16, 0], r: 0.72 * R }, tilt: 0.4 },
    speed: [0.02, 0.22], drag: 1.2,
    size: [0.04 * k, 0.078 * k],
    sizeOver: keys([0, 0.4], [0.3, 1], [0.7, 0.75], [1, 0]),
    alphaOver: keys([0, 0], [0.2, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'accent'], glow: 0.9,
    depthOffset: (p): number => (p.r[3] - 0.5) * 0.9 * R,
  });

  fx.sound('bubble', { at: dipBegin + 0.12, pitch: 1.18, volume: 0.2 });
  fx.sound('water', { at: cross, pitch: 1.02, volume: 0.34 });
  fx.sound('drip', { at: cross + 0.32, pitch: 1.06, volume: 0.22 });
  fx.sound('drip', { at: cross + 0.62, pitch: 1.26, volume: 0.14 });
  fx.sound('bubble', { at: cross + 0.18, pitch: 1.3, volume: 0.14 });
}

export default defineEffect({
  id: 'liquid.kombucha-scoby-dip',
  title: 'Kombucha scoby dips and resurfaces',
  category: 'liquid',
  use: 'Place on a fermenting kombucha surface when a rubbery culture disc sinks under the tea and floats back up in rings, droplets and fizz.',
  find: {
    en: [
      'kombucha scoby dips and resurfaces',
      'scoby pellicle sinking and floating back up',
      'kombucha culture disc dips under the tea',
      'fermenting tea surface disc resurfaces with ripples',
      'tea pellicle dips and rises with bubbles',
    ],
    zh: [
      '红茶菌膜下沉再浮起',
      '康普茶菌膜沉浮',
      '发酵茶面菌膜沉入又浮出',
      '茶汤菌膜沉浮泛起波纹',
      '菌膜浸入茶汤再浮起',
    ],
  },
  events: ['spawn'],
  timing: 'once',
  duration: D,
  extent: 2.25,
  extentMax: 2.85,
  center: [0, 0.15],
  kind: 'liquid',
  objects: ['scoby'],
  elemental: true,
  params: {
    disc: { default: 0.82, min: 0.6, max: 1.05, about: 'Radius of the culture disc in units.' },
    dip: { default: 0.66, min: 0.38, max: 0.95, about: 'How far the culture sinks under the tea, in units.' },
    rise: { default: 0.58, min: 0.3, max: 0.85, about: 'How high the culture breaks above the surface when it resurfaces, in units.' },
    depthTime: { default: 0.78, min: 0.4, max: 1, about: 'Seconds the culture stays under the tea before it floats back up.' },
    reach: { default: 1.62, min: 1.15, max: 2.1, about: 'Outer radius of the widest ripple and the brew surface, in units.' },
    crest: { default: 0.14, min: 0.07, max: 0.2, about: 'Thickness of a fresh ripple crest in units.' },
    wrap: { default: 2.4, min: 1.2, max: 3.2, about: 'How far around the rim the tea sheet clings, in radians.' },
    drops: { default: 18, min: 6, max: 30, about: 'Number of tea droplets thrown off as the culture dips and resurfaces.' },
    fizz: { default: 36, min: 10, max: 60, about: 'Number of fermentation bubbles rising from the submerged culture.' },
  },
  variants: {
    greenTea: {
      about: 'A bright green matcha brew with a small quick disc, tight rings and a lively fizz.',
      colors: ['#8fc45a', '#2e5c26', '#e6f5b8', '#f8ffe9'],
      speed: 1.15,
      params: { disc: 0.64, dip: 0.44, rise: 0.46, depthTime: 0.45, reach: 1.45, fizz: 50, drops: 14 },
    },
    darkBrew: {
      about: 'Slow dark black tea with a deep long dip, wide thick rings and only a few drops.',
      colors: ['#b4622a', '#3c1b10', '#e8a55e', '#ffe7c2'],
      speed: 0.85,
      params: { disc: 0.86, dip: 0.88, rise: 0.68, depthTime: 0.95, reach: 2, crest: 0.16, wrap: 2.9, drops: 8, fizz: 16 },
    },
    fizzyVat: {
      about: 'A shallow quick bob in a busy vat with lots of rising fizz and a brisk spray of small drops.',
      speed: 1.1,
      params: { disc: 0.72, dip: 0.4, rise: 0.44, depthTime: 0.4, reach: 1.35, crest: 0.09, drops: 26, fizz: 58 },
    },
    wideVat: {
      about: 'A big broad disc with a long sweeping tea sheet and wide slow rings on the brew.',
      params: { disc: 0.98, dip: 0.78, rise: 0.78, depthTime: 0.72, reach: 2.05, crest: 0.18, wrap: 3, drops: 20, fizz: 36 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
