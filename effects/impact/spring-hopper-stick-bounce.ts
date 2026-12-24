import { defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import {
  hopperGroundPad,
  hopperSteelCoil,
  hopperStickFrame,
} from '../../shapes/impact-spring-hopper-stick-bounce.ts';

type Params =
  | 'coilTightness'
  | 'squashDepth'
  | 'releaseSpeed'
  | 'stickHeight'
  | 'coilWidth'
  | 'rippleGlow'
  | 'sparks'
  | 'dust';

// Two seconds: an exact whole number of frames in both toon (30 at 15 fps) and pixel (24 at 12 fps), so loops never stutter.
const PERIOD = 2;
const RELEASE = 0.55;
const OPEN = 0.24;

/** Clean closing curve over the release (0 at stop, 1 at end): springs slightly open, then shrinks cleanly to 0 by e = 0.64. */
function closeShut(e: number): number {
  if (e < 0.14) return 1 + 0.08 * ease.out(e / 0.14);
  if (e > 0.64) return 0;
  return 1.08 * (1 - ease.in((e - 0.14) / 0.50));
}

/** Builds both normal and reduced-motion (calm) versions from one shared builder. */
function make(fx: Fx<Params>, calm: boolean): void {
  const rings = Math.round(fx.p.coilTightness);
  const depth = fx.p.squashDepth;
  const relSpd = fx.p.releaseSpeed;
  const stickH = fx.p.stickHeight;
  const coilW = fx.p.coilWidth;
  const ripGlow = fx.p.rippleGlow;
  const sparkRate = fx.p.sparks;
  const dustRate = fx.p.dust;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Part-specific recolour helper: when a part is recoloured alone, swap hot core to primary so the colour reads true.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Rebound window length scales inversely with releaseSpeed while keeping u = 0 and u = 1 identical for seamless loops.
  const pressEnd = 0.42;
  const holdEnd = 0.52;
  const reboundLen = Math.min(0.44, 0.34 / relSpd);
  const reboundEnd = holdEnd + reboundLen;

  // Live reactive load input (0..1.4, defaults to 1 so standalone previews show the full squash & rebound cycle).
  const liveLoad = (): number => Math.max(0.15, Math.min(1.4, fx.input('load', 1)));

  /** Periodic squash curve over u in 0..1: presses down tightly, holds briefly, then springs back to 0 cleanly. */
  const squashAt = (u: number): number => {
    const maxSq = Math.min(0.88, depth * liveLoad() * (calm ? 0.65 : 1));
    if (u < pressEnd) return maxSq * ease.inOut(u / pressEnd);
    if (u < holdEnd) return maxSq;
    if (u < reboundEnd) {
      const f = (u - holdEnd) / Math.max(1e-4, reboundLen);
      return maxSq * (1 - ease.outCubic(f));
    }
    return 0;
  };

  /** Bottom-to-top kinetic ripple progress (0..1) racing up the rings as the weight lifts off. */
  const rippleAt = (u: number): number => {
    if (calm) return 0;
    if (u <= holdEnd || u >= reboundEnd) return 0;
    return (u - holdEnd) / Math.max(1e-4, reboundLen);
  };

  // Generous quad dimensions around the standing hopper stick so soft halos never clip the quad edges.
  const H = stickH * k;
  const centerY = H * 0.52;
  const quadH = H * 0.74;
  const quadW = Math.max(coilW * k * 2.5, H * 0.48);
  const footY = -centerY;

  // Per-play subtle horizontal lean & wave phase so different seeds look organically fresh.
  const swayBias = fx.rand.range(-0.08, 0.08);
  const wavePhase = fx.rand.range(0, 6.28);

  // ---- 1. Ground contact shadow & kinetic rebound shock ring at y = 0 (sleek ground oval even unsquashed)
  const padQuadW = Math.max(0.76, coilW * 2.7) * k;
  const padQuadH = padQuadW * 0.44;
  const padRingR = (u: number): number => {
    const r = rippleAt(u);
    if (r <= 0) return 0.25;
    return 0.24 + 0.50 * ease.outCubic(r);
  };
  const padRingW = (u: number): number => {
    const r = rippleAt(u);
    if (r <= 0) return 0.07 * Math.sin(Math.min(1, u / pressEnd) * Math.PI);
    return (0.11 * (1 - r)) * (0.65 + 0.35 * ripGlow);
  };

  // Opening pop-in copy ends smoothly where the looping ground pad begins (no faint flat-theme fade-in).
  fx.shape(hopperGroundPad, {
    name: 'pad', loop: false, dur: OPEN, space: 'ground', pos: [0, 0],
    size: [(u) => padQuadW * (0.2 + 0.8 * ease.outBack(u)), (u) => padQuadH * (0.2 + 0.8 * ease.outBack(u))],
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.38 : 0,
    p: { radius: 0.58, squash: 0, ringR: 0.25, ringW: 0.04 },
    close: { size: closeShut },
  });
  fx.shape(hopperGroundPad, {
    name: 'pad', at: OPEN, space: 'ground', pos: [0, 0],
    size: [padQuadW, padQuadH],
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.42 : 0,
    p: { radius: 0.58, squash: squashAt, ringR: padRingR, ringW: padRingW },
    close: { size: closeShut },
  });

  // ---- 2. Retro spring hopper shaft, rubber foot cap, side foot pegs & T-bar handle
  const stickClose = { size: closeShut, p: { scale: closeShut } };
  const introScale = (u: number): number => 0.2 + 0.8 * ease.outBack(u);
  const introPos = (u: number): Vec2 => [0, centerY * introScale(u)];

  fx.shape(hopperStickFrame, {
    name: 'stick', loop: false, dur: OPEN, pos: introPos,
    size: [(u) => quadW * introScale(u), (u) => quadH * introScale(u)],
    color: 'secondary', color2: 'primary', color3: hot('stick'),
    glow: soft ? 0.55 : 0.08,
    p: { stickH: H, squash: 0, footY, scale: introScale, glow: soft ? 0.7 : 0 },
    close: stickClose,
  });
  fx.shape(hopperStickFrame, {
    name: 'stick', at: OPEN, pos: [0, centerY],
    size: [quadW, quadH],
    color: 'secondary', color2: 'primary', color3: hot('stick'),
    glow: soft ? 0.62 : 0.1,
    p: { stickH: H, squash: squashAt, footY, scale: 1, glow: soft ? 0.72 : 0 },
    close: stickClose,
  });

  // ---- 3. Stacked steel helical coil rings squashing flat and rippling upward
  fx.shape(hopperSteelCoil, {
    name: 'coil', loop: false, dur: OPEN, pos: introPos,
    size: [(u) => quadW * introScale(u), (u) => quadH * introScale(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.72 : 0.1,
    p: {
      rings, stickH: H, coilW: coilW * k, squash: 0, ripple: 0, footY,
      scale: introScale, sheen: ripGlow, glow: soft ? 0.78 : 0,
    },
    close: stickClose,
  });
  fx.shape(hopperSteelCoil, {
    name: 'coil', at: OPEN, pos: [0, centerY],
    size: [quadW, quadH],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.78 : 0.12,
    p: {
      rings, stickH: H, coilW: coilW * k, squash: squashAt, ripple: rippleAt, footY,
      scale: 1, sheen: ripGlow, glow: soft ? 0.82 : 0,
    },
    close: stickClose,
  });

  // ---- 4. Twin upward rebound ripple ribbons racing from the foot plate to the T-handle on each lift
  const ribW = (0.055 + 0.048 * ripGlow) * (flat ? Math.min(chunk, 1.35) : 1) * k;
  const ribWidth = (u: number): number => {
    const r = rippleAt(u);
    if (r <= 0) {
      // Gentle compression glow along the coils while squashed, zero at u = 0 and u = 1 for seamless loop.
      const sq = squashAt(u);
      return ribW * 0.42 * (sq / Math.max(0.2, depth));
    }
    return ribW * (0.55 + 0.75 * Math.sin(r * Math.PI));
  };
  const ribHead = (u: number): number => {
    const r = rippleAt(u);
    if (r <= 0) return 0.55;
    return Math.min(1, 0.25 + 0.75 * ease.outCubic(r));
  };
  const ribTail = (u: number): number => {
    const r = rippleAt(u);
    if (r <= 0) return 0.1;
    return Math.max(0, ease.in(r) * 0.85);
  };

  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'ripple', at: OPEN,
      path: (s, u): Vec2 => {
        const sq = squashAt(u);
        const yBot = H * 0.10;
        const yTop = H * lerp(0.92, 0.50, sq);
        const y = lerp(yBot, yTop, s);
        const arch = Math.sin(s * Math.PI);
        const wave = calm ? 0 : Math.sin(s * Math.PI * 3 - rippleAt(u) * 6.28 + wavePhase) * 0.036 * H;
        const x = side * (coilW * k * (1.06 + 0.18 * sq) + arch * 0.12 * k) + wave + swayBias;
        return [x, y];
      },
      head: ribHead, tail: ribTail,
      width: ribWidth,
      taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
      color: own('ripple') ? ['primary', 'secondary', 'primary'] : ['accent', 'core', 'accent'],
      alpha: flat ? 1 : keys([0, 0.9], [0.95, 0.9], [1, 0.9]),
      glow: soft ? 0.98 : 0.28,
      segments: 20,
      close: { size: keys([0, 1], [0.45, 0]), alpha: keys([0, 1], [0.45, 0]) },
    });
  }

  // ---- 5. Metallic coil sparks popping off the stacked steel rings under real gravity (max life 0.5s divides PERIOD 2s)
  const particleClose = { size: keys([0, 1], [0.35, 0]) };
  if (sparkRate > 0) {
    fx.sprites({
      name: 'sparks', sprite: 'spark',
      rate: sparkRate * n, life: [0.24, 0.5],
      from: { shape: 'box', w: coilW * k * 1.8, h: H * 0.45, at: [0, H * 0.42] },
      dir: Math.PI / 2, spread: 2.2,
      speed: [1.1, 2.4],
      gravity: 7.4,
      drag: 1.2,
      size: [0.055 * k, 0.095 * k],
      aspect: pix ? [1.2, 1.6] : [1.7, 2.8],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.74, 0.85], [1, 0]) : keys([0, 0.35], [0.16, 1], [0.75, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.28),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.24,
      close: particleClose,
    });

    // Crisp upward launch sparks when stop() releases the hopper spring!
    fx.sprites({
      name: 'sparks', when: 'stop', sprite: 'spark',
      count: Math.max(4, Math.round(sparkRate * 0.55)) * n, emit: 0.08,
      life: [0.18, 0.30],
      from: { shape: 'disc', r: coilW * k * 1.1, at: [0, H * 0.32] },
      dir: Math.PI / 2, spread: 1.4,
      speed: [2.2, 4.2],
      gravity: 7.4,
      drag: 1.5,
      size: [0.06 * k, 0.10 * k],
      aspect: pix ? [1.2, 1.6] : [1.8, 3.0],
      rot: 'velocity',
      sizeOver: keys([0, 0.6], [0.2, 1], [0.75, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.25),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 1 : 0.25,
    });
  }

  // ---- 6. Ground dust puffs kicking out from the squishing rubber foot under gravity (max life 0.5s divides PERIOD 2s)
  if (dustRate > 0) {
    fx.sprites({
      name: 'dust', sprite: 'puff',
      rate: dustRate * n, life: [0.28, 0.5],
      from: { shape: 'line', from: [-coilW * k * 0.9, 0.14], to: [coilW * k * 0.9, 0.14] },
      dir: Math.PI / 2, spread: 2.6,
      speed: [0.75, 1.65],
      gravity: 3.4,
      drag: 2.2,
      size: [0.09 * k, 0.17 * k],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.72, 0.8], [1, 0]) : keys([0, 0.3], [0.25, 1], [0.75, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.12, 0.35),
      color: ['secondary', 'primary'],
      glow: soft ? 0.35 : 0,
      close: particleClose,
    });
  }

  // ---- Warm kinetic light, subtle bounce feel, and looping + release sounds
  fx.light({
    name: 'light', at: OPEN, pos: [0, H * 0.45],
    color: 'primary',
    intensity: (u) => 0.45 + 0.55 * squashAt(u) + 0.65 * Math.sin(rippleAt(u) * Math.PI) * ripGlow,
    radius: H * 1.6 + 0.8,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  if (!calm) {
    fx.feel({ at: OPEN + 0.04, shake: 0.05, zoom: 0.015 });
  }
  fx.sound('charge', { loop: true, pitch: 0.95 + 0.15 * relSpd, volume: 0.4 });
  fx.sound('rise', { when: 'stop', pitch: 1.15 * Math.pow(relSpd, 0.2), volume: 0.65 });
  fx.sound('pop', { when: 'stop', at: 0.04, pitch: 1.2, volume: 0.5 });
}

export default defineEffect({
  id: 'impact.spring-hopper-stick-bounce',
  title: 'Spring Hopper Stick Bounce',
  category: 'impact',
  kind: 'jolt',
  objects: ['pad', 'stick', 'coil'],
  use: 'A retro spring hopper stick squashes its steel coil into a tight stack of rings and springs apart in an upward ripple. Drive live compression with handle.set("load", 0..1) and call stop() on launch.',
  find: {
    en: ['spring hopper', 'pogo stick', 'coil spring', 'spring bounce', 'coil squash', 'rebound ripple', 'hop', 'spring compress'],
    zh: ['弹簧跳跳杆', '蹦蹦杆', '弹簧压缩', '弹簧回弹', '压缩弹簧', '弹跳杆'],
  },
  events: ['charge.gather', 'buff.speed'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  center: [0, 1.05],
  extent: 1.95,
  extentMax: 3.15,
  elemental: true,
  source: 'spring-hopper-stick-bounce/spring-stick-coil-squash',
  params: {
    coilTightness: {
      default: 6, min: 4, max: 7,
      about: 'Number of steel helical rings stacked in the hopper coil; rounded to a whole number.',
    },
    squashDepth: {
      default: 0.62, min: 0.25, max: 0.85,
      about: 'How deeply the rider\'s weight compresses the steel coil rings toward the foot plate.',
    },
    releaseSpeed: {
      default: 1, min: 0.55, max: 1.8,
      about: 'How briskly the compressed coil rings spring apart and ripple up toward the handle.',
    },
    stickHeight: {
      default: 2.2, min: 1.5, max: 3,
      about: 'Standing height of the spring hopper stick from rubber foot cap to T-handle, in units.',
    },
    coilWidth: {
      default: 0.34, min: 0.2, max: 0.52,
      about: 'Half-width of the stacked steel coil rings in units.',
    },
    rippleGlow: {
      default: 1, min: 0.3, max: 2,
      about: 'Brightness and weight of the upward rebound ripple ribbons and ring highlights.',
    },
    sparks: {
      default: 12, min: 0, max: 32,
      about: 'Metallic coil sparks popping off the compressing rings per second under gravity; 0 for none.',
    },
    dust: {
      default: 10, min: 0, max: 28,
      about: 'Ground dust puffs kicked out around the squishing rubber foot per second; 0 for none.',
    },
  },
  variants: {
    retroChrome: {
      about: 'Candy-red handle and rubber foot over gleaming silver-cyan steel coils with a deep snappy squash.',
      colors: ['#ff4757', '#3b4a6b', '#5ce1e6'],
      params: { squashDepth: 0.78, releaseSpeed: 1.45, coilTightness: 7 },
    },
    bouncyGold: {
      about: 'Springy brass-gold coil hopper with broad gleaming rings, bright ripple arcs and lively sparks.',
      colors: ['#ffc837', '#8c4b14', '#fff299'],
      params: { coilWidth: 0.46, rippleGlow: 1.75, sparks: 26 },
    },
    heavyPiston: {
      about: 'Tall heavy-duty emerald hopper compressing deeply with a slow elastic rebound, heavy dust and no sparks.',
      colors: ['#2ed573', '#164a3e', '#a8ff78'],
      params: { stickHeight: 2.75, squashDepth: 0.82, releaseSpeed: 0.65, dust: 24, sparks: 0 },
      parts: { sparks: { off: true } },
    },
    coilOnly: {
      about: 'Bare violet-magenta steel coil springing and rippling on its own, with the stick frame and pad hidden.',
      colors: ['#b56bff', '#4a1c8c', '#ff6bd6'],
      params: { coilWidth: 0.48, coilTightness: 7, rippleGlow: 1.8 },
      parts: { stick: { off: true }, pad: { off: true } },
    },
    miniHop: {
      about: 'Compact miniature spring hopper with four brisk rings, gentle squash and no ground dust.',
      scale: 0.68,
      speed: 1.3,
      params: { stickHeight: 1.65, coilTightness: 4, squashDepth: 0.45, dust: 0 },
      parts: { dust: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
