import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import {
  addingDeskPlate,
  addingKeyLevers,
  addingLeverShadow,
  addingSpringCoil,
} from '../../shapes/tech-adding-machine-dials.ts';

type Params =
  | 'keyTravel'
  | 'reboundSpeed'
  | 'shadowDepth'
  | 'keyCount'
  | 'plateWidth'
  | 'capSize'
  | 'stopSparks';

/**
 * Mechanical dip-and-rebound curve over layer time u in 0..1.
 * 0 = level at rest, >0 = dipped downward into the slot, <0 = upward spring rebound.
 */
function leverMotion(u: number, reboundSpeed: number, calm: boolean): number {
  // Level poise during entrance and initial beat.
  if (u < 0.12) return 0;
  // Crisp mechanical press downward onto the stop (0.12 -> 0.32).
  if (u < 0.32) {
    const t = (u - 0.12) / 0.2;
    return ease.inOut(t);
  }
  // Brief firm hold at the bottom mechanical stop (0.32 -> 0.42).
  if (u < 0.42) {
    const t = (u - 0.32) / 0.1;
    return 1 + 0.03 * Math.sin(t * Math.PI);
  }
  // Return lift & spring rebound (0.42 -> 0.86).
  if (u < 0.86) {
    const s = (u - 0.42) / 0.44;
    if (calm) {
      // Reduced motion: critically damped smooth lift back to level with no bounce.
      return Math.max(0, 1 - ease.outCubic(clamp01(s * Math.min(1.6, 0.75 + 0.45 * reboundSpeed))));
    }
    const w = s * reboundSpeed;
    const damp = Math.exp(-4.6 * w);
    const osc = Math.cos(10.8 * w) + (4.6 / 10.8) * Math.sin(10.8 * w);
    const settleTaper = 1 - ease.smooth(clamp01((s - 0.82) / 0.18));
    return damp * osc * settleTaper;
  }
  return 0;
}

/** Envelope scale for crisp mechanical entrance and ghost-free exit before duration ends. */
function shellScale(u: number, flat: boolean): number {
  if (u <= 0 || u >= 0.95) return 0;
  if (u < 0.08) return ease.outCubic(u / 0.08);
  if (u > 0.82) {
    const t = clamp01((u - 0.82) / 0.13);
    const s = 1 - ease.in(t);
    // In flat themes snap cleanly to 0 once small so tiny outline specks never linger.
    return flat && s < 0.15 ? 0 : s;
  }
  return 1;
}

function compose(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const keysN = Math.round(fx.p.keyCount);
  const activeIdx = fx.rand.int(keysN);

  const halfH = 1.04;
  const halfW = fx.p.plateWidth * 0.56;
  const plateWNorm = (fx.p.plateWidth * 0.49) / halfH;
  const rowSpanWorld = fx.p.plateWidth * 0.38;
  const rowSpanNorm = rowSpanWorld / halfH;

  const spacingWorld = keysN > 1 ? (2 * rowSpanWorld) / (keysN - 1) : 0.6;
  const capRWorld = Math.min(0.26, spacingWorld * 0.35) * fx.p.capSize;
  const capRNorm = capRWorld / halfH;

  const activeXWorld = keysN > 1 ? -rowSpanWorld + spacingWorld * activeIdx : 0;
  const travelNorm = fx.p.keyTravel / halfH;
  const capYBottomWorld = 0.38 * halfH - fx.p.keyTravel;

  const dur = fx.duration;
  const dipAt = (u: number): number => leverMotion(u, fx.p.reboundSpeed, calm);
  const stopPulseAt = (u: number): number => {
    if (u < 0.28 || u > 0.62) return 0;
    return bump(0.22)((u - 0.28) / 0.34);
  };
  const capFlashAt = (u: number): number => {
    if (u < 0.3 || u > 0.58) return 0;
    return clamp01((u - 0.3) / 0.28);
  };

  // Flat themes keep alpha 1 and exit cleanly by shrinking to 0 (no ghost or checker dither).
  const bodyAlpha = flat ? 1 : (u: number): number => {
    if (u >= 0.95) return 0;
    return fade(0.06, 0.16)(u / 0.95);
  };

  const sizeX = (u: number): number => halfW * shellScale(u, flat);
  const sizeY = (u: number): number => halfH * shellScale(u, flat);

  // 1. Dark beveled desk plate with slotted keyways and front tally dial strip.
  fx.shape(addingDeskPlate, {
    name: 'deskPlate',
    dur,
    pos: [0, 0],
    size: [sizeX, sizeY],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: bodyAlpha,
    glow: soft ? 0.22 : 0,
    p: {
      keys: keysN,
      active: activeIdx,
      rowSpan: rowSpanNorm,
      plateW: plateWNorm,
      dip: (u) => Math.max(0, dipAt(u)),
      pulse: stopPulseAt,
    },
  });

  // 2. Cast shadows along the desk plate that deepen and lengthen as the active lever dips.
  fx.shape(addingLeverShadow, {
    name: 'leverShadow',
    dur,
    pos: [0, 0],
    size: [sizeX, sizeY],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: bodyAlpha,
    glow: 0,
    p: {
      keys: keysN,
      active: activeIdx,
      rowSpan: rowSpanNorm,
      plateW: plateWNorm,
      capR: capRNorm,
      dip: dipAt,
      shadowDepth: fx.p.shadowDepth,
    },
  });

  // 3. Coiled return spring seated beneath the active key lever, compressing and rebounding.
  // Generous quad width keeps the coil and its neon halo well inside the quad border.
  const springW = Math.max(0.3, capRWorld * 1.45);
  const springH = 0.44;
  fx.shape(addingSpringCoil, {
    name: 'springCoil',
    dur,
    pos: (u) => {
      const s = shellScale(u, flat);
      return [activeXWorld * s, 0.02 * s];
    },
    size: [(u) => springW * shellScale(u, flat), (u) => springH * shellScale(u, flat)],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: bodyAlpha,
    glow: soft ? 0.45 : 0,
    p: {
      dip: dipAt,
      travel: travelNorm,
      tension: (u) => clamp01(Math.max(0, dipAt(u))),
    },
  });

  // 4. Row of ivory-topped mechanical key levers sitting level, dipping on press, and rebounding.
  fx.shape(addingKeyLevers, {
    name: 'keyLevers',
    dur,
    pos: [0, 0],
    size: [sizeX, sizeY],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    alpha: bodyAlpha,
    glow: soft ? 0.34 : 0,
    p: {
      keys: keysN,
      active: activeIdx,
      rowSpan: rowSpanNorm,
      capR: capRNorm,
      dip: dipAt,
      travel: travelNorm,
      flash: calm ? 0 : capFlashAt,
    },
  });

  // 5. Mechanical stop-click ring and localized lamp pulse when the lever hits bottom.
  const stopAt = 0.3 * dur;
  const ringSpan = Math.max(0.32, capRWorld * 2.15) * Math.sqrt(fx.intensity);
  if (flat) {
    fx.shape(solidRing, {
      name: 'stopGlint',
      at: stopAt,
      dur: 0.24,
      pos: [activeXWorld, capYBottomWorld],
      size: ringSpan,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.28, 0.9, ease.outCubic),
        width: ramp(0.22, 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'stopGlint',
      at: stopAt,
      dur: 0.24,
      pos: [activeXWorld, capYBottomWorld],
      size: ringSpan,
      color: 'accent',
      color2: 'core',
      alpha: fall(0.25, ease.out),
      glow: 0.85,
      p: {
        radius: ramp(0.28, 0.9, ease.outCubic),
        width: ramp(0.18, 0.03, ease.out),
      },
    });
  }
  fx.light({
    name: 'stopGlint',
    at: stopAt,
    dur: 0.26,
    pos: [activeXWorld, capYBottomWorld],
    color: 'accent',
    intensity: fall(0, ease.out),
    radius: 2.2,
  });

  // 6. Tiny brass specks kicked off the lever stop on impact, arcing and settling under real gravity.
  if (fx.p.stopSparks >= 0.5) {
    const sparkCount = fx.p.stopSparks * fx.intensity * (pixel ? 0.8 : 1);
    const sparkSizeOver = flat
      ? keys([0, 0.45], [0.22, 1], [0.68, 0.55], [0.681, 0])
      : bump(0.22);
    fx.sprites({
      name: 'keySparks',
      at: stopAt,
      sprite: 'spark',
      count: sparkCount,
      life: [0.22, 0.42],
      from: { shape: 'disc', r: Math.max(0.06, capRWorld * 0.4), at: [activeXWorld, capYBottomWorld] },
      dir: Math.PI * 0.5,
      spread: 2.0,
      speed: calm ? [0.8, 1.8] : [1.4, 3.0],
      drag: 2.6,
      gravity: 5.2,
      size: [0.055, 0.088],
      aspect: pixel ? [1.2, 1.6] : [1.8, 3.2],
      sizeOver: sparkSizeOver,
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.85 : 0.15,
      alphaOver: flat ? fade(0, 0) : fade(0.05, 0.45),
    });
  }

  if (!calm) {
    fx.feel({ at: stopAt, shake: 0.08, hitstop: 20 });
  }
  fx.sound('hit', { at: stopAt, pitch: 1.35, volume: 0.85 });
  fx.sound('pop', { at: stopAt + 0.22 / Math.max(0.5, fx.p.reboundSpeed), pitch: 1.5, volume: 0.52 });
}

export default defineEffect({
  id: 'tech.adding-machine-dials',
  title: 'Adding Machine Dials',
  category: 'tech',
  kind: 'jolt',
  objects: ['deskPlate', 'springCoil', 'keyLevers'],
  source: 'adding-machine-dials/key-lever-dip-shadow',
  use: 'A mechanical adding-machine key is pressed, dipping its ivory-topped lever into the dark desk plate with a deepening shadow and a crisp spring rebound.',
  find: {
    en: ['adding machine', 'key lever', 'mechanical key', 'typewriter key', 'calculator button', 'spring rebound', 'desk dial'],
    zh: ['机械计算器', '按键杠杆', '打字机按键', '弹簧回弹', '机械拨盘'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: 0.95,
  extent: 1.8,
  extentMax: 2.35,
  params: {
    keyTravel: {
      default: 0.38,
      min: 0.16,
      max: 0.65,
      about: 'How far the pressed key lever dips downward into its desk-plate slot, in units.',
    },
    reboundSpeed: {
      default: 1.1,
      min: 0.5,
      max: 2.2,
      about: 'How fast the return spring lifts the lever back up and how briskly it rebounds.',
    },
    shadowDepth: {
      default: 0.78,
      min: 0.25,
      max: 1.25,
      about: 'How dark and far the pressed key lever shadow deepens along the desk plate.',
    },
    keyCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'How many ivory-topped key levers sit level across the desk plate.',
    },
    plateWidth: {
      default: 2.8,
      min: 2.0,
      max: 3.8,
      about: 'Full width of the dark desk plate and key row, in units.',
    },
    capSize: {
      default: 1.0,
      min: 0.75,
      max: 1.4,
      about: 'Size of each round ivory key cap relative to its slot spacing.',
    },
    stopSparks: {
      default: 8,
      min: 0,
      max: 20,
      about: 'How many tiny brass specks fly off the lever stop on impact; 0 for none.',
    },
  },
  variants: {
    brassLedger: {
      about: 'A warm antique brass and cream desk press with deep shadows and a weighty mechanical rebound.',
      colors: ['#e6b35a', '#6e3f1d', '#4fd0c8', '#fff5dc'],
      params: { keyTravel: 0.52, reboundSpeed: 0.8, shadowDepth: 1.15, keyCount: 6, capSize: 1.15 },
      volume: 1.1,
    },
    staccato: {
      about: 'A rapid, crisp key tap on a compact three-key bank with a taut spring snap and lively sparks.',
      speed: 1.45,
      scale: 0.9,
      params: { keyCount: 3, plateWidth: 2.1, keyTravel: 0.28, reboundSpeed: 2.0, stopSparks: 16, capSize: 1.2 },
    },
    heavyTab: {
      about: 'A wide, dramatic carriage-key slam with maximum travel, sprawling plate shadow and heavier camera shake.',
      colors: ['#ff8a3d', '#3a2b66', '#ffe45e', '#fff7e8'],
      speed: 0.8,
      shake: 1.8,
      params: { plateWidth: 3.5, keyCount: 7, keyTravel: 0.62, shadowDepth: 1.2, reboundSpeed: 0.65, stopSparks: 18 },
    },
    quietDesk: {
      about: 'A muted, dust-free office keystroke with no sparks or click flash, keeping only the dipping lever and shadow.',
      params: { stopSparks: 0, keyTravel: 0.34, shadowDepth: 1.05, reboundSpeed: 0.9 },
      parts: { stopGlint: { off: true } },
      volume: 0.55,
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
