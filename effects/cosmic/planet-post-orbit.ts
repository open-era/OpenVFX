import { defineEffect, TAU, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { ring } from '../../shapes/basic.ts';
import { planetAura, planetGlobe, postRing } from '../../shapes/planet-post-orbit.ts';

type Params =
  | 'count'
  | 'scroll'
  | 'radius'
  | 'planetSize'
  | 'tilt'
  | 'cardSize'
  | 'feedScroll'
  | 'halo'
  | 'stars'
  | 'spin';

/** One cycle of the posts going round the planet. 6 s is a whole number of drawings in toon (15 a second) and pixel (12). */
const PERIOD = 6;
/** Seconds the ending takes: the cards, planet and light shrink away. */
const RELEASE = 1.1;
const ATTACK = 0.4;
const EXTENT = 1.95;
const EXTENT_MAX = 2.78;
/** Radius the basic ring shape is drawn at, in its own quad units. */
const RING_UNIT = 0.82;

function draw(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const n = Math.max(4, Math.min(8, Math.round(p.count)));
  const turns = Math.max(1, Math.round(p.scroll));
  const feed = Math.max(1, Math.min(4, Math.round(p.feedScroll)));
  const spinTurns = Math.max(0, Math.min(3, Math.round(p.spin)));
  const radius = p.radius;
  const planetSize = p.planetSize;
  const tilt = p.tilt;
  const cardSize = p.cardSize;
  const cardW = cardSize * 1.34;
  const halo = p.halo;
  // Half-size of the post ring quad: just past the card furthest from the planet, so nothing is clipped and the
  // measured reach stays honest.
  const reach = radius + cardW * 1.03 + 0.06;

  // A seed-chosen start angle: the cards carry different text, so turning the whole ring changes the frame.
  const base = fx.rand.range(0, TAU);
  const phase = (u: number) => base + (calm ? 0.14 * Math.sin(TAU * u) : TAU * turns * u);
  const glyphs = (u: number) => (calm ? 1 : feed) * 1.06 * u;
  const spin = (u: number) => (calm ? 0 : TAU * spinTurns * u);

  // Star motes drift outward from the planet and twinkle away. Their lives divide the cycle so the stream loops.
  fx.sprites({
    name: 'stars', sprite: 'mote', rate: p.stars * 2.6 * fx.intensity, life: [0.25, PERIOD / 12],
    from: { shape: 'disc', r: Math.min(radius, 2.1) * 0.85 }, speed: [0.15, 0.55], drag: 1.4,
    size: [0.035, 0.075], sizeOver: keys([0, 0.2], [0.25, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 0.9], [0.7, 0.75], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.75,
  });

  // Far side of the post ring: drawn before the planet so the planet hides the cards behind it.
  const posts = (side: number) => ({
    name: 'posts', pos: [0, 0] as [number, number], size: reach,
    color: 'secondary' as const, color2: 'primary' as const, color3: 'core' as const, glow: 0.35,
    p: { count: n, phase, orbit: radius, tilt, cardW, cardH: cardSize, scroll: glyphs, feed: calm ? 1 : feed, side, scale: reach },
  });
  fx.shape(postRing, posts(0));

  // The planet's atmosphere: soft light in soft themes, a crisp rim band in flat ones.
  fx.shape(planetAura, {
    name: 'atmosphere', pos: [0, 0], size: planetSize * halo,
    color: 'accent', color2: 'core', glow: 0.5, p: { inner: 1 / halo },
  });

  // The orbit track the cards ride on.
  const rx = radius;
  const ry = radius * tilt;
  const line = 0.05;
  fx.shape(ring, {
    name: 'orbit', pos: [0, 0], size: [rx / RING_UNIT, ry / RING_UNIT],
    color: 'secondary', color2: 'accent', glow: 0.45,
    p: { radius: RING_UNIT, width: (line * RING_UNIT) / Math.max(0.2, rx), bloom: 0.8 },
  });

  // The planet itself: a banded globe turning slowly.
  fx.shape(planetGlobe, {
    name: 'planet', pos: [0, 0], size: planetSize / 0.78,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3,
    p: { spin, bands: 4, spot: 1 },
  });

  // Near side of the post ring: in front of the planet.
  fx.shape(postRing, posts(1));

  fx.sound('hum', { loop: true, pitch: 0.62, volume: 0.14 });
  fx.sound('sparkle', { pitch: calm ? 0.82 : 0.95, volume: 0.22 });
}

export default defineEffect({
  id: 'cosmic.planet-post-orbit',
  title: 'Planet post orbit',
  category: 'cosmic',
  kind: 'orbit',
  objects: ['planet'],
  use: 'Place a glowing banded planet at the centre of a space scene or menu while a tilted ring of post cards scrolls around it.',
  find: {
    en: ['planet surrounded by scrolling posts', 'scrolling posts around a planet', 'orbiting post cards', 'planet with a feed ring', 'social posts orbiting a planet', 'planet and scrolling cards'],
    zh: ['行星环绕滚动帖子', '行星周围的滚动信息卡片', '环绕行星的帖子', '星球与滚动动态卡片'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: EXTENT,
  extentMax: EXTENT_MAX,
  elemental: true,
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Post cards circling the planet (4 to 8), rounded to a whole number.' },
    scroll: { default: 1, min: 1, max: 3, about: 'Laps the posts make around the planet each cycle (1 to 3), rounded to a whole number.' },
    radius: { default: 1.42, min: 1.1, max: 2.1, about: 'Radius of the post ring in units; larger values leave a wider gap around the planet.' },
    planetSize: { default: 0.84, min: 0.5, max: 1.1, about: 'Radius of the planet in units.' },
    tilt: { default: 0.5, min: 0.18, max: 0.85, about: 'Flattening of the ring as a fraction of its width: 0.18 is a flat side view, 0.85 is nearly face on.' },
    cardSize: { default: 0.3, min: 0.2, max: 0.42, about: 'Half-height of a post card in units; the width follows it.' },
    feedScroll: { default: 2, min: 1, max: 4, about: 'Screens of text that scroll up each post card per cycle (1 to 4), rounded to a whole number.' },
    halo: { default: 1.55, min: 1.15, max: 2.0, about: 'Reach of the planet’s atmosphere glow as a multiple of the planet radius.' },
    stars: { default: 22, min: 6, max: 40, about: 'Star motes drifting out around the planet each second.' },
    spin: { default: 1, min: 0, max: 3, about: 'Full turns the planet makes each cycle (0 to 3), rounded to a whole number; 0 holds its bands still.' },
  },
  variants: {
    slowFeed: {
      about: 'A calm, slow orbit with fewer, larger cards and warm golden light for a relaxed menu scene.',
      colors: ['#ffd27a', '#8a4a1c', '#fff0c8'], speed: 0.7,
      params: { count: 4, cardSize: 0.38, scroll: 1, feedScroll: 1, planetSize: 0.95, tilt: 0.5 },
    },
    wideBelt: {
      about: 'A wide cool belt of many small posts racing around a small icy planet.',
      colors: ['#6fe8ff', '#1d3f8f', '#d9fbff'], speed: 1.2,
      params: { count: 8, radius: 2.1, planetSize: 0.55, cardSize: 0.21, tilt: 0.55, scroll: 2, stars: 34 },
    },
    packed: {
      about: 'A big planet hugged by a tight ring of large, fast-scrolling posts in vivid pink.',
      colors: ['#ff5c8a', '#5a1145', '#ffe0ea'],
      params: { count: 5, radius: 1.3, planetSize: 1.05, cardSize: 0.42, tilt: 0.34, feedScroll: 4, scroll: 2, halo: 1.25 },
    },
    nightOnly: {
      about: 'A dim violet planet with no stars, only a slow tilted band of glowing posts.',
      colors: ['#b07cff', '#2c1258', '#f0e0ff'], speed: 0.85,
      params: { count: 6, spin: 2, scroll: 1, tilt: 0.62 }, parts: { stars: { off: true } },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
