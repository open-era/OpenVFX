import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Origin, Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Params = 'heartSize' | 'drawTime' | 'strokeWidth' | 'beads' | 'beadSize' | 'slide' | 'fadeSpeed' | 'mist';

/** Seconds the whole play lasts: the drawing, the beads gathering and sliding, the outline fading away. */
const DURATION = 3;
/** The heart's strokes are drawn at the start, and the outline starts to fade this share of the play in. */
const FADE_FROM = 0.3;
const SQ2 = Math.SQRT2;

/** One piece of the heart's outline, with where it starts along the whole line (0..1) and how long it is. */
interface Piece { from: number; share: number }

/**
 * The heart: a square standing on its corner, with a semicircle on each of its two upper sides, the lobes. With `r` the
 * radius of a lobe, the tip is at (0, 0), the side corners at (+-r*sqrt2, r*sqrt2) and the cleft at (0, 2*r*sqrt2). The
 * outline is traced from the tip up the right side, round the right lobe, round the left lobe and back down the left side
 * to the tip: a straight side (2r), a half circle (pi r), a half circle, a straight side. It is shifted down by 1.5 r so
 * the middle of the heart sits on the effect's origin.
 */
function outline(r: number): { at: (s: number) => Vec2; sides: readonly Origin[]; pieces: readonly Piece[] } {
  const total = (4 + 2 * Math.PI) * r;
  const side = (2 * r) / total;
  const lobe = (Math.PI * r) / total;
  const shift = -1.5 * r;
  const mr: Vec2 = [(r * SQ2) / 2, 1.5 * r * SQ2 + shift];
  const ml: Vec2 = [-(r * SQ2) / 2, 1.5 * r * SQ2 + shift];
  const on = (m: Vec2, a: number): Vec2 => [m[0] + r * Math.cos(a), m[1] + r * Math.sin(a)];
  const at = (s: number): Vec2 => {
    const t = Math.min(1, Math.max(0, s));
    if (t < side) {
      const k = t / side;
      return [k * r * SQ2, k * r * SQ2 + shift];
    }
    if (t < side + lobe) return on(mr, -Math.PI / 4 + ((t - side) / lobe) * Math.PI);
    if (t < side + 2 * lobe) return on(ml, Math.PI / 4 + ((t - side - lobe) / lobe) * Math.PI);
    const k = (t - side - 2 * lobe) / side;
    return [-r * SQ2 * (1 - k), r * SQ2 * (1 - k) + shift];
  };
  const sides: Origin[] = [
    { shape: 'line', from: [0, shift], to: [r * SQ2, r * SQ2 + shift] },
    { shape: 'arc', r, a0: -Math.PI / 4, a1: (3 * Math.PI) / 4, at: mr },
    { shape: 'arc', r, a0: Math.PI / 4, a1: (5 * Math.PI) / 4, at: ml },
    { shape: 'line', from: [-r * SQ2, r * SQ2 + shift], to: [0, shift] },
  ];
  const pieces: Piece[] = [
    { from: 0, share: side }, { from: side, share: lobe }, { from: side + lobe, share: lobe }, { from: side + 2 * lobe, share: side },
  ];
  return { at, sides, pieces };
}

export default defineEffect({
  id: 'ambient.romance',
  title: 'Fogged glass heart',
  category: 'ambient',
  use: 'A heart is drawn with a fingertip on a fogged window or mirror and fades away as water runs down it. Play it at the middle of the pane, for a love scene, a confession or a romance beat.',
  find: {
    en: ['heart', 'fogged window', 'fogged glass', 'draw heart', 'love', 'romance', 'steamy window', 'condensation', 'water beads'],
    zh: ['爱心', '起雾的窗', '雾面玻璃', '画心', '浪漫', '水珠', '玻璃上的爱心'],
  },
  events: ['checkpoint', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  center: [0, -0.4],
  extentMax: 4.6,
  source: 'romance/fogged-glass-heart',
  params: {
    heartSize: { default: 1, min: 0.7, max: 1.6, about: 'How big the heart is drawn; 1 is about one character wide.' },
    drawTime: { default: 0.8, min: 0.4, max: 1.4, about: 'Seconds the fingertip takes to draw the heart.' },
    strokeWidth: { default: 1, min: 0.5, max: 2, about: 'How wide the wiped line is: 0.5 a fingernail scratch, 2 a thick fingertip.' },
    beads: { default: 18, min: 4, max: 40, about: 'How many water beads gather along the outline. Rounded to a whole number.' },
    beadSize: { default: 1, min: 0.6, max: 2, about: 'How big the water beads grow; 2 is twice as large.' },
    slide: { default: 1, min: 0, max: 2, about: 'How fast the beads run down the glass; 0 leaves them hanging where they gathered.' },
    fadeSpeed: { default: 1, min: 0.5, max: 2, about: 'How fast the outline fades away from its edges inward: 0.5 slowly, 2 in a moment.' },
    mist: { default: 5, min: 0, max: 12, about: 'Puffs of fog hanging round the heart; 0 for none.' },
  },
  variants: {
    rain: {
      about: 'A rainy window: a thin line, many large heavy beads that run down fast, cool blue.',
      colors: ['#7fc8ff', '#d8f0ff', '#3f8fe0', '#ffffff'], params: { beads: 34, beadSize: 1.5, slide: 1.8, strokeWidth: 0.7, mist: 8 },
    },
    lipstick: {
      about: 'A bold red heart in lipstick: a thick stroke that lingers, few beads and no fog.',
      colors: ['#e0143c', '#ff6a86', '#ffd0d8', '#fff0f2'], params: { strokeWidth: 1.8, fadeSpeed: 0.5, beads: 6, mist: 0, slide: 0.4 },
    },
    quick: {
      about: 'A quick doodle: a small heart drawn in a flash that vanishes just as fast.',
      params: { heartSize: 0.75, drawTime: 0.4, fadeSpeed: 2, beads: 8, slide: 1.4 }, speed: 1.2,
    },
    tender: {
      about: 'A slow, soft heart for a quiet scene: drawn carefully, large, with plenty of drifting fog and slow beads.',
      colors: ['#ff8fb8', '#ffd1e3', '#c85a8a', '#fff4f8'], params: { heartSize: 1.4, drawTime: 1.3, mist: 11, slide: 0.5, fadeSpeed: 0.5, beadSize: 0.8 },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const wide = 1 + 0.35 * fx.look.edge;
    const S = fx.p.heartSize;
    const r = 0.42 * S;
    const heart = outline(r);
    const bow = 0.2 * S * fx.rand.range(0.88, 1.12);
    const slant = 0.22;
    const spanX = r * SQ2 * 1.1;
    // The pane arches smoothly in depth and leans slightly back so the traced line, tip and beads share one 3D surface.
    const glassZ = (x: number, y: number): number => {
      const u = Math.min(1, Math.abs(x) / spanX);
      return bow * (0.45 - u * u) - slant * y;
    };
    const onGlass = (p: Vec2): Vec3 => [p[0], p[1], glassZ(p[0], p[1])];
    const beadSize = fx.p.beadSize;
    const beads = Math.max(1, Math.round(fx.p.beads));
    const drawn = Math.min(0.9 * DURATION, fx.p.drawTime) / DURATION;
    // The fade: it begins once the heart is drawn and the fogged glass has had a moment to run, and a quicker fade is a
    // shorter one. Over it the line thins from both its edges toward its middle until nothing is left.
    const fadeFrom = Math.max(FADE_FROM, drawn + 0.12);
    const fadeLen = Math.min(1 - fadeFrom, 0.4 / fx.p.fadeSpeed);
    const fadeTo = fadeFrom + fadeLen;
    const thin = keys([0, 1], [fadeFrom, 1], [fadeTo, 0], [1, 0]);

    // The fingertip: a bright dot at the head of the line while it is drawn, wiped off the glass at the end.
    const tipAt = (u: number): Vec3 => onGlass(heart.at(ease.inOut(Math.min(1, u / drawn))));
    fx.shape(disc, {
      name: 'fingertip', dur: drawn * DURATION + 0.18, pos: (u) => tipAt(u * ((drawn * DURATION + 0.18) / DURATION)), facing: 'upright',
      size: (u) => 0.16 * Math.sqrt(chunk) * (u < 0.85 ? 1 : (1 - u) / 0.15), color: 'core', color2: 'accent', glow: 0.7,
      p: { radius: 0.7, bloom: 0.9 },
    });

    // The line wiped through the fog: drawn from the tip round the heart as the fingertip goes, then thinned away.
    fx.ribbon({
      name: 'outline', dur: DURATION, path: (s) => onGlass(heart.at(s)), segments: 64, head: (u) => ease.inOut(Math.min(1, u / drawn)), tail: 0,
      width: (u) => 0.11 * fx.p.strokeWidth * wide * Math.sqrt(chunk) * thin(u), taper: () => 1, color: ['accent', 'core', 'accent'],
      alpha: soft ? (u) => 0.95 * Math.sqrt(thin(u)) : 1, glow: 0.6,
    });

    // The beads of water: they gather along the strokes as the line is drawn, each swelling from nothing, and begin to
    // creep down as soon as they are heavy. Each piece of the outline gets its share by its length. A bead keeps its
    // size until it has run well down, then shrinks away solid.
    const drop = (piece: Piece, origin: Origin, i: number) => {
      const count = Math.max(1, Math.round(beads * piece.share * n * 1.0));
      fx.sprites({
        name: 'beads', sprite: 'drop', count, emit: Math.max(0.2, drawn * DURATION * piece.share + 0.5), at: 0.25 + 0.8 * drawn * piece.from + 0.02 * i, life: [1.2, 2.1], from: origin,
        speed: 0, gravity: 1.1 * fx.p.slide, drag: 0.1,
        depthOffset: (p) => glassZ(p.x, p.y) + (p.r[2] - 0.5) * 0.08 * beadSize,
        size: [0.07 * beadSize, 0.11 * beadSize], aspect: [1.2, 1.7], rot: [Math.PI / 2 - 0.1, Math.PI / 2 + 0.1], color: ['primary', 'secondary', 'core'], glow: soft ? 0.8 : 0,
        sizeOver: keys([0, 0], [0.22, 1], [0.8, 1], [1, 0]), alphaOver: pix || flat ? undefined : fade(0.1, 0.25),
      });
    };
    heart.sides.forEach((o, i) => drop(heart.pieces[i] ?? { from: 0, share: 0.25 }, o, i));

    // Fog hanging round the heart, a few slow puffs that clear.
    if (fx.p.mist > 0) {
      fx.sprites({
        name: 'mist', sprite: flat ? 'mote' : 'puff', count: Math.round(fx.p.mist * n), emit: 0.3, life: [1.6, 2.4], from: { shape: 'ring', r: 1.1 * S },
        speed: [0.05, 0.2], drag: 0.5, size: flat ? [0.07 * S, 0.12 * S] : [0.28 * S, 0.45 * S], sizeOver: keys([0, 0.5], [0.3, 1], [0.7, 1], [1, 0]),
        depthOffset: (p) => glassZ(p.x, p.y) * 0.4 + (p.r[3] - 0.5) * 1.35 * S * (0.45 + 0.55 * p.u),
        alpha: flat ? 1 : 0.32, alphaOver: pix || flat ? undefined : fade(0.25, 0.4), color: ['secondary', 'primary'], glow: 0.4,
      });
    }

    fx.sound('sparkle', { volume: 0.3, pitch: 0.8 });
    fx.sound('pop', { at: 0.9, volume: 0.15, pitch: 1.5 });
  },
});

