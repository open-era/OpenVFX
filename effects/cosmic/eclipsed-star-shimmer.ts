import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { eclipseCorona, eclipseShadow, eclipseStar, shimmerStripes } from '../../shapes/eclipsed-star.ts';

type Params = 'starRadius' | 'corona' | 'streamers' | 'cover' | 'bands' | 'stripeWidth' | 'tilt' | 'wobble' | 'shimmer' | 'glints';

/** One slow breath of the sky. 4 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 4;
/** Seconds the ending takes after stop(): the corona, the star and its stripes fold away to a point. */
const RELEASE = 0.8;
/** Close curve over the release: swells a moment, then collapses to nothing before the release ends. */
const CLOSE = { size: keys([0, 1], [0.17, 0.96], [0.67, 0.12], [0.85, 0]) };
/** Flecks vanish within a third of the release. */
const FLECK_CLOSE = keys([0, 1], [0.3, 0], [1, 0]);

function sky(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = p.starRadius;
  const corona = p.corona;
  const hs = R / 0.8;
  const hc = hs * 2.5 * corona;
  const hsh = (R * p.cover) / 0.8;
  const hst = hs * 2.1;
  const bands = Math.round(p.bands);
  // The shimmer travels one turn per period; reduced motion holds a calm, bright phase still.
  const phase = calm ? 0.2 : (u: number) => u;
  fx.shape(eclipseCorona, {
    name: 'eclipse', dur: PERIOD, close: CLOSE, size: hc, glow: 0.45,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { inner: 0.32 / corona, phase, wisp: p.streamers, flare: 1 },
  });
  fx.shape(eclipseStar, {
    name: 'eclipse', dur: PERIOD, close: CLOSE, size: hs, glow: 0.5,
    color: 'core', color2: 'primary', color3: 'accent',
    p: { phase },
  });
  fx.shape(eclipseShadow, {
    name: 'eclipse', dur: PERIOD, close: CLOSE, size: hsh, glow: 0,
    color: 'dark', color2: 'secondary', color3: 'accent',
    p: { phase, drift: 0.09 },
  });
  fx.shape(shimmerStripes, {
    name: 'stripes', dur: PERIOD, close: CLOSE, size: hst, glow: 0.72,
    color: 'accent', color2: 'primary', color3: 'core',
    p: { bands, width: p.stripeWidth, tilt: p.tilt, wobble: p.wobble, shimmer: p.shimmer, phase },
  });
  if (p.glints > 0) {
    fx.sprites({
      name: 'glints', sprite: 'spark', rate: p.glints * fx.intensity, life: [1, 2],
      from: { shape: 'ring', r: R * 1.12 }, speed: [0.12, 0.46], drag: 1,
      size: [0.035 * k, 0.07 * k], aspect: [1.4, 2.6], rot: 'velocity',
      color: ['core', 'accent', 'primary'], alphaOver: fade(0.2, 0.4), glow: 1,
      close: { size: FLECK_CLOSE },
    });
  }
  fx.sound('shimmer', { loop: true, pitch: 0.8, volume: 0.24 });
}

export default defineEffect({
  id: 'cosmic.eclipsed-star-shimmer',
  title: 'Eclipsed star shimmer',
  category: 'cosmic',
  use: 'Place in the sky at a star or sun for a total eclipse crossed by rippling bands of shimmering light; hold it while the sky stays dark and let it close when the light returns.',
  find: {
    en: ['shimmering stripes across eclipsed star', 'eclipsed star', 'eclipse shimmer', 'shimmering eclipse stripes', 'corona bands', 'eclipsed sun', 'star eclipse'],
    zh: ['被食恒星', '日食条纹', '闪烁条纹', '日冕光带', '掩星闪带'],
  },
  events: ['level.start'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.6,
  extentMax: 3.7,
  kind: 'sky',
  objects: ['eclipse'],
  params: {
    starRadius: { default: 0.78, min: 0.55, max: 0.95, about: 'Radius of the star disc in units.' },
    corona: { default: 1, min: 0.75, max: 1.2, about: 'Size of the corona and its streamers relative to the star.' },
    streamers: { default: 0.62, min: 0.18, max: 1, about: 'Strength of the wispy radial streamers in the corona.' },
    cover: { default: 0.8, min: 0.6, max: 1, about: 'Radius of the eclipsing body as a share of the star: 1 hides the whole face, smaller leaves a bright crescent.' },
    bands: { default: 4, min: 2, max: 9, about: 'How many shimmering stripes cross the star. Rounded to a whole number.' },
    stripeWidth: { default: 0.36, min: 0.2, max: 0.7, about: 'Thickness of each stripe as a share of the gap between them.' },
    tilt: { default: -0.42, min: -1.2, max: 1.2, about: 'Angle of the stripes across the star, in radians.' },
    wobble: { default: 0.38, min: 0, max: 1, about: 'How much the stripes bend and ripple; 0 keeps them straight.' },
    shimmer: { default: 1, min: 0.2, max: 2.2, about: 'Strength of the bright pulses running along the stripes.' },
    glints: { default: 8, min: 0, max: 20, about: 'Twinkling flecks shed by the star each second; 0 for none.' },
  },
  variants: {
    totalEclipse: {
      about: 'A total eclipse: the dark disc hides the whole star, a thin bright ring and tight stripes playing around it.',
      colors: ['#bfe8ff', '#3a4a8f', '#ff7bd5', '#ffffff'],
      params: { cover: 1, corona: 0.86, streamers: 0.8, bands: 6, stripeWidth: 0.3, shimmer: 1.7, wobble: 0.25 },
    },
    emberStar: {
      about: 'A dull red giant crossed by a few broad amber stripes.',
      colors: ['#ff8a3a', '#6d1b2c', '#ffd166', '#fff0c4'],
      params: { starRadius: 0.92, cover: 0.78, bands: 3, stripeWidth: 0.52, tilt: 0.38, shimmer: 0.7, glints: 4, wobble: 0.2 },
    },
    coronalStorm: {
      about: 'A swollen, turbulent corona throws long streamers under many narrow stripes.',
      colors: ['#7de8ff', '#2b3bb8', '#ff5ec4', '#f2ffff'],
      params: { corona: 1.2, streamers: 1, bands: 9, stripeWidth: 0.24, shimmer: 2, wobble: 0.85, glints: 16 },
    },
    quiet: {
      about: 'A calm eclipse with a few soft slow stripes and no flecks.',
      colors: ['#ffd58a', '#513b7a', '#ff9d66', '#fff7e0'],
      params: { bands: 4, stripeWidth: 0.36, shimmer: 0.35, wobble: 0.3, streamers: 0.35, glints: 0 },
      speed: 0.6,
    },
  },
  build(fx) { sky(fx, false); },
  reduced(fx) { sky(fx, true); },
});
