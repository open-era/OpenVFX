import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { flipMarker, flipPlacard } from '../../shapes/handwritten-sign-flip.ts';

type Params = 'signSize' | 'letterHeight' | 'handJitter' | 'turnTime' | 'underline' | 'arcReach' | 'flecks' | 'lean';

// Card face centre inside the shape quad, and the quad half-size before the sign scale.
const BOARD_Y = 0.16;
const QUAD_W = 1.7;
const QUAD_H = 1.35;
// Flip schedule for the normal play.
const FLIP_AT = 0.95;
const EXIT_AT = 2.22;
const EXIT_LEN = 0.5;
// When the calm (reduced-motion) play swaps one message for the other.
const CALM_SWAP = 1.16;

interface Glyph {
  ch: string;
  x: number;
  y: number;
  rot: number;
  scale: number;
}

interface Layout {
  glyphs: Glyph[];
  cap: number;
  spanUV: number;
  dropUV: number;
}

/** Approximate advance of one character in cap-height units, so mixed messages fit the card. */
function advanceOf(c: string): number {
  if (/\s/.test(c)) return 0.42;
  if (/[ilI1!.,:;'|]/.test(c)) return 0.52;
  if (/[MW@%#&]/.test(c) || /[^ -~]/.test(c)) return 1.2;
  if (/[a-z]/.test(c)) return 0.82;
  return 0.89;
}

/** Place a message across the card face with uneven hand-lettered spacing, tilt and baseline. */
function layOut(text: string, signScale: number, height: number, jitter: number, rand: { next(): number }): Layout {
  const chars = Array.from(text);
  const advances = chars.map((c) => advanceOf(c) * (1 + (rand.next() - 0.5) * 0.1 * jitter));
  const units = advances.reduce((sum, a) => sum + a, 0) || 1;
  const maxWidth = 2.36 * signScale;
  const cap = Math.min(height * 0.64 * signScale, maxWidth / units);
  const total = cap * units;
  let cursor = -total / 2;
  const glyphs = chars.map((ch, i) => {
    const adv = advances[i]!;
    const x = cursor + adv * cap * 0.5;
    cursor += adv * cap;
    const rot = (rand.next() - 0.5) * 0.28 * jitter;
    const bounce = Math.sin(i * 1.7 + 0.6) * 0.06 * cap * jitter;
    const y = (rand.next() - 0.5) * 0.24 * cap * jitter + bounce - 0.015 * cap * jitter;
    const scale = 1 + (rand.next() - 0.5) * 0.16 * jitter;
    return { ch, x, y, rot, scale };
  });
  const spanUV = Math.min(0.66, Math.max(0.24, (total * 0.5 + cap * 0.22) / (QUAD_W * signScale)));
  const dropUV = BOARD_Y - (cap * 0.64) / (QUAD_H * signScale);
  return { glyphs, cap, spanUV, dropUV };
}

function make(calm: boolean) {
  return function build(fx: Fx<Params>): void {
    const { signSize, letterHeight, handJitter, turnTime, underline, arcReach, flecks, lean } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const S = signSize * k;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const light = fx.look.backdrop === 'light';
    const ink: Role = light ? 'accent' : 'core';
    const phase = fx.rand.next() * Math.PI * 2;
    const seedX = (fx.rand.next() - 0.5) * 0.12 * S;
    const seedLean = (fx.rand.next() - 0.5) * 0.05;

    const raw = fx.label.trim();
    const bar = raw.indexOf('|');
    const frontText = (bar >= 0 ? raw.slice(0, bar) : raw).trim() || 'OPEN';
    const backText = (bar >= 0 ? raw.slice(bar + 1) : '').trim() || 'CLOSED';
    const front = layOut(frontText, S, letterHeight, handJitter, fx.rand);
    const back = layOut(backText, S, letterHeight, handJitter, fx.rand);

    const flipEnd = calm ? CALM_SWAP : FLIP_AT + turnTime;
    const flipMid = calm ? CALM_SWAP : FLIP_AT + turnTime * 0.5;

    const exitP = (t: number) => ease.inCubic(clamp01((t - EXIT_AT) / EXIT_LEN));
    const envAt = (t: number) => ease.outCubic(clamp01(t / 0.26)) * (1 - exitP(t));
    const bob = (t: number) => (calm ? 0.018 : 0.035) * Math.sin(t * 1.8 + phase) * (1 - exitP(t)) * S;
    const rotAt = (t: number) => {
      const settle = (calm ? 0.07 : 0.26) * (1 - ease.outCubic(clamp01(t / 0.26)));
      const sway = (calm ? 0.018 : 0.038) * Math.sin(t * 2.2 + phase) * (1 - exitP(t));
      return lean + seedLean + settle + sway + exitP(t) * 0.22;
    };
    const angleAt = (t: number): number => {
      if (calm) return 0;
      const p = clamp01((t - FLIP_AT) / turnTime);
      if (p <= 0) {
        const anti = Math.sin(Math.PI * clamp01((t - (FLIP_AT - 0.16)) / 0.16));
        return -0.1 * anti;
      }
      if (p < 1) {
        const a = p * p * p * (p * (p * 6 - 15) + 10);
        return Math.PI * a;
      }
      const dt = t - flipEnd;
      return Math.PI + 0.16 * Math.exp(-dt * 9) * Math.sin(dt * 17);
    };
    const facingAt = (t: number) => Math.cos(angleAt(t));
    const widthAt = (t: number) => (calm ? 1 : Math.abs(facingAt(t)));
    const frontSideAt = (t: number) => (calm ? 1 : facingAt(t) >= 0 ? 1 : 0);
    const perspAt = (t: number) => (calm ? 0 : 0.16 * Math.sin(angleAt(t)));
    const frontVisAt = (t: number) => {
      if (calm) return 1 - ease.inCubic(clamp01((t - (CALM_SWAP - 0.14)) / 0.14));
      return Math.max(0, facingAt(t));
    };
    const backVisAt = (t: number) => {
      if (calm) return ease.outCubic(clamp01((t - CALM_SWAP) / 0.16));
      return Math.max(0, -facingAt(t));
    };
    const sheenAt = (t: number) => {
      if (calm) return 4;
      if (t >= FLIP_AT - 0.04 && t <= flipEnd + 0.08) {
        return -2.2 + 4.4 * clamp01((t - (FLIP_AT - 0.04)) / (turnTime + 0.12));
      }
      return 4;
    };
    const frontRunAt = (t: number) => {
      if (calm) return ease.outCubic(clamp01((t - 0.12) / 0.42));
      return t >= flipMid ? 0 : ease.outCubic(clamp01((t - 0.12) / 0.42));
    };
    const frontPopAt = (t: number) => {
      if (calm) return ease.outBack(clamp01((t - 0.24) / 0.3));
      return t >= flipMid ? 0 : ease.outBack(clamp01((t - 0.24) / 0.3));
    };
    const backRunAt = (t: number) => (t < flipMid ? 0 : ease.outCubic(clamp01((t - (flipEnd + 0.05)) / 0.42)));
    const backPopAt = (t: number) => (t < flipMid ? 0 : ease.outBack(clamp01((t - (flipEnd + 0.06)) / 0.3)));
    const frontAlphaAt = (t: number) => (calm ? 1 - ease.inCubic(clamp01((t - (CALM_SWAP - 0.16)) / 0.16)) : 1);
    const backAlphaAt = (t: number) => (calm ? ease.outCubic(clamp01((t - (CALM_SWAP - 0.02)) / 0.16)) : 1);

    const posAt = (u: number): [number, number] => {
      const t = u * fx.duration;
      return [seedX, bob(t)];
    };
    const sizeW = (u: number): number => {
      const t = u * fx.duration;
      return QUAD_W * S * envAt(t) * widthAt(t);
    };
    const sizeH = (u: number): number => QUAD_H * S * envAt(u * fx.duration);
    const rotCurve = (u: number) => rotAt(u * fx.duration);

    // ---- 1. The hand-cut cardboard placard on its grip stick ----
    fx.shape(flipPlacard, {
      name: 'placard',
      pos: posAt,
      size: [sizeW, sizeH],
      rot: rotCurve,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: soft ? 0.4 : 0,
      p: {
        persp: (u) => perspAt(u * fx.duration),
        front: (u) => frontSideAt(u * fx.duration),
        sheen: (u) => sheenAt(u * fx.duration),
      },
    });

    // ---- 2. Hand-drawn marker underline and sparkle on each face ----
    fx.shape(flipMarker, {
      name: 'doodles',
      pos: posAt,
      size: [sizeW, sizeH],
      rot: rotCurve,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      alpha: (u) => frontAlphaAt(u * fx.duration),
      glow: soft ? 0.55 : 0,
      p: {
        persp: (u) => perspAt(u * fx.duration),
        front: 1,
        run: (u) => frontRunAt(u * fx.duration),
        pop: (u) => frontPopAt(u * fx.duration),
        span: front.spanUV,
        drop: front.dropUV,
        weight: underline,
      },
    });
    fx.shape(flipMarker, {
      name: 'doodles',
      pos: posAt,
      size: [sizeW, sizeH],
      rot: rotCurve,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      alpha: (u) => backAlphaAt(u * fx.duration),
      glow: soft ? 0.55 : 0,
      p: {
        persp: (u) => perspAt(u * fx.duration),
        front: calm ? 1 : 0,
        run: (u) => backRunAt(u * fx.duration),
        pop: (u) => backPopAt(u * fx.duration),
        span: back.spanUV,
        drop: back.dropUV,
        weight: underline,
      },
    });

    // ---- 3. The handwritten message on each face, one letter at a time ----
    const addFace = (layout: Layout, visAt: (t: number) => number) => {
      for (const g of layout.glyphs) {
        if (g.ch.trim() !== '') {
          fx.text({
            name: 'lettering',
            text: g.ch,
            color: ink,
            pos: (u): [number, number] => {
              const t = u * fx.duration;
              const env = envAt(t);
              const vis = visAt(t);
              const rot = rotAt(t);
              const dx = g.x * vis * env;
              const dy = BOARD_Y * QUAD_H * S * env + g.y * vis * env;
              return [seedX + dx * Math.cos(rot) - dy * Math.sin(rot), bob(t) + dx * Math.sin(rot) + dy * Math.cos(rot)];
            },
            size: (u) => {
              const t = u * fx.duration;
              return layout.cap * g.scale * visAt(t) * envAt(t);
            },
            rot: (u) => rotAt(u * fx.duration) + g.rot,
            alpha: (u) => {
              const t = u * fx.duration;
              return envAt(t) > 0.01 && visAt(t) > 0.02 ? 1 : 0;
            },
          });
        }
      }
    };
    addFace(front, frontVisAt);
    addFace(back, backVisAt);

    // ---- 4. Motion arcs flanking the turning sign ----
    const arcPaint: readonly Role[] = ['secondary', 'accent', 'primary'];
    for (const side of [-1, 1] as const) {
      if (calm) {
        const arcAt = CALM_SWAP - 0.25;
        const arcDur = 0.78;
        const rx = (1.42 + 0.34 * arcReach) * S;
        const ry = (0.92 + 0.2 * arcReach) * S;
        fx.ribbon({
          name: 'motionArcs',
          at: arcAt,
          dur: arcDur,
          segments: 14,
          path: (s, u) => {
            const t = arcAt + u * arcDur;
            const phi = (s - 0.5) * 1.3;
            const cy = bob(t) + BOARD_Y * QUAD_H * S * envAt(t);
            return [seedX + side * Math.cos(phi) * rx, cy + Math.sin(phi) * ry];
          },
          head: () => 1,
          tail: () => 0,
          width: (u) => 0.12 * arcReach * S * keys([0, 0], [0.24, 1], [0.62, 1], [1, 0])(u),
          taper: (s) => Math.sin(Math.PI * s) ** 0.65,
          color: arcPaint,
          alpha: 1,
          glow: soft ? 0.75 : 0,
        });
      } else {
        const arcAt = FLIP_AT - 0.08;
        const arcDur = Math.min(1.0, turnTime + 0.38);
        const rx = (1.55 + 0.42 * arcReach) * S;
        const ry = (1.02 + 0.24 * arcReach) * S;
        fx.ribbon({
          name: 'motionArcs',
          at: arcAt,
          dur: arcDur,
          segments: 14,
          path: (s, u) => {
            const t = arcAt + u * arcDur;
            const phi = (s - 0.5) * 1.42;
            const cy = bob(t) + BOARD_Y * QUAD_H * S * envAt(t);
            return [seedX + side * Math.cos(phi) * rx, cy + Math.sin(phi) * ry];
          },
          head: (u) => ease.outCubic(clamp01(u / 0.4)),
          tail: (u) => ease.inCubic(clamp01((u - 0.32) / 0.6)),
          width: (u) => 0.13 * arcReach * S * keys([0, 0], [0.16, 1], [0.68, 0.85], [0.92, 0], [1, 0])(u),
          taper: (s) => Math.sin(Math.PI * s) ** 0.65,
          color: arcPaint,
          alpha: 1,
          glow: soft ? 0.75 : 0,
        });
      }
    }

    // ---- 5. Paper chips and ink flecks shaken loose as the sign turns ----
    const fleckAt = calm ? CALM_SWAP : FLIP_AT + turnTime * 0.35;
    const fleckEmit = calm ? 0 : turnTime * 0.55;
    fx.sprites({
      name: 'flecks',
      at: fleckAt,
      sprite: 'shard',
      count: Math.max(1, Math.round(flecks * fx.intensity)),
      emit: fleckEmit,
      life: calm ? [0.32, 0.5] : [0.3, 0.52],
      from: { shape: 'box', w: 2.1 * S, h: 0.95 * S, at: [seedX, BOARD_Y * QUAD_H * S] },
      speed: calm ? [0.55 * S, 1.25 * S] : [1.1 * S, 2.4 * S],
      gravity: calm ? 3.2 : 4.4,
      drag: 1.6,
      size: [0.045 * S, 0.09 * S],
      aspect: [0.65, 1.15],
      rot: [-0.5, 0.5],
      spin: calm ? [0, 0] : [-6, 6],
      sizeOver: keys([0, 0], [0.16, 1], [0.68, 0.8], [1, 0]),
      color: ['accent', 'primary', 'core'],
      alpha: flat ? 1 : 0.95,
      alphaOver: flat ? undefined : fade(0.04, 0.35),
      glow: soft ? 0.8 : 0,
    });

    // ---- 6. Light, feel and sound ----
    fx.sound('pop', { at: 0.02, volume: 0.42, pitch: 1.15 });
    fx.sound('whoosh', { at: calm ? CALM_SWAP - 0.06 : FLIP_AT, volume: 0.5, pitch: 1.05 });
    fx.sound('sparkle', { at: flipEnd, volume: 0.26, pitch: 1.25 });
    if (!calm) fx.feel({ at: flipEnd, shake: 0.06, zoom: 0.012 });
  };
}

export default defineEffect({
  id: 'text.handwritten-sign-flip',
  title: 'Handwritten flip sign',
  category: 'text',
  use: 'Pop a hand-lettered card up at a stall or NPC and swing it over to show the other side; pass two messages as FRONT|BACK (default OPEN|CLOSED).',
  find: {
    en: ['handwritten sign flip', 'sign flips between messages', 'two sided hand lettered sign', 'cardboard sign turns over', 'flip placard messages', 'message sign flip'],
    zh: ['手写牌翻面', '手写招牌换字', '双面手写告示牌', '翻牌换消息'],
  },
  events: ['ui.confirm', 'ui.ready', 'checkpoint'],
  needs: ['text'],
  timing: 'once',
  duration: 2.8,
  extent: 2.15,
  extentMax: 3.05,
  kind: 'glyph',
  objects: ['placard'],
  params: {
    signSize: { default: 1, min: 0.78, max: 1.26, about: 'Overall size of the hand-held sign, its stick and everything on it.' },
    letterHeight: { default: 1, min: 0.62, max: 1.05, about: 'Cap height of the handwriting before a longer message is fitted to the card.' },
    handJitter: { default: 0.8, min: 0.15, max: 1, about: 'How uneven the baseline, tilt and spacing of the hand-lettered message are.' },
    turnTime: { default: 0.46, min: 0.3, max: 0.72, about: 'Seconds the sign takes to swing over from one message to the other.' },
    underline: { default: 1, min: 0.35, max: 1.5, about: 'Weight of the marker underline and size of the doodled sparkle.' },
    arcReach: { default: 1, min: 0.45, max: 1.55, about: 'How far the two motion arcs sweep out around the sign as it turns.' },
    flecks: { default: 14, min: 4, max: 28, about: 'Paper chips and ink flecks shaken loose as the sign turns.' },
    lean: { default: -0.06, min: -0.22, max: 0.22, about: 'Sideways tilt of the held sign in radians; 0 stands it straight.' },
  },
  variants: {
    saleDay: {
      about: 'A bright red and gold shop sign with a big bouncy scrawl, a heavy underline and plenty of paper flecks.',
      colors: ['#ff4a3d', '#7a1c2b', '#ffd23f', '#fff7df'],
      params: { handJitter: 0.95, underline: 1.35, flecks: 22 },
    },
    closingTime: {
      about: 'A slow, tidy dusk-blue sign turning gently with a thin underline and only a few flecks.',
      colors: ['#93a7d6', '#28325e', '#ffbd6a', '#fff2d2'],
      speed: 0.85,
      params: { handJitter: 0.32, flecks: 6, turnTime: 0.66, letterHeight: 0.92 },
    },
    snappySwap: {
      about: 'A small snappy lime sign that whips over fast with tall lettering and wide sweeping arcs.',
      colors: ['#5cf08a', '#0c5c3e', '#f6ff6b', '#f4fff6'],
      scale: 0.9,
      speed: 1.22,
      params: { turnTime: 0.3, letterHeight: 1.02, arcReach: 1.45, handJitter: 0.8 },
    },
    inkOnly: {
      about: 'A tidy marker-only sign with neat lettering, a slim underline and no flecks at all.',
      colors: ['#d7e4ff', '#30437a', '#ffd166', '#ffffff'],
      params: { handJitter: 0.24, underline: 0.7, letterHeight: 0.94 },
      parts: { flecks: { off: true } },
    },
  },
  build: make(false),
  reduced: make(true),
});
