import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { errorBox, errorCross } from '../../shapes/error-mark.ts';

type Params = 'size' | 'shake' | 'swings' | 'aspect' | 'thickness' | 'corner' | 'overshoot' | 'sparks';

const DURATION = 0.55;
// The rounded outline box shakes side to side over 0.25 s (0.01 s .. 0.26 s), each swing shorter than the last.
const SHAKE_START = 0.01;
const SHAKE_LEN = 0.25;

/** Pop-in scale with configurable overshoot: rises swiftly from 0.18 past 1, then settles cleanly at 1. */
function popIn(u: number, over: number): number {
  if (u >= 1) return 1;
  const s = 1.70158 * over;
  const t = u - 1;
  const back = 1 + (s + 1) * t * t * t + s * t * t;
  return 0.18 + 0.82 * back;
}

/** Damped horizontal head-shake ("no"): `swings` side-to-side swings in 0.25 s, each swing shorter. */
function shakeOffset(age: number, dist: number, swings: number): number {
  const s = (age - SHAKE_START) / SHAKE_LEN;
  if (s <= 0 || s >= 1) return 0;
  // Envelope starts near 1 on the first swing and decays smoothly across each swing to 0.
  const env = (1 - s) * (1 - 0.22 * s);
  return dist * env * Math.sin(s * swings * Math.PI);
}

/** Both normal and reduced-motion versions share one builder; `calm` holds steady without lateral shaking. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const n = fx.intensity;
  const shakeDist = calm ? 0 : fx.p.shake;
  const swings = Math.round(fx.p.swings);
  const aspect = fx.p.aspect;
  const thick = fx.p.thickness;
  const corner = fx.p.corner;
  const over = calm ? Math.min(fx.p.overshoot, 0.35) : fx.p.overshoot;
  const sparkCount = Math.round(fx.p.sparks);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const darkBg = fx.look.backdrop !== 'light';
  const chunk = fx.look.chunk;

  // Box quad dimensions: leave generous margin around the rounded box inside [-1, 1] so halos never clip.
  const boxQuadH = S * 1.24;
  const boxQuadW = boxQuadH * Math.max(0.85, aspect);
  // Keep stroke thickness bold and readable, thick enough for crisp toon ink outlines.
  const rimThick = Math.min(0.125, 0.062 * thick * (flat ? Math.pow(chunk, 0.38) : 1));
  const boxW = 0.72;
  const boxH = 0.72;
  const boxCorner = Math.min(boxW, boxH) * corner;

  // Un-recoloured plays stay unmistakable pure error red (`bad`). Always declare `secondary` and `accent` on the
  // shape layers so `slotsOf` maps 2- and 3-colour lists cleanly onto them; `altRim`, `brackets`, `bevel` and `spine`
  // bring `secondary` and `accent` forward whenever the game recolours the effect or part.
  const reFrame = fx.recoloured('frame');
  const reCross = fx.recoloured('cross');
  const reSparks = fx.recoloured('sparks');
  const crossInner: Role = reCross ? 'accent' : soft && darkBg ? 'core' : 'accent';

  // ---- Soft warm rejection glow behind the icon (soft-light themes only; keeps light backdrops crisp).
  if (soft) {
    fx.shape(glow, {
      name: 'glow', dur: 0.46,
      pos: (u) => [shakeOffset(u * 0.46, shakeDist * 0.5, swings), 0],
      size: [(u) => boxQuadW * (1.06 + 0.1 * ease.out(Math.min(1, u / 0.25))), (u) => boxQuadH * (1.06 + 0.1 * ease.out(Math.min(1, u / 0.25)))],
      color: 'bad', color2: reFrame ? 'secondary' : 'bad', glow: 0.9,
      alpha: keys([0, 0], [0.1, darkBg ? 0.44 : 0.22], [0.55, darkBg ? 0.34 : 0.16], [1, 0]),
      p: { radius: 0.92, power: 1.9 },
    });
  }

  // ---- Rounded outline box shaking side to side three times in 0.25 s, each swing shorter.
  // Flat themes keep alpha at 1 and exit cleanly by shrinking size to 0 before 0.45 s (zero ghosts or checkerboards).
  const boxSize = (u: number): number => {
    const age = u * DURATION;
    if (age < 0.065) return popIn(age / 0.065, over * 0.55);
    if (age > (flat ? 0.35 : 0.33)) {
      const start = flat ? 0.35 : 0.33;
      const e = Math.min(1, (age - start) / (flat ? 0.08 : 0.17));
      return flat ? 1 - ease.in(e) : 1 - 0.14 * ease.in(e);
    }
    return 1;
  };
  fx.shape(errorBox, {
    name: 'frame', dur: DURATION,
    pos: (u) => [shakeOffset(u * DURATION, shakeDist, swings), 0],
    size: [(u) => boxQuadW * boxSize(u), (u) => boxQuadH * boxSize(u)],
    color: 'bad', color2: 'secondary', color3: 'accent', glow: darkBg ? 0.65 : 0.25,
    alpha: flat ? 1 : keys([0, 0.25], [0.06, 1], [0.62, 1], [0.9, 0], [1, 0]),
    p: {
      w: boxW, h: boxH, corner: boxCorner, thick: rimThick,
      fill: soft && darkBg ? 0.14 : 0, bloom: soft ? 1 : 0, brackets: reFrame ? 1 : 0, altRim: reFrame ? 1 : 0,
    },
  });

  // ---- Bold X mark at the origin popping in with a quick overshoot.
  // Anchored at the origin so the box's sideways shake around it reads immediately even in still frames.
  const crossQuad = S * 0.94;
  const crossThick = Math.min(0.24, 0.135 * thick * (flat ? Math.pow(chunk, 0.24) : 1));
  const crossSize = (u: number): number => {
    const age = u * DURATION;
    if (age < 0.10) return popIn(age / 0.10, over);
    if (age > (flat ? 0.35 : 0.33)) {
      const start = flat ? 0.35 : 0.33;
      const e = Math.min(1, (age - start) / (flat ? 0.08 : 0.17));
      return flat ? 1 - ease.in(e) : 1 - 0.18 * ease.in(e);
    }
    return 1;
  };
  fx.shape(errorCross, {
    name: 'cross', dur: DURATION, pos: [0, 0],
    size: (u) => crossQuad * crossSize(u),
    color: 'bad', color2: crossInner, color3: 'secondary', glow: darkBg ? 0.72 : 0.2,
    alpha: flat ? 1 : keys([0, 0.25], [0.06, 1], [0.62, 1], [0.9, 0], [1, 0]),
    p: { span: 0.56, thick: crossThick, bloom: soft ? 1 : 0, spine: reCross ? 0.48 : soft && darkBg ? 0.26 : 0, bevel: reCross ? 1 : 0 },
  });

  // ---- Crisp sideways rejection sparks flicking off the shaking box edges with real gravity & wind.
  if (sparkCount > 0) {
    const sScale = Math.sqrt(S / 0.75);
    const spSz = sScale / Math.pow(chunk, 0.35);
    const halfCount = Math.max(1, Math.round((sparkCount * n) / 2));
    const edgeX = S * 0.88 * Math.max(0.85, aspect);
    const sparkColor: readonly Role[] = reSparks ? ['accent', 'bad', 'secondary'] : darkBg ? ['core', 'bad', 'bad'] : ['bad', 'bad'];
    // Right-side flick on first swing, left-side flick on return swing.
    for (const side of [1, -1] as const) {
      fx.sprites({
        name: 'sparks', sprite: 'spark',
        at: side > 0 ? 0.02 : 0.1,
        count: halfCount, emit: 0.04,
        life: [0.16, 0.25],
        from: { shape: 'box', w: 0.08 * S, h: 0.88 * S, at: [side * edgeX, 0] },
        dir: side > 0 ? 0 : Math.PI,
        spread: calm ? 0.35 : 0.85,
        speed: calm ? [0.7 * sScale, 1.3 * sScale] : [1.7 * sScale, 3.2 * sScale],
        gravity: 2.8 * sScale, drag: 4.5,
        size: [0.055 * spSz, 0.085 * spSz],
        aspect: pixel ? 1 : [1.8, 2.8],
        sizeOver: keys([0, 0.35], [0.18, 1], [0.7, 0.8], [1, 0]),
        alphaOver: flat ? 1 : fade(0.05, 0.35),
        color: sparkColor, glow: darkBg ? 0.9 : 0.2,
      });
    }
  }

  // ---- Brief red rejection light at the origin for lit hosts.
  fx.light({
    name: 'light', dur: 0.46, color: 'bad', radius: 2.8 * S + 0.6,
    intensity: (u) => 1.1 * ramp(1, 0, ease.out)(u) * Math.sqrt(n),
  });

  // ---- Dull buzz sound + subtle rejection bump feel (core strips shake in reduced motion).
  fx.feel({ shake: 0.14 });
  fx.sound('zap', { volume: 0.55, pitch: 0.38 });
  fx.sound('hit', { at: 0.07, volume: 0.35, pitch: 0.44 });
}

export default defineEffect({
  id: 'ui.error',
  title: 'Error',
  category: 'ui',
  kind: 'hud',
  objects: [],
  use: 'An action is not allowed, locked or out of resources; play it at the UI control or slot the player tried to use.',
  find: {
    en: ['ui error', 'error denied flash', 'denied flash', 'error flash', 'denied', 'not allowed', 'invalid action', 'wrong', 'red x', 'buzz', 'locked', 'shake no', 'reject'],
    zh: ['错误提示', '拒绝', '操作无效', '不可用', '红叉', '禁止操作', '摇晃拒绝', '失败提示'],
  },
  events: ['ui.error'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 3.8,
  params: {
    size: { default: 0.75, min: 0.4, max: 1.4, about: 'Half-height of the error icon in units; 0.75 fits a UI slot or button.' },
    shake: { default: 0.32, min: 0.08, max: 0.6, about: 'How far the rounded outline box swings sideways on its first shake, in units.' },
    swings: { default: 3, min: 1, max: 5, about: 'Side-to-side swings the outline box makes during the 0.25 s shake; rounded to a whole number.' },
    aspect: { default: 1.25, min: 0.85, max: 2.1, about: 'Width of the rounded box relative to its height: 1 is square, 2.1 wraps a wide button.' },
    thickness: { default: 1, min: 0.55, max: 1.65, about: 'Line weight of the X mark and the rounded outline box.' },
    corner: { default: 0.24, min: 0.05, max: 0.48, about: 'Corner roundness of the outline box: 0.05 is crisp and boxy, 0.48 pill-shaped.' },
    overshoot: { default: 1, min: 0.2, max: 2, about: 'How strongly the X mark overshoots on pop-in before settling.' },
    sparks: { default: 6, min: 0, max: 16, about: 'Small rejection sparks flicked sideways off the shaking box; rounded to a whole number, 0 leaves the clean icon alone.' },
  },
  variants: {
    locked: {
      about: 'A cool steel-slate locked-slot denial: square badge with sharp corners, tight shiver and no sparks.',
      colors: ['#8fa4b8', '#48596e', '#e2eef8'],
      params: { aspect: 1, corner: 0.08, shake: 0.14, swings: 4, sparks: 0 },
    },
    warning: {
      about: 'An amber caution rejection: warm gold-orange pill frame with a heavy cross and brisk spark flick.',
      colors: ['#ffaa1d', '#d45a00', '#fff29c'],
      params: { corner: 0.45, thickness: 1.35, shake: 0.38, sparks: 10 },
    },
    button: {
      about: 'A wide rejected button frame stretched horizontally to hug a full UI button as it shakes no.',
      params: { aspect: 2, corner: 0.22, shake: 0.34, size: 0.68 },
    },
    minimal: {
      about: 'A bare X mark with no outer box, glow or sparks, for compact icon slots and minimal HUDs.',
      params: { size: 0.58, thickness: 1.25, overshoot: 1.4, sparks: 0 },
      parts: { frame: { off: true }, glow: { off: true } },
    },
    critical: {
      about: 'A hard crimson system rejection: oversized heavy cross, wide violent shake and bright sparks.',
      colors: ['#ff1e3c', '#8a0822', '#ffd0d8'],
      params: { size: 1.1, shake: 0.5, swings: 5, thickness: 1.45, sparks: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
