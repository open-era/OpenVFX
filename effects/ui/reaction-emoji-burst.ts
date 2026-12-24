import { bump, clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { dimpledLozenge, lozengeSnapBurst } from '../../shapes/ui-reaction-emoji-burst.ts';

type Params =
  | 'popHeight'
  | 'lozengeTint'
  | 'spinRate'
  | 'badgeSize'
  | 'dimpleDepth'
  | 'haloTicks'
  | 'sparkleCount'
  | 'trailWidth';

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const height = fx.p.popHeight;
  const tint = fx.p.lozengeTint;
  const spin = fx.p.spinRate;
  const badge = fx.p.badgeSize;
  const dimple = fx.p.dimpleDepth;
  const ticks = fx.p.haloTicks < 0.5 ? 0 : Math.max(4, Math.round(fx.p.haloTicks));
  const sparkles = fx.p.sparkleCount;
  const trailW = fx.p.trailWidth;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();
  const swaySign = fx.rand.sign();

  // ---- 1. Crown launch pop ring at the avatar's head origin (0, 0)
  const launchR = (0.44 + 0.36 * badge) * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'crownRing',
      dur: 0.28,
      pos: [0, 0],
      size: launchR,
      color: 'secondary',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.20, 0.86, ease.outCubic),
        width: ramp(0.18, 0, ease.out),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'crownRing',
      dur: 0.28,
      pos: [0, 0],
      size: launchR,
      color: 'secondary',
      color2: 'core',
      alpha: fall(0.25, ease.out),
      glow: 0.8,
      p: {
        radius: ramp(0.18, 0.84, ease.outCubic),
        width: ramp(0.16, 0.03, ease.out),
      },
    });
  }

  // ---- 2. Rising curved bounce ribbon trailing from the crown up to the apex snap
  if (trailW > 0) {
    const ribbonArc = calm ? 0 : swaySign * 0.14 * Math.min(1.2, height);
    fx.ribbon({
      name: 'popTrail',
      at: 0.01,
      dur: 0.34,
      segments: 14,
      path: (s) => [
        Math.sin(s * Math.PI) * ribbonArc,
        s * height,
      ],
      head: ramp(0.1, 1, ease.outCubic),
      tail: keys([0, 0], [0.35, 0.05], [0.90, 1], [1, 1]),
      width: (u) => 0.26 * trailW * (0.72 + 0.28 * (badge / 0.78)) * fall(0.45, ease.out)(u) * k,
      taper: (s) => ease.out(clamp01(s / 0.2)) * (0.35 + 0.65 * s),
      color: ['secondary', 'primary', 'accent'],
      alpha: flat ? keys([0, 1], [0.85, 1], [1, 0]) : fall(0.55, ease.out),
      glow: flat ? 0 : 0.7,
    });
  }

  // ---- 3. Radial UI snap halo tick burst right as the lozenge swells at the apex
  if (ticks > 0) {
    const haloSize = (badge * 1.44 + 0.16) * k;
    fx.shape(lozengeSnapBurst, {
      name: 'snapHalo',
      at: 0.16,
      dur: 0.36,
      pos: [0, height],
      size: haloSize,
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      alpha: flat ? 1 : keys([0, 0.92], [0.22, 1], [0.80, 0.82], [1, 0]),
      glow: flat ? 0 : 0.85,
      p: {
        ticks,
        progress: ramp(0, 1, ease.outCubic),
        weight: keys([0, 0.38], [0.18, 1], [0.54, 0.9], [0.94, 0]),
        phase,
        solid: flat ? 1 : 0,
      },
    });
  }
  fx.light({
    name: 'snapHalo',
    at: 0.16,
    dur: 0.34,
    pos: [0, height],
    color: 'primary',
    intensity: (u) => bump(0.25)(u) * 0.9 * k,
    radius: 2.2 * (badge / 0.78),
  });

  // ---- 4. Hero dimpled lozenge face: pops up, snaps open with squash-and-stretch, holds & blinks, exits cleanly
  const lozDur = 0.94;
  // Vertical path: rises briskly from crown (0, 0) to apex (0, height) with a soft overshoot, gently bobs during hold
  const lozPos = (u: number): readonly [number, number] => {
    const rise = u < 0.27 ? ease.outBack(u / 0.27) : 1;
    const bob = u >= 0.27 && !calm ? 0.045 * Math.sin(((u - 0.27) / 0.73) * TAU * 1.2) : 0;
    const driftX = u < 0.27 && !calm ? swaySign * 0.06 * Math.sin((u / 0.27) * Math.PI) : 0;
    return [driftX, height * rise + bob];
  };
  // Squash-and-stretch envelope: pops open, holds proudly, swells a beat (0.70..0.77), shrinks cleanly to 0 by 0.94
  const envScale = (u: number): number => {
    if (u < 0.23) return 0.26 + 0.74 * ease.outBack(u / 0.23);
    if (u < 0.70) return 1;
    if (u < 0.78) return 1 + 0.11 * ease.out((u - 0.70) / 0.08);
    if (u < 0.95) return 1.11 * (1 - ease.in((u - 0.78) / 0.17));
    return 0;
  };
  const stretchX = (u: number): number => {
    if (calm) return 1;
    if (u < 0.15) return 0.82 + 0.18 * (u / 0.15);
    if (u < 0.29) return 1 + 0.16 * Math.sin(((u - 0.15) / 0.14) * Math.PI);
    return 1;
  };
  const stretchY = (u: number): number => {
    if (calm) return 1;
    if (u < 0.15) return 1.20 - 0.20 * (u / 0.15);
    if (u < 0.29) return 1 - 0.12 * Math.sin(((u - 0.15) / 0.14) * Math.PI);
    return 1;
  };
  // Playful spin during launch + jaunty resting tilt proportional to spinRate during hold
  const lozRot = (u: number): number => {
    const restTilt = Math.max(-0.48, Math.min(0.48, spin * 0.24));
    if (calm) return restTilt;
    const launchTwist = u < 0.34 ? spin * 1.45 * (1 - ease.outCubic(u / 0.34)) : 0;
    const settleWobble = u >= 0.26 ? Math.sin(((u - 0.26) / 0.74) * TAU * 1.4) * 0.06 * Math.sign(spin || 1) * (1 - u) : 0;
    return restTilt - launchTwist + settleWobble;
  };
  // Charming quick happy blink halfway through the hold breath (u ~ 0.48..0.58)
  const lozBlink = (u: number): number => {
    if (u > 0.48 && u < 0.58) {
      const b = Math.sin(((u - 0.48) / 0.10) * Math.PI);
      return 1 - 0.84 * b;
    }
    return 1;
  };
  const lozSheen = (u: number): number => {
    if (u < 0.23) return -1.3;
    return -1.3 + 2.6 * clamp01((u - 0.23) / 0.42);
  };

  fx.shape(dimpledLozenge, {
    name: 'lozengeFace',
    dur: lozDur,
    pos: lozPos,
    size: [
      (u) => badge * envScale(u) * stretchX(u) * k,
      (u) => badge * envScale(u) * stretchY(u) * k,
    ],
    rot: lozRot,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: flat ? 1 : keys([0, 0.88], [0.08, 1], [0.80, 1], [0.95, 0]),
    glow: flat ? 0 : 0.45,
    p: {
      tint,
      dimple,
      blink: lozBlink,
      sheen: calm ? -0.35 : lozSheen,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Joyful reaction sparkles & tumbling pop motes (real downward gravity; crisp burst clearing before hold ends)
  if (sparkles > 0) {
    const spreadScale = 0.72 + 0.30 * (badge / 0.78);
    // Crisp radial star flares bursting outward from the apex snap
    fx.sprites({
      name: 'burstConfetti',
      at: 0.17,
      sprite: 'flare',
      count: sparkles * 0.55 * fx.intensity,
      life: [0.24, 0.46],
      from: { shape: 'ring', r: badge * 0.68, at: [0, height] },
      speed: [1.5 * spreadScale, 2.9 * spreadScale],
      drag: 3.6,
      gravity: 5.0,
      size: pixel ? [0.075, 0.105] : flat ? [0.056, 0.082] : [0.08, 0.125],
      sizeOver: keys([0, 0.55], [0.22, 1], [0.72, 0.75], [1, 0]),
      spin: calm ? 0 : [-5, 5],
      color: ['core', 'primary', 'accent'],
      alpha: flat ? 1 : 0.95,
      alphaOver: fall(0.5),
      glow: flat ? 0 : 0.9,
    });
    // Playful tumbling accent motes arching off and falling gently under gravity
    fx.sprites({
      name: 'burstConfetti',
      at: 0.19,
      sprite: 'mote',
      count: sparkles * 0.45 * fx.intensity,
      life: [0.26, 0.50],
      from: { shape: 'disc', r: badge * 0.54, at: [0, height] },
      dir: Math.PI / 2,
      spread: 2.6,
      speed: [1.3 * spreadScale, 2.6 * spreadScale],
      drag: 3.0,
      gravity: 6.5,
      size: pixel ? [0.068, 0.095] : flat ? [0.048, 0.072] : [0.058, 0.088],
      sizeOver: keys([0, 0.5], [0.20, 1], [0.74, 0.72], [1, 0]),
      color: ['accent', 'secondary'],
      alpha: flat ? 1 : 0.92,
      alphaOver: fall(0.5),
      glow: flat ? 0 : 0.7,
    });
  }

  // ---- Audio & subtle tactile camera feel
  fx.sound('pop', { at: 0.02, volume: 0.72, pitch: 1.04 });
  fx.sound('sparkle', { at: 0.19, volume: 0.55, pitch: 1.15 });
  if (!calm) {
    fx.feel({ at: 0.18, zoom: 0.014 });
  }
}

export default defineEffect({
  id: 'ui.reaction-emoji-burst',
  title: 'Dimpled lozenge reaction pop',
  category: 'ui',
  kind: 'jolt',
  objects: ['lozengeFace'],
  source: 'reaction-emoji-burst/dimpled-lozenge-pop',
  use: 'An avatar sends a quick expressive reaction: a plump dimpled lozenge with two dot eyes pops up from the crown of their head, snaps to full size, holds for a breath and vanishes.',
  find: {
    en: ['reaction', 'emoji burst', 'emote pop', 'lozenge face', 'avatar reaction', 'chat emote', 'head pop', 'ui reaction', 'cute badge'],
    zh: ['表情弹出', '气泡表情', '互动反应', '头顶表情', '可爱徽章', '界面反馈'],
  },
  events: ['ui.confirm', 'ui.select'],
  elemental: true,
  timing: 'once',
  duration: 1.05,
  center: [0, 0.74],
  extent: 1.5,
  extentMax: 2.95,
  params: {
    popHeight: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'How high the dimpled lozenge rises above the crown of the avatar head, in units.',
    },
    lozengeTint: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'Strength of the two-tone accent wash and rosy cheek dimples painted across the lozenge face.',
    },
    spinRate: {
      default: 0.45,
      min: -2,
      max: 2,
      about: 'Twisting spin applied as the lozenge pops upward and settles into a jaunty tilt; negative turns the other way, 0 keeps it level.',
    },
    badgeSize: {
      default: 0.78,
      min: 0.44,
      max: 1.08,
      about: 'Half-size of the dimpled lozenge reaction glyph at full hold size, in units.',
    },
    dimpleDepth: {
      default: 1,
      min: 0.2,
      max: 1.8,
      about: 'Pinch depth of the side cheek dimples sculpting the lozenge silhouette.',
    },
    haloTicks: {
      default: 8,
      min: 0,
      max: 14,
      about: 'Number of radial pop tick marks snapping out around the lozenge at its apex; 0 for none.',
    },
    sparkleCount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Number of celebratory reaction sparkles and tumbling motes bursting from the apex snap; 0 for none.',
    },
    trailWidth: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Thickness of the curved bounce ribbon trailing behind the launching lozenge; 0 for none.',
    },
  },
  variants: {
    sunnyCheer: {
      about: 'A warm golden reaction lozenge leaping high with a cheerful spin and lively shower of sparkles.',
      colors: ['#ffd63a', '#ff7b29', '#fff4a3'],
      params: { popHeight: 1.38, lozengeTint: 0.85, spinRate: 1.15, sparkleCount: 28, haloTicks: 10 },
    },
    mintPing: {
      about: 'A crisp cool mint-and-sky reaction bubble popping neatly to a modest height with gentle tilt for subtle chat feedback.',
      colors: ['#4df0c8', '#2a7da8', '#b8ff6b'],
      params: { popHeight: 0.76, badgeSize: 0.64, spinRate: 0.15, lozengeTint: 0.45, sparkleCount: 10, haloTicks: 6 },
      volume: 0.7,
    },
    blushPop: {
      about: 'A plump berry-pink deeply dimpled lozenge with heavy cheek tint, playful reverse tilt and wide ribbon trail.',
      colors: ['#ff5ca8', '#8a2be2', '#ffb8d9'],
      params: { badgeSize: 0.96, dimpleDepth: 1.65, lozengeTint: 1, spinRate: -0.95, trailWidth: 1.65 },
    },
    quietNod: {
      about: 'A tiny understated reaction glyph with no halo ticks, ribbon trail or sparkles for dense avatar crowds.',
      colors: ['#8cc9ff', '#4b6891', '#d6ecff'],
      params: { badgeSize: 0.54, popHeight: 0.68, spinRate: 0, haloTicks: 0, sparkleCount: 0, trailWidth: 0 },
      volume: 0.4,
    },
    megaReact: {
      about: 'An oversized electric violet-and-gold reaction badge rocketing high with a dramatic spin and dense burst.',
      colors: ['#9d5cff', '#3d2280', '#ffea54'],
      params: { popHeight: 1.65, badgeSize: 1.04, spinRate: 1.85, haloTicks: 14, sparkleCount: 34, trailWidth: 1.7 },
      glow: 1.35,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
