import { defineEffect, ease, keys } from '../../core/index.ts';
import { skullSmear } from '../../shapes/skull-smear.ts';

// Depth of the two drawn plates in units of the skull's own half-size: the focused face stands forward, and the
// folded ink imprint sits behind it, peeling further back while the smear is still out of focus.
const SKULL_DEPTH = 0.08;
const IMPRINT_DEPTH = 0.10;
const IMPRINT_FOLD = 0.26;
// Streak heads arrive just in front of the face plane; their tails trail behind it in depth and reel in over life.
const STREAK_HEAD = 0.07;

export default defineEffect({
  id: 'arcane.skull-smear',
  title: 'Distorted smear sharpening into a skull',
  category: 'arcane',
  use: 'Centre on a cursed target as a streak of colour snaps into a grinning skull.',
  find: {
    en: ['distorted smear sharpening into skull', 'skull coming into focus', 'blurred death omen', 'warped skull reveal'],
    zh: ['扭曲的拖影凝成骷髅', '骷髅逐渐清晰', '死亡预兆', '诅咒显形'],
  },
  events: ['hit.heavy'], elemental: true, timing: 'once', duration: 1.6,
  extent: 1.85, extentMax: 2.55, kind: 'figure', objects: ['skull', 'imprint'],
  params: {
    size: { default: 1.65, min: 1.15, max: 2.2, about: 'Scale of the skull and its trailing ink in world units.' },
    focus: { default: 0.51, min: 0.32, max: 0.65, about: 'Fraction of the play before the face locks into focus.' },
    warp: { default: 0.23, min: 0.11, max: 0.28, about: 'Sideways displacement of folds in the smear.' },
    eyes: { default: 1, min: 0.8, max: 1.12, about: 'Size of the hollow sockets relative to the brow.' },
    jaw: { default: 1, min: 0.68, max: 1.34, about: 'Length of the exposed teeth.' },
    streaks: { default: 9, min: 4, max: 16, about: 'Number of torn filaments reeling back into the face.' },
    spread: { default: 0.95, min: 0.7, max: 1.09, about: 'Reach of the stray ink beyond the folds.' },
  },
  variants: {
    hex: { about: 'A small green curse with a quick, sharp grin.', colors: ['#97ff76', '#146d68', '#edffc0'], params: { size: 1.24, focus: 0.35, jaw: 1.31 }, speed: 1.19 },
    nightmare: { about: 'A large crimson spectre slowly emerges from ragged streaks.', colors: ['#ff415c', '#6d194c', '#ffcc84'], params: { size: 2.09, eyes: 1.11, streaks: 15, focus: 0.63 }, speed: 0.82 },
    frost: { about: 'A squat, blue ice mask takes shape in a narrow ripple.', colors: ['#a3ecff', '#4160cc', '#e2ffff'], params: { warp: 0.12, spread: 0.73, jaw: 0.69, streaks: 5 }, stretch: [1.1, 0.82] },
  },
  build(fx) {
    const { size, focus, warp, eyes, jaw, streaks, spread } = fx.p as Record<
      'size' | 'focus' | 'warp' | 'eyes' | 'jaw' | 'streaks' | 'spread', number>;
    const scale = size * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const tilt = fx.rand.range(-0.08, 0.08);
    const flat = fx.look.solid > 0;
    const blur = (u: number) => (calm ? 0.38 : 1) * (1 - ease.smooth(Math.min(1, u / focus)));
    const leave = keys([0, 1], [0.73, 1], [0.8, 0.91], [0.89, 0.32], [0.94, 0], [1, 0]);
    const body = (u: number) => scale * leave(u) * (0.43 + 0.57 * ease.outCubic(Math.min(1, u / 0.18)));
    const glint = (u: number) => 1.2 - 2.4 * Math.min(1, Math.max(0, (u - focus + 0.12) / 0.26));
    const alpha = flat ? 1 : keys([0, 0], [0.14, 0.88], [focus, 1], [0.76, 1], [0.95, 0], [1, 0]);
    const p = { blur, bend: warp, phase, eyes, jaw, glint };

    // Each stroke contracts towards a different slice, then vanishes beneath the bone.
    const n = Math.round(streaks * Math.sqrt(fx.intensity));
    for (let i = 0; i < n; ++i) {
      const side = i % 2 ? 1 : -1;
      const y = ((i + 0.5) / n - 0.5) * 0.72;
      const reach = spread * fx.rand.range(0.76, 1) * (calm ? 0.64 : 1);
      const curl = fx.rand.range(-0.12, 0.12);
      const thick = fx.rand.range(0.033, 0.081);
      // Tail depth fan: derived from the streak's index and phase so the seeded random stream is unchanged.
      const zTail = 0.09 - 0.42 * (0.5 + 0.5 * Math.sin(i * 2.3 + phase * 1.7 + side * 0.5));
      fx.ribbon({
        name: 'streaks', dur: fx.duration * focus * fx.rand.range(0.61, 0.76),
        path: (s, u) => {
          const x = 0.13 + 0.33 * u + (reach - 0.13 - 0.33 * u) * (1 - s) * (1 - ease.in(u));
          const settle = (1 - s) * (1 - ease.in(u));
          const z = STREAK_HEAD + (zTail - STREAK_HEAD) * settle + 0.05 * Math.sin(5 * s + phase + 2 * u) * (1 - s);
          return [side * scale * x, scale * (y + curl * x + warp * 0.14 * Math.sin(6 * s + phase + 2 * u)), scale * z];
        },
        width: u => scale * thick * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s) ** 0.7,
        color: i % 3 ? ['secondary', 'primary', 'accent'] : ['accent', 'secondary'], glow: 0.26,
      });
    }
    fx.shape(skullSmear, {
      name: 'imprint', dur: fx.duration, size: u => body(u) * (1.012 + 0.05 * blur(u)),
      pos: u => [-body(u) * (0.005 + blur(u) * 0.12), -body(u) * 0.038,
        -body(u) * (IMPRINT_DEPTH + IMPRINT_FOLD * blur(u))],
      facing: [-0.15, 0, 1], rot: tilt, color: 'secondary', color2: 'secondary', color3: 'accent', glow: 0.05, alpha, p,
    });
    fx.shape(skullSmear, {
      name: 'skull', dur: fx.duration, size: body,
      pos: u => [0, 0, body(u) * SKULL_DEPTH],
      facing: 'upright', rot: tilt, alpha, glow: flat ? 0 : 0.2,
      color: 'primary', color2: 'secondary', color3: 'accent', p,
    });
    fx.sound('chime', { at: fx.duration * focus, volume: 0.45 });
    fx.sound('hit', { at: fx.duration * focus, volume: 0.24 });
  },
});
