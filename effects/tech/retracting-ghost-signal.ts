import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { ghostSignal } from '../../shapes/ghost-signal.ts';

type Param =
  | 'reach'
  | 'thickness'
  | 'flicker'
  | 'shear'
  | 'hold'
  | 'copies'
  | 'offset'
  | 'lag'
  | 'motes'
  | 'wobble'
  | 'rows';

const DURATION = 2;
// The signal shoots out in EMERGE seconds, holds and flickers for `hold` seconds, then pulls back in RETRACT.
const EMERGE = 0.24;
const RETRACT = 0.55;
// Size of the source disc at scale 1, in units.
const SOURCE = 0.6;

/** Both the normal and the calm reduced-motion version build from this; `calm` softens the flicker and jolts. */
function drawSignal(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const reach = fx.p.reach;
  const thickness = fx.p.thickness;
  const flicker = fx.p.flicker * (calm ? 0.25 : 1);
  const shear = fx.p.shear * (calm ? 0.2 : 1);
  const hold = fx.p.hold;
  const copies = Math.max(1, Math.round(fx.p.copies));
  const offset = fx.p.offset;
  const lag = fx.p.lag;
  const motes = fx.p.motes;
  const wobble = fx.p.wobble;
  const rows = fx.p.rows;
  const flat = fx.look.solid > 0;
  const D = fx.duration;
  const end = EMERGE + hold + RETRACT;
  const phase = fx.rand.next();

  const retractAt = (t: number): number => clamp01((t - EMERGE - hold) / RETRACT);
  const frontAt = (t: number): number => {
    if (t <= 0 || t >= end) return 0;
    if (t < EMERGE) return ease.outCubic(t / EMERGE);
    if (t < EMERGE + hold) return 1;
    return 1 - ease.in(clamp01((t - EMERGE - hold) / RETRACT));
  };
  // A ghost copy trails by lagJ when it emerges and before it starts to pull back, but it is drawn back into the
  // source over a slightly shorter retraction so it clears at the same moment as the signal.
  const ghostFront = (t: number, lagJ: number): number => {
    if (t <= 0 || t >= end) return 0;
    if (t < lagJ) return 0;
    if (t < lagJ + EMERGE) return ease.outCubic((t - lagJ) / EMERGE);
    const holdEnd = EMERGE + hold + lagJ;
    if (t < holdEnd) return 1;
    const rd = Math.max(0.1, RETRACT - lagJ);
    return 1 - ease.in(clamp01((t - holdEnd) / rd));
  };

  // ---- ghost copies: lagging, offset duplicates spread in both y and z that slide back onto the signal as it retracts
  for (let j = 1; j <= copies; j += 1) {
    const side = j % 2 === 1 ? 1 : -1;
    const tier = Math.ceil(j / 2);
    const yoff = side * offset * (1 + 0.35 * (tier - 1));
    const zSide = (tier % 2 === 1 ? 1 : -1) * side;
    const zoff = zSide * offset * (1.25 + 0.45 * (tier - 1));
    const lagJ = lag * (j / copies);
    const thickJ = thickness * (1 - 0.08 * (j - 1));
    fx.shape(ghostSignal, {
      name: 'ghost', dur: end, facing: 'upright',
      pos: (u): [number, number, number] => {
        const pull = 1 - 0.75 * retractAt(u * end);
        return [reach / 2, yoff * pull, zoff * pull];
      },
      size: [reach / 1.8, thickJ / 0.86],
      color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.7,
      p: {
        front: (u) => ghostFront(u * end, lagJ),
        flicker: flicker * (1 - 0.05 * (j - 1)),
        shear, wobble, rows,
        phase: phase + 0.17 * j,
      },
    });
  }

  // ---- the signal itself: crossed upright and floor scanline bands running from the source along +x
  for (const facing of ['upright', 'floor'] as const) {
    fx.shape(ghostSignal, {
      name: 'beam', dur: end, pos: [reach / 2, 0, 0], facing, size: [reach / 1.8, thickness / 0.86],
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.85,
      p: { front: (u) => frontAt(u * end), flicker, shear, wobble, rows, phase },
    });
  }

  // ---- a ring perpendicular to the beam that pulls in to the source over the retraction
  // The quad is larger than the drawn ring so its border never cuts the ring or its glow.
  const PULL_PAD = 1.35;
  fx.shape(ring, {
    name: 'pullRing', at: EMERGE + hold, dur: RETRACT, pos: [0, 0, 0], facing: [1, 0, 0],
    size: (u) => PULL_PAD * 0.88 * k * (1 - ease.in(u)),
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.8,
    p: { radius: 0.82 / PULL_PAD, width: 0.09 / PULL_PAD, bloom: 0.7 },
  });

  // ---- the source at the origin: pulses with the flicker, flares as it swallows the signal, then shuts
  const sourceSize = (t: number): number => {
    if (t <= 0 || t >= end) return 0;
    const pop = ease.outCubic(clamp01(t / 0.12));
    const rp = retractAt(t);
    const flare = 1 + 0.35 * Math.sin(Math.PI * rp);
    const pulse = 1 - 0.16 * flicker * (0.5 + 0.5 * Math.sin(t * 26 + phase * 6.2831853));
    const shut = 1 - ease.in(rp);
    return SOURCE * k * pop * flare * pulse * shut;
  };
  fx.shape(disc, {
    name: 'source', dur: end, pos: [0, 0, 0], facing: 'camera', size: (u) => sourceSize(u * end),
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.9,
    p: { radius: 0.62, hole: -0.1, bloom: 0.8 },
  });
  // The source halo ring sits perpendicular to +x in a padded quad, framing the beam mouth in 3D.
  const SRC_PAD = 1.35;
  fx.shape(flat ? solidRing : ring, {
    name: 'source', dur: end, pos: [0, 0, 0], facing: [1, 0, 0], size: (u) => sourceSize(u * end) * 1.3 * SRC_PAD,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.8,
    p: { radius: 0.72 / SRC_PAD, width: (flat ? 0.12 : 0.09) / SRC_PAD, bloom: 0.8 },
  });

  // ---- specks riding the signal volume, snapped back into the source by the pull
  fx.sprites({
    name: 'motes', at: EMERGE, dur: end - EMERGE, emit: hold + RETRACT * 0.15,
    depthOffset: (pt) => (pt.r[3]! - 0.5) * thickness * 3.0 * (1 - ease.inCubic(pt.u)),
    sprite: 'mote', count: Math.round(motes * fx.intensity),
    life: [0.26, 0.42],
    from: { shape: 'box', w: Math.max(0.2, reach * 0.84), h: Math.max(0.12, thickness * 1.4), at: [reach * 0.5, 0] },
    dir: 0, spread: 0.8, speed: [0.05, 0.3],
    size: [0.055, 0.105], color: ['core', 'primary', 'accent'],
    alphaOver: fade(0.08, 0.35), glow: 0.85,
    pull: { to: [0, 0], over: ease.inCubic },
  });

  fx.signal('retract', EMERGE + hold);
  fx.sound('hiss', { volume: 0.5 });
  fx.sound('sweep', { at: EMERGE + hold, pitch: 0.8, volume: 0.45 });
}

export default defineEffect({
  id: 'tech.retracting-ghost-signal',
  title: 'Retracting ghost signal',
  category: 'tech',
  use: 'A faint transmission shoots out from a source, flickers and breaks up, then pulls back into the source instead of fading. Play it on a spectral emitter, a failing comms beam or a ghosted sensor sweep.',
  find: {
    en: ['ghost signal', 'flickering signal', 'retracting signal', 'faint transmission', 'ghost transmission', 'signal flicker', 'retract beam', 'failed comms', 'spectral signal'],
    zh: ['幽灵信号', '信号闪烁', '信号收回', '微弱传输', '传输故障'],
  },
  events: ['ui.error', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  center: [1.2, 0],
  extentMax: 3.6,
  kind: 'echo',
  objects: [],
  params: {
    reach: { default: 3, min: 1.8, max: 4.5, about: 'How far the signal reaches from its source, in units.' },
    thickness: { default: 0.4, min: 0.22, max: 0.7, about: 'Half-height of the transmission band, in units.' },
    flicker: { default: 0.6, min: 0, max: 1, about: 'How hard the signal blinks, drops rows and breaks up while it holds; 0 holds it steady.' },
    shear: { default: 0.45, min: 0.05, max: 1, about: 'How far slices of the band jolt out of line during a flicker.' },
    hold: { default: 0.65, min: 0.3, max: 0.95, about: 'Seconds the signal holds and flickers before it pulls back into its source.' },
    copies: { default: 2, min: 1, max: 4, about: 'How many ghost copies trail the signal, rounded to a whole number.' },
    offset: { default: 0.24, min: 0.08, max: 0.4, about: 'How far each ghost copy sits off the signal, in units.' },
    lag: { default: 0.12, min: 0.03, max: 0.2, about: 'Seconds each ghost copy trails the signal.' },
    motes: { default: 14, min: 0, max: 36, about: 'How many specks ride the signal and get drawn back into the source; 0 for none.' },
    wobble: { default: 0.14, min: 0, max: 0.4, about: 'How much the band meanders; 0 leaves it straight.' },
    rows: { default: 6, min: 3, max: 9, about: 'Scanline bars across the band, rounded to a whole number.' },
  },
  variants: {
    faint: {
      about: 'A very pale ghost of a signal: thin, strongly flickering, with three offset copies and few motes.',
      colors: ['#b9c8ff', '#5f6fff', '#e8f2ff'],
      params: { thickness: 0.28, flicker: 1, copies: 3, offset: 0.26, motes: 6, wobble: 0.22 },
    },
    broken: {
      about: 'A badly failing signal: hard flicker, heavy slice jolts and a spray of specks.',
      colors: ['#7df8ff', '#ff4fd8', '#f3ff8a'],
      params: { flicker: 1, shear: 1, copies: 4, offset: 0.32, motes: 28, wobble: 0.3 },
    },
    quick: {
      about: 'A short sharp ping: a short thin single-copy signal that holds briefly then snaps back.',
      params: { hold: 0.3, reach: 2, thickness: 0.26, copies: 1, offset: 0.1, lag: 0.05, motes: 4, flicker: 0.4 },
    },
    wide: {
      about: 'A broad sweeping transmission: a tall long band with chunky bars and a trail of motes.',
      params: { reach: 4.2, thickness: 0.68, rows: 4, copies: 2, offset: 0.3, motes: 30, wobble: 0.08, hold: 0.8 },
    },
  },
  build(fx) {
    drawSignal(fx, false);
  },
  reduced(fx) {
    drawSignal(fx, true);
  },
});
