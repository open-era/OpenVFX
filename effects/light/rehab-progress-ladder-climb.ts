import { bump, clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  rehabLadderFrame,
  rehabLowestLamp,
  rehabRungSharedLight,
  rehabSharedGlow,
} from '../../shapes/light-rehab-progress-ladder-climb.ts';

type Params =
  | 'lampWarmth'
  | 'igniteDelay'
  | 'rungCount'
  | 'ladderHeight'
  | 'ladderWidth'
  | 'lampSize'
  | 'moteCount'
  | 'glintCount';

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * A single warm lamp on the lowest rung of a wooden practice ladder flickers into life as the first session
 * ends, settling into a steady amber glow that rises and is shared across the rungs above.
 */
function buildLadder(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const height = fx.p.ladderHeight * k;
  const width = fx.p.ladderWidth * k;
  const rungs = Math.round(fx.p.rungCount);
  const warmth = fx.p.lampWarmth;
  const delay = fx.p.igniteDelay;

  // Square quad framing the wooden practice ladder (rails sit inside uv.y = -0.76..+0.74).
  const ladderQuad = (height * 0.5) / 0.76;
  const railXUv = Math.min(0.68, (width * 0.5) / ladderQuad);
  const railWUv = Math.max(0.048, (0.068 * Math.sqrt(chunk) * k) / ladderQuad);

  // Exact world Y of the lowest rung (uv.y = -0.58 inside ladderQuad) where the practice lamp sits.
  const lampY = -0.58 * ladderQuad;
  const lampQuad = (0.25 * fx.p.lampSize * k) / 0.24;

  const totalDur = fx.duration;
  const frameDur = 1.46;
  const closeStart = 1.24;

  // Open/close reveal for the wooden ladder structure and waiting lamp.
  const frameReveal = (u: number): number => {
    if (u < 0.08) return ease.outCubic(u / 0.08);
    if (u > 0.86) return 1 - ease.in((u - 0.86) / 0.14);
    return 1;
  };

  // Lowest-rung lamp illumination curve at effect time t (seconds):
  // waits softly until igniteDelay, flickers gently into life (smooth ramp in calm), holds steady amber, then dims.
  const litAt = (t: number): number => {
    if (t < delay) return 0.05;
    const dt = t - delay;
    let level = 1;
    if (dt < 0.30) {
      const f = dt / 0.30;
      if (calm) {
        level = 0.05 + 0.95 * ease.smooth(f);
      } else {
        // Gentle, encouraging double-flicker catch before settling steady.
        if (f < 0.24) level = 0.05 + 0.84 * ease.outCubic(f / 0.24);
        else if (f < 0.46) level = 0.89 - 0.44 * ease.inOut((f - 0.24) / 0.22);
        else if (f < 0.76) level = 0.45 + 0.65 * ease.outCubic((f - 0.46) / 0.30);
        else level = 1.10 - 0.10 * ease.smooth((f - 0.76) / 0.24);
      }
    }
    if (t > closeStart) {
      level *= 1 - ease.inOut(clamp01((t - closeStart) / (frameDur - closeStart)));
    }
    return clamp01(level);
  };

  // Upward-spreading shared glow wave across rungs above the lowest lamp.
  const shareAt = (t: number): number => {
    if (t < delay + 0.08) return 0;
    const rise = ease.outCubic(clamp01((t - (delay + 0.08)) / 0.46));
    const fadeOut = t > closeStart ? 1 - ease.inOut(clamp01((t - closeStart) / (frameDur - closeStart))) : 1;
    return rise * fadeOut;
  };

  // ---- 1. Warm upward-reaching amber halo rising from the lowest lamp across the rungs above.
  const glowAt = Math.max(0.02, delay);
  const glowDur = Math.max(0.45, frameDur - glowAt);
  const glowSpread = 0.86 + 0.22 * warmth;
  const glowQuad = ladderQuad * glowSpread;
  const glowPosY = lampY + 0.42 * glowQuad;
  const glowPeakW = (flat ? 0.115 : 0.13) * Math.sqrt(chunk) * (0.72 + 0.28 * warmth);
  fx.shape(rehabSharedGlow, {
    name: 'sharedGlow',
    at: glowAt,
    dur: glowDur,
    pos: [0, glowPosY],
    size: (u) => {
      const t = glowAt + u * glowDur;
      const expand = 0.68 + 0.32 * ease.outCubic(clamp01((t - delay) / 0.45));
      return glowQuad * expand;
    },
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: flat
      ? 1
      : (u) => {
          const t = glowAt + u * glowDur;
          return 0.92 * litAt(t);
        },
    glow: 0.65,
    p: {
      radius: 0.90,
      width: (u) => {
        const t = glowAt + u * glowDur;
        const lv = litAt(t);
        const tail = t > closeStart ? 1 - ease.inOut(clamp01((t - closeStart) / Math.max(0.08, frameDur - closeStart - 0.02))) : 1;
        return glowPeakW * (flat ? clamp01(lv * 1.15) * tail : lv);
      },
      warmth: (u) => {
        const t = glowAt + u * glowDur;
        return (0.68 + 0.42 * warmth) * (0.45 + 0.55 * litAt(t));
      },
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Wooden practice ladder frame (rails + rungs that catch warm upward bounce light).
  fx.shape(rehabLadderFrame, {
    name: 'ladderFrame',
    at: 0,
    dur: frameDur,
    pos: [0, 0],
    size: ladderQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.86, 1], [1, 0]),
    glow: 0.14,
    p: {
      railX: railXUv,
      railW: railWUv,
      rungs,
      bounce: (u) => shareAt(u * frameDur) * (0.65 + 0.35 * warmth),
      reveal: frameReveal,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Crisp shared warm light bands illuminating each upper rung as the steady glow climbs.
  const rungGlowAt = delay + 0.05;
  const rungGlowDur = Math.max(0.4, frameDur - rungGlowAt - 0.02);
  const rungGlowW = (flat ? 0.068 : 0.056) * Math.sqrt(chunk) * (0.75 + 0.25 * warmth);
  fx.shape(rehabRungSharedLight, {
    name: 'rungCatch',
    at: rungGlowAt,
    dur: rungGlowDur,
    pos: [0, 0],
    size: ladderQuad,
    color: 'accent',
    color2: 'primary',
    color3: fx.recoloured('rungCatch', true) ? 'primary' : 'core',
    alpha: flat
      ? 1
      : (u) => {
          const t = rungGlowAt + u * rungGlowDur;
          return 0.94 * shareAt(t);
        },
    glow: 0.62,
    p: {
      railX: railXUv,
      rungs,
      reach: (u) => shareAt(rungGlowAt + u * rungGlowDur),
      width: (u) => {
        const t = rungGlowAt + u * rungGlowDur;
        const sh = shareAt(t);
        const tail = t > closeStart ? 1 - ease.inOut(clamp01((t - closeStart) / Math.max(0.08, frameDur - closeStart - 0.04))) : 1;
        return rungGlowW * (flat ? clamp01(sh * 1.15) * tail : sh);
      },
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Single warm practice lamp seated cleanly on the lowest rung, flickering to life and settling steady.
  fx.shape(rehabLowestLamp, {
    name: 'rungLamp',
    at: 0,
    dur: frameDur,
    pos: [0, lampY],
    size: lampQuad,
    color: 'primary',
    color2: 'secondary',
    color3: fx.recoloured('rungLamp', true) ? 'primary' : 'core',
    alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.86, 1], [1, 0]),
    glow: 0.58,
    p: {
      radius: 0.24,
      lit: (u) => litAt(u * frameDur) * (0.72 + 0.32 * warmth),
      reveal: frameReveal,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Warm buoyant dust motes rising gently from the lit lowest lamp past the rungs above.
  // Uses real negative gravity (buoyant warm air) so Styling.gravity and Styling.wind affect them naturally.
  if (fx.p.moteCount >= 1) {
    fx.sprites({
      name: 'warmMotes',
      at: delay + 0.10,
      emit: 0.34,
      sprite: 'mote',
      count: fx.p.moteCount * fx.intensity,
      life: [0.34, 0.50],
      from: { shape: 'line', from: [-width * 0.44, lampY + 0.06 * k], to: [width * 0.44, lampY + 0.12 * k] },
      dir: Math.PI * 0.5,
      spread: 0.9,
      speed: calm ? [0.18, 0.38] : [0.32, 0.72],
      gravity: -1.65,
      drag: 1.4,
      wobble: calm ? undefined : { amp: 0.13, freq: 2.3 },
      size: flat ? (pixel ? [0.052, 0.074] : [0.046, 0.068]) : [0.052, 0.095],
      sizeOver: bump(0.35),
      ...(flat ? {} : { alphaOver: bump(0.35) }),
      color: fx.recoloured('warmMotes', true) ? ['primary', 'accent'] : ['core', 'primary', 'accent'],
      glow: 0.88,
    });
  }

  // ---- 6. Crisp small ignition glints sparkling softly around the lowest-rung lamp as it flickers on.
  if (fx.p.glintCount >= 1) {
    fx.sprites({
      name: 'igniteGlints',
      at: delay + 0.03,
      emit: 0.28,
      sprite: 'flare',
      count: fx.p.glintCount * fx.intensity,
      life: [0.22, 0.36],
      from: { shape: 'disc', r: 0.26 * fx.p.lampSize * k, at: [0, lampY + 0.05 * k] },
      speed: calm ? [0.08, 0.20] : [0.24, 0.65],
      drag: 3.0,
      gravity: 0.85,
      size: flat ? [0.068, 0.11] : [0.075, 0.135],
      sizeOver: bump(0.30),
      ...(flat ? {} : { alphaOver: bump(0.30) }),
      rot: [0, TAU],
      spin: calm ? 0 : [-2.4, 2.4],
      color: fx.recoloured('igniteGlints', true) ? ['primary', 'secondary'] : ['core', 'accent', 'secondary'],
      glow: 0.95,
    });
  }

  // ---- 7. Warm dynamic light radiating upward from the lowest rung, subtle feel, and warm chime audio.
  fx.light({
    name: 'sharedGlow',
    at: glowAt,
    dur: glowDur,
    pos: [0, lampY + 0.25 * k],
    color: 'accent',
    radius: (1.8 + 1.1 * warmth) * k,
    intensity: (u) => {
      const t = glowAt + u * glowDur;
      return (1.1 + 0.75 * warmth) * fx.intensity * litAt(t);
    },
  });

  if (!calm) {
    fx.feel({ at: Math.min(totalDur - 0.1, delay + 0.22), zoom: 0.022 });
  }
  fx.sound('pop', { at: delay, pitch: 1.2, volume: 0.32 });
  fx.sound('heal', { at: Math.min(totalDur - 0.2, delay + 0.22), pitch: 1.05, volume: 0.52 });
}

export default defineEffect({
  id: 'light.rehab-progress-ladder-climb',
  title: 'Rehab Progress Ladder Climb',
  category: 'light',
  kind: 'lamprow',
  objects: ['ladderFrame', 'rungCatch', 'rungLamp'],
  use: 'Play when marking a first recovery or training milestone: a warm lamp on the lowest rung of a wooden ladder flickers into life and settles into a steady glow shared by the rungs above.',
  find: {
    en: ['progress ladder', 'wooden ladder', 'warm lamp', 'lowest rung', 'amber glow', 'recovery milestone', 'first session', 'shared light'],
    zh: ['康复阶梯', '木梯', '暖灯', '琥珀微光', '里程碑'],
  },
  events: ['checkpoint', 'levelup'],
  timing: 'once',
  duration: 1.5,
  center: [0, 0],
  extent: 1.55,
  // At max ladderHeight (2.9), ladderWidth (1.38) and lampWarmth (1.8), glowQuad reaches ~2.4 units.
  extentMax: 2.55,
  source: 'rehab-progress-ladder-climb/rehab-rung-first-lamp',
  params: {
    lampWarmth: {
      default: 1.0,
      min: 0.4,
      max: 1.8,
      about: 'Intensity and upward reach of the warm amber glow shared from the lowest-rung lamp across the ladder.',
    },
    igniteDelay: {
      default: 0.22,
      min: 0.05,
      max: 0.52,
      about: 'Seconds the unlit wooden ladder stands before the lowest-rung lamp flickers into life.',
    },
    rungCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of horizontal wooden rungs along the practice ladder; rounded to a whole number.',
    },
    ladderHeight: {
      default: 2.1,
      min: 1.35,
      max: 2.9,
      about: 'Total height of the wooden practice ladder in units.',
    },
    ladderWidth: {
      default: 0.92,
      min: 0.58,
      max: 1.38,
      about: 'Width between the two wooden side rails of the ladder in units.',
    },
    lampSize: {
      default: 1.0,
      min: 0.55,
      max: 1.65,
      about: 'Scale of the warm practice lamp seated on the lowest rung.',
    },
    moteCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'How many warm light motes drift upward from the lit lamp past the rungs above; 0 for none.',
    },
    glintCount: {
      default: 8,
      min: 0,
      max: 20,
      about: 'How many crisp ignition glints sparkle around the lamp as it flickers into life; 0 for none.',
    },
  },
  variants: {
    amberEvening: {
      about: 'A warm amber-and-oak evening practice lamp with a generous rising glow and abundant drifting motes.',
      colors: ['#ffd278', '#8a5228', '#ff8e3c', '#fff7dc'],
      params: { lampWarmth: 1.6, lampSize: 1.35, moteCount: 26, igniteDelay: 0.14 },
      speed: 0.88,
    },
    morningStudio: {
      about: 'Crisp sunlit teal-and-ivory hall lighting on a tall seven-rung ladder with quick, bright ignition.',
      colors: ['#9cf2df', '#2d6e82', '#ffd36b', '#f5fffd'],
      params: { rungCount: 7, ladderHeight: 2.65, igniteDelay: 0.08, glintCount: 16, moteCount: 10 },
      pitch: 1.2,
    },
    quietMilestone: {
      about: 'A calm, slow-awakening rose lantern on a compact three-rung ladder with no extra ignition glints.',
      colors: ['#ffc2b4', '#6e4555', '#ff9b70', '#fff4f0'],
      params: { rungCount: 3, ladderHeight: 1.5, igniteDelay: 0.44, lampWarmth: 0.75, glintCount: 0, moteCount: 8 },
      parts: { igniteGlints: { off: true } },
      volume: 0.65,
    },
    hearthBeacon: {
      about: 'A broad, sturdy practice ladder crowned with an oversized golden lamp and celebratory upward shimmer.',
      colors: ['#ffe08a', '#6b4226', '#ffa336', '#ffffff'],
      params: { ladderWidth: 1.28, lampSize: 1.55, lampWarmth: 1.7, glintCount: 18, moteCount: 22 },
      pitch: 0.9,
    },
  },
  build(fx) {
    buildLadder(fx, false);
  },
  reduced(fx) {
    buildLadder(fx, true);
  },
});
