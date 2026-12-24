import { bump, defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import { cheekWash } from '../../shapes/slash-blush.ts';

const DURATION = 1.2;
/** The swipe takes this long to cross; the blush starts as it lands. */
const SWIPE = 0.32;
const BLUSH_AT = 0.14;
const BLUSH_DUR = DURATION - BLUSH_AT - 0.02;
/** Quad half-size of the blush, as a share of its largest radius. */
const ROOM = 1.3;

export default defineEffect({
  id: 'slash.kawaii',
  title: 'Blush swipe',
  category: 'slash',
  kind: 'sweep',
  objects: [],
  use: 'A cute, affectionate swipe: a plump pink crescent pats across the target and leaves a warm blush that spreads out from the cheek. Place it on the attacker, pointing the way they face.',
  find: {
    en: ['blush', 'cheek pat', 'cute swipe', 'kawaii attack', 'blush swipe', 'love tap', 'cute slash', 'pat', 'flustered', 'cheek warm'],
    zh: ['腮红', '可爱挥击', '害羞', '脸红', '软萌攻击'],
  },
  events: ['attack.melee', 'hit.light'],
  source: 'kawaii/cheek-warm-up',
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  center: [1, 0],
  // At reach 2.6 the cheek is centred 2.6 out; at blush size 1.4 with the wash as wide as it grows, its quad reaches
  // 2.6 + 1.4 x 1.3 x 1.14 from the origin. The swipe and the sparkles stay inside that.
  extentMax: 3.1,
  params: {
    reach: { default: 1.3, min: 0.7, max: 2.6, about: 'Radius of the swipe in units, and how far out the cheek it lands on is.' },
    sweep: { default: 2, min: 0.8, max: 4, about: 'Angle the swipe covers, in radians.' },
    width: { default: 0.5, min: 0.2, max: 0.9, about: 'Plumpness of the crescent at its middle; the rounder, the cuter.' },
    blushSize: { default: 0.9, min: 0.4, max: 1.4, about: 'Radius of the blush the swipe leaves, in units.' },
    spreadRate: { default: 1, min: 0.5, max: 2.5, about: 'How fast the blush spreads out from its apple: 0.5 takes the whole play to bloom, 2.5 is nearly at once.' },
    depth: { default: 0.7, min: 0.2, max: 1, about: 'How deep the blush colours: pale and sheer at 0.2, rich with a big dark apple at 1.' },
    softness: { default: 0.5, min: 0, max: 1, about: 'How far the blush\'s edge softens into the tone around it as the colour settles: 0 keeps a clean rim, 1 melts it from the apple outward.' },
    sparkles: { default: 8, min: 2, max: 24, about: 'Twinkles that pop round the cheek as the blush settles.' },
  },
  variants: {
    strawberry: {
      about: 'A strawberry-pink blush with a deep rose apple and creamy sparkles.',
      colors: ['#ff8fb3', '#ff5c8a', '#ffd1e0', '#fff4f7'], params: { depth: 0.9 },
    },
    peach: {
      about: 'A warm peach blush: gentle, wide and slow to spread.',
      colors: ['#ffb38a', '#ff8f6b', '#ffe0c2', '#fff3e6'], params: { blushSize: 1.1, spreadRate: 0.6, softness: 0.9, depth: 0.5 },
    },
    lilac: {
      about: 'A dreamy lilac swipe with a small sheer blush and plenty of twinkles.',
      colors: ['#c9a8ff', '#a07cff', '#f0e0ff', '#ffffff'], params: { blushSize: 0.55, sparkles: 20, depth: 0.4 },
    },
    mint: {
      about: 'A cool mint swipe whose blush snaps on crisp and clean, like a sticker.',
      colors: ['#8ff0c6', '#3fd9a0', '#d8fff0', '#f4fffa'], params: { spreadRate: 2.5, softness: 0, sweep: 1.4 },
    },
    quick: {
      about: 'A quick pat: a short swipe and a small blush that is over in half the time.',
      speed: 1.8, params: { reach: 0.9, sweep: 1.2, blushSize: 0.55 },
    },
  },
  build(fx) {
    const { reach, sweep, width } = fx.p;
    const n = fx.intensity;
    const R = fx.p.blushSize;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const cheek: [number, number] = [reach, 0];
    const a0 = sweep / 2;
    const a1 = -a0;

    // The blush: a wash that grows from the apple outward at `spreadRate`, softens its edge as it settles, holds, then
    // draws in. It lies under the swipe. Flat themes cannot be see-through: there the wash is a solid cheek with a
    // darker apple, and it ends by shrinking.
    const spreadTime = 0.55 / fx.p.spreadRate;
    const spread = (u: number): number => ease.outCubic(Math.min(1, (u * BLUSH_DUR) / spreadTime));
    const away = (u: number): number => 1 - ease.in(Math.max(0, (u - 0.8) / 0.2));
    const edge = (u: number): number => lerp(0.08, 0.1 + 0.8 * fx.p.softness, ease.smooth(Math.min(1, (u * BLUSH_DUR) / (spreadTime + 0.2))));
    fx.shape(cheekWash, {
      name: 'blush', at: BLUSH_AT, dur: BLUSH_DUR, pos: cheek, size: ROOM * R * 1.14, color: 'accent', color2: 'secondary', glow: 0.5,
      alpha: keys([0, 0], [0.06, 1], [0.8, 1], [1, 0]),
      p: { radius: (u) => (0.78 * spread(u) * away(u)) / ROOM + 0.0001, edge, depth: fx.p.depth, px: fx.look.theme.pixel },
    });

    // The swipe: a plump rounded crescent that pats across in front, widest at its middle and rounding off at both
    // ends, thinning to nothing as its tail closes on its head.
    const path = (s: number): [number, number] => {
      const a = lerp(a0, a1, s);
      return [Math.cos(a) * reach, Math.sin(a) * reach];
    };
    fx.ribbon({
      name: 'swipe', dur: SWIPE, path, head: ramp(0, 1, ease.outCubic), tail: keys([0, 0], [0.3, 0], [1, 1]),
      width: keys([0, width], [0.5, width * 0.85], [0.9, 0]), taper: (s) => Math.sqrt(Math.max(0, Math.sin(Math.PI * s))),
      color: soft ? ['secondary', 'primary', 'core'] : 'primary', alpha: fall(0.7), glow: 0.7, segments: 26,
    });

    // Cotton puffs the pat knocks out of the cheek.
    fx.sprites({
      name: 'puffs', sprite: 'puff', at: BLUSH_AT, count: 6 * n, emit: 0.05, life: [0.3, 0.5], from: { shape: 'disc', r: 0.3 * R, at: cheek },
      speed: [0.6, 1.6], drag: 3, size: [0.12, 0.2], sizeOver: bump(0.25), rot: [0, 6.28], alpha: 0.8, alphaOver: pix ? undefined : fall(0.5),
      color: ['primary', 'accent'], glow: 0.3,
    });

    // Twinkles popping round the cheek as the colour settles.
    fx.sprites({
      name: 'sparkles', sprite: 'flare', at: 0.2, count: fx.p.sparkles * n, emit: 0.45, life: [0.25, 0.5], from: { shape: 'disc', r: 1.05 * R, at: cheek },
      speed: [0.1, 0.5], drag: 2, size: [soft ? 0.09 : 0.07, soft ? 0.16 : 0.12], sizeOver: keys([0, 0.2], [0.25, 1], [0.6, 0.8], [1, 0]),
      color: ['core', 'core', 'primary'], glow: 0.9,
    });

    // Petals of blossom drifting down from the cheek, the way petals do in a cute scene.
    fx.sprites({
      name: 'petals', sprite: 'petal', at: 0.25, count: 5 * n, emit: 0.35, life: [0.4, 0.55], from: { shape: 'disc', r: 0.8 * R, at: [reach, 0.3 * R] },
      dir: Math.PI / 2, spread: 2.5, speed: [0.3, 0.9], gravity: 2, drag: 1.5, size: [0.08, 0.14], sizeOver: keys([0, 0.4], [0.2, 1], [0.7, 0.9], [1, 0]),
      rot: [0, 6.28], spin: [-3, 3], color: ['accent', 'primary', 'core'], glow: 0.2, wobble: { amp: 0.1, freq: 2 },
    });

    fx.light({ name: 'blush', at: BLUSH_AT, dur: BLUSH_DUR, pos: cheek, color: 'accent', radius: 2.5 * R, intensity: keys([0, 0], [0.2, 0.7], [0.8, 0.5], [1, 0]) });
    fx.sound('whoosh', { volume: 0.4, pitch: 1.4 });
    fx.sound('pop', { at: BLUSH_AT, volume: 0.5, pitch: 1.5 });
    fx.sound('sparkle', { at: 0.25, volume: 0.4 });
  },
});
