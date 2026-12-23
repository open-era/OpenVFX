import { clamp01, defineEffect, ease, fall, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { memoryWash } from '../../shapes/ambient-memory.ts';

type Param =
  | 'from'
  | 'direction'
  | 'speed'
  | 'hold'
  | 'desaturation'
  | 'hueShift'
  | 'vignette'
  | 'grain'
  | 'flicker'
  | 'spread'
  | 'tint'
  | 'lift'
  | 'ragged';

/** The whole effect in seconds. A slow setting is squeezed to fit. */
const DURATION = 5;
/** Seconds before the slip starts, and how long the picture takes to come back at the end. */
const LEAD = 0.15;
const RETURN = 0.9;
const DEG = Math.PI / 180;

/**
 * The colour grade wash: at defaults a point lifts a memory and the picture ages outward from it; through the shared
 * wash parameters it also drives global crossfades, edge-inward frames, horizon tides, monochrome drains, hue-shifted
 * waves, receding pull-backs (`from`), and subtle projector flicker. Shared by the full and reduced-motion versions;
 * `calm` has no moving front, no grain, no flicker and no ring: the whole screen grades gently and fades back.
 *
 * Colours. Unrecoloured, the tints are the warm gold role darkened to brown (the wash and the grain a mid brown, the
 * vignette a deep one) under a cream veil of `core`: an old print. Given colours of its own (the whole play, or one
 * part), each part takes a role instead and is drawn as given, undarkened: the wash `primary`, the vignette
 * `secondary`, the grain `accent`, and the veil and the ring of light at the point `core`.
 */
function slip(fx: Fx<Param>, calm: boolean): void {
  const D = DURATION;
  const { from, direction, speed, hold, desaturation, hueShift, flicker, spread, ragged } = fx.p;
  const slipTime = 2 / speed;
  const total = LEAD + slipTime + hold + RETURN;
  const f = Math.min(1, (D - 0.05) / total);
  const backLen = RETURN * f;

  // Timing smoothly shifts from `from = 0` (sweeps in over slipTime, holds, fades out over RETURN) to `from = 1`
  // (establishes smoothly right after t = 0, holds, then pulls back across slipTime and clears cleanly).
  const startAt = LEAD * f * (1 - from) + 0.03 * from;
  const inSweep = slipTime * f * (1 - from);
  const outSweep = slipTime * f * from;
  const fadeInLen = Math.max(0.01, 0.25 * f * from);
  const inEnd = startAt + (from > 0 ? Math.max(fadeInLen, inSweep) : inSweep);
  const holdEnd = inEnd + hold * f;
  const outEnd = holdEnd + Math.max(backLen * (1 - from), outSweep);
  const flat = fx.look.solid > 0;

  // The calm version is a gentle warming that comes and goes: a screen that changes there and back by more than a
  // tenth in brightness counts as a flash, so it stays under that.
  const gentle = calm ? 0.3 : 1;
  const rag = calm ? 0 : ragged * 0.35;
  const soft = 0.12 + 0.12 * (1 - Math.min(1, fx.look.solid));
  /** The front's reach that covers the whole screen at spread 1, with its ragged edge and the widest feather. */
  const whole = (1.05 + soft * 1.6) / (1 - rag);
  const target = spread * whole;
  const dir = calm ? 0 : direction;
  const hue = hueShift * DEG;
  const flick = calm ? 0 : flicker;

  const reach = (u: number): number => {
    if (calm) return target;
    const t = u * D;
    if (t <= startAt || t >= outEnd) return 0;
    if (t < inEnd) {
      const p = clamp01((t - startAt) / Math.max(0.01, inEnd - startAt));
      return (from + (1 - from) * ease.inOut(p)) * target;
    }
    if (t <= holdEnd) return target;
    const q = clamp01((t - holdEnd) / Math.max(0.01, outEnd - holdEnd));
    return (1 - from * ease.inOut(q)) * target;
  };

  /** 1 while the grade stands, down to 0 as the picture comes back. `from > 0` and calm also ease in smoothly. */
  const stands = (u: number): number => {
    const t = u * D;
    if (t >= outEnd) return 0;
    const inEnv = calm
      ? ease.smooth(clamp01((t - startAt) / Math.max(0.05, inEnd - startAt)))
      : from > 0
        ? ease.smooth(clamp01((t - startAt) / fadeInLen))
        : 1;
    if (t <= holdEnd) return inEnv;
    const q = clamp01((t - holdEnd) / Math.max(0.01, outEnd - holdEnd));
    const outEnv = calm || from < 1
      ? 1 - ease.smooth(q)
      : 1 - ease.smooth(clamp01((q - 0.78) / 0.22));
    return inEnv * outEnv;
  };

  const paint = (part: string, role: 'primary' | 'secondary' | 'accent') => (fx.recoloured(part) ? role : 'gold');
  const dim = (part: string, d: number): number => (fx.recoloured(part) ? 1 : d);
  // Unrecoloured, the gold tints are turned toward brown; a colour the game gave is drawn as given.
  const warm = (part: string): number => (fx.recoloured(part) ? 0 : 1);

  const shared = { soft, rag, dir, whole, desat: desaturation, hue };

  // The flat tint: the old print's brown or colour grade wash.
  fx.post(memoryWash, {
    name: 'wash', anchored: true, color: paint('wash', 'primary'), alpha: stands,
    p: {
      ...shared, reach, flick,
      fill: 0.5 * gentle * fx.p.tint * Math.min(1, fx.intensity),
      dim: dim('wash', 0.7), warm: warm('wash'),
    },
  });
  // Light over it: lifts the shadows and softens the highlights to cream.
  if (fx.p.lift > 0) {
    fx.post(memoryWash, {
      name: 'veil', anchored: true, color: 'core', alpha: stands,
      p: {
        ...shared, soft: soft * 1.6, flick: 0,
        reach: calm ? reach : (u: number) => reach(u) * 0.92,
        fill: 0.26 * gentle * fx.p.lift,
      },
    });
  }
  // Darkened corners, as on an old photograph.
  if (fx.p.vignette > 0) {
    fx.post(memoryWash, {
      name: 'vignette', anchored: true, color: paint('vignette', 'secondary'), alpha: stands,
      p: {
        ...shared, reach, flick, fill: 0,
        vig: 0.7 * gentle * fx.p.vignette,
        dim: dim('vignette', 0.3), warm: warm('vignette'),
      },
    });
  }
  // Film flecks, only in the part of the picture that has aged.
  if (!calm && fx.p.grain > 0) {
    fx.post(memoryWash, {
      name: 'grain', anchored: true, color: paint('grain', 'accent'), alpha: stands,
      p: {
        ...shared, reach, flick, fill: 0,
        grain: 0.5 * fx.p.grain,
        dim: dim('grain', 0.45), warm: warm('grain'),
      },
    });
  }
  // The moment of the lift: a ring of light opens round the point (or closes back onto it when `from` approaches 1).
  if (!calm) {
    const ringDur = (flat ? 0.6 : 0.7) * f;
    const ringAt = from > 0.5 ? Math.max(0.05, outEnd - ringDur) : startAt;
    const ringRadius = from > 0.5 ? ramp(0.9, 0.2, ease.inCubic) : ramp(0.2, 0.9, ease.outCubic);
    if (flat) {
      fx.shape(solidRing, {
        name: 'origin', at: ringAt, dur: ringDur, size: 1.5, color: 'core', color2: 'core', glow: 0,
        p: { radius: ringRadius, width: (u) => 0.12 * fx.look.chunk * (1 - ease.in(u)) },
      });
    } else {
      fx.shape(ring, {
        name: 'origin', at: ringAt, dur: ringDur, size: 1.5, color: 'core', color2: 'core', glow: 0.8, alpha: fall(0.0, ease.out),
        p: { radius: ringRadius, width: ramp(0.14, 0.03, ease.out), bloom: 0.8 },
      });
    }
  }
  fx.sound('sweep', { at: startAt, volume: 0.35, pitch: 0.8 });
}

export default defineEffect({
  id: 'ambient.memory',
  title: 'Fading memory',
  category: 'ambient',
  kind: 'wash',
  objects: [],
  use: 'The game drifts into a memory or a colour grade wash: play it on the trigger point to sweep a sepia print, crossfade, monochrome drain, hue tide or vignette across the frame, then return.',
  find: {
    en: ['memory', 'flashback', 'nostalgia', 'sepia', 'old photograph', 'faded', 'remembering', 'past', 'old print', 'colour wash', 'crossfade', 'drain grey', 'hue tide', 'vignette', 'radial wave'],
    zh: ['回忆', '闪回', '怀旧', '褪色', '老照片', '旧时光', '调色滤镜', '去色', '暗角'],
  },
  events: ['scene.change'],
  source: 'memory/sepia-slip',
  timing: 'once',
  duration: DURATION,
  extent: 4,
  params: {
    from: { default: 0, min: 0, max: 1, about: 'Direction of the wash over time: 0 sweeps from clear into the colour grade and fades back, 1 opens graded and peels back to clear.' },
    direction: { default: 1, min: 0, max: 3, about: 'Spatial pattern of the wash front: 0 global full-frame crossfade, 1 radial wave from the origin, 2 inward from screen edges, 3 rising from the bottom horizon.' },
    speed: { default: 1, min: 0.4, max: 3, about: 'How fast the wash front sweeps across the screen: 0.4 a slow creeping tide, 1 the standard pace, 3 a brisk snap.' },
    hold: { default: 0.8, min: 0.2, max: 1.8, about: 'Seconds the colour grade stays at full strength before returning.' },
    desaturation: { default: 0, min: 0, max: 1, about: 'How much colour is drained toward neutral monochrome grey: 0 keeps the full palette, 1 drains to an ash-grey wash.' },
    hueShift: { default: 0, min: -120, max: 120, about: 'Hue rotation in degrees across the wash, with a gentle rolling hue tide when non-zero: negative turns toward rose and violet, positive toward jade and cyan.' },
    vignette: { default: 1, min: 0, max: 1.5, about: 'How dark the corners of the screen go, as on an old photograph; 0 for none.' },
    grain: { default: 1, min: 0, max: 2, about: 'How many film flecks and specks dust the washed picture; 0 for none.' },
    flicker: { default: 0, min: 0, max: 1, about: 'Subtle cinema-projector exposure flutter, shutter bands and vertical scratches across the wash; 0 for none.' },
    spread: { default: 1, min: 0.35, max: 1, about: 'How far the wash travels across the screen: 1 covers the whole frame, 0.35 stays near the starting point or border.' },
    tint: { default: 1, min: 0.2, max: 1.6, about: 'How deep the colour wash is: 0.2 a faint stain, 1.6 a heavy grade.' },
    lift: { default: 1, min: 0, max: 1.6, about: 'How much cream haze lifts the shadows and softens the highlights; 0 for none.' },
    ragged: { default: 0.6, min: 0, max: 1, about: 'How uneven the edge of the wash is as it travels: 0 a clean front, 1 a slow ragged tide.' },
  },
  variants: {
    faded: {
      about: 'A pale, washed-out memory: little brown, a thick cream haze and no vignette.',
      params: { tint: 0.35, lift: 1.5, vignette: 0.2, grain: 0.4 },
    },
    cyanotype: {
      about: 'An old blueprint photograph: a deep blue wash with pale blue haze.',
      colors: ['#2b64b8', '#0b2a63', '#8fc4ff', '#e6f2ff'], params: { tint: 1.3 },
    },
    scorched: {
      about: 'A heavy, burnt memory: deep brown, dark corners, thick grain and a slow ragged edge.',
      params: { tint: 1.6, vignette: 1.5, grain: 2, ragged: 1, lift: 0.3, speed: 0.75 },
    },
    rose: {
      about: 'A rose-tinted memory: a soft pink glow over the picture and gentle, pale corners.',
      colors: ['#ff7fa8', '#8a2a4f', '#ffc4d8', '#fff0f5'], params: { tint: 0.7, lift: 1.4, grain: 0.3, vignette: 0.6 },
    },
    snap: {
      about: 'A sudden flashback: the picture ages across the screen almost at once and holds a moment.',
      params: { speed: 2.5, hold: 1.2, ragged: 0.2 }, speed: 1.2,
    },
    goldenVignette: {
      about: 'A warm golden vignette that gilds the corners of the screen and softly fades away.',
      colors: ['#f7cb52', '#f2b824', '#ffe082', '#fff5d6'],
      params: { spread: 1, speed: 2.5, hold: 1.2, tint: 0.2, lift: 0, grain: 0, vignette: 1.2, ragged: 0 },
      parts: { wash: { off: true }, origin: { off: true } },
    },
    developingSmear: {
      about: 'A ragged chemical smear and milky haze spreading across a grainy developing photo and fading clear.',
      colors: ['#8c7258', '#3b2e22', '#c4b49e', '#f2eadc'],
      params: { spread: 0.5, speed: 2.2, hold: 0.5, tint: 1.3, lift: 1.3, grain: 1.4, vignette: 0.5, ragged: 1 },
      parts: { origin: { off: true } },
    },
    crossfade: {
      about: 'A smooth full-frame emerald-teal colour crossfade with no moving edge, grain or vignette.',
      colors: ['#1db896', '#0a4d42', '#7effd4', '#e0fff7'],
      params: { direction: 0, speed: 1.4, hold: 1, tint: 1.15, lift: 0.5, vignette: 0, grain: 0, ragged: 0 },
      parts: { origin: { off: true } },
    },
    drainGrey: {
      about: 'Colour drains inward from the edges into a flickering monochrome ash-grey wash with dark corners and film flecks.',
      params: { direction: 2, speed: 1.1, hold: 1.1, desaturation: 1, tint: 1.3, lift: 0.35, vignette: 1.2, grain: 0.9, flicker: 0.5 },
      parts: { origin: { off: true } },
    },
    hueTide: {
      about: 'An iridescent chromatic tide rising from the bottom horizon with a vivid rolling hue shift.',
      colors: ['#3a8cff', '#24146b', '#ff64b4', '#ffe8ff'],
      params: { direction: 3, speed: 0.9, hold: 1.2, hueShift: 115, tint: 1.25, lift: 0.4, vignette: 0.45, grain: 0.3, ragged: 0.85 },
    },
    vignette: {
      about: 'A nocturnal cinema vignette closing in from the borders with subtle projector flicker and fine grain.',
      colors: ['#1c223b', '#080a16', '#5c6ea3', '#c8d6f5'],
      params: { direction: 2, speed: 1.5, hold: 1.2, tint: 0.25, lift: 0, vignette: 1.5, grain: 0.65, flicker: 0.7, ragged: 0.2 },
      parts: { origin: { off: true } },
    },
    radialWave: {
      about: 'A crisp luminous radial wave that opens across the frame and pulls back in a clean circular tide toward the origin.',
      colors: ['#ff4d9e', '#4f147a', '#5ce6ff', '#e8ffff'],
      params: { from: 1, direction: 1, speed: 1.1, hold: 0.75, hueShift: -95, tint: 1.1, lift: 0.85, vignette: 0.5, grain: 0.2, ragged: 0.1 },
    },
  },
  build(fx) {
    slip(fx, false);
  },
  // Reduced motion: the whole screen warms and fades back with no moving edge, no flecks, no flicker and no ring.
  reduced(fx) {
    slip(fx, true);
  },
});
