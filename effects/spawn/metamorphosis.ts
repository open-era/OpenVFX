import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { silkHooks, silkPad } from '../../shapes/spawn-silk.ts';

/** Seconds of the whole play: silk, hooks, then the body stretching into its hanging J. */
const DURATION = 2.4;
// Where the silk pad sits, in units above the point the game plays the effect at (the caterpillar hangs below it).
const PAD_Y = 1.3;
// The pad's quad is this much bigger than the oval it holds, so its soft glow is never cut off by the quad's edge.
const ROOM = 1.3;
// When the hooks start to close, and the share of their layer in which they do.
const HOOK_AT = 0.55;
const HOOK_SPAN = 0.3;
// The body bends into its J between these shares of the play.
const J_START = 0.5;
const J_END = 0.82;
// Segments along the body: its outline is scalloped and its markings are beaded to match.
const SEGMENTS = 9;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'spawn.metamorphosis',
  title: 'Hook set in silk',
  category: 'spawn',
  kind: 'figure',
  objects: ['pad', 'body', 'markings', 'hooks'],
  use: 'A caterpillar anchors itself to hang and change: it weaves a silk pad, its tail hooks close round it and the body stretches into a hanging J. Play it at the point the pad hangs from, with the body falling below.',
  find: {
    en: ['caterpillar', 'chrysalis', 'metamorphosis', 'cocoon', 'silk pad', 'hanging pupa', 'larva', 'life cycle', 'hooks', 'transform start'],
    zh: ['毛毛虫', '蛹', '变态', '吐丝', '结茧', '倒挂', '生命周期'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  // The pad at its widest and the body at its longest, hanging straight with its swing at the most.
  extentMax: 3.7,
  center: [0, 0.1],
  params: {
    hookCount: { default: 5, min: 2, max: 10, about: 'Tiny hooks in the row that closes round the silk pad. Rounded to a whole number.' },
    hookSize: { default: 1, min: 0.6, max: 1.3, about: 'How big each hook\'s curl is: 0.6 a tight little barb, 1.3 a wide crook.' },
    padWidth: { default: 1, min: 0.6, max: 1.6, about: 'Half the width of the silk pad, in units; the row of hooks spreads to match.' },
    strands: { default: 5, min: 2, max: 9, about: 'How many passes of silk thread are laid across the pad. Rounded to a whole number.' },
    fibres: { default: 10, min: 0, max: 28, about: 'Loose fine fibres that drift off the pad as it is spun; 0 for none.' },
    bodyLength: { default: 1, min: 0.6, max: 1.5, about: 'Length of the caterpillar\'s body as a share of the usual 2.2 units.' },
    bodyWidth: { default: 1, min: 0.6, max: 1.5, about: 'Thickness of the body as a share of the usual 0.6 units.' },
    curl: { default: 1, min: 0.35, max: 1.25, about: 'How far the body bends into its hanging J: 0.35 a gentle hook, 1.25 nearly back on itself.' },
    sway: { default: 1, min: 0, max: 2, about: 'How much the body swings while it spins and hangs; 0 holds it still.' },
  },
  variants: {
    monarch: {
      about: 'A banded orange and gold caterpillar, as a monarch grub that hangs from a milkweed leaf.',
      colors: ['#ffb02e', '#ff7a1a', '#fff3b0', '#fff7d6'], params: { bodyWidth: 1.2, hookCount: 7 },
    },
    hatchling: {
      about: 'A tiny, quick caterpillar with a small pad and a few barbs, for many at once or a small game scale.',
      params: { bodyLength: 0.65, bodyWidth: 0.7, padWidth: 0.6, hookCount: 3, hookSize: 0.8, strands: 3, fibres: 4 }, speed: 1.3,
    },
    heavy: {
      about: 'A big grub hanging from a broad pad on many hooks, slow and deliberate, with little swing.',
      params: { bodyLength: 1.3, bodyWidth: 1.4, padWidth: 1.4, hookCount: 10, curl: 0.8, sway: 0.4, strands: 8 }, speed: 0.8,
    },
    nightmoth: {
      about: 'A violet moth caterpillar that swings widely and curls tight into its J, for a moody scene.',
      colors: ['#a78bfa', '#6d28d9', '#f0abfc', '#ede9fe'], params: { sway: 2, curl: 1.2, fibres: 22 },
    },
    spinning: {
      about: 'Only the silk: the pad and its thread and fibres being woven, with no body or hooks.',
      params: { strands: 9, fibres: 26 }, parts: { body: { off: true }, markings: { off: true }, hooks: { off: true }, flecks: { off: true } },
    },
    cocoon: {
      about: 'A pale silk mat wrapped in slow many-passed layers, with no body, closing over like a cocoon in stages.',
      colors: ['#c9b787', '#8c7850', '#f4e7c4', '#d6c69e'],
      params: { padWidth: 1.5, strands: 9, fibres: 12 }, speed: 0.6,
      parts: { body: { off: true }, markings: { off: true }, hooks: { off: true }, flecks: { off: true }, silk: { delay: 0.25 }, fibres: { delay: 0.4 } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const W = fx.p.padWidth;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const soft = fx.look.edge > 0.2;
    const hooks = Math.round(fx.p.hookCount);
    const passes = Math.round(fx.p.strands);
    // The oval of the pad, and the row of hooks that crosses its lower half.
    const padH = 0.1 + 0.1 * W;
    const hookY = PAD_Y - 0.12;
    // Where the body's tail meets the base of the hooks.
    const tailY = hookY - 0.25 * W;
    const length = 2.2 * fx.p.bodyLength;
    const bodyW = 0.6 * fx.p.bodyWidth;
    const turnMax = 2.7 * fx.p.curl;
    const sway = fx.p.sway;
    const settle = (u: number): number => smooth((u - J_START) / (J_END - J_START));

    // The body is drawn tail first from the pad: it hangs straight, then its lower part bends toward the side and up
    // into a J. Its length is stepped along the curve so the bend can sit mostly at the head end.
    const bodyPath = (s: number, u: number): Vec2 => {
      const st = settle(u);
      const L = length * (1 + 0.06 * st + 0.1 * Math.sin(Math.PI * st));
      const turn = turnMax * st;
      const swing = sway * 0.2 * (1 - 0.85 * st);
      const steps = 14;
      let x = 0;
      let y = tailY;
      for (let i = 0; i < steps; i += 1) {
        const t = ((i + 0.5) / steps) * s;
        const th = -Math.PI / 2 + turn * t ** 2.2 + swing * t * Math.sin(TAU * 1.5 * u - 3 * t);
        x += (L * s / steps) * Math.cos(th);
        y += (L * s / steps) * Math.sin(th);
      }
      return [x, y];
    };
    // Rounded head end, pinched tail, and a scalloped outline of segments.
    const bodyTaper = (s: number): number => {
      const tail = 0.4 + 0.6 * smooth(s / 0.1);
      const head = s > 0.86 ? Math.sqrt(Math.max(0, 1 - ((s - 0.86) / 0.14) ** 2)) : 1;
      return tail * head * (0.9 + 0.1 * Math.cos(TAU * SEGMENTS * s));
    };
    const beadTaper = (s: number): number => {
      if (s < 0.1 || s > 0.9) return 0;
      return Math.max(0, Math.cos(TAU * SEGMENTS * s)) ** 1.5 * bodyTaper(s);
    };
    // The body grows in at the start, narrows a little as it stretches, and goes by shrinking in the last moments.
    const bodyOpen = (u: number): number => (u < 0.1 ? ease.outCubic(u / 0.1) : 1);
    const bodyClose = (u: number): number => (u < 0.8 ? 1 : 1 - ease.in(Math.min(1, (u - 0.8) / 0.15)));
    const bodyWidth = (k: number) => (u: number): number => k * bodyW * bodyOpen(u) * (1 - 0.12 * settle(u)) * bodyClose(u);
    const bodyAlpha = keys([0, 1], [0.8, 1], [0.95, 0], [1, 0]);

    // Pad and hooks leave by shrinking in the last moments, so no flat theme keeps a scrap of them.
    const leave = (u: number): number => (u < 0.9 ? 1 : 1 - ease.in((u - 0.9) / 0.1));

    // ---- the silk pad: it is spun over the first second and holds

    fx.shape(silkPad, {
      name: 'pad', at: 0.15, dur: DURATION - 0.15, pos: [0, PAD_Y], size: [(u) => ROOM * W * leave(u), (u) => ROOM * padH * leave(u)], color: 'core', color2: 'accent',
      glow: 0.5, alpha: keys([0, 0], [0.05, 1], [0.84, 1], [1, 0]),
      p: { grow: (u) => ease.outCubic(clamp01(u / 0.34)), weave: 6, rim: 0.14 },
    });

    // The thread the caterpillar lays across the pad, back and forth: its head sweeps over, then the tail catches up.
    fx.ribbon({
      name: 'silk', at: 0.1, dur: 1.2, segments: 72,
      path: (s) => [0.9 * W * Math.sin(s * Math.PI * passes), PAD_Y + 0.55 * padH * Math.cos(s * Math.PI * passes * 0.65 + 0.5)],
      head: ramp(0, 1, ease.outCubic), tail: keys([0, 0], [0.5, 0], [1, 1]),
      width: 0.07 * Math.sqrt(chunk), taper: () => 1, color: 'core', alpha: keys([0, 1], [0.9, 1], [1, 0]), glow: 0.7,
    });

    // Loose fine fibres drifting off the pad as it is woven.
    const pixelSized = pix ? keys([0, 0.4], [0.2, 1], [0.7, 1], [1, 0]) : keys([0, 0.5], [0.2, 1], [1, 0.3]);
    fx.sprites({
      name: 'fibres', sprite: 'spark', at: 0.1, count: fx.p.fibres * n, emit: 0.8, life: [0.6, 1.1],
      from: { shape: 'line', from: [-0.9 * W, PAD_Y - 0.1], to: [0.9 * W, PAD_Y - 0.1] }, dir: -Math.PI / 2, spread: 2.4, speed: [0.1, 0.6], gravity: 0.35, drag: 1.2,
      size: [0.03, 0.06], aspect: [3, 6], sizeOver: pixelSized, alphaOver: pix ? undefined : fade(0.1, 0.5), color: 'core', glow: 0.6,
    });

    // ---- the caterpillar: tail on the pad, hanging, then bending into its J

    fx.ribbon({
      name: 'body', segments: 56, path: bodyPath, head: 1, tail: 0, width: bodyWidth(1), taper: bodyTaper,
      color: ['secondary', 'primary'], alpha: bodyAlpha, glow: 0.15,
    });
    fx.ribbon({
      name: 'markings', segments: 96, path: bodyPath, head: 1, tail: 0, width: bodyWidth(0.5), taper: beadTaper,
      color: 'accent', alpha: bodyAlpha, glow: 0.5,
    });

    // ---- the hooks: a row of tiny barbs rises into the pad and their tips curl over

    const hookWidth = 0.09 * Math.sqrt(chunk);
    fx.shape(silkHooks, {
      name: 'hooks', at: HOOK_AT, dur: DURATION - HOOK_AT, pos: [0, hookY], size: [(u) => W * leave(u), (u) => 0.5 * W * leave(u)], color: 'secondary', color2: 'primary', glow: 0.4,
      alpha: keys([0, 0], [0.04, 1], [0.84, 1], [1, 0]),
      p: {
        count: hooks, span: 0.85, base: -0.25, len: (u) => 0.3 - 0.03 * smooth((u - HOOK_SPAN) / 0.12), hook: 0.2 * fx.p.hookSize,
        curl: (u) => ease.inOut(clamp01((u - 0.04) / HOOK_SPAN)), width: hookWidth, asp: 0.5,
      },
    });

    // ---- the set: a ring and a few flecks as the hooks close

    const lockAt = HOOK_AT + (HOOK_SPAN + 0.04) * (DURATION - HOOK_AT) * 0.95;
    if (flat) {
      fx.shape(solidRing, {
        name: 'flecks', at: lockAt, dur: 0.4, pos: [0, hookY], size: 1.1 * W, color: 'core', color2: 'accent',
        p: { radius: ramp(0.3, 0.9, ease.outCubic), width: ramp(0.06 * chunk, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'flecks', at: lockAt, dur: 0.4, pos: [0, hookY], size: 1.1 * W * ROOM, color: 'core', color2: 'accent', glow: 0.8,
        alpha: keys([0, 0], [0.12, 0.7], [1, 0]),
        p: { radius: ramp(0.3 / ROOM, 0.9 / ROOM, ease.outCubic), width: ramp(0.07 / ROOM, 0.02 / ROOM, ease.out) },
      });
    }
    fx.sprites({
      name: 'flecks', sprite: 'spark', at: lockAt, count: 2 * hooks * n, emit: 0.05, life: [0.3, 0.6],
      from: { shape: 'line', from: [-0.8 * W, hookY - 0.2], to: [0.8 * W, hookY - 0.2] }, dir: Math.PI / 2, spread: 1.8, speed: [1.5, 3.5], gravity: 3, drag: 2.5,
      size: [0.04, 0.08], aspect: [2, 4], sizeOver: fall(0.2), color: ['core', 'accent', 'primary'], glow: 1,
    });
    if (soft) {
      fx.light({ name: 'flecks', at: lockAt, dur: 0.5, pos: [0, hookY], color: 'primary', intensity: keys([0, 0], [0.15, 1], [1, 0]), radius: 2.5 });
    }

    fx.feel({ at: lockAt, shake: 0.04 });
    fx.sound('sweep', { at: 0.12, volume: 0.5 });
    fx.sound('pop', { at: lockAt, volume: 0.7 });
    fx.sound('sparkle', { at: 1.5, volume: 0.4 });
  },
});
