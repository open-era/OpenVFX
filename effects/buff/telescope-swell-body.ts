import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import {
  telescopeSegment,
  telescopeSheen,
} from '../../shapes/buff-telescope-swell-body.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'ringCount'
  | 'extendLength'
  | 'easeCurve'
  | 'tubeWidth'
  | 'lockFlash'
  | 'sheenGlow'
  | 'steam'
  | 'sparks';

const DURATION = 1.56;
// Perspective foreshortening for horizontal joint lock rings.
const TILT = 0.42;
// Quad padding so horizontal lock rings and glows never clip at quad borders.
const ROOM = 1.32;

/**
 * Easing curve for each sliding brass ring, controlled by `easeCurve` (0.2..2.0):
 * - 0.2: brisk linear-mechanical hydraulic push
 * - 1.0: smooth cushioned ease.outCubic glide
 * - 2.0: lively comic elastic/outBack overshoot & spring lock
 */
function slideEase(t: number, curveParam: number, calm: boolean): number {
  const c = Math.max(0, Math.min(1, t));
  if (calm) return ease.smooth(c);
  if (curveParam <= 1) {
    const w = Math.max(0, (curveParam - 0.2) / 0.8);
    return c * (1 - w) + ease.outCubic(c) * w;
  }
  const w = Math.min(1, curveParam - 1);
  return ease.outCubic(c) * (1 - w) + ease.outBack(c) * w;
}

/** Shared builder for full and reduced-motion versions (`calm` softens overshoot, steam drift and camera shake). */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(2, Math.round(fx.p.ringCount));
  const H = fx.p.extendLength;
  const curveParam = fx.p.easeCurve;
  const W = fx.p.tubeWidth;
  const lockFlash = fx.p.lockFlash;
  const sheenGlow = fx.p.sheenGlow;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const solidFlag = flat ? 1 : 0;
  const driftFlag = calm ? 0 : 1;

  // Base segment height and vertical stride so adjacent rings always overlap snugly at every ringCount (2..5).
  const segH = H / ((count - 1) * 0.86 + 1.04);
  const strideY = segH * 0.86;
  const cascadeSpan = 0.44;
  const stepDelay = count > 1 ? cascadeSpan / (count - 1) : 0;
  const slideDur = 0.26;
  const totalDur = 1.32;

  // Closing retraction & shrink: between 1.06 s and 1.32 s, the tubes smoothly retract slightly downward and shrink shut.
  const closeProg = (worldT: number): number =>
    worldT < 1.06 ? 0 : Math.min(1, (worldT - 1.06) / (totalDur - 1.06));
  const closeScale = (worldT: number): number => {
    const p = closeProg(worldT);
    if (p <= 0) return 1;
    const s = 1 - ease.inCubic(p);
    return flat && s < 0.28 ? 0 : s;
  };

  // ---- 1. Rising growth-buff aura beam & upward chevrons synchronized behind the extending tower
  if (sheenGlow > 0) {
    const sheenAt = 0.16;
    const sheenDur = 0.98;
    fx.shape(telescopeSheen, {
      name: 'sheen',
      at: sheenAt,
      dur: sheenDur,
      pos: (u) => [0, H * (0.34 + 0.24 * ease.outCubic(Math.min(1, u / 0.5)))],
      size: [
        W * 0.92,
        (u) => H * (0.36 + 0.34 * ease.outCubic(Math.min(1, u / 0.5))),
      ],
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: soft ? 0.85 : 0,
      alpha: flat ? 1 : keys([0, 0], [0.16, 0.85], [0.74, 0.78], [1, 0]),
      p: {
        strength: (u) => sheenGlow * keys([0, 0], [0.16, 1], [0.72, 0.88], [0.94, 0], [1, 0])(u),
        scroll: ramp(0, 1, ease.out),
        drift: driftFlag,
        solid: solidFlag,
      },
    });
  }

  // ---- 2. Nested cylindrical brass telescopic rings sliding upward one out of the next
  for (let i = 0; i < count; i += 1) {
    const frac = count > 1 ? i / (count - 1) : 0;
    const widthScale = 1 - 0.38 * frac; // base 1.0 -> top 0.62
    const segW = W * widthScale;
    const startY = i === 0 ? segH * 0.35 : (i - 1) * strideY + segH * 0.32;
    const endY = i * strideY + segH * 0.35;
    const at = i * stepDelay;
    const dur = Math.max(0.45, totalDur - at);
    const lockU = Math.min(0.65, slideDur / dur);

    const quadX = segW * 0.82;
    const quadY = segH * 0.72;

    fx.shape(telescopeSegment, {
      name: 'tubes',
      at,
      dur,
      pos: (u) => {
        const worldT = at + u * dur;
        const ext = i === 0 ? 1 : slideEase(Math.min(1, u / lockU), curveParam, calm);
        const baseY = segH * 0.35;
        const targetY = startY + (endY - startY) * ext;
        const y = baseY + (targetY - baseY) * (1 - 0.78 * ease.in(closeProg(worldT)));
        return [0, y];
      },
      size: [
        (u) => {
          const openS = i === 0 ? 0.32 + 0.68 * ease.outBack(Math.min(1, u / 0.14)) : Math.min(1, 0.65 + 0.35 * (u / Math.max(0.08, lockU * 0.4)));
          return quadX * openS * closeScale(at + u * dur);
        },
        (u) => {
          const openS = i === 0 ? 0.32 + 0.68 * ease.outBack(Math.min(1, u / 0.14)) : Math.min(1, 0.35 + 0.65 * (u / Math.max(0.08, lockU * 0.45)));
          return quadY * openS * closeScale(at + u * dur);
        },
      ],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: soft ? 0.38 : 0,
      alpha: flat ? 1 : keys([0, 0], [0.06, 1], [0.82, 1], [1, 0]),
      p: {
        halfW: 0.74,
        halfH: 0.72,
        gleam: (u) => (calm ? 0.42 : ease.inOut(Math.min(1, u * 1.1))),
        locked: (u) => {
          if (i === 0) return keys([0, 0], [0.1, 0.8], [0.28, 0])(u);
          return keys([Math.max(0, lockU - 0.06), 0], [lockU, 1], [Math.min(1, lockU + 0.22), 0])(u);
        },
        solid: solidFlag,
      },
    });

    // ---- 3. Horizontal joint lock-flash ring snapping outward when each segment locks at full height!
    if (lockFlash > 0) {
      const lockAt = i === 0 ? 0.08 : at + slideDur * 0.88;
      const jointY = i === 0 ? segH * 0.55 : endY - segH * 0.18;
      const ringW = segW * (0.78 + 0.24 * lockFlash);
      const ringDur = 0.34;
      if (flat) {
        fx.shape(solidRing, {
          name: 'lockRings',
          at: lockAt,
          dur: ringDur,
          pos: [0, jointY],
          size: [ringW, ringW * TILT],
          color: 'accent',
          color2: 'core',
          color3: 'primary',
          glow: 0,
          p: {
            radius: ramp(0.45, 0.94, ease.outCubic),
            width: ramp(0.13 * Math.min(1.5, 0.65 + 0.35 * lockFlash) * Math.min(1.35, chunk * 0.82), 0),
          },
        });
      } else {
        fx.shape(ring, {
          name: 'lockRings',
          at: lockAt,
          dur: ringDur,
          pos: [0, jointY],
          size: [ringW * ROOM, ringW * TILT * ROOM],
          color: 'accent',
          color2: 'core',
          color3: 'primary',
          glow: 0.92,
          alpha: fall(0.18, ease.out),
          p: {
            radius: ramp(0.45 / ROOM, 0.92 / ROOM, ease.outCubic),
            width: ramp((0.12 * Math.min(1.5, 0.65 + 0.35 * lockFlash)) / ROOM, 0.022 / ROOM, ease.out),
            bloom: 0.85,
          },
        });
      }
    }
  }

  // ---- 4. Pressurized hiss-steam puffs venting sideways from the sliding brass ring seams
  // Buoyant negative gravity so steam lifts naturally and responds cleanly to gravity: 0 and wind.
  if (fx.p.steam > 0) {
    const steamCount = Math.max(1, Math.round(fx.p.steam * fx.intensity));
    const steamSizeOver = pix
      ? keys([0, 0.35], [0.22, 1], [0.74, 0.65], [1, 0])
      : keys([0, 0.35], [0.22, 1], [0.84, 0.82], [1, 0.2]);
    fx.sprites({
      name: 'steam',
      sprite: 'puff',
      at: 0.08,
      emit: Math.min(0.65, cascadeSpan + 0.2),
      count: steamCount,
      life: [0.38, 0.66],
      from: { shape: 'box', w: W * 0.92, h: H * 0.72, at: [0, H * 0.45] },
      speed: [0.85 * W, 1.85 * W],
      drag: 2.5,
      gravity: -2.1,
      size: [0.12, 0.23],
      sizeOver: steamSizeOver,
      alpha: soft ? 0.62 : 0.92,
      alphaOver: pix ? undefined : fade(0.12, 0.44),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.45 : 0,
    });
  }

  // ---- 5. Metallic latch sparks & brass filings flicking off the locking joints
  // Positive downward gravity so filings arc and fall naturally (forces-kept).
  if (fx.p.sparks > 0) {
    const sparkCount = Math.max(1, Math.round(fx.p.sparks * fx.intensity));
    const sparkSizeOver = pix
      ? keys([0, 0.45], [0.18, 1], [0.74, 0.65], [1, 0])
      : keys([0, 0.4], [0.18, 1], [0.78, 0.65], [1, 0.15]);
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: 0.14,
      emit: Math.min(0.62, cascadeSpan + 0.18),
      count: sparkCount,
      life: [0.26, 0.52],
      from: { shape: 'box', w: W * 0.88, h: H * 0.75, at: [0, H * 0.5] },
      speed: [1.4 * W, 3.1 * W],
      drag: 3,
      gravity: 3.6,
      size: [0.05, 0.085],
      aspect: [2.2, 4],
      sizeOver: sparkSizeOver,
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 6. Warm brass buff light, final lock-in feel and timed pneumatic/ratchet sounds
  const finalLockAt = Math.min(0.95, (count - 1) * stepDelay + slideDur * 0.88);
  fx.light({
    name: 'light',
    at: 0,
    dur: 1.38,
    pos: [0, H * 0.52],
    color: 'primary',
    intensity: keys([0, 0], [0.2, 0.9 * k], [0.55, 1.2 * k], [1, 0]),
    radius: H * 1.8 + 1.2,
  });

  if (!calm) {
    fx.feel({ at: finalLockAt, shake: 0.055, zoom: 0.022 });
  }

  fx.sound('whoosh', { at: 0.06, volume: 0.44, pitch: 1.32 });
  fx.sound('rise', { at: 0.12, volume: 0.54, pitch: 0.98 });
  fx.sound('coin', { at: finalLockAt, volume: 0.58, pitch: 1.34 });
}

export default defineEffect({
  id: 'buff.telescope-swell-body',
  title: 'Telescope Swell Body',
  category: 'buff',
  kind: 'rings',
  objects: ['tubes'],
  source: 'telescope-swell-body/telescope-swell-torso-extension',
  use: 'Nested cylindrical brass rings telescope smoothly upward one out of the next with pneumatic steam hisses and lock-in flashes. Play it at a character feet or torso for comic growth, stretch or stature buffs.',
  find: {
    en: [
      'telescope swell',
      'growth buff',
      'brass rings',
      'body stretch',
      'nested tubes',
      'enlarge',
      'dwarf stretch',
      'steampunk buff',
    ],
    zh: ['伸缩膨胀', '黄铜套环', '变高增益', '身体拉伸', '望远镜套筒', '放大特效'],
  },
  events: ['levelup', 'pickup.powerup'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.85],
  extent: 2,
  // At extendLength 2.35, tubeWidth 1.55 and lockFlash 1.8, the extended tower, lock rings and steam stay inside 3.5.
  extentMax: 3.5,
  elemental: true,
  params: {
    ringCount: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of nested brass telescopic rings sliding upward out of one another; rounded to a whole number.',
    },
    extendLength: {
      default: 1.55,
      min: 0.85,
      max: 2.35,
      about: 'Total vertical extension height of the telescoping brass tower in units.',
    },
    easeCurve: {
      default: 1,
      min: 0.2,
      max: 2,
      about: 'Slide feel of each ring: 0.2 crisp mechanical push, 1 smooth pneumatic ease, 2 bouncy overshoot lock.',
    },
    tubeWidth: {
      default: 1.05,
      min: 0.65,
      max: 1.55,
      about: 'Base diameter of the widest lower brass telescopic ring in units.',
    },
    lockFlash: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Brightness and reach of the horizontal lock rings snapping out at each joint; 0 for none.',
    },
    sheenGlow: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Strength of the rising growth-buff aura and upward chevrons sweeping up the tower; 0 for none.',
    },
    steam: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Pressurized hiss-steam puffs venting from the sliding brass ring seams; 0 for none.',
    },
    sparks: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Metallic latch sparks and brass filings flicking off the locking joints; 0 for none.',
    },
  },
  variants: {
    brassGiant: {
      about: 'A towering five-ring steampunk colossus: burnished gold and copper segments shooting tall with lively bounce, heavy steam and bright sparks.',
      colors: ['#ffc845', '#8c4414', '#4ce8ff', '#fff8db'],
      params: { ringCount: 5, extendLength: 2.2, easeCurve: 1.85, tubeWidth: 1.35, lockFlash: 1.6, steam: 24, sparks: 24 },
    },
    clockworkSnap: {
      about: 'A crisp precision mechanical lift: cool steel-and-teal rings sliding swiftly with zero overshoot, bright lock flashes and no steam.',
      colors: ['#6be0ff', '#2c4666', '#ff6eb8', '#ffffff'],
      speed: 1.3,
      params: { ringCount: 4, easeCurve: 0.25, lockFlash: 1.5, steam: 0, sparks: 18 },
    },
    potionSwell: {
      about: 'A magical emerald growth buff: lush green-and-lime rings swelling softly in slow motion with radiant upward chevrons and no latch sparks.',
      colors: ['#5cf28c', '#1c5e3a', '#ffe047', '#f0fff4'],
      speed: 0.8,
      params: { ringCount: 3, extendLength: 1.8, sheenGlow: 1.7, lockFlash: 0.7, sparks: 0, steam: 18 },
    },
    pocketSpyglass: {
      about: 'A compact two-ring stretch: slender narrow brass tubes extending neatly with quick pace and minimal particles.',
      speed: 1.2,
      params: { ringCount: 2, extendLength: 1, tubeWidth: 0.72, steam: 4, sparks: 4, sheenGlow: 0.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
