import { defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { pitting } from '../../shapes/tech-pitting.ts';

const UP = Math.PI / 2;
/** One period. 2 s is a whole number of frames at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 2;
const RELEASE = 0.6;
// The pits stand at this share of the radius inside their quad, leaving room for a crater's rim at the edge.
const PATCH = 0.86;
// Seconds the acid puddle takes to open before its breathing loop starts.
const OPEN = 0.4;

export default defineEffect({
  id: 'tech.corrosion',
  title: 'Pitting corrosion',
  category: 'tech',
  kind: 'creep',
  objects: [],
  use: 'Acid, rust or a corroding hazard is eating a metal surface. Play it on the plate, wall or floor where the acid lands and stop it when it is neutralised.',
  find: {
    en: ['corrosion', 'acid', 'pitting', 'acid burn', 'corroding metal', 'rust', 'etching', 'craters', 'acid pool', 'eaten away'],
    zh: ['腐蚀', '酸液', '点蚀', '酸蚀', '锈蚀', '弹坑', '强酸', '腐蚀金属'],
  },
  events: ['debuff.poison'],
  source: 'corrosion/pitting-plate',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.5,
  center: [0, 0.5],
  extentMax: 5,
  params: {
    radius: { default: 1.5, min: 0.8, max: 2.4, about: 'Radius of the pitted patch, in units.' },
    pitDensity: { default: 0.7, min: 0.15, max: 1, about: 'How many craters the patch holds: 0.15 a few scattered pits, 1 pitted all over, in clusters.' },
    pitSize: { default: 1, min: 0.5, max: 2, about: 'Size of the craters: 0.5 fine pitting, 2 broad pits.' },
    spreadRate: { default: 1.5, min: 0.9, max: 3, about: 'How fast the pitting spreads out from the middle: 0.9 a slow bloom, 3 almost at once.' },
    rimGlow: { default: 1, min: 0.2, max: 2, about: 'How brightly a new crater\'s rim glows before it cools: 0.2 barely, 2 white-hot with a wide glow.' },
    pool: { default: 0.5, min: 0.15, max: 1, about: 'Size of the acid puddle in the middle, as a share of the patch.' },
    fumes: { default: 6, min: 0, max: 30, about: 'Puffs of fume rising per second; 0 for none.' },
    sizzle: { default: 12, min: 0, max: 40, about: 'Hot sparks spat from the craters per second; 0 for none.' },
  },
  variants: {
    acid: {
      about: 'Green acid: a lime rim over dark green craters, a bright puddle and thick fumes.',
      colors: ['#a3e635', '#1f4d0f', '#d9ff4d', '#f4ffd0'], params: { fumes: 20, pool: 0.7 },
    },
    rust: {
      about: 'Slow rust: tight, fine orange pits, many and dim, with hardly any fume.',
      colors: ['#ff8a2b', '#3a1608', '#b5651d', '#ffe0b0'], params: { pitSize: 0.6, pitDensity: 0.85, spreadRate: 0.9, rimGlow: 0.4, fumes: 2, sizzle: 3 },
    },
    rapid: {
      about: 'A violent reaction: pits open almost at once, white-hot, with a hail of sparks.',
      params: { spreadRate: 3, rimGlow: 2, sizzle: 36, pitDensity: 0.9, fumes: 18 },
    },
    spot: {
      about: 'A small, dense spot of acid: broad pits round a puddle, hot rims and no fume.',
      params: { radius: 1, pitSize: 1.5, pitDensity: 1, pool: 0.6, fumes: 0, sizzle: 6, rimGlow: 1.5 },
    },
    ageSpots: {
      about: 'Small brown age spots spread slowly outwards in uneven clusters.',
      colors: ['#a56337', '#92552f', '#ae7046', '#99562c'], glow: 0,
      params: { radius: 1.7, pitSize: 0.84, pitDensity: 0.45, spreadRate: 0.9, rimGlow: 0.2, fumes: 0, sizzle: 0 },
      parts: { puddle: { off: true }, splash: { off: true } },
    },
    rockAcid: {
      about: 'Glowing yellow-green acid eats wide pits into a slate-grey rock surface.',
      colors: ['#8be819', '#34323c', '#caff28', '#deff8f'], glow: 1.15,
      params: { radius: 1.8, pitSize: 1.45, pitDensity: 0.6, spreadRate: 1.1, rimGlow: 1.4, pool: 0.85, fumes: 14, sizzle: 7 },
    },
    weldBurn: {
      about: 'A hot ember burn spreads outward from a molten weld point: dark charred pits ringed white-hot, with a hail of sparks and little fume.',
      colors: ['#ff7a1a', '#2a1a12', '#ffb347', '#fff3c4'], glow: 1.3,
      params: { radius: 1.9, pitSize: 1, pitDensity: 0.9, spreadRate: 0.9, rimGlow: 2, pool: 0.5, fumes: 5, sizzle: 24 },
      parts: { splash: { off: true } },
    },
  },
  build(fx) {
    const R = fx.p.radius;
    const n = fx.intensity;
    const quad = R / PATCH;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const breathe = pulse(1);
    // About one crater every 0.7 units across, so they stay the same size on screen as the patch grows; the flat
    // themes draw bigger marks, so there they are fewer.
    const cells = (2 * quad) / (0.7 * fx.p.pitSize * Math.sqrt(chunk));
    const hot = Math.min(1, fx.p.rimGlow);
    const pitsP = {
      radius: PATCH, cells, density: fx.p.pitDensity, spread: fx.p.spreadRate, rim: soft ? 0.55 : 0.4, hot, grow: soft ? 1.15 : 1, glowy: soft ? 1 : 0,
    };
    const pitsLook = { color: 'primary', color2: 'secondary', color3: 'core', glow: 0.6 + 0.3 * fx.p.rimGlow } as const;
    const poolR = 0.3 * R * fx.p.pool;
    const shrink = { size: keys([0, 1], [0.8, 0.6], [1, 0]) };

    // ---- the craters: the first period opens them from the middle outward, then the loop carries on from that very
    // state, craters of the last cycle closing as new ones open.
    fx.shape(pitting, {
      name: 'pits', loop: false, dur: PERIOD, size: quad, ...pitsLook, p: { ...pitsP, clock: (u) => u, wrap: 0 },
    });
    fx.shape(pitting, {
      name: 'pits', at: PERIOD, size: quad, ...pitsLook,
      p: { ...pitsP, clock: (u) => u, wrap: 1 }, close: { size: keys([0, 1], [0.55, 0.9], [1, 0.1]), p: { grow: (e) => 1 - ease.in(e) } },
    });

    // ---- the acid puddle in the middle: it opens, then breathes
    fx.shape(disc, {
      name: 'puddle', loop: false, dur: OPEN, size: (u) => poolR * (0.2 + 0.8 * ease.outBack(u)), color: 'accent', color2: 'core', glow: 0.6,
      p: { radius: 0.8 },
    });
    fx.shape(disc, {
      name: 'puddle', at: OPEN, size: (u) => poolR * (1 + 0.06 * breathe(u)), color: 'accent', color2: 'core', glow: 0.6,
      p: { radius: 0.8 }, close: shrink,
    });

    // ---- the drop lands: a ring on the patch and a few droplets thrown up
    if (flat) {
      fx.shape(solidRing, {
        name: 'splash', loop: false, dur: 0.5, size: 0.9 * R, color: 'accent', color2: 'core', glow: 0,
        p: { radius: ramp(0.1, 0.9, ease.outCubic), width: ramp(0.1 * chunk, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'splash', loop: false, dur: 0.6, size: 0.9 * R, color: 'accent', color2: 'core', glow: 0.8,
        alpha: keys([0, 0.9], [1, 0]), p: { radius: ramp(0.1, 0.9, ease.outCubic), width: ramp(0.12, 0.03, ease.out) },
      });
    }
    fx.sprites({
      name: 'splash', loop: false, sprite: 'drop', count: 8 * n * (0.5 + fx.p.pool), emit: 0.04, life: [0.4, 0.7],
      from: { shape: 'disc', r: 0.1 * R }, dir: UP, spread: 1.3, speed: [1.5, 3.2], gravity: 8, drag: 0.3,
      size: [0.05, 0.1], sizeOver: pix ? keys([0, 1], [0.8, 1], [1, 0]) : keys([0, 1], [0.7, 0.8], [1, 0.1]), alphaOver: pix ? undefined : fade(0.05, 0.3),
      color: 'accent', glow: 0.6,
    });

    // ---- hot sparks from the craters, and fumes over the patch. A stream repeats every longest life, so these
    // lives divide the period.
    fx.sprites({
      name: 'sizzle', sprite: 'spark', rate: fx.p.sizzle * n, life: [0.25, 0.5],
      from: { shape: 'disc', r: 0.85 * R }, dir: UP, spread: 1.4, speed: [1, 2.4], gravity: 5, drag: 0.5,
      size: [0.03, 0.06], aspect: [1.5, 3], sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), alphaOver: pix ? undefined : fade(0.05, 0.4),
      color: ['core', 'primary'], glow: 1, close: { size: keys([0, 1], [0.35, 0]) },
    });
    fx.sprites({
      name: 'fumes', sprite: 'puff', rate: fx.p.fumes * n, life: [0.8, 1],
      from: { shape: 'disc', r: 0.7 * R, at: [0, 0.1] }, dir: UP, spread: 0.5, speed: [0.3, 0.7], gravity: -0.7, drag: 0.5,
      size: [0.1, 0.18], sizeOver: pix ? keys([0, 0.5], [0.3, 1], [1, 0]) : keys([0, 0.4], [0.3, 1], [1, 1.3]),
      alphaOver: pix ? undefined : fade(0.2, 0.6), alpha: 0.5, wobble: { amp: 0.1, freq: 0.8 }, color: 'accent', glow: 0.15,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    if (soft) {
      fx.shape(glow, {
        name: 'puddle', size: [1.1 * R, 0.8 * R], color: 'accent', color2: 'primary', glow: 1,
        alpha: (u) => 0.1 + 0.07 * breathe(u), p: { power: 1.8 }, close: { alpha: (e) => 1 - e },
      });
    }
    fx.light({ name: 'light', pos: [0, 0.3], color: 'primary', intensity: (u) => 0.4 + 0.15 * breathe(u), radius: 2 * R + 1 });

    fx.sound('pop');
    fx.sound('rain', { volume: 0.2, loop: true });
  },
});
