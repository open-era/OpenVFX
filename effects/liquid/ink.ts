import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { inkDrop, inkRing } from '../../shapes/liquid-ink.ts';

type Param = 'dropSize' | 'spread' | 'bloomSpeed' | 'rings' | 'wobble' | 'feather' | 'threads' | 'splash' | 'water' | 'halo';

/** Seconds from the first touch of the drop on the water to the end of the play. */
const TOTAL = 3.2;
/** When the falling drop meets the water. */
const TOUCH = 0.24;

/** The quad's half-size is the ring's final radius over this share, so the feathered edge is not cut off by the quad. */
const FIT = 0.78;

/**
 * Ink black until a game recolours the play or one part: then the part is painted with roles a recolour reaches.
 * `plain` is the ink-on-water colour, `own` what a recolour is laid on.
 */
function tone(fx: Fx<Param>, part: string, plain: Role, own: Role): Role {
  return fx.recoloured(part) ? own : plain;
}

export default defineEffect({
  id: 'liquid.ink',
  title: 'Ink drop bloom',
  category: 'liquid',
  kind: 'rings',
  objects: [],
  use: 'A single drop of ink or dye touches still water and spreads into a dark ring that thins and fades to a pale halo. Play it on the surface of a bowl, a pond or a puddle, or as a mark of magic, corruption or a signature.',
  find: {
    en: ['ink drop', 'ink bloom', 'ink in water', 'dye drop', 'ripple', 'water ring', 'sumi', 'calligraphy', 'stain', 'blot', 'drop in water'],
    zh: ['墨滴', '水墨', '墨水', '晕染', '涟漪', '滴墨入水', '水墨晕开'],
  },
  events: ['water.splash', 'item.drop'],
  source: 'ink/drop-bloom',
  timing: 'once',
  duration: TOTAL,
  extent: 3.7,
  // Largest spread 3.6 with the largest drop 1.8: the ring ends at 3.6 x 1.34 = 4.8 and its pale halo at 1.2 x that.
  extentMax: 7.4,
  params: {
    dropSize: { default: 1, min: 0.5, max: 1.8, about: 'How big the drop is: its size, how thick the first ring starts and a little of how far the ink spreads.' },
    spread: { default: 2.4, min: 1.4, max: 3.6, about: 'How far the ink spreads across the water, in units: the radius the first ring ends at.' },
    bloomSpeed: { default: 1, min: 0.6, max: 1.8, about: 'How fast the ring opens: low is a slow, heavy bloom, high is a quick one.' },
    rings: { default: 2, min: 1, max: 5, about: 'How many rings follow the drop, each a little later, smaller and fainter than the one before. Rounded to a whole number.' },
    wobble: { default: 0.5, min: 0, max: 1, about: 'How uneven the ring is: 0 is a true circle, 1 a wandering, lobed edge.' },
    feather: { default: 0.6, min: 0, max: 1, about: 'How much the ink frays into fingers at its outer edge: 0 is a clean edge, 1 is feathery.' },
    threads: { default: 7, min: 0, max: 14, about: 'How many curling filaments of ink hang behind the ring; 0 for none. Rounded to a whole number.' },
    splash: { default: 10, min: 0, max: 24, about: 'How many tiny droplets jump up where the drop lands; 0 for none. Rounded to a whole number.' },
    water: { default: 0.6, min: 0, max: 1, about: 'How visible the surface of the water is behind the ink; 0 for none, so only the ink shows.' },
    halo: { default: 0.7, min: 0, max: 1, about: 'How strong the faint gray halo is that the ring leaves behind; 0 for none.' },
  },
  variants: {
    crimson: {
      about: 'Red dye in water, with more threads curling behind the ring: a bleeding wound or a dye test.',
      colors: ['#a3101f', '#5a0812', '#ff6b5e', '#ffe4d8'], params: { threads: 11, feather: 0.9 },
    },
    mini: {
      about: 'A tiny drop and one quick ring: a droplet in a puddle, or a small mark.',
      scale: 0.6, params: { rings: 1, splash: 4, threads: 3, bloomSpeed: 1.5 },
    },
    slowBloom: {
      about: 'A slow, heavy bloom: wide uneven rings with long feathery edges, for a calm or ominous moment.',
      params: { bloomSpeed: 0.6, spread: 3.2, rings: 4, wobble: 0.9, feather: 1, dropSize: 1.4 },
    },
    pure: {
      about: 'Only the ring and its halo on a clear surface: no water, threads or splash, for a clean mark over any picture.',
      params: { water: 0, threads: 0, splash: 0, halo: 1 }, parts: { water: { off: true } },
    },
    greySmear: {
      about: 'Grey ink spreads in a broad curved smear that narrows as it fades.',
      colors: ['#686868', '#969696', '#505050', '#bdbdbd'], glow: 0, scale: 1.5,
      params: { dropSize: 1.8, spread: 3.6, bloomSpeed: 0.6, threads: 1, splash: 0, water: 0, halo: 0 },
      parts: { drop: { off: true }, ring: { off: true }, threads: { size: 4 } },
    },
    leatherDye: {
      about: 'Dark brown dye spreads across leather, leaving a soft stain with a ragged edge.',
      colors: ['#56301f', '#452416', '#351a10', '#a56b46'], glow: 0,
      params: { dropSize: 1.7, spread: 1.8, bloomSpeed: 0.82, rings: 1, wobble: 0.46, feather: 0.78, threads: 0, splash: 0, water: 1, halo: 0 },
      parts: { water: { size: 0.8 }, ring: { size: 0.87 } },
    },
    brownStream: {
      about: 'A drop of brown dye trails into a long curl that thins as it drifts away.',
      colors: ['#87441f', '#693614', '#c18348', '#f0c392'], glow: 0, scale: 1.55,
      params: { dropSize: 1.7, spread: 3.6, bloomSpeed: 0.6, threads: 1, splash: 0, water: 0, halo: 0 },
      parts: { drop: { size: 0.68 }, ring: { off: true }, threads: { size: 1.5 } },
    },
    waterRings: {
      about: 'A raindrop sends four circular ripples spreading across still water.',
      colors: ['#91e7fa', '#299bc7', '#1978ac', '#efffff'], glow: 0,
      params: { dropSize: 0.5, spread: 3.2, bloomSpeed: 0.69, rings: 4, wobble: 0.07, feather: 0, threads: 0, splash: 4, water: 0, halo: 0 },
    },
    latchRing: {
      about: 'A single dark ring spreads from the latch and thins as it fades.',
      colors: ['#383344', '#0a0811', '#857b93', '#b7adbf'], glow: 0, scale: 0.85,
      params: { dropSize: 0.7, spread: 3.1, bloomSpeed: 0.68, rings: 1, wobble: 0, feather: 0, threads: 0, splash: 0, water: 0, halo: 0 },
      parts: { drop: { off: true }, ring: { off: false } },
    },
    bowlTremor: {
      about: 'Seen from above, five close ripples make the water in a small bowl quiver.',
      colors: ['#e0fcff', '#90deef', '#185e78', '#ecfdff'], glow: 0, scale: 0.78, speed: 2.1,
      params: { dropSize: 0.65, spread: 1.7, bloomSpeed: 0.78, rings: 5, wobble: 0.24, feather: 0, threads: 0, splash: 0, water: 1, halo: 1 },
      parts: { drop: { off: true }, ring: { size: 0.96 }, halo: { size: 0.91, colors: ['#a65638', '#c67b52'] } },
    },
    clearDrop: {
      about: 'A clear water drop pushes magenta pigment outward into a single ring with an open center.',
      colors: ['#a0e0f0', '#66bbdb', '#e3fcff', '#ffffff'], glow: 0,
      params: { dropSize: 0.85, spread: 2.65, bloomSpeed: 0.61, rings: 1, wobble: 0.17, feather: 0.25, threads: 0, splash: 0, water: 0, halo: 0 },
      parts: { drop: { off: false, size: 1.5 }, ring: { off: false, colors: ['#c42470', '#731545', '#f15378'] } },
    },
    paleStreak: {
      about: 'A pale streak opens wider through a spreading pool of dark ink.',
      colors: ['#f9f4e6', '#ffffff', '#ece1c8', '#fefbf2'],
      params: { dropSize: 1.6, spread: 3.4, bloomSpeed: 0.6, rings: 1, wobble: 0.3, feather: 0.4, threads: 1, splash: 0, water: 1, halo: 0 },
      parts: {
        drop: { off: true }, ring: { off: true },
        water: { colors: ['#12151d', '#0a0c11', '#1e2230', '#2a2f40'], size: 0.76 },
        threads: { colors: ['#fffdf5', '#f3e7cc'], size: 6.5, speed: 0.7 },
      },
    },
  },
  build(fx) {
    const P = fx.p;
    const s = P.dropSize;
    const speed = P.bloomSpeed;
    const R = P.spread * (0.7 + 0.3 * s) * Math.sqrt(fx.intensity);
    const Q = R / FIT;
    const rings = Math.round(P.rings);
    const rim = tone(fx, 'ring', 'dark', 'secondary');
    const fringe = tone(fx, 'ring', 'dark', 'accent');
    // The ink ends before the play does, whatever the speed.
    const bloom = (at: number, dur: number): { at: number; dur: number } => ({ at, dur: Math.max(0.3, Math.min(dur, TOTAL - at)) });

    // The surface of the water: a pale disc under the ink, in for the whole play and out at the end. A flat style has no
    // see-through paint, so there it is a solid disc that opens and shuts by size.
    if (P.water > 0) {
      const flat = fx.look.solid > 0;
      const wet = tone(fx, 'water', flat ? 'light' : 'primary', 'accent');
      fx.shape(disc, {
        name: 'water', space: 'ground', at: 0, dur: TOTAL, size: 1.3 * R / 0.9, color: wet, color2: wet,
        alpha: flat ? keys([0, 0], [0.12, 1], [0.7, 1], [0.92, 0]) : keys([0, 0], [0.16, P.water * 0.75], [0.7, P.water * 0.75], [1, 0]),
        glow: 0.3, p: { radius: flat ? 0.9 * (0.6 + 0.4 * P.water) : 0.9, hole: -0.2, bloom: 0.5 },
      });
    }

    // The ring of ink, then the rings after it. Each ends smaller and fainter, so they nest as they spread.
    for (let i = 0; i < rings; i += 1) {
      const t = bloom(TOUCH + 0.24 * i, (1.7 / speed) * (1 - 0.08 * i));
      const k = 1 - 0.15 * i;
      // The second ring is painted with the secondary colour, so a game's list of colours shows on a real share of the ink.
      const body = tone(fx, 'ring', 'ink', i % 2 === 1 ? 'secondary' : 'primary');
      fx.shape(inkRing, {
        name: 'ring', space: 'ground', ...t, size: Q, color: body, color2: rim, color3: fringe,
        alpha: keys([0, 0.95 * k], [0.8, 0.9 * k], [1, 0]), glow: 0,
        p: {
          radius: ramp(0.1, FIT * (1 - 0.16 * i), ease.outCubic), width: ramp(0.22 * Math.sqrt(s) * k, 0.055, ease.out),
          wobble: 0.14 * P.wobble, lobes: 4 + i, feather: P.feather * 1.3, bloom: 1,
        },
      });
    }

    // The faint gray halo the ring leaves where it faded: wide, soft and dim.
    if (P.halo > 0) {
      const t = bloom(TOUCH + 0.3, 2.3 / speed);
      fx.shape(ring, {
        name: 'halo', space: 'ground', ...t, size: Q * 1.3, color: tone(fx, 'halo', 'dark', 'secondary'), color2: tone(fx, 'halo', 'dark', 'secondary'),
        alpha: keys([0, 0], [0.3, 0.3 * P.halo], [0.7, 0.24 * P.halo], [1, 0]), glow: 0,
        p: { radius: ramp(0.62, 0.9, ease.outCubic), width: ramp(0.12, 0.2, ease.out), bloom: 0.5 },
      });
    }

    // Filaments: thin curling threads of ink that trail behind the opening ring and drift apart.
    const threads = Math.round(P.threads);
    const spin = fx.rand.angle();
    for (let i = 0; i < threads; i += 1) {
      const a0 = spin + (i / threads) * TAU + fx.rand.range(-0.25, 0.25);
      const reach = R * fx.rand.range(0.5, 0.82);
      const curl = fx.rand.range(0.8, 1.9) * fx.rand.sign();
      const t = bloom(TOUCH + 0.05 + fx.rand.range(0, 0.18), (1.6 / speed) * fx.rand.range(0.8, 1));
      fx.ribbon({
        name: 'threads', space: 'ground', ...t,
        path: (sPos, u) => {
          const e = ease.outCubic(Math.min(1, u * 1.15));
          const rad = reach * e * sPos;
          const ang = a0 + curl * sPos * sPos * (0.6 + 0.4 * u);
          return [Math.cos(ang) * rad, Math.sin(ang) * rad];
        },
        head: ramp(0.1, 1, ease.outCubic), tail: keys([0, 0], [0.45, 0], [1, 0.85]),
        width: (u) => 0.3 * Math.sqrt(s) * (1 - 0.7 * ease.out(u)) * (u > 0.85 ? (1 - u) / 0.15 : 1),
        taper: (sPos) => 0.25 + 0.75 * Math.sin(Math.min(1, sPos) * 2.4) / Math.sin(2.4),
        color: fx.recoloured('threads') ? ['secondary', 'accent'] : ['ink', 'dark'], alpha: keys([0, 0.9], [1, 0.9]), glow: 0, segments: 20,
      });
    }

    // The drop itself, falling pointed end up and meeting the water.
    fx.shape(inkDrop, {
      name: 'drop', at: 0, dur: TOUCH, size: ramp(0.7 * Math.sqrt(s), 0.55 * Math.sqrt(s)),
      pos: (u) => [0, 0.25 + 2.5 * (1 - ease.in(u))], rot: 0, color: tone(fx, 'drop', 'ink', 'primary'), color2: tone(fx, 'drop', 'light', 'core'),
      alpha: 1, glow: 0, p: { radius: 0.8, tail: ramp(1, 0.6) },
    });

    // Droplets that jump where it lands and fall back (the game's gravity and wind reach them).
    if (Math.round(P.splash) >= 1) {
      fx.sprites({
        name: 'splash', sprite: 'mote', at: TOUCH, count: Math.round(P.splash) * fx.intensity, emit: 0.04, life: [0.35, 0.65],
        from: { shape: 'disc', r: 0.12 * Math.sqrt(s) }, dir: Math.PI / 2, spread: 1.3, speed: [2.2 * Math.sqrt(s), 4.6 * Math.sqrt(s)],
        gravity: 11, drag: 0.6, size: [0.05, 0.1], sizeOver: fall(0.5), alphaOver: fall(0.6),
        color: fx.recoloured('splash') ? ['accent', 'primary'] : ['ink', 'dark'], glow: 0,
      });
    }

    fx.sound('pop', { at: TOUCH, volume: 0.8, pitch: 0.8 });
  },
});
