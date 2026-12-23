import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { medallionHeart, medallionPetals, medallionThreads } from '../../shapes/tech-medallion.ts';

// The whole play, in seconds. The stitch comes first; the medallion starts as the stitch is pulled tight.
const DURATION = 2.6;
const T0 = 0.3;
// The last stretch: the whole panel draws in to its centre, solid, so no theme is left with a ghost.
const CLOSE = 0.42;
// The rim sits this far out in the quad, as a share of its half-size; the quad is sized so the rim lands on `radius`.
const RIM = 0.92;
const REACH = 0.8;
// The rim's quad is this much larger than the panel's, so its glow is never cut off by the quad's edge.
const ROOM = 1.18;

const cl = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

export default defineEffect({
  id: 'tech.central-asian',
  title: 'Central Asian Traditions',
  category: 'tech',
  objects: [],
  kind: 'trace',
  source: 'central-asian/medallion-unfold',
  use: 'A craft item, a unlocked collectible, a cultural reward or a card reveal is shown. Play it on the spot where the sunflower medallion should open; it holds for a moment, then draws in.',
  find: {
    en: ['medallion unfold', 'embroidery', 'sunflower medallion', 'silk stitch', 'needlework', 'textile reveal', 'folk pattern', 'suzani', 'petals unfold', 'craft reward'],
    zh: ['绣花', '刺绣展开', '向日葵徽章', '丝线', '针线', '民俗图案', '花瓣展开', '手工奖励'],
  },
  events: ['pickup.item', 'chest.open', 'reward.big', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  // radius 1.8 with the widest rim glow and a deep twirl.
  extentMax: 2.2,
  params: {
    petals: { default: 12, min: 6, max: 18, about: 'How many petals, and how many threads they slide out along. Rounded to a whole number.' },
    unfold: { default: 1, min: 0.6, max: 1.6, about: 'Seconds the threads and petals take to open; the medallion then holds still until it draws in.' },
    rimGlow: { default: 1, min: 0, max: 2, about: 'How strongly the rim and the light behind it glow; 0 for none.' },
    radius: { default: 1.2, min: 0.8, max: 1.8, about: 'Radius of the medallion\'s rim, in units.' },
    petalWidth: { default: 1, min: 0.5, max: 1.5, about: 'How broad each petal is: 0.5 slender, 1.5 plump (petals never touch their neighbours).' },
    petalLength: { default: 1, min: 0.6, max: 1.3, about: 'How long each petal is, and so how far it slides along its thread.' },
    heart: { default: 1, min: 0.5, max: 1.3, about: 'Size of the seeded heart in the middle.' },
    twirl: { default: 0.6, min: -1.5, max: 1.5, about: 'Radians the petals turn as they open; negative turns the other way, 0 opens them straight.' },
    stitches: { default: 7, min: 3, max: 12, about: 'How many stitches make up each thread. Rounded to a whole number.' },
    dust: { default: 10, min: 0, max: 30, about: 'Specks of afternoon light drifting up from the finished panel; 0 for none.' },
  },
  variants: {
    saffron: {
      about: 'A warm saffron and crimson panel, with a deeper rim glow.',
      colors: ['#ffb400', '#d8402b', '#fff0b0', '#ffe27a'], params: { rimGlow: 1.6, heart: 1.2 },
    },
    indigo: {
      about: 'An indigo and white winter panel with slender petals and a slow, wide unfold.',
      colors: ['#4a63d8', '#1d2a7a', '#eaf0ff', '#9fb4ff'], params: { petalWidth: 0.6, petalLength: 1.2, unfold: 1.5, petals: 16 }, parts: { dust: { off: true } },
    },
    mini: {
      about: 'A small quick badge: a few plump petals, opened in half a second.',
      scale: 0.7, params: { petals: 8, unfold: 0.6, petalWidth: 1.4, stitches: 4, dust: 0 }, parts: { glow: { off: true } },
    },
    grand: {
      about: 'A grand panel: many long petals twirling wide, under a shower of lit dust.',
      params: { petals: 18, radius: 1.7, petalLength: 1.25, twirl: 1.4, dust: 28, rimGlow: 1.5, heart: 1.25 },
    },
    lace: {
      about: 'A colourful lace bloom: many slender, finely stitched petals in bright mixed colours opening wide from a small openwork heart.',
      colors: ['#ff6fb5', '#ffd23f', '#3fc8c0', '#f5e8ff'],
      params: { petals: 18, petalWidth: 0.5, petalLength: 1.3, heart: 0.5, stitches: 12, radius: 1.65, unfold: 1.5, twirl: 1.1, rimGlow: 1.0, dust: 18 },
      parts: { threads: { size: 1.07 } },
    },
    silk: {
      about: 'Lustrous silk threads trace out a fine floral motif: bright cyan stitching and beads draw slender emerald petals slowly from a small pearl heart.',
      colors: ['#10c9a8', '#0f4c6e', '#7df9ff', '#fff7dc'],
      params: { petals: 14, petalWidth: 0.52, petalLength: 1.3, heart: 0.62, stitches: 10, radius: 1.38, unfold: 1.5, twirl: 1.0, rimGlow: 1.1, dust: 16 },
      parts: { threads: { size: 1.16 }, stitch: { size: 1.12 } },
    },
  },
  build(fx) {
    const { petals, unfold, radius, rimGlow, twirl, stitches, heart, petalLength, petalWidth, dust } = fx.p as Record<'petals' | 'unfold' | 'radius' | 'rimGlow' | 'twirl' | 'stitches' | 'heart' | 'petalLength' | 'petalWidth' | 'dust', number>;
    const n = Math.max(3, Math.round(petals));
    const U = unfold;
    const Q = radius / RIM;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const glowK = rimGlow;
    const dash = Math.round(stitches) / (REACH - 0.1);

    // Colours. Unrecoloured, it is the traditional look: red silk thread on gold petals. Given colours of its own, the
    // roles carry them: petals primary, threads, stitch and heart accent, the rim core and primary.
    const own = (part: string, role: Role, plain: Role): Role => (fx.recoloured(part) ? role : plain);
    const silk = own('threads', 'accent', 'bad');
    const stitchPaint = own('stitch', 'accent', 'bad');
    const petalPaint = own('petals', 'primary', 'gold');
    const heartPaint = own('heart', 'accent', 'bad');

    // ---- one red stitch on the bare ground: pulled across the centre, then drawn into the heart
    const slant = 0.62;
    const half = 0.34 * Math.sqrt(heart);
    const bow = half * fx.rand.range(0.45, 0.7);
    fx.ribbon({
      name: 'stitch', dur: 0.46,
      path: (s, u) => [(s - 0.5) * 2 * half * Math.cos(slant), (s - 0.5) * 2 * half * Math.sin(slant) + 0.05 * Math.sin(Math.PI * s) * (1 - u), bow * Math.sin(Math.PI * s) * (1 - u)],
      head: ramp(0, 1, ease.outExpo), tail: keys([0, 0], [0.62, 0], [1, 1]),
      width: keys([0, 0.1 * chunk], [0.7, 0.1 * chunk], [1, 0.02]), color: [stitchPaint, stitchPaint, 'core'], alpha: keys([0, 1], [0.8, 1], [1, 0]),
      glow: 0.7, segments: 12,
    });

    // The medallion's own time: every curve below reads the absolute second, so layers that start later still agree.
    const m = (at: number, dur: number, f: (t: number) => number) => (u: number) => f(at + u * dur);
    const thread = (t: number): number => ease.outCubic(cl((t - T0) / (0.5 * U)));
    const slide = (t: number): number => ease.outCubic(cl((t - T0 - 0.3 * U) / (0.7 * U)));
    const shut = (t: number): number => 1 - ease.in(cl((t - (DURATION - CLOSE)) / (CLOSE - 0.14)));
    const body = DURATION - T0;
    const last = (u: number): number => (u < 0.93 ? 1 : cl((1 - u) / 0.07));
    const turn = (u: number): number => twirl * (1 - slide(T0 + u * body));
    const stag = 0.45;

    // The petal widths never touch their neighbours: the room between two petals at the widest point.
    const room = (Math.PI * (REACH - 0.34 * petalLength) * 1.0) / n;
    const wid = Math.min(0.1 * petalWidth, room * 1.08);
    const len = 0.34 * petalLength;
    const layer = (z: number, at = T0, lift = 0) => ({
      facing: 'upright' as const,
      pos: (u: number): [number, number, number] => {
        const t = at + u * (DURATION - at);
        return [0, 0, Q * shut(t) * (z + lift * Math.sin(Math.PI * slide(t - (at - T0))))];
      },
    });

    // A faint pool of light behind the panel, in afternoon colour: only where light can be soft.
    if (soft && glowK > 0) {
      fx.shape(glow, {
        ...layer(-0.06), name: 'glow', at: T0, dur: body, size: Q * 1.05, color: 'primary', color2: 'core', glow: 1,
        alpha: (u) => 0.28 * Math.min(1, glowK) * bump(0.5)(cl(((T0 + u * body) - T0 - 0.2 * U) / (body - 0.2 * U))) * last(u) * glowK ** 0.5,
        p: { power: 1.7 },
      });
    }

    // The threads: running stitches set out from the centre one after another, a bead of light at each tip.
    fx.shape(medallionThreads, {
      ...layer(0), name: 'threads', at: T0, dur: body, size: (u) => Q * shut(T0 + u * body), rot: turn,
      color: silk, color2: 'core', glow: 0.5, alpha: last,
      p: { n, thr: m(T0, body, thread), from: 0.1, reach: REACH, dash, duty: 0.6, w: 0.016 * Math.sqrt(chunk), stag },
    });

    // The petals, outer row then a smaller row set between them; each slides out along its thread and grows as it goes.
    fx.shape(medallionPetals, {
      ...layer(0.036, T0, 0.035), name: 'petals', at: T0, dur: body, size: (u) => Q * shut(T0 + u * body), rot: turn,
      color: petalPaint, color2: fx.recoloured('petals') ? 'secondary' : 'primary', color3: fx.recoloured('petals') ? 'accent' : 'bad', glow: 0.25, alpha: last,
      p: { n, slide: m(T0, body, slide), reach: REACH, len, wid, stag },
    });
    fx.shape(medallionPetals, {
      ...layer(0.074, T0 + 0.12 * U, 0.031), name: 'petals', at: T0 + 0.12 * U, dur: body - 0.12 * U, size: (u) => Q * shut(T0 + 0.12 * U + u * (body - 0.12 * U)), rot: (u) => -0.5 * turn(0.12 * U / body + u),
      color: fx.recoloured('petals') ? 'accent' : 'primary', color2: fx.recoloured('petals') ? 'secondary' : 'bad', color3: fx.recoloured('petals') ? 'primary' : 'accent', glow: 0.25,
      alpha: (u) => last((0.12 * U + u * (body - 0.12 * U)) / body),
      p: {
        n, slide: m(T0 + 0.12 * U, body - 0.12 * U, (t) => slide(t - 0.12 * U)), reach: 0.54, len: len * 0.5, wid: wid * 0.5, stag, phase: 0.5, rib: 0.5,
      },
    });

    // The seeded heart: opens out of the stitch.
    fx.shape(medallionHeart, {
      ...layer(0.111, T0 + 0.1), name: 'heart', at: T0 + 0.1, dur: body - 0.1, size: (u) => Q * shut(T0 + 0.1 + u * (body - 0.1)) * ease.outBack(cl(u * (body - 0.1) / (0.5 * U))),
      color: heartPaint, color2: fx.recoloured('heart') ? 'secondary' : 'core', glow: 0.5, alpha: (u) => last((0.1 + u * (body - 0.1)) / body),
      p: { radius: 0.3 * heart, seeds: 10 },
    });

    // The rim closes the panel once the petals are home, drawn as a solid band that thins away at the end.
    const rimAt = T0 + 0.75 * U;
    const rimDur = DURATION - rimAt;
    const rimRise = (t: number): number => ease.outCubic(cl((t - rimAt) / (0.35 * U)));
    fx.shape(ring, {
      ...layer(0.024, rimAt), name: 'rim', at: rimAt, dur: rimDur, size: (u) => Q * ROOM * shut(rimAt + u * rimDur), color: 'core', color2: fx.recoloured('rim') ? 'accent' : 'primary', glow: 0.8 * Math.min(1, 0.4 + glowK),
      alpha: (u) => (u < 0.93 ? 1 : cl((1 - u) / 0.07)),
      p: {
        radius: (u) => (RIM / ROOM) * (0.6 + 0.4 * rimRise(rimAt + u * rimDur)), width: (u) => ((0.035 + 0.02 * Math.min(2, glowK)) / ROOM) * (0.3 + 0.7 * rimRise(rimAt + u * rimDur)) * Math.sqrt(chunk),
        bloom: 0.4 + glowK * 0.8,
      },
    });

    // Afternoon light: a few motes lift off the finished panel and drift up.
    if (dust >= 1) {
      const at = T0 + 0.8 * U;
      const emit = 0.35;
      const life = Math.max(0.2, DURATION - at - emit - 0.15);
      fx.sprites({
        name: 'dust', sprite: 'mote', at, count: dust * fx.intensity, emit, life: [0.5 * life, life],
        depthOffset: p => radius * (0.06 + (p.r[3]! - 0.35) * 0.55 * p.u),
        from: { shape: 'disc', r: 0.8 * radius }, dir: Math.PI / 2, spread: 1.2, speed: [0.2, 0.7], gravity: -0.5, drag: 0.5,
        size: [0.05, 0.09], sizeOver: keys([0, 0.3], [0.2, 1], [0.7, 0.9], [1, 0]), alphaOver: pix ? undefined : fade(0.15, 0.4),
        color: ['core', 'primary', 'secondary'], glow: 1,
      });
    }

    fx.light({
      name: 'light', at: T0, dur: body, color: 'primary', radius: 2.6 * fx.p.radius + 1,
      intensity: (u) => (0.2 + 0.5 * glowK) * bump(0.55)(u),
    });
    fx.sound('sparkle', { at: 0.05, volume: 0.5 });
    fx.sound('rise', { at: T0 + 0.2 * U, volume: 0.35 });
  },
});
