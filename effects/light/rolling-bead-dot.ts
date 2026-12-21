import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { rollingBeadDot } from '../../shapes/rolling-bead-dot.ts';

type Params = 'travel' | 'radius' | 'rollTime' | 'halo' | 'trail' | 'dots' | 'shed' | 'bounce';

const D = 1.6;

/** Both the normal and the reduced-motion version share one builder so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { travel, radius, rollTime, halo, trail, dots, shed, bounce } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.angle();

  // The bead glides a shorter, gentler way in reduced motion; everything else keeps its shape.
  const runLen = travel * (calm ? 0.34 : 1);
  const rollSec = D * rollTime;
  const progress = (u: number): number => (calm ? ease.inOut(clamp01(u / rollTime)) : ease.outCubic(clamp01(u / rollTime)));
  const rolled = (u: number): number => runLen * progress(u);
  const beadX = (u: number): number => -runLen / 2 + rolled(u);
  const hopScale = calm ? 0.16 : 1;
  const hop = (u: number): number => {
    const t = progress(u);
    return Math.abs(Math.sin(Math.PI * (t * 2 + phase))) * Math.sin(Math.PI * t);
  };
  const beadY = (u: number): number => R * (1 + bounce * hopScale * hop(u));

  const appear = (u: number, a = 0.1): number => ease.outCubic(clamp01(u / a));
  const vanish = (u: number, from = 0.8, to = 0.92): number => 1 - ease.in(clamp01((u - from) / (to - from)));
  const env = (u: number, from = 0.8, to = 0.92): number => appear(u, 0.1) * vanish(u, from, to);

  // The whole play travels with the bead; shapes, ribbons and the ground pool ride the path, shed dots stay behind.
  fx.motion((age) => [beadX(clamp01(age / D)), 0]);

  // ---- 1. Pool of reflected light on the floor beneath the bead.
  const poolSize = (u: number): number => R * 1.8 * env(u) * (1 - 0.14 * hop(u));
  const flatPool = (u: number): number => R * 2 * env(u) * (1 - 0.14 * hop(u));
  if (soft) {
    fx.shape(glow, {
      name: 'pool', dur: D, space: 'ground', pos: [0, 0], size: poolSize,
      color: 'secondary', color2: 'accent', glow: 0.65,
      alpha: (u) => keys([0, 0.6], [0.1, 0.9], [0.78, 0.9], [0.92, 0])(u),
      p: { power: 2.2 },
    });
  } else {
    fx.shape(disc, {
      name: 'pool', dur: D, space: 'ground', pos: [0, 0], size: flatPool,
      color: 'accent', color2: 'accent', glow: 0, alpha: 1,
      p: { radius: 0.82, hole: -0.12, bloom: 0.25 },
    });
  }

  // ---- 2. Halo of light around the bead: soft glow in soft styles, a flat aura disc in the flat ones.
  if (soft) {
    const haloK = 1.25 + 0.75 * (halo - 0.5);
    fx.shape(glow, {
      name: 'halo', dur: D, pos: (u) => [0, beadY(u)], size: (u) => R * haloK * 1.2 * env(u, 0.78, 0.92),
      color: 'accent', color2: 'core', glow: 0.9,
      alpha: (u) => keys([0, 0.5], [0.12, 0.82], [0.5, 0.66], [0.78, 0.72], [0.92, 0])(u) * (0.84 + 0.16 * Math.sin(Math.PI * progress(u) * 2 + phase)),
      p: { power: 2 },
    });
  } else {
    const haloK = 2.1 + 0.75 * (halo - 0.5);
    fx.shape(disc, {
      name: 'halo', dur: D, pos: (u) => [0, beadY(u)], size: (u) => R * haloK * env(u, 0.78, 0.92),
      color: 'accent', color2: 'primary', glow: 0, alpha: 1,
      p: { radius: 0.82, hole: 0.6, bloom: 0.2 },
    });
  }

  // ---- 3. Light trail smeared along the floor behind the rolling bead, drawn above the halo and pool.
  const trailW = R * 0.8;
  fx.ribbon({
    name: 'trail', dur: D, glow: 0.65,
    path: (s, u) => {
      const tl = Math.min(trail, rolled(u));
      const x = -tl * (1 - s);
      const y = 0.04 + R * 0.14 * Math.sin(Math.PI * s) * (tl > 0.002 ? 1 : 0);
      return [x, y];
    },
    width: (u) => trailW * env(u),
    tail: keys([0, 0], [0.86, 0], [0.92, 1], [1, 1]),
    head: 1,
    taper: (s) => Math.pow(clamp01(s), 0.72),
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: 1,
    segments: 20,
  });

  // ---- 4. The rolling bead itself, its light dot orbiting the face as it turns.
  fx.shape(rollingBeadDot, {
    name: 'bead', dur: D, pos: (u) => [0, beadY(u)], size: (u) => (R / 0.8) * env(u),
    color: 'primary', color2: 'core', color3: 'secondary', glow: soft ? 0.6 : 0, alpha: 1,
    p: {
      turn: (u) => phase - rolled(u) / R,
      dot: 0.55,
      dotSize: 0.19,
      shine: 0.42,
      bloom: soft ? 0.9 : 0.35,
    },
  });

  // ---- 5. Little light dots shed from the floor as the bead rolls, staying where they were let go.
  const emitEnd = rollSec * 0.92;
  const dotSpeed = shed * (calm ? 0.7 : 1);
  fx.sprites({
    name: 'dots', sprite: 'mote', at: 0.04, dur: emitEnd, rate: (dots * fx.intensity) / Math.max(0.12, emitEnd),
    life: [0.24, 0.42], from: { shape: 'point', at: [0, 0.05] },
    dir: Math.PI * 0.62, spread: 1.25, speed: [0.35 * dotSpeed, 1.55 * dotSpeed],
    gravity: 3.2, drag: 1.6, size: [R * 0.24, R * 0.42],
    sizeOver: keys([0, 0.6], [0.16, 1], [0.7, 0.34], [1, 0]),
    alphaOver: fade(0.05, 0.38), rot: [0, TAU],
    color: ['core', 'accent', 'primary'], glow: 0.9, world: true,
  });

  // ---- 6. A small flare of star light where the bead settles.
  const glintAt = Math.max(0.02, D * rollTime - 0.05);
  const glintLife = Math.min(0.32, D - glintAt - 0.1);
  fx.sprites({
    name: 'glint', sprite: 'flare', at: glintAt, count: Math.round(7 * fx.intensity), emit: 0.03,
    life: [Math.min(0.13, glintLife * 0.5), glintLife],
    from: { shape: 'ring', r: R * 0.6 }, speed: [R * 1.4, R * 3.4], drag: 3.4, gravity: 2,
    size: [R * 0.15, R * 0.3], rot: [0, TAU], spin: [-3, 3],
    sizeOver: keys([0, 0.5], [0.22, 1], [0.76, 0.4], [1, 0]),
    alphaOver: fade(0.04, 0.4),
    color: ['core', 'accent', 'primary'], glow: 0.9, world: false,
  });

  fx.feel({ at: D * rollTime, shake: 0.05, zoom: 0.03 });
  fx.sound('shimmer', { at: D * rollTime * 0.3, volume: 0.3, pitch: 1.2 });
  fx.sound('chime', { at: D * rollTime - 0.02, volume: 0.55, pitch: 1.35 });
}

export default defineEffect({
  id: 'light.rolling-bead-dot',
  title: 'Rolling light bead',
  category: 'light',
  use: 'Place on the floor where a glowing bead of light rolls in, sheds small light dots and settles with a sparkle.',
  find: {
    en: ['rolling bead of light', 'glowing light dot rolling', 'luminous bead rolls across floor', 'orb of light rolling with trail'],
    zh: ['滚动的光珠', '滚动的光点', '发光圆珠滚动', '滚动光珠拖尾'],
  },
  events: ['spawn', 'item.drop'],
  timing: 'once', duration: D,
  center: [0, 0.5], extent: 2, extentMax: 3.2,
  kind: 'pathpulse', objects: [],
  params: {
    travel: { default: 2.4, min: 1.4, max: 3.4, about: 'Distance the bead rolls along the floor in scene units.' },
    radius: { default: 0.38, min: 0.26, max: 0.52, about: 'Radius of the glowing bead in scene units.' },
    rollTime: { default: 0.64, min: 0.45, max: 0.82, about: 'Fraction of the play the bead spends rolling before it settles.' },
    halo: { default: 1, min: 0.5, max: 1.6, about: 'Reach of the halo of light around the bead.' },
    trail: { default: 1.2, min: 0.45, max: 2, about: 'Length of the light trail left along the floor behind the bead.' },
    dots: { default: 10, min: 3, max: 20, about: 'How many small light dots are shed from the floor as it rolls.' },
    shed: { default: 0.55, min: 0.2, max: 1.1, about: 'How lively the shed light dots lift off the floor.' },
    bounce: { default: 0.24, min: 0.06, max: 0.45, about: 'Height of the bead\'s little hops as it rolls, in bead radii.' },
  },
  variants: {
    emberRoll: {
      about: 'A large warm ember bead rolls slowly with heavy hops and chunky sparks.',
      colors: ['#ff8a2a', '#b02e12', '#ffd166', '#fff7e0'],
      params: { radius: 0.48, travel: 2.6, rollTime: 0.72, bounce: 0.38, dots: 12, shed: 0.85, halo: 1.35, trail: 1.1 },
    },
    pinpointPass: {
      about: 'A tiny cyan-white pinpoint races across the floor trailing many fine light dots.',
      colors: ['#7ef0ff', '#1466d8', '#d8fbff', '#ffffff'], speed: 1.15,
      params: { radius: 0.26, travel: 3.2, rollTime: 0.5, bounce: 0.1, dots: 20, shed: 0.35, halo: 0.7, trail: 1.4 },
    },
    slowOrb: {
      about: 'A big lavender glass orb drifts in slowly inside a broad halo with a few soft dots.',
      colors: ['#c9a4ff', '#5727b8', '#ffe3ff', '#fff6ff'], speed: 0.85,
      params: { radius: 0.5, travel: 2, rollTime: 0.8, bounce: 0.2, dots: 5, shed: 0.3, halo: 1.55, trail: 0.7 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
