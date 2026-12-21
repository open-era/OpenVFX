import { clamp01, defineEffect, ease, fall, keys, lerp, ramp, type Fx, type Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pondLeaf, stepCrown } from '../../shapes/leaf-bob.ts';

type Params = 'leaves' | 'radius' | 'leafSize' | 'dip' | 'spring' | 'waveSpeed' | 'ripple' | 'ringWidth' | 'drops' | 'splash';

const DURATION = 2.3;
// Bob rate in radians per second: one full dip and rebound in a little over half a second.
const OMEGA = 11.5;
// The leaves shrink away into the water once the bobbing has settled.
const END_START = 0.78;
const END_LEN = 0.17;

function leafBob(fx: Fx<Params>, calm: boolean): void {
  const { leaves, radius, leafSize, dip, spring, waveSpeed, ripple, ringWidth, drops, splash } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const len = leafSize * k;
  const dipU = dip * k * (calm ? 0.6 : 1);
  const reach = ripple * k * (calm ? 0.82 : 1);
  const wave = waveSpeed * (calm ? 0.8 : 1);
  const splashH = splash * k * (calm ? 0.75 : 1);

  // ---- Ripples spreading across the water surface from the footstep.
  const ringHalf = reach / 0.88;
  const startUv = (0.16 * k) / ringHalf;
  const wUv = Math.max(0.024, (ringWidth * k) / ringHalf);

  // Main leading ring: quick out of the foot, slowing and thinning as it widens.
  fx.shape(ring, {
    name: 'ripples', space: 'ground', dur: 1.0,
    size: ringHalf,
    color: 'primary', color2: 'core', glow: 0.45,
    alpha: keys([0, 0], [0.07, 1], [0.5, 0.75], [1, 0]),
    p: { radius: ramp(startUv, 0.88, ease.outCubic), width: ramp(wUv, wUv * 0.16, ease.out), bloom: 0.8 },
  });

  // A deeper trailing ring follows a beat later and stays smaller.
  fx.shape(ring, {
    name: 'ripples', space: 'ground', at: 0.14, dur: 0.82,
    size: ringHalf * 0.78,
    color: 'secondary', color2: 'core', glow: 0.35,
    alpha: keys([0, 0], [0.1, 0.95], [0.55, 0.65], [1, 0]),
    p: { radius: ramp(startUv, 0.88, ease.outCubic), width: ramp(wUv * 0.7, wUv * 0.15, ease.out), bloom: 0.6 },
  });

  // A bright quick crest races out over the splash.
  fx.shape(ring, {
    name: 'ripples', space: 'ground', dur: 0.42,
    size: ringHalf * 0.55,
    color: 'core', color2: 'primary', glow: 0.55,
    alpha: keys([0, 0], [0.08, 1], [0.45, 0.65], [1, 0]),
    p: { radius: ramp(startUv * 1.4, 0.88, ease.out), width: ramp(wUv * 1.1, wUv * 0.2, ease.out), bloom: 0.7 },
  });

  // ---- Floating leaves: they rest on the surface, dip under each new footfall, then spring back.
  const n = Math.max(1, Math.round(leaves * (calm ? 0.75 : 1) * fx.intensity));
  const decay = 4.4 - 2.4 * spring;
  const tPeak = Math.atan(OMEGA / decay) / OMEGA;
  const peakH = Math.max(0.05, Math.exp(-decay * tPeak) * Math.sin(OMEGA * tPeak));
  const over = 0.32 + 1.05 * spring;
  const rMin = 0.3 * R;
  const endFade = (u: number) => ease.in(clamp01((u - END_START) / END_LEN));
  const startA = fx.rand.angle();

  for (let i = 0; i < n; i++) {
    const angle = startA + ((i + fx.rand.range(-0.3, 0.3)) / n) * Math.PI * 2;
    const rr = Math.sqrt(lerp(rMin * rMin, R * R, fx.rand.next()));
    const px = Math.cos(angle) * rr;
    const py = Math.sin(angle) * rr;
    const orient = angle + fx.rand.range(-0.8, 0.8);
    const lenI = len * fx.rand.range(0.78, 1.15);
    const prox = clamp01(1 - 0.62 * (rr - rMin) / Math.max(1e-4, R - rMin));
    const amp = prox * fx.rand.range(0.85, 1.15);
    const delay = 0.05 + rr / wave + fx.rand.range(0, 0.04);
    const breadth = fx.rand.range(0.36, 0.52);
    const bend0 = fx.rand.range(-0.11, 0.11);
    const rockSign = fx.rand.sign();

    // Damped bob: positive values dip the leaf under the surface, negative ones lift it on the rebound.
    const osc = (t: number): number => {
      const tau = t - delay;
      if (tau <= 0) return 0;
      const raw = (Math.exp(-decay * tau) * Math.sin(OMEGA * tau)) / peakH;
      return raw >= 0 ? raw : raw * over;
    };
    const zAt = (u: number): number => osc(u * DURATION) * amp;
    const subAt = (u: number): number => clamp01(zAt(u) * 0.95 + endFade(u) * 0.85);
    const body: Role = i % 2 === 0 ? 'primary' : 'accent';
    const vein: Role = i % 2 === 0 ? 'accent' : 'primary';

    fx.shape(pondLeaf, {
      name: 'leaves', space: 'ground', dur: DURATION,
      pos: (u): [number, number] => {
        const z = zAt(u);
        const slip = 0.12 * Math.max(0, z) * (rr / Math.max(R, 1e-4));
        return [px + Math.cos(angle) * slip, py + Math.sin(angle) * slip - dipU * z];
      },
      rot: (u): number => {
        const tau = u * DURATION - delay;
        const rock = tau > 0 ? 0.55 * prox * Math.exp(-2.2 * tau) * Math.sin(OMEGA * tau) * rockSign : 0;
        return orient + rock;
      },
      size: (u): number => {
        const z = zAt(u);
        const sub = Math.min(1, Math.max(0, z));
        const lift = Math.min(1, Math.max(0, -z));
        return Math.max(0, lenI * (1 - 0.36 * sub + 0.14 * lift) * (1 - endFade(u)));
      },
      color: body, color2: 'secondary', color3: vein, glow: 0.05,
      p: {
        breadth,
        bend: (u): number => bend0 + 0.2 * Math.max(0, zAt(u)),
        sink: subAt,
      },
    });
  }

  // ---- Splash crown kicked up at the footstep.
  const crownH = splashH * 1.1;
  const crownW = crownH * 1.3;
  const prongs = Math.min(7, Math.max(3, Math.round(3 + drops * 0.2)));
  fx.shape(stepCrown, {
    name: 'splash', dur: 0.42,
    pos: [0, 0.7 * crownH],
    size: [crownW, crownH],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.3,
    p: {
      open: ramp(0.2, 0.36, ease.out),
      thick: keys([0, 0], [0.12, 1.12], [0.36, 0.98], [0.66, 0.52], [0.88, 0.12], [1, 0]),
      span: 1.08,
      prongs,
    },
  });

  // ---- Droplets flung up from the step and pulled back under gravity.
  const dropCount = Math.max(1, Math.round(drops * fx.intensity));
  const vK = k * (calm ? 0.72 : 1);
  fx.sprites({
    name: 'droplets', sprite: 'mote', count: dropCount,
    from: { shape: 'point', at: [0, 0.08 * k] },
    dir: Math.PI / 2, spread: 1.5,
    speed: [2.2 * vK, 4.8 * vK],
    gravity: 13 * k,
    drag: 0.4,
    life: [0.32, 0.6],
    size: [0.055 * k, 0.1 * k],
    aspect: [1, 1.3],
    sizeOver: fall(0.45, ease.in),
    alphaOver: fall(0.35, ease.in),
    color: ['core', 'primary', 'accent'],
    glow: 0.35,
  });

  fx.sound('step', { volume: 0.32, pitch: 0.92 });
  fx.sound('splash', { at: 0.02, volume: 0.36, pitch: 1.0 });
}

export default defineEffect({
  id: 'footstep.leaf-bob',
  title: 'Floating leaves underfoot',
  category: 'footstep',
  use: 'Place on a pond or flooded floor where a step presses the water: floating leaves dip under the footfall and spring back on the ripples.',
  find: {
    en: ['floating leaves bob under footsteps', 'leaves dipping under a footstep', 'pond leaves bobbing', 'step into floating leaves', 'lotus pond footstep ripples'],
    zh: ['脚下漂浮的树叶起伏', '落叶随脚步沉浮', '水面落叶荡漾', '踩水浮叶', '池塘脚步涟漪'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 2.95,
  kind: 'rings',
  objects: ['leaves'],
  elemental: true,
  params: {
    leaves: { default: 8, min: 3, max: 9, about: 'Number of floating leaves around the footstep.' },
    radius: { default: 1.55, min: 1.0, max: 2.1, about: 'Half-width of the leaf patch around the step, in units.' },
    leafSize: { default: 0.42, min: 0.26, max: 0.56, about: 'Half-length of a floating leaf, in units.' },
    dip: { default: 0.42, min: 0.12, max: 0.68, about: 'How deep the nearest leaves dip below the surface, in units.' },
    spring: { default: 0.62, min: 0.15, max: 1.0, about: 'How far the leaves spring back above the surface and how long they keep bobbing.' },
    waveSpeed: { default: 3.0, min: 2.2, max: 4.6, about: 'How fast the push travels out to the leaves, in units per second.' },
    ripple: { default: 2.0, min: 1.1, max: 2.5, about: 'Reach of the leading water ripple, in units.' },
    ringWidth: { default: 0.1, min: 0.05, max: 0.18, about: 'Thickness of the ripple crests, in units.' },
    drops: { default: 16, min: 3, max: 24, about: 'Number of splash droplets kicked up by the step.' },
    splash: { default: 0.66, min: 0.3, max: 0.88, about: 'Height of the splash rising from the footstep, in units.' },
  },
  variants: {
    autumn: {
      about: 'Copper and amber leaves drift across a wide teal pond.',
      colors: ['#39b8a6', '#12515e', '#b9f0d8', '#f4fff9'],
      parts: { leaves: { colors: ['#e07b22', '#7a3214', '#f6c344'] } },
      params: { leaves: 9, radius: 1.85, leafSize: 0.4, ripple: 2.15, dip: 0.34, waveSpeed: 2.6 },
    },
    stomp: {
      about: 'A heavy boot lands hard: a deep dip, a tall splash and broad rolling rings.',
      colors: ['#2e8fb5', '#124a63', '#8ad8f0', '#f0fbff'],
      parts: { leaves: { colors: ['#5fae4a', '#2a6b3a', '#a9d96a'] } },
      params: { dip: 0.54, spring: 0.95, ripple: 2.45, ringWidth: 0.18, drops: 24, splash: 0.75, waveSpeed: 4.0, leaves: 9 },
    },
    gentle: {
      about: 'A quiet nudge: small leaves barely sink and a thin ripple slips out.',
      speed: 0.82,
      params: { leaves: 5, radius: 1.15, leafSize: 0.27, dip: 0.14, spring: 0.22, ripple: 1.25, ringWidth: 0.07, drops: 5, splash: 0.34 },
    },
    leafOnly: {
      about: 'No splash or droplets: just the floating leaves dipping and springing back in a soft ring.',
      parts: { splash: { off: true }, droplets: { off: true } },
      params: { leaves: 9, radius: 1.75, dip: 0.24, spring: 0.65, ripple: 1.6, ringWidth: 0.08 },
    },
    clover: {
      about: 'A tight patch of green clover leaflets bobs gently in place, with no water splash, droplets or ripples.',
      colors: ['#2f8a4a', '#144a2b', '#8fd66a', '#f0ffe0'],
      speed: 0.72,
      parts: {
        ripples: { off: true }, splash: { off: true }, droplets: { off: true },
        leaves: { colors: ['#4fbf4a', '#1f6a2f', '#9fe066'] },
      },
      params: { leaves: 9, radius: 1.0, leafSize: 0.5, dip: 0.18, spring: 0.5, waveSpeed: 2.2, ripple: 1.1, ringWidth: 0.05, drops: 3, splash: 0.3 },
    },
  },
  build: (fx) => leafBob(fx, false),
  reduced: (fx) => leafBob(fx, true),
});
