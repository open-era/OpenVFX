import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glidingBirdShadow, gustRing, rippledSand } from '../../shapes/shrinking-bird-shadow.ts';

type Params =
  | 'radius'
  | 'span'
  | 'climb'
  | 'travel'
  | 'turn'
  | 'softness'
  | 'ripples'
  | 'flap'
  | 'dust'
  | 'grains';

const DURATION = 4;

/** Shared builder for the normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, span, climb, travel, turn, softness, ripples, flap, dust, grains } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const sandR = radius * k;
  const wingSpan = span * k;
  const glide = travel * k * (calm ? 0.22 : 1);
  const wheel = Math.max(0.2, turn * (calm ? 0.45 : 1));
  const beat = calm ? 0.25 : 1;

  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  // Seeded choices: wheeling direction, ripple offset, wingbeat phase and path placement.
  const phase = fx.rand.angle();
  const dir = fx.rand.next() < 0.5 ? 1 : -1;
  const arcShift = fx.rand.range(-0.22, 0.22);
  const flapPhase = fx.rand.angle();
  const rippleSeed = fx.rand.range(0, TAU);
  const gustPhase = fx.rand.range(0, TAU);

  // ---- 1. Sunlit rippled sand patch lying on the ground (scenery object).
  const sandSize = (u: number): number => sandR * 1.04
    * ease.outCubic(clamp01(u / (calm ? 0.22 : 0.06)))
    * ease.smooth(clamp01((0.985 - u) / 0.14));
  fx.shape(rippledSand, {
    name: 'sand', space: 'ground', size: sandSize, glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      ridges: Math.round(ripples),
      phase: rippleSeed,
      drift: (u: number) => (calm ? 0.3 : 0.85) * TAU * u,
      depth: 0.7,
    },
  });

  // ---- 2. The bird's shadow wheeling across the sand, shrinking away as the bird climbs.
  const arcR = glide / wheel;
  const pathPos = (u: number): [number, number] => {
    const t = u - 0.5;
    const th = dir * wheel * t;
    const arcMid = 0.5 * dir * arcR * (1 - Math.cos(wheel * 0.5));
    return [arcR * Math.sin(wheel * t), -dir * arcR * (Math.cos(th) - 1) - arcMid + arcShift];
  };
  const shadowLift = 0.02;
  const heading = (u: number): number => dir * wheel * (u - 0.5);
  const sizeOut = (u: number): number => ease.smooth(clamp01((0.93 - u) / 0.13));
  const shadowSize = (u: number): number => wingSpan
    * ease.outCubic(clamp01(u / (calm ? 0.16 : 0.07)))
    * sizeOut(u)
    * (1 - climb * Math.pow(clamp01(u), 1.35));
  const shadowAlpha = (u: number): number => (1 - 0.4 * climb * Math.pow(clamp01(u), 1.4)) * sizeOut(u);
  fx.shape(glidingBirdShadow, {
    name: 'birdShadow', space: 'ground',
    pos: (u: number) => { const p = pathPos(u); return [p[0], p[1], shadowLift]; },
    rot: (u: number) => heading(u) + dir * 0.05 * Math.sin(TAU * u + phase),
    size: shadowSize,
    alpha: shadowAlpha,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.08 : 0,
    p: {
      flex: (u: number) => beat * flap * Math.sin(TAU * 1.6 * u + flapPhase),
      bank: dir * Math.min(0.45, 0.12 + turn * 0.11),
      soft: (u: number) => softness * (0.22 + 0.78 * u),
      shade: 1,
    },
  });

  // ---- 3. A gust ring pressed into the sand under the low wingbeat, spreading and thinning away.
  const gustAt = pathPos(0.12);
  fx.shape(gustRing, {
    name: 'gust', space: 'ground', at: 0.04, dur: 1.5,
    pos: [gustAt[0], gustAt[1], 0.012],
    size: (u: number) => sandR * (0.3 + 0.75 * (calm ? ease.smooth(clamp01(u)) : ease.outCubic(clamp01(u)))),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.06 : 0,
    p: {
      radius: 0.72,
      width: (u: number) => 0.13 * (1 - Math.pow(clamp01(u), 1.4)),
      phase: gustPhase,
      depth: 0.7,
    },
  });

  // ---- 4. The footprint region where the shadow sweeps low, for the kicked-up dust and grains.
  const arcX = arcR * Math.sin(wheel * 0.5);
  const arcY = 0.5 * arcR * (1 - Math.cos(wheel * 0.5));
  const boxW = Math.min(Math.max(2 * (arcX + wingSpan * 0.75), wingSpan * 1.9), sandR * 1.75);
  const boxH = Math.min(Math.max(2 * (arcY + wingSpan * 0.75), wingSpan * 1.6), sandR * 1.75);

  // ---- 4a. Soft sand dust puffs lifted by the wing downwash, in 3D off the floor.
  fx.field({
    name: 'dust', sprite: 'puff', space: 'ground',
    count: Math.max(2, Math.round(dust * fx.intensity)),
    emit: 0.9,
    life: [1.0, 1.9],
    from3d: { shape: 'box', w: boxW, h: boxH, d: 0.26, at: [0, 0, 0.1] },
    dir: 0.15, spread: 4.6,
    tilt: 0.9,
    speed: [0.16, 0.62],
    gravity: 0,
    gravityZ: -0.32,
    drag: 1.3, dragZ: 1.0,
    size: pixel ? [0.1, 0.2] : [0.12, 0.26],
    sizeOver: keys([0, 0.45], [0.28, 1], [0.8, 1.35], [1, 1.55]),
    alphaOver: keys([0, 0], [0.14, 0.6], [0.6, 0.42], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.3 : 0,
  });

  // ---- 4b. Fine sand grains flicked up and falling back to the sand under gravity.
  fx.field({
    name: 'grains', sprite: 'mote', space: 'ground',
    count: Math.max(8, Math.round(grains * fx.intensity)),
    emit: 0.85,
    life: [0.55, 1.15],
    from3d: { shape: 'box', w: boxW, h: boxH, d: 0.12, at: [0, 0, 0.06] },
    dir: 0.1, spread: 5.2,
    tilt: 0.9,
    speed: [0.5, 1.6],
    gravity: 0,
    gravityZ: -3.2,
    drag: 0.45, dragZ: 0.5,
    size: [0.03, 0.065],
    sizeOver: keys([0, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.07, 1], [0.65, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.55 : 0,
  });

  // ---- 5. Warm sunlit bounce on the sand, easing off as the shadow climbs away.
  fx.light({
    name: 'sunGlow', color: 'primary', pos: [0, 0], radius: sandR * 1.7,
    intensity: (u: number) => (calm ? 0.6 : 0.62 + 0.24 * (1 - u)) * ease.smooth(clamp01((0.96 - u) / 0.2)),
  });

  fx.sound('sweep', { at: 0.05, volume: 0.2, pitch: 0.72 });
  fx.sound('whoosh', { at: 0.32, volume: 0.26, pitch: 0.8 });
}

export default defineEffect({
  id: 'shadow.shrinking-bird-shadow',
  title: 'Shrinking bird shadow over sand',
  category: 'shadow',
  kind: 'shadow',
  objects: ['sand'],
  use: 'Place on sunlit sand to show a bird\'s shadow wheeling across the ground and shrinking away as the bird climbs into the sky.',
  find: {
    en: [
      'bird shadow shrinking over sand', 'bird shadow shrinking away', 'hawk shadow climbing', 'vulture shadow fading over sand',
      'bird gaining altitude shadow', 'shrinking bird silhouette on sand', 'bird flying higher shadow', 'raptor shadow over desert sand',
    ],
    zh: ['沙地上缩小的鸟影', '飞鸟升高影子变小', '鸟影飞走', '老鹰影子掠过沙地', '沙地鸟影远去'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 3.2,
  extentMax: 4.7,
  elemental: true,
  params: {
    radius: { default: 3, min: 2.4, max: 4.4, about: 'Half-span of the rippled sand patch in world units.' },
    span: { default: 1.25, min: 0.7, max: 1.6, about: 'Half-wingspan of the bird shadow when it is low over the sand.' },
    climb: { default: 0.86, min: 0.5, max: 0.95, about: 'Share of its span the shadow loses as the bird climbs away.' },
    travel: { default: 2.1, min: 1.2, max: 3.3, about: 'Distance the shadow glides across the sand, in units.' },
    turn: { default: 2, min: 0.5, max: 3, about: 'Radians the shadow wheels through during its glide.' },
    softness: { default: 0.4, min: 0.08, max: 0.95, about: 'Softness of the shadow\'s penumbra as the bird reaches its highest point.' },
    ripples: { default: 8, min: 4, max: 14, about: 'Number of wind-carved ridges across the sand patch.' },
    flap: { default: 0.6, min: 0.2, max: 1, about: 'Strength of the wing flexing as the bird beats above the sand.' },
    dust: { default: 9, min: 3, max: 18, about: 'Sand dust puffs lifted from the ground by the wing downwash.' },
    grains: { default: 180, min: 50, max: 380, about: 'Fine sand grains flicked up and settling back over the sand.' },
  },
  variants: {
    desertNoon: {
      about: 'Scorching high noon: a crisp dark shadow over warm amber sand with heavy dust and fine ripples.',
      colors: ['#f7c35a', '#5c3418', '#ff9440', '#fff0c0'],
      speed: 1.15,
      params: { softness: 0.16, span: 1.3, climb: 0.88, ripples: 11, dust: 14, grains: 260, flap: 0.7 },
    },
    highGlide: {
      about: 'The bird is already high and far: a small shadow gliding a long way as it slowly shrinks away with little dust.',
      speed: 0.8,
      params: { span: 0.75, climb: 0.94, travel: 3, turn: 1.2, softness: 0.55, dust: 4, grains: 70, ripples: 7, flap: 0.45 },
    },
    duskOmen: {
      about: 'Slow violet twilight: a wide, soft-edged shadow wheels gently over dim sand without flying grains.',
      colors: ['#8a7ad6', '#2a1f57', '#d8b8ff', '#f4eaff'],
      speed: 0.7,
      params: { span: 1.4, climb: 0.82, turn: 2.5, travel: 2.4, softness: 0.88, dust: 5, ripples: 6, flap: 0.35 },
      parts: { grains: { off: true } },
    },
    sandGust: {
      about: 'A low, fast wingbeat drives a tight turn and a big burst of sand dust and grains across the patch.',
      speed: 1.3,
      params: { turn: 2.8, travel: 1.6, span: 1.05, climb: 0.8, flap: 1, dust: 18, grains: 360, ripples: 13, softness: 0.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
