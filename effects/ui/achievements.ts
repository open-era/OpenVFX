import { bump, clamp01, defineEffect, ease, fall, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { banner } from '../../shapes/ui-achievements.ts';

type Params = 'slide' | 'hold' | 'exit' | 'width' | 'height' | 'shine' | 'sparks' | 'badge';

/** Seconds the whole play takes: the longest hold plus the slide in and the fold out. */
const TIME = 3;
/** Seconds the banner takes to slide in, and to fold shut. */
const SLIDE = 0.45;
const FOLD = 0.5;
/** Depth in space: the halo glows behind the banner, the badge floats in front of it, and the pulse sits in front
 * of the badge. The banner angles away from the viewer toward the right and leans back a little; the badge turns
 * the other way, so the camera sees them at different angles and with real parallax between them. */
const HALO_Z = -0.45;
const BANNER_Z = 0.12;
const BADGE_Z = 0.28;
const PULSE_Z = 0.42;
/** A normal from a yaw about the vertical and a backward lean (radians). */
const face = (yaw: number, lean: number): [number, number, number] => [
  Math.sin(yaw) * Math.cos(lean), Math.sin(lean), Math.cos(yaw) * Math.cos(lean),
];
const BANNER_FACE = face(-0.16, 0.12);
const BADGE_FACE = face(0.12, 0.08);

function make(fx: Fx<Params>): void {
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);
  const hw = fx.p.width;
  const hh = fx.p.height * (1 + (chunk - 1) * 0.3);
  const hold = fx.p.hold;
  const foldAt = SLIDE + hold;
  const t = (u: number): number => u * TIME;

  // ---- The banner's clock. It slides in from the left edge, holds, then folds shut toward that same edge: its left
  // edge stays where it is and its width goes to nothing.
  const slideX = (s: number): number => -fx.p.slide * (1 - ease.outCubic(clamp01(s / SLIDE)));
  const open = (s: number): number => 1 - clamp01((s - foldAt) / FOLD) ** fx.p.exit;
  const centre = (s: number): number => slideX(s) - hw + hw * open(s);
  // The badge sits at the banner's left end and folds with it.
  const lead = hh * 1.15;
  const badgeAt = (s: number): number => centre(s) - hw * open(s) + lead * open(s);
  const sweeps = Math.round(fx.p.shine);
  const shineAt = (s: number): number => {
    if (sweeps <= 0 || s < SLIDE || s > foldAt) return -1;
    const f = ((s - SLIDE) / Math.max(0.1, hold)) * sweeps;
    return f - Math.floor(f);
  };
  // Both quads keep the same half-height, so the banner and its glow share a middle.
  const high = hh / 0.7;

  // ---- The glow behind the banner (soft themes only: a flat style has nothing to glow with).
  if (!flat) {
    fx.shape(glow, {
      name: 'halo', dur: TIME, pos: (u) => [centre(t(u)), 0, HALO_Z], facing: 'upright',
      size: (u) => hw * open(t(u)) * 1.25 + 0.2, color: 'primary', color2: 'secondary', glow: 0.8,
      alpha: (u) => 0.4 * ease.out(clamp01(t(u) / SLIDE)) * clamp01(open(t(u)) * 3), p: { power: 1.8 },
    });
  }

  // ---- The banner itself, standing upright in space and turned slightly away.
  fx.shape(banner, {
    name: 'banner', dur: TIME, pos: (u) => [centre(t(u)), 0, BANNER_Z], facing: BANNER_FACE,
    size: [(u) => hw * open(t(u)) / 0.85 + 1e-3, high],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.8,
    p: { round: 0.5, rim: 0.12 * (1 + (chunk - 1) * 0.5), shine: (u) => shineAt(t(u)), lead: Math.min(0.5, (lead * 2.2) / (hw * 2)), bars: 0.6 },
  });

  // ---- The badge: a disc with a star on it standing proud of the banner, which pops as the banner lands and turns
  // as it folds shut.
  const pop = (u: number): number => {
    const s = t(u);
    return hh * 1.05 * fx.p.badge * (0.5 + 0.5 * ease.outBack(clamp01((s - 0.1) / (SLIDE + 0.2)))) * (1 + 0.18 * bump(0.3)(clamp01((s - SLIDE) / 0.5)));
  };
  const badgeSize = (u: number): [number, number] => [pop(u) * open(t(u)) + 1e-3, pop(u)];
  const badgePos = (u: number): [number, number, number] => [badgeAt(t(u)), 0, BADGE_Z];
  fx.shape(disc, {
    name: 'badge', dur: TIME, pos: badgePos, facing: BADGE_FACE,
    size: [(u) => badgeSize(u)[0] / 0.65, (u) => badgeSize(u)[1] / 0.65],
    color: 'accent', color2: 'accent', glow: 0.4, p: { radius: 0.65, hole: -1, bloom: 0.4 },
  });
  fx.shape(burst, {
    name: 'badge', dur: TIME, pos: (u) => [badgeAt(t(u)), 0, BADGE_Z + 0.012], facing: BADGE_FACE,
    size: [(u) => badgeSize(u)[0] * 0.8, (u) => badgeSize(u)[1] * 0.8],
    rot: (u) => ease.out(clamp01(t(u) / (SLIDE + 0.3))) * 0.6, color: 'core', color2: 'core', glow: 0.5,
    p: { spikes: 5, sharp: 0.9, inner: 0.42, jitter: 0, radius: 0.95 },
  });

  // ---- As it lands: a ring in front of the badge and sparks thrown off it, fanning through space.
  const R = hh * 3 * fx.p.badge;
  const lands = SLIDE - 0.05;
  const bx = -hw + lead;
  if (flat) {
    fx.shape(solidRing, {
      name: 'pulse', at: lands, dur: 0.4, pos: [bx, 0, PULSE_Z], facing: BADGE_FACE,
      size: R, color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.3, 0.9, ease.outCubic), width: ramp(0.16, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'pulse', at: lands, dur: 0.4, pos: [bx, 0, PULSE_Z], facing: BADGE_FACE,
      size: R, color: 'primary', color2: 'core', glow: 0.9, alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.25, 0.9, ease.outCubic), width: ramp(0.14, 0.02, ease.out) },
    });
  }
  if (fx.p.sparks > 0) {
    fx.sprites({
      name: 'sparks', at: lands, sprite: 'spark', count: fx.p.sparks * fx.intensity * k, life: [0.25, 0.55], from: { shape: 'disc', r: hh * 0.7, at: [bx, 0] },
      flight: { from3d: { shape: 'sphere', at: [bx, 0, BADGE_Z + 0.06], r: hh * 0.7 }, tilt: 0.6, dragZ: 5 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.5 * p.u,
      speed: [1.5 * R / 1.5, 4 * R / 1.5], drag: 5, size: [0.05, 0.09], aspect: [2, 4], sizeOver: fall(0.3), color: ['core', 'accent', 'primary'], glow: 1,
    });
  }
  fx.sound('whoosh', { volume: 0.4 });
  fx.sound('sparkle', { at: lands, volume: 0.7 });
}

export default defineEffect({
  id: 'ui.achievements',
  title: 'Achievement banner',
  category: 'ui',
  use: 'A new unlock appears: a small banner with a badge slides in from the screen edge, holds for a beat, then folds sideways and leaves the corner clear. Place it where the banner should rest and draw the words on top.',
  find: {
    en: ['achievement', 'unlock banner', 'toast', 'notification', 'badge', 'trophy popup', 'slide in banner', 'corner popup'],
    zh: ['成就', '解锁', '通知横幅', '徽章', '弹出提示', '奖杯'],
  },
  events: ['achievement', 'ui.confirm'],
  timing: 'once',
  duration: TIME,
  extent: 4.8,
  center: [-2.4, 0],
  extentMax: 9.3,
  params: {
    slide: { default: 5, min: 2, max: 8, about: 'How far from its resting place the banner starts, in units: slide distance.' },
    hold: { default: 1.6, min: 0.5, max: 2, about: 'Seconds the banner rests in place before it folds away: hold time.' },
    exit: { default: 1.6, min: 0.6, max: 3, about: 'Shape of the fold: 1 closes at an even pace, over 1 starts slowly and snaps shut, under 1 closes fast and lingers: exit curve.' },
    width: { default: 2.2, min: 1.2, max: 3.5, about: 'Half the banner\'s length in units.' },
    height: { default: 0.5, min: 0.3, max: 0.8, about: 'Half the banner\'s height in units.' },
    shine: { default: 1, min: 0, max: 3, about: 'Times a band of light sweeps across the banner while it holds; 0 for none. Rounded to a whole number.' },
    sparks: { default: 14, min: 0, max: 40, about: 'Sparks thrown off the badge as the banner lands; 0 for none.' },
    badge: { default: 1, min: 0.6, max: 1.6, about: 'Size of the badge, and of the ring and sparks it throws.' },
  },
  variants: {
    gold: {
      about: 'A gold trophy banner with a big badge and a showering of sparks.',
      colors: ['#ffd54a', '#8a5a00', '#fff4c2'], params: { badge: 1.4, sparks: 30, shine: 2 },
    },
    quiet: {
      about: 'A slim, plain banner that slips in and out with no ring or sparks, for minor unlocks.',
      params: { height: 0.35, sparks: 0, shine: 0, hold: 1 }, parts: { pulse: { off: true } }, volume: 0.4,
    },
    long: {
      about: 'A long banner for a rare unlock that holds a while and folds away slowly.',
      params: { width: 3.4, hold: 2, exit: 0.8, slide: 7 },
    },
    emerald: {
      about: 'A green banner with a fast, sharp fold, for a progress or quest unlock.',
      colors: ['#2fe08a', '#0a5a3a', '#d8ffe9'], params: { exit: 2.6, slide: 3 },
    },
  },
  source: 'achievements/corner-banner-slide',
  build(fx) {
    make(fx);
  },
});
