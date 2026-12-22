import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

/** Seconds of the whole play: two hands swing in, clap, and the rings and dust sink as the arms drop. */
const DURATION = 2;
// The height the palms meet at, and how far each ring's centre sits from the middle, in units.
const MEET_Y = 0.45;
const GAP = 0.22;
// Rings are drawn in a quad this much bigger than their radius, so a ring's soft glow is not cut off by its edge.
const ROOM = 1.3;
// Seconds of trail each hand drags behind it.
const LAG = 0.22;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.friendship',
  title: 'Palm clap ripple',
  category: 'ambient',
  use: 'Two friends clap palms or high-five: the hands swing in, meet with a crack and a pale ring of dust leaves each one. Play it at the point the palms meet.',
  find: {
    en: ['palm clap', 'high five', 'clap', 'friendship', 'hand slap', 'greeting', 'dust ring', 'teamwork', 'cooperate', 'applause'],
    zh: ['击掌', '拍手', '友谊', '合作', '打招呼', '尘土环', '鼓掌'],
  },
  events: ['ui.confirm', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  // Hands start at their furthest, the ring at its widest and thickest, dust flung as far as it goes.
  extentMax: 4,
  center: [0, -0.2],
  kind: 'rings',
  objects: ['palms'],
  params: {
    palmSpeed: { default: 1, min: 0.6, max: 1.8, about: 'How fast the palms swing in: 1.8 is a snap, 0.6 a slow, shy meeting. Everything after the clap follows it.' },
    apart: { default: 2.2, min: 1.2, max: 3.2, about: 'How far each hand starts from the middle, in units.' },
    handSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the palms and the trails they drag.' },
    ringSize: { default: 1, min: 0.6, max: 1.7, about: 'How wide each ring of dust grows, as a share of the usual 1.2 units.' },
    ringWidth: { default: 1, min: 0.5, max: 2.2, about: 'Thickness of the rings: 0.5 a fine line, 2.2 a broad band.' },
    dustCount: { default: 18, min: 4, max: 40, about: 'Puffs of dust that leave the hands and sink.' },
    sink: { default: 1, min: 0.3, max: 2, about: 'How quickly the dust sinks back down: 0.3 hangs in the air, 2 drops fast.' },
    crack: { default: 1, min: 0.4, max: 1.7, about: 'Size of the starburst at the moment the palms meet.' },
  },
  variants: {
    highFive: {
      about: 'A snappy high five: quick palms, a big crack and a tighter ring.',
      params: { palmSpeed: 1.7, apart: 1.6, crack: 1.5, ringSize: 0.8, dustCount: 10 },
    },
    shy: {
      about: 'A slow, gentle meeting with a soft, wide ring and no starburst.',
      params: { palmSpeed: 0.65, ringSize: 1.4, ringWidth: 0.6, crack: 0.5 }, parts: { crack: { off: true } }, speed: 0.85,
    },
    chalk: {
      about: 'Chalky hands: a big cloud of heavy white dust that hangs and sinks slowly.',
      colors: ['#f2efe6', '#cfc8b4', '#ffffff', '#fffdf5'], params: { dustCount: 38, sink: 0.5, ringWidth: 1.6, handSize: 1.2 },
    },
    team: {
      about: 'A warm gold clap for a team win: a broad ring and a bright starburst.',
      colors: ['#ffc93c', '#ff8a2b', '#fff0a8', '#fff7d6'], params: { ringSize: 1.5, ringWidth: 1.3, crack: 1.4 },
    },
    rings: {
      about: 'Only the rings: no dust, with the palms and the starburst left out.',
      params: { ringWidth: 1.5, ringSize: 1.3 }, parts: { dust: { off: true }, palms: { off: true }, crack: { off: true } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const apart = fx.p.apart;
    const hs = fx.p.handSize;
    const R = 1.2 * fx.p.ringSize;
    // When the palms meet. Everything after it starts then.
    const tc = 0.42 / fx.p.palmSpeed;

    // A hand's place at time t: it swings in from the side and above, faster and faster, meets at the middle, holds a
    // beat, then drops away to the side as the arm falls.
    const hand = (side: number, t: number): Vec3 => {
      if (t < tc) {
        const p = clamp01(t / tc);
        return [side * (GAP + (apart - GAP) * (1 - p * p)), MEET_Y + 0.45 * (1 - p), -0.38 * (1 - p * p)];
      }
      const q = clamp01((t - tc) / (DURATION - tc));
      const drop = clamp01((q - 0.12) / 0.88);
      return [side * (GAP + 0.5 * ease.out(q)), MEET_Y - 1.5 * drop * drop, 0.12 * ease.out(q)];
    };
    const leave = (u: number): number => (u < 0.84 ? 1 : 1 - ease.in(clamp01((u - 0.84) / 0.12)));
    const arrive = (u: number): number => ease.outCubic(clamp01(u / 0.08));

    // ---- the hands: a palm at the head of a swoosh, one on each side

    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'palms', segments: 36,
        path: (s, u) => hand(side, Math.max(0, u * DURATION - (1 - s) * LAG)),
        head: 1, tail: 0, width: (u) => 0.34 * hs * arrive(u) * leave(u), taper: (s) => s ** 1.2,
        color: ['secondary', 'primary'], alpha: keys([0, 1], [0.84, 1], [0.96, 0], [1, 0]), glow: 0.5,
      });
      fx.shape(disc, {
        name: 'palms', pos: (u) => hand(side, u * DURATION), facing: [side * 0.42, 0, 0.91],
        size: [(u) => 0.2 * hs * arrive(u) * leave(u), (u) => 0.38 * hs * arrive(u) * leave(u)], rot: (u) => side * 0.25 * (1 - smooth(u * DURATION / tc)), color: 'primary', color2: 'accent', glow: 0.5,
        alpha: keys([0, 1], [0.84, 1], [0.96, 0], [1, 0]), p: { radius: 0.7, hole: -1, bloom: 0.8 },
      });
    }

    // ---- the clap: a crack of light where the palms meet

    fx.shape(burst, {
      name: 'crack', at: tc, dur: 0.3, pos: [0, MEET_Y, 0.04], facing: 'upright', size: (u) => 1.6 * fx.p.crack * (0.4 + 0.6 * ease.outCubic(u)) * (1 - ease.in(u)),
      color: 'core', color2: 'accent', glow: 0.9, alpha: fall01(), p: { radius: 0.9, spikes: 10, sharp: 1.8, inner: 0.2, jitter: 0.4 },
    });
    fx.sprites({
      name: 'crack', sprite: 'spark', at: tc, count: 12 * n, emit: 0.02, life: [0.2, 0.45],
      from: { shape: 'point', at: [0, MEET_Y] }, speed: [3, 6.5], drag: 5, size: [0.05, 0.1], aspect: [2.5, 5], sizeOver: ramp(1, 0), color: ['core', 'accent'], glow: 1,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * (0.2 + 0.8 * p.u),
    });
    if (soft) {
      fx.light({ name: 'crack', at: tc, dur: 0.4, pos: [0, MEET_Y], color: 'core', intensity: keys([0, 0], [0.1, 1.1], [1, 0]), radius: 2.5 });
    }

    // ---- a ring of dust leaves each palm, widens horizontally in 3D, and sinks as the arms drop

    for (const side of [-1, 1]) {
      const at = (u: number): Vec3 => [side * GAP, MEET_Y - 0.45 * u * u, side * 0.14 * u];
      if (flat) {
        fx.shape(solidRing, {
          name: 'rings', at: tc, dur: 1.1, pos: at, facing: 'floor', size: R, color: 'secondary', color2: 'core', color3: 'accent',
          p: { radius: ramp(0.15, 0.95, ease.outCubic), width: (u: number) => 0.14 * chunk * fx.p.ringWidth * (1 - ease.in(u)) },
        });
      } else {
        fx.shape(ring, {
          name: 'rings', at: tc, dur: 1.1, pos: at, facing: 'floor', size: R * ROOM, color: 'secondary', color2: 'core', color3: 'accent', glow: 0.7,
          alpha: keys([0, 0], [0.06, 0.85], [1, 0]),
          p: { radius: (u) => (0.15 + 0.8 * ease.outCubic(u)) / ROOM, width: (u) => (0.13 * fx.p.ringWidth * (1 - 0.8 * ease.out(u))) / ROOM, bloom: 0.6 },
        });
      }
    }

    fx.sprites({
      name: 'dust', sprite: 'puff', at: tc, count: fx.p.dustCount * n, emit: 0.1, life: [0.7, 1.2],
      from: { shape: 'ring', r: 0.3, at: [0, MEET_Y] }, speed: [1, 2.4], drag: 2.2, gravity: 0.9 * fx.p.sink,
      size: flat ? [0.08, 0.16] : [0.13, 0.26], sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.7, 0.9], [1, 0]) : keys([0, 0.5], [0.2, 1], [1, 0.4]),
      alphaOver: pix ? undefined : fade(0.1, 0.55), color: ['core', 'accent', 'accent', 'primary'], glow: 0.7, wobble: { amp: 0.06, freq: 1.2 },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * (0.3 + 0.7 * p.u),
    });

    fx.feel({ at: tc, shake: 0.07 });
    fx.sound('whoosh', { at: 0, volume: 0.4 });
    fx.sound('hit', { at: tc, volume: 0.8 });
  },
});

function fall01(): (u: number) => number {
  return (u) => 1 - smooth(u);
}
