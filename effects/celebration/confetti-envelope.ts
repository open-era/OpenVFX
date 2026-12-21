import { defineEffect, ease, keys } from '../../core/index.ts';
import { mailEnvelope } from '../../shapes/ambient-mail.ts';
import { disc, ring } from '../../shapes/basic.ts';

const duration = 2.65;
const unit = (v: number) => Math.min(1, Math.max(0, v));

export default defineEffect({
  id: 'celebration.confetti-envelope',
  title: 'Confetti envelope',
  category: 'celebration',
  use: 'Play over an inbox reward when the player breaks the seal and a fan of confetti spills out of the envelope.',
  find: {
    en: ['mail flap spilling drifting confetti', 'open reward mail', 'confetti envelope', 'party invitation', 'prize letter', 'inbox surprise'],
    zh: ['信封打开飘出彩纸', '邮件奖励', '彩纸信封', '派对请柬', '拆信惊喜'],
  },
  events: ['ui.confirm', 'victory'],
  timing: 'once', duration, extent: 2.65, extentMax: 3.6,
  kind: 'spray', objects: ['pocket', 'flap', 'seal'],
  params: {
    width: { default: 1.08, min: 0.76, max: 1.38, about: 'Half the width of the envelope in units.' },
    opening: { default: 0.36, min: 0.2, max: 0.58, about: 'Seconds for the flap to swing fully open.' },
    count: { default: 44, min: 18, max: 80, about: 'Number of paper pieces packed inside the envelope.' },
    size: { default: 0.075, min: 0.052, max: 0.11, about: 'Half-width of a typical confetti strip in units.' },
    speed: { default: 4.6, min: 3.4, max: 5.6, about: 'Launch speed of the fastest pieces in units per second.' },
    spread: { default: 0.81, min: 0.38, max: 1.05, about: 'Angle in radians from upright to either side of the paper fan.' },
    flutter: { default: 1.4, min: 0.45, max: 2.5, about: 'Turns per second as the strips flutter down past the pocket.' },
  },
  variants: {
    invitation: { about: 'A rose invitation opens slowly to release a few large gold and pink slips.',
      colors: ['#ee6685', '#92335f', '#ffc344', '#fff3dd'], params: { opening: 0.56, count: 22, size: 0.105, flutter: 0.65 } },
    jackpot: { about: 'A broad, dense shower bursts from a violet prize envelope.',
      colors: ['#8154e8', '#432791', '#ffbe36', '#f4faff'], params: { count: 76, speed: 5.5, spread: 1.02, opening: 0.21 } },
    express: { about: 'A small express letter sends a narrow plume of fine paper straight up.',
      speed: 1.28, params: { width: 0.8, spread: 0.4, size: 0.055, flutter: 2.2 } },
  },
  build(fx) {
    const { width, opening, count, size, speed, spread, flutter } = fx.p as Record<
      'width' | 'opening' | 'count' | 'size' | 'speed' | 'spread' | 'flutter', number>;
    const calm = fx.reduced;
    const tilt = fx.rand.range(-0.11, 0.11);
    const h = width * 0.58;
    const hinge = 0.22;
    const spill = hinge + opening * 0.58;
    const grow = (u: number) => {
      const t = u * duration;
      const enter = unit(t / hinge);
      return (calm ? ease.out(enter) : ease.outBack(enter)) * (1 - ease.inOut(unit((t - 1.78) / 0.53)));
    };
    const fold = (u: number) => 1 - ease.inOut(unit((u * duration - hinge) / opening));
    const height = (u: number) => h * grow(u);
    const half = (u: number) => width * grow(u);
    const offset = (u: number) => height(u) * 0.62;
    // Both sides of the fold share the same rotating hinge. The back catches the
    // paper on the way up and the pocket hides the tails until they clear its lip.
    const panel = (part: number) => {
      fx.shape(mailEnvelope, {
        name: part < 2 ? 'pocket' : 'flap', dur: duration, rot: tilt,
        pos: u => [-Math.sin(tilt) * offset(u), Math.cos(tilt) * offset(u)],
        size: [u => 1.16 * half(u), u => 1.81 * height(u)],
        color: 'primary', color2: part >= 2 ? 'secondary' : 'accent',
        color3: part >= 2 ? 'accent' : 'secondary', glow: 0,
        p: { part, w: half, h: height, oy: offset, paper: u => 0.036 * half(u), fold,
          tuck: u => 1 - ease.out(unit((u * duration - 0.13) / 0.12)) },
      });
    };
    panel(0);
    panel(2);

    const turn = flutter * (calm ? 0.28 : 1);
    const launch = speed * (calm ? 0.73 : 1);
    const paper = size * (fx.look.edge > 0.2 ? 1.65 : 1.04);
    const drift = fx.rand.range(-0.1, 0.1);
    const paints = ['accent', 'primary', 'core', 'secondary'] as const;
    for (const side of [-1, 1]) {
      for (const [i, color] of paints.entries()) {
        const long = i % 2 === 0;
        fx.sprites({
          name: long ? 'streamers' : 'confetti', sprite: 'square', color, glow: 0.12,
          at: spill + 0.035 * i, count: count * fx.intensity / 8, emit: 0.28,
          from: { shape: 'box', at: [side * 0.22 * width, h * 0.64], w: 0.48 * width, h: 0.1 * h },
          dir: Math.PI / 2 + drift - side * spread * (long ? 0.48 : 0.83), spread: spread * 1.06,
          life: [1.22, 1.64], speed: [0.76 * launch, launch * (long ? 1.13 : 1)],
          drag: 1.6, gravity: (calm ? 3.1 : 5.15) * (long ? 0.81 : 1),
          size: [0.78 * paper, 1.22 * paper], aspect: long ? [1.8, 2.45] : [1, 1.42],
          rot: [0, Math.PI], spin: [-3 * turn, 3 * turn],
          wobble: { amp: calm ? 0.045 : 0.14, freq: 0.65 + turn * 0.3 },
          sizeOver: keys([0, 0.12], [0.09, 1], [0.73, 0.94], [1, 0]),
          each(p) {
            // Foreshorten just the short axis, preserving the length of each strip.
            const phase = p.r[0] + p.age * turn * (0.72 + 0.55 * p.r[1]);
            const face = 0.31 + 0.69 * Math.abs(Math.sin(phase * Math.PI * 2));
            p.size *= face;
            p.aspect /= face;
          },
        });
      }
    }
    panel(1);
    panel(3);
    const stamp = (u: number) => width * 0.24 * grow(u) * unit((fold(u) - 0.62) / 0.38);
    fx.shape(disc, { name: 'seal', size: stamp, pos: u => [0, -0.09 * height(u)],
      color: 'accent', color2: 'secondary', glow: 0, p: { radius: 0.85, hole: -0.1 } });
    fx.shape(ring, { name: 'seal', size: stamp, pos: u => [0, -0.09 * height(u)],
      color: 'core', glow: 0, p: { radius: 0.56, width: 0.13 } });
    fx.sound('pop', { at: hinge, volume: 0.5 });
    fx.sound('sparkle', { at: spill, volume: 0.35 });
  },
});
