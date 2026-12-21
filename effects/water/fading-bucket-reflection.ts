import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  bucketDrop,
  bucketReflection,
  bucketRipple,
  bucketTubFallback,
  bucketWater,
} from '../../shapes/fading-bucket-reflection.ts';

type Params = 'radius' | 'rim' | 'fade' | 'waves' | 'chop' | 'moon' | 'rings' | 'width' | 'reach' | 'drips' | 'glints';

const DURATION = 3;
const PITCH = 0.78;
const TAU = Math.PI * 2;
const FALL = 0.46;

/** Shared builder so the full and the reduced-motion versions never drift apart. */
function paint(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = p.radius * k;
  const h = p.rim * R;
  // 28 staves touch when their ring rides at 1.961 wall heights; the water sits inside the stave ring.
  const band = 1.961 * h;
  const waterR = 1.7 * h;
  const waterY = 0.22 * h;
  const show = keys([0, 0], [0.06, 1], [0.87, 1], [1, 0]);
  const at = (t: number) => show(clamp01(t / DURATION));
  const phase = fx.rand.next();
  const sd = fx.rand.next();
  const chop = p.chop * (calm ? 0.35 : 1);
  const rings = Math.max(1, Math.round(calm ? Math.min(2, p.rings) : p.rings));
  const waves = Math.max(2, Math.round(p.waves));
  const fadeAt = calm ? Math.max(p.fade, 0.68) : p.fade;
  const drips = Math.max(1, Math.min(3, Math.round(p.drips)));

  // One plan for every drip: the same impact point drives the ripple crests and the spray.
  const plan = Array.from({ length: drips }, (_, i) => {
    const lane = drips > 1 ? (i - (drips - 1) / 2) * 0.34 * waterR : 0;
    const x = lane + fx.rand.range(-0.08, 0.08) * waterR;
    const start = 0.07 + 0.34 * i;
    const impact = start + FALL;
    return { x, start, impact, rDur: Math.min(1.6, DURATION - impact - 0.02), pp: fx.rand.next() };
  });
  const hitX = plan[0]!.x / waterR;
  const hitY = -waterY / (waterR * PITCH);

  // Water surface on the ground inside the rim.
  fx.shape(bucketWater, {
    name: 'water', space: 'ground', pos: [0, waterY],
    size: [u => waterR * show(u), u => waterR * show(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.1,
    p: { pitch: PITCH, waves, phase, ox: 0.10 * Math.cos(phase * TAU), oy: 0.10 * Math.sin(phase * TAU) },
  });

  // The mirrored sky inside the rim; it wavers with ripples and dissolves away by `fade`.
  fx.shape(bucketReflection, {
    name: 'reflection', space: 'ground', pos: [0, waterY],
    size: [u => waterR * 0.98 * show(u), u => waterR * 0.98 * show(u)],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.32,
    p: {
      pitch: PITCH, waves, chop, phase, seed: sd, moon: p.moon,
      moonX: 0.10 + 0.16 * (sd - 0.5), moonY: 0.22, ox: hitX, oy: hitY,
      fade: (u: number) => clamp01((u - 0.08) / Math.max(0.1, fadeAt - 0.08)),
    },
  });

  // Ripple crests spreading across the water from each drip.
  for (let i = 0; i < plan.length; i++) {
    const { x, impact, rDur, pp } = plan[i]!;
    fx.shape(bucketRipple, {
      name: 'ripples', space: 'ground', at: impact, dur: rDur,
      pos: [0, waterY],
      size: (u: number) => waterR * at(impact + u * rDur),
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.3,
      p: {
        pitch: PITCH, rings, reach: Math.min(0.9, p.reach), width: p.width * (calm ? 0.85 : 1),
         start: 0.07, ox: x / waterR, oy: hitY, arcs: 3,
        phase: (phase + 0.31 * i + 0.17 * pp) % 1, progress: (u: number) => clamp01(u),
      },
    });
  }

  // Bucket: a coopered ring of staves standing on the ground, drawn after the ground layers so the
  // near wall hides the near edge of the water in the flat projection and 3D depth does the rest.
  fx.mesh({
    name: 'bucket', geometry: 'column', count: 28, variation: 0,
    radius: (u: number) => band * show(u),
    size: (u: number) => h * show(u),
    pos: [0, 0, 0],
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.5, emissive: 0.05,
    fallback: {
      shape: bucketTubFallback,
      spec: {
        name: 'bucket', pos: [0, 0.34 * R], size: [u => 0.99 * R * show(u), u => 0.78 * R * show(u)],
        color: 'accent', color2: 'secondary', color3: 'primary', glow: 0, p: { mode: 0 },
      },
    },
  });

  // Falling drips and the little crown of spray each throws up.
  const y0 = 2.2 * h;
  for (let i = 0; i < plan.length; i++) {
    const { x, start, impact } = plan[i]!;
    fx.shape(bucketDrop, {
      name: 'drops', at: start, dur: FALL,
      pos: (u: number) => [x, y0 * (1 - u * u) + 0.04 * h],
      size: [u => 0.18 * h * Math.min(1, 0.2 + 6 * u), u => 0.25 * h * Math.min(1, 0.2 + 6 * u)],
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.25,
    });
    fx.sprites({
      name: 'drops', at: impact, sprite: 'mote',
      count: Math.round(9 * fx.intensity * (calm ? 0.5 : 1)),
      life: [0.22, 0.44],
      from: { shape: 'disc', at: [x, 0], r: 0.06 * h },
      flight: { from3d: { shape: 'sphere', at: [x, 0, 0], r: 0.05 * h }, tilt: 0.32, dragZ: 1.2 },
      dir: Math.PI / 2, spread: 0.95, speed: [3.4 * h, 6.4 * h], gravity: 16 * h, drag: 1.4,
      size: [0.10 * h, 0.22 * h], sizeOver: (u: number) => 1 - u * u, aspect: [1.0, 1.5], rot: 'velocity',
      color: ['core', 'accent', 'primary'], glow: 0.4, alphaOver: keys([0, 1], [0.7, 0.85], [1, 0]),
    });
    fx.sound('drip', { at: impact, pitch: 1.02 + 0.08 * i, volume: i ? 0.15 : 0.21 });
    if (i === 0) fx.sound('splash', { at: impact + 0.01, volume: 0.11, pitch: 0.95 });
  }

  // Bright specks popping off the water surface.
  fx.field({
    name: 'glints', space: 'ground', sprite: 'spark',
    at: 0.08, dur: 1.72,
    rate: p.glints * fx.intensity * (calm ? 0.55 : 1),
    life: [0.35, 0.8],
    from3d: { shape: 'box', w: 1.7 * waterR, h: 0.95 * waterR, d: 0.04 * h, at: [0, waterY, 0.03 * h] },
    tilt: Math.PI / 2, spread: 0.45, speed: [0.8 * waterR, 1.7 * waterR],
    gravityZ: -4.4 * waterR, dragZ: 0.8,
    size: [0.07 * h, 0.13 * h], sizeOver: (u: number) => 1 - 0.5 * u,
    aspect: [1.2, 2.1],
    alphaOver: keys([0, 0], [0.12, 1], [0.66, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });
}

export default defineEffect({
  id: 'water.fading-bucket-reflection',
  title: 'Fading reflection in a bucket',
  category: 'water',
  use: 'Place on the ground at a full wooden water bucket when the sky reflected inside its rim wavers under a few drips and fades away.',
  find: {
    en: ['fading reflection in water bucket', 'bucket reflection fading away', 'reflected sky in a pail', 'ripples erase bucket reflection', 'water bucket mirror fading'],
    zh: ['水桶里渐渐消失的倒影', '水桶水面倒影淡去', '水桶倒影', '涟漪中淡去的倒影', '水桶里的天空倒影'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DURATION,
  extent: 1.05, extentMax: 1.75, center: [0, 0.32],
  kind: 'reflect', objects: ['bucket'], elemental: true,
  params: {
    radius: { default: 1, min: 0.75, max: 1.35, about: 'Scale of the bucket and the water inside it.' },
    rim: { default: 0.45, min: 0.34, max: 0.58, about: 'Height of the bucket wall relative to its radius.' },
    fade: { default: 0.62, min: 0.36, max: 0.88, about: 'Fraction of the play when the reflected image has faded away.' },
    waves: { default: 6, min: 3, max: 10, about: 'Number of wave bands cutting the reflected image.' },
    chop: { default: 0.1, min: 0.03, max: 0.22, about: 'How strongly ripples bend the reflection sideways.' },
    moon: { default: 0.24, min: 0.12, max: 0.34, about: 'Radius of the bright moon reflected in the water.' },
    rings: { default: 3, min: 1, max: 4, about: 'Ripple crests spreading from each drip.' },
    width: { default: 0.085, min: 0.05, max: 0.14, about: 'Thickness of each ripple crest.' },
    reach: { default: 0.84, min: 0.56, max: 0.9, about: 'How far the ripples travel across the water.' },
    drips: { default: 2, min: 1, max: 3, about: 'Number of drips falling into the bucket.' },
    glints: { default: 16, min: 4, max: 34, about: 'Sparkles glinting on the water per second.' },
  },
  variants: {
    moonlit: {
      about: 'A calm night sky mirrors a large pale moon in dark blue water that holds its reflection longer.',
      colors: ['#6b93e0', '#1a2b55', '#b6d0ff', '#f6fbff'], speed: 0.85,
      params: { fade: 0.74, waves: 5, chop: 0.06, moon: 0.3, rings: 2, glints: 22, width: 0.075, reach: 0.8 },
    },
    downpour: {
      about: 'Three fast drips and choppy bright rings wash the reflection away early.',
      colors: ['#55c9e2', '#154273', '#a6ecff', '#ffffff'], speed: 1.25,
      params: { drips: 3, rings: 4, width: 0.11, reach: 0.9, chop: 0.19, fade: 0.42, waves: 9, glints: 30 },
    },
    bareTub: {
      about: 'Just the bucket, dark water and drips, for scenes that draw their own reflection.',
      params: { rings: 2, glints: 10 },
      parts: { reflection: { off: true } },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
