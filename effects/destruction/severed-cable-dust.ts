import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Params =
  | 'span'
  | 'thickness'
  | 'anchorHeight'
  | 'drop'
  | 'crumple'
  | 'crumble'
  | 'twist'
  | 'puffs'
  | 'grit'
  | 'dust'
  | 'sparks';

const DURATION = 1.9;
const T_CUT = 0.16;
const DROP_DUR = 0.34;
const STAGES = 4;

const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number): number => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

/** Shared builder for the normal and reduced-motion versions, so the two stay in step. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, thickness, anchorHeight, drop, crumple, crumble, twist, puffs, grit, dust, sparks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Seeded choices made once per play: twist phase, fold rhythm and how far in the severed ends fold.
  const spin = fx.rand.angle();
  const foldFreq = [fx.rand.range(11, 15), fx.rand.range(11, 15)] as const;
  const foldPhase = [fx.rand.angle(), fx.rand.angle()] as const;
  const freeIn = [fx.rand.range(0.1, 0.22), fx.rand.range(0.1, 0.22)] as const;
  const dropVar = [fx.rand.range(0.88, 1.12), fx.rand.range(0.88, 1.12)] as const;
  const foldScale = crumple * (calm ? 0.45 : 1);
  const drift = calm ? 0.55 : 1;

  const frontStart = T_CUT + 0.36;
  const cabDur = frontStart + crumble;

  // The cable drops and crumples after the cut, then its severed end powders away toward the anchor.
  const posAt = (side: number, s: number, t: number): Vec2 => {
    const si = side < 0 ? 0 : 1;
    const e = ease.outCubic(clamp((t - T_CUT) / DROP_DUR));
    const tautX = side * span * (1 - s);
    const tautY = anchorHeight * (1 - s) * (1 - s);
    const collX = side * span * (1 - (1 - freeIn[si]) * s * s);
    const collY = anchorHeight - drop * dropVar[si] * Math.pow(s, 0.72);
    const ck = smooth((t - T_CUT - 0.02) / 0.3);
    const fEnv = s > 0.18 ? ((s - 0.18) / 0.82) ** 1.5 : 0;
    const fPhase = foldPhase[si] + s * foldFreq[si];
    const fAmp = foldScale * ck * fEnv;
    const fdx = fAmp * (0.66 * Math.sin(fPhase) + 0.26 * Math.sin(2.1 * fPhase + 1));
    const fdy = fAmp * 0.42 * Math.cos(fPhase + 0.7);
    const hook = s > 0.68 ? ((s - 0.68) / 0.32) ** 2 : 0;
    const hx = -side * hook * foldScale * 0.5 * ck;
    const hy = hook * foldScale * 0.34 * ck;
    return [
      tautX + (collX - tautX) * e + side * fdx + hx,
      tautY + (collY - tautY) * e + fdy + hy,
    ];
  };

  const frontAt = (t: number): number => clamp((t - frontStart) / crumble);
  const headAt = (u: number): number => 1 - frontAt(u * cabDur);
  const widthAt = (u: number): number => thickness * (1 - 0.28 * frontAt(u * cabDur) ** 2);

  // ---- 1. The cable: ribbed outer sheath, two spiral strands and a bright eroded tip at the crumble front.
  for (const side of [-1, 1] as const) {
    const twistOf = (s: number, lay: number): number => spin + side * (1 - s) * twist * TAU + lay * Math.PI * 0.5;
    const normalAt = (s: number, u: number): Vec2 => {
      const t = u * cabDur;
      const a = Math.max(0, s - 0.02);
      const b = Math.min(1, s + 0.02);
      const pa = posAt(side, a, t);
      const pb = posAt(side, b, t);
      let tx = pb[0] - pa[0];
      let ty = pb[1] - pa[1];
      const len = Math.hypot(tx, ty);
      if (len < 1e-5) { tx = side; ty = 0; } else { tx /= len; ty /= len; }
      return [-ty, tx];
    };

    fx.ribbon({
      name: 'cable', dur: cabDur, segments: 30, head: headAt, tail: 0,
      path: (s, u) => posAt(side, s, u * cabDur),
      width: widthAt,
      taper: (s) => 0.86 + 0.14 * Math.cos(s * twist * TAU * 1.6 + spin + side),
      color: 'secondary', glow: 0,
    });

    for (const lay of [0, 1] as const) {
      fx.ribbon({
        name: 'cable', dur: cabDur, segments: 36, head: headAt, tail: 0,
        path: (s, u) => {
          const pos = posAt(side, s, u * cabDur);
          const n = normalAt(s, u);
          const off = widthAt(u) * 0.24 * Math.sin(twistOf(s, lay));
          return [pos[0] + n[0] * off, pos[1] + n[1] * off];
        },
        width: (u) => widthAt(u) * 0.52,
        taper: (s) => 0.62 + 0.36 * Math.cos(twistOf(s, lay)),
        color: lay === 0 ? 'primary' : 'accent', glow: 0,
      });
    }

    fx.ribbon({
      name: 'cable', dur: cabDur, segments: 8, head: headAt,
      tail: (u) => Math.max(0, headAt(u) - 0.06),
      path: (s, u) => posAt(side, s, u * cabDur),
      width: (u) => widthAt(u) * 0.58,
      taper: () => 1,
      color: 'core', glow: 0.2,
    });
  }

  // ---- 2. The electric cut: a soft flash, a burst of spikes and a short light where the cable parts.
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'cut', at: T_CUT, dur: 0.22,
      size: 1.55 * k,
      color: 'accent', color2: hot('cut'), glow: 1,
      alpha: keys([0, 0], [0.12, 0.9], [1, 0]),
      p: { radius: 0.95, power: 2.2 },
    });
  }
  fx.shape(burst, {
    name: 'cut', at: T_CUT, dur: 0.24,
    size: 1.15 * k,
    rot: spin * 0.6,
    color: 'accent', color2: hot('cut'),
    glow: 0.85,
    alpha: keys([0, 0.05], [0.16, 1], [0.55, 0.85], [1, 0]),
    p: {
      radius: keys([0, 0.32], [0.2, 0.96], [1, 0.14]),
      spikes: 9, sharp: 1.7, inner: 0.2, jitter: 0.45,
    },
  });
  fx.light({
    name: 'cut', at: T_CUT, dur: 0.3,
    color: hot('cut'),
    intensity: keys([0, 1.1 * k], [0.24, 1], [1, 0]),
    radius: 2.2 * k,
  });

  // ---- 3. Dust shed along the crumble front: soft puffs and fine falling grains, starting at the free end.
  const puffTotal = Math.max(1, Math.round(puffs * fx.intensity));
  const grainTotal = Math.max(1, Math.round(grit * fx.intensity));
  const dvs = Math.sqrt(dust);
  for (const side of [-1, 1] as const) {
    for (let j = 0; j < STAGES; j += 1) {
      const f0 = j / STAGES;
      const f1 = (j + 1) / STAGES;
      const t0 = frontStart + f0 * crumble;
      const t1 = frontStart + f1 * crumble;
      const emit = (t1 - t0) * 0.94;
      const pA = posAt(side, 1 - f0, t0);
      const pB = posAt(side, 1 - f1, t1);
      const from = { shape: 'line' as const, from: pA, to: pB };
      const room = DURATION - 0.07 - (t0 + emit);
      const cj = Math.round((j + 1) * puffTotal / STAGES) - Math.round(j * puffTotal / STAGES);
      const gj = Math.round((j + 1) * grainTotal / STAGES) - Math.round(j * grainTotal / STAGES);

      if (cj > 0) {
        const hi = Math.min(0.62, Math.max(0.2, room));
        const lo = Math.min(0.35, hi * 0.62);
        fx.sprites({
          name: 'dust', at: t0, emit, sprite: 'puff', count: cj, from,
          speed: [0.08 * dvs * drift, 0.42 * dvs * drift],
          drag: 2.4, gravity: 1.9,
          life: [lo, hi],
          size: [0.15 * dust, 0.3 * dust],
          spin: calm ? [-1, 1] : [-2.2, 2.2],
          sizeOver: (u) => (0.34 + 0.66 * ease.outCubic(clamp(u * 3))) * (1 - smooth((u - 0.33) / 0.67)),
          alphaOver: (u) => 0.9 * (1 - u * u),
          color: ['accent', 'primary', 'secondary'], glow: 0.14,
        });
      }

      if (gj > 0) {
        const hi = Math.min(0.52, Math.max(0.18, room));
        const lo = Math.min(0.3, hi * 0.6);
        fx.sprites({
          name: 'grains', at: t0, emit, sprite: 'mote', count: gj, from,
          speed: [0.12 * dvs * drift, 0.9 * dvs * drift],
          drag: 2.2, gravity: 3.4,
          life: [lo, hi],
          size: [0.045 * dvs, 0.09 * dvs],
          sizeOver: (u) => 1 - smooth((u - 0.42) / 0.58),
          alphaOver: (u) => 1 - u * u,
          wobble: calm ? { amp: 0.015, freq: 0.8 } : { amp: 0.065, freq: 1.8 },
          color: ['primary', 'accent', 'secondary'], glow: 0.1,
        });
      }
    }
  }

  // ---- 4. Sparks flung out of the severed conductors at the moment of the cut.
  const sparkN = Math.round(sparks * fx.intensity);
  if (sparkN > 0) {
    fx.sprites({
      name: 'sparks', at: T_CUT, emit: 0.025, sprite: 'spark', count: sparkN,
      from: { shape: 'disc', r: 0.06 * k, at: [0, 0] },
      speed: calm ? [1.0, 3.4] : [2.2, 6.8],
      drag: 3.0, gravity: 4.2,
      life: [0.22, 0.48],
      size: [0.038, 0.075], aspect: [2, 4.6], rot: 'velocity',
      sizeOver: (u) => 1 - smooth((u - 0.25) / 0.75),
      color: [hot('sparks'), 'accent', 'primary'], glow: 0.92,
    });
  }

  fx.signal('sever', T_CUT);
  fx.feel({ at: T_CUT, shake: 0.12 });
  fx.sound('zap', { at: T_CUT, pitch: 1.1, volume: 0.72 });
  fx.sound('hiss', { at: frontStart + 0.08, pitch: 0.85, volume: 0.42 });
}

export default defineEffect({
  id: 'destruction.severed-cable-dust',
  title: 'Severed cable crumbles to dust',
  category: 'destruction',
  use: 'Place the origin on the cut point of a cable stretched along the x axis; it parts, buckles, and powders away into dust.',
  find: {
    en: ['severed cable crumbles into dust', 'cut power cable collapses into dust', 'snapped cable buckles and crumbles', 'cable disintegrating into ash', 'broken cable turns to dust'],
    zh: ['砍断的电缆碎成灰尘', '断开的电线化为尘土', '电缆断裂崩塌成灰', '切口电缆粉碎飘散'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 3.35,
  center: [0, -0.3],
  kind: 'cord',
  objects: ['cable'],
  params: {
    span: { default: 1.7, min: 1.3, max: 2.2, about: 'Distance from the cut point to each anchored end, in units.' },
    thickness: { default: 0.3, min: 0.18, max: 0.42, about: 'Thickness of the cable jacket.' },
    anchorHeight: { default: 0.3, min: 0.1, max: 0.55, about: 'Height of the anchored ends above the cut point.' },
    drop: { default: 1.45, min: 0.85, max: 1.7, about: 'How far the severed ends drop and hang below the anchors.' },
    crumple: { default: 0.52, min: 0.16, max: 0.74, about: 'Amplitude of the buckles and folded heap at the hanging ends.' },
    crumble: { default: 0.58, min: 0.34, max: 0.8, about: 'Seconds for the cable to powder away from each cut end to its anchor.' },
    twist: { default: 5, min: 2.5, max: 8, about: 'Turns of the spiral strands and ribs along each half.' },
    puffs: { default: 16, min: 5, max: 34, about: 'Dust puffs shed per half of the cable.' },
    grit: { default: 32, min: 10, max: 64, about: 'Fine falling dust grains shed per half of the cable.' },
    dust: { default: 1, min: 0.55, max: 1.5, about: 'Size scale of the dust cloud.' },
    sparks: { default: 24, min: 0, max: 46, about: 'Sparks flung out at the cut; 0 for none.' },
  },
  variants: {
    feeder: {
      about: 'A thick feeder cable buckles slowly and collapses in a broad, heavy dust cloud.',
      colors: ['#ffb347', '#8a3b21', '#fff0b8'],
      speed: 0.85,
      params: { thickness: 0.4, crumple: 0.68, crumble: 0.74, dust: 1.32, grit: 50, puffs: 24, sparks: 14, anchorHeight: 0.45, drop: 1.6 },
    },
    snap: {
      about: 'A slim taut cable parts in a hot flicker of sparks and powders away fast.',
      colors: ['#6ff6ff', '#1f63c9', '#fff8c9'],
      speed: 1.2,
      params: { thickness: 0.2, span: 1.5, crumple: 0.24, crumble: 0.38, dust: 0.62, grit: 18, puffs: 10, sparks: 40, drop: 1.05 },
    },
    ashDrift: {
      about: 'A slow, soft collapse leaves a wide drift of ash with barely a spark.',
      colors: ['#c9b8a3', '#5e5148', '#f4e8d2'],
      speed: 0.85,
      params: { crumble: 0.76, dust: 1.4, crumple: 0.36, sparks: 0, puffs: 26, grit: 56, drop: 1.3 },
      parts: { sparks: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
