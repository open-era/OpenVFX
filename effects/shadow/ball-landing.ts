import { defineEffect } from '../../core/index.ts';
import { ballFootprint, paneledBall } from '../../shapes/ball-landing.ts';

function drawLanding(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, height, spread, depth, landing, rebound, slant } = fx.p as Record<'radius' | 'height' | 'spread' | 'depth' | 'landing' | 'rebound' | 'slant', number>;
  const flat = fx.look.solid > 0 ? 1 : 0;
  const k = Math.sqrt(fx.intensity);
  const turn = fx.rand.range(-0.16, 0.16);
  const dur = 1.2;
  const size = (u: number) => k * Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.75) / 0.21), 2)) ** 2;
  const air = (u: number) => {
    if (u < landing) return (1 - (u / landing) ** 2) * (calm ? 0.28 : 1);
    const t = Math.min(1, (u - landing) / 0.22);
    return calm ? 0 : 4 * t * (1 - t) * rebound;
  };
  const dent = (u: number) => (calm ? 0.25 : 1) * Math.max(0, 1 - Math.abs(u - landing - 0.024) / 0.06);
  const focus = (u: number) => Math.sqrt(air(u));
  const footprint = (u: number) => radius * size(u) * (1.42 + (spread - 1.42) * focus(u) + 0.22 * dent(u));
  fx.shape(ballFootprint, {
    name: 'penumbra', space: 'ground', dur, glow: 0,
    color: 'primary', color2: 'accent', color3: 'secondary',
    size: footprint,
    p: { flat, tint: fx.recoloured('penumbra') ? 1 : 0, depth, offset: u => slant * air(u), blur: u => 0.07 + 0.81 * focus(u), weight: u => 0.94 - 0.32 * focus(u) },
  });
  fx.shape(ballFootprint, {
    name: 'contact', space: 'ground', dur, glow: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    size: footprint,
    p: { flat, tint: fx.recoloured('contact') ? 0.65 : 0, depth: depth * 0.78, offset: u => slant * air(u), inset: u => 0.76 - 0.39 * focus(u),
      blur: u => flat ? 0.05 : 0.34 + 0.51 * focus(u), weight: u => 1 - (flat ? 0.12 : 0.83) * focus(u) },
  });
  fx.shape(paneledBall, {
    name: 'ball', dur, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
    size: u => size(u) * (radius * 2.14 + height * air(u)),
    p: { flat, radius: u => radius * size(u), height: u => height * air(u) * size(u),
      press: u => 1 - 0.2 * dent(u), turn: u => turn + 0.3 * (air(u) - 0.5) },
  });
  fx.sound('hit', { at: dur * landing, volume: 0.28 });
}

export default defineEffect({
  id: 'shadow.ball-landing',
  title: 'Ball landing shadow',
  category: 'shadow',
  use: 'Place at the floor contact point as a ball descends to sharpen its cast shadow, or hide the ball to use your own sprite.',
  find: {
    en: ['ball shadow sharpening on floor', 'ball landing shadow', 'bouncing ball contact shadow', 'soft shadow tightens at touchdown', 'sphere drop ground shadow'],
    zh: ['球落地时阴影变清晰', '弹球投影', '球体接触地面', '落点阴影收紧'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.2,
  extent: 2.1, extentMax: 2.9,
  kind: 'shadow', objects: ['ball'],
  params: {
    radius: { default: 0.49, min: 0.34, max: 0.62, about: 'Radius of the ball and its contact shadow in units.' },
    height: { default: 1.02, min: 0.45, max: 1.5, about: 'Height of the ball above its landing point at the start.' },
    spread: { default: 2.65, min: 1.7, max: 3.3, about: 'Width of the diffuse airborne shadow in ball radii.' },
    depth: { default: 0.44, min: 0.3, max: 0.68, about: 'Front to back depth of the shadow on the floor.' },
    landing: { default: 0.52, min: 0.34, max: 0.65, about: 'Fraction of the play before the ball meets the floor.' },
    rebound: { default: 0.2, min: 0.04, max: 0.4, about: 'Fraction of starting height reached on the return bounce.' },
    slant: { default: 0.22, min: -0.42, max: 0.42, about: 'Sideways throw of the cast shadow under angled light.' },
  },
  variants: {
    marble: { about: 'A small hard marble drops quickly with hardly any bounce.', params: { radius: 0.34, spread: 1.75, rebound: 0.06, landing: 0.4 }, speed: 1.32 },
    playground: { about: 'A broad rubber ball rebounds high under a low side light.', params: { radius: 0.6, slant: -0.4, rebound: 0.4, height: 1.32, depth: 0.55 } },
    overhead: { about: 'A slow descent casts a wide round shadow directly under the ball.', params: { depth: 0.68, slant: 0, spread: 3.24, landing: 0.64 }, speed: 0.82 },
    crumb: {
      about: 'A small golden breadcrumb hops low and fast while its shadow tightens beneath it.',
      colors: ['#c8955c', '#e2c18a', '#9a6a3a'],
      params: { radius: 0.34, height: 0.5, spread: 1.85, depth: 0.34, landing: 0.36, rebound: 0.3, slant: 0.14 },
      speed: 1.25,
    },
    hop: {
      about: 'A bright ball hops once and its shadow snaps tight beneath it on landing.',
      colors: ['#e85a4f', '#f4d35e', '#2b7a78'],
      params: { radius: 0.52, height: 1.0, spread: 3.05, depth: 0.46, landing: 0.48, rebound: 0.04, slant: 0.06 },
      speed: 1.08,
    },
  },
  build(fx) { drawLanding(fx, false); },
  reduced(fx) { drawLanding(fx, true); },
});
