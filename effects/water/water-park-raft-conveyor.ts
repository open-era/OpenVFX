import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dockBelt, pusherArm, rubberRaft } from '../../shapes/water-water-park-raft-conveyor.ts';

type Params =
  | 'nudgeForce'
  | 'raftSpacing'
  | 'stackHeight'
  | 'raftSize'
  | 'beltSpeed'
  | 'splashCount'
  | 'mistCount';

const DURATION = 1.6;
const UP = Math.PI / 2;

// Chamfered rectangular conveyor deck outline normalized to dock half-width (`size: beltReveal * beltHalfW`).
const DOCK_OUTLINE: [number, number][] = [
  [-0.75, -0.036],
  [0.75, -0.036],
  [0.78, -0.018],
  [0.78, 0.042],
  [0.75, 0.058],
  [-0.75, 0.058],
  [-0.78, 0.042],
  [-0.78, -0.018],
];

/** Shared builder for normal and reduced-motion plays. `calm` removes wobble, bounce tilt and screen feel while keeping the clear stack-to-line conveyor motion. */
function make(fx: Fx<Params>, calm: boolean): void {
  const force = fx.p.nudgeForce;
  const spacing = fx.p.raftSpacing;
  const stackH = fx.p.stackHeight;
  const rScale = fx.p.raftSize;
  const bSpeed = fx.p.beltSpeed;
  const splashN = fx.p.splashCount;
  const mistN = fx.p.mistCount;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Dock geometry: lifted so the solid dock deck sits on the scene floor (y = 0) in 3D, with rafts stacked cleanly on top.
  const lift = 0.52 * k;
  const stackX = -0.96 * k;
  const beltY = -0.34 * k + lift;
  const raftHalfW = 0.54 * rScale * k;
  const raftHalfH = 0.4 * rScale * k;
  // Visible raft thickness is ~0.36*rScale; stacking at 0.33*stackH*rScale seats them snugly one on another with no air gap.
  const tierStep = 0.33 * stackH * rScale * k;
  const baseRaftY = 0.02 * k + lift;

  // Total rightward travel of the leading bottom raft, scaled by nudgeForce and beltSpeed so all 3 rafts separate cleanly.
  const leadTravel = (1.72 + 0.48 * force) * (0.78 + 0.22 * bSpeed) * k;
  const beltHalfW = (1.68 + 0.36 * force + 0.22 * spacing) * k;
  const beltCenterX = 0.22 * k + 0.14 * force * k;

  // Reveal curve for the dock belt: opens cleanly, holds through the raft rollout, closes synchronously with the rafts.
  const beltReveal = (u: number): number => {
    if (u < 0.08) return 0.3 + 0.7 * ease.outCubic(u / 0.08);
    if (u < 0.78) return 1;
    if (u >= 0.89) return 0;
    return 1 - ease.in((u - 0.78) / 0.11);
  };

  // 1. Wet loading dock and scrolling slatted conveyor belt (extruded 3D deck + front animated slat/water face).
  const dockAlpha = flat ? 1 : keys([0, 0.2], [0.08, 1], [0.78, 0.95], [0.9, 0]);
  fx.mesh({
    name: 'conveyorDock',
    at: 0,
    dur: 1.46,
    pos: [beltCenterX, 0, beltY],
    size: (u) => beltHalfW * beltReveal(u),
    geometry: { kind: 'extrude', outline: DOCK_OUTLINE, depth: 0.24, bevel: 0.014 },
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.45,
    emissive: soft ? 0.3 : 0,
    alpha: dockAlpha,
    fallback: 'none',
  });
  fx.shape(dockBelt, {
    name: 'conveyorDock',
    at: 0,
    dur: 1.46,
    facing: 'upright',
    pos: (u) => [beltCenterX, beltY, 0.13 * beltHalfW * beltReveal(u)],
    size: [beltHalfW, 0.44 * k],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.38,
    alpha: dockAlpha,
    p: {
      scroll: calm ? ramp(0, 1.5 * bSpeed) : ramp(0, 3.8 * bSpeed),
      reveal: beltReveal,
      bloom: soft ? 0.85 : 0,
    },
  });

  // 2. Chunky brass pusher arm sliding in from the left, kissing the bottom raft flush at t = 0.26s, then retracting.
  const pushX = (u: number): number => {
    const startX = stackX - 0.86 * k;
    const contactX = stackX - raftHalfW * 1.15 - 0.12 * k + 0.12 * force * k;
    if (u < 0.32) return startX + (contactX - startX) * ease.outCubic(u / 0.32);
    if (u < 0.52) return contactX;
    return contactX + (startX - contactX) * ease.inOut((u - 0.52) / 0.48);
  };
  const pushReveal = (u: number): number => {
    if (u < 0.1) return ease.out(u / 0.1);
    if (u < 0.78) return 1;
    if (u >= 0.93) return 0;
    return 1 - ease.in((u - 0.78) / 0.15);
  };

  const pushAlpha = flat ? 1 : keys([0, 0], [0.1, 1], [0.78, 0.95], [0.94, 0]);
  for (const slice of [-1, 1] as const) {
    fx.shape(pusherArm, {
      name: 'brassPusher',
      at: 0.02,
      dur: 0.86,
      facing: 'upright',
      pos: (u) => [pushX(u), baseRaftY - 0.02 * k, slice * 0.045 * rScale * k],
      size: [0.54 * rScale * k, 0.32 * rScale * k],
      color: slice < 0 ? 'secondary' : 'accent',
      color2: 'core',
      color3: slice < 0 ? 'accent' : 'secondary',
      glow: slice < 0 ? 0 : 0.45,
      alpha: pushAlpha,
      p: {
        reveal: pushReveal,
        bloom: slice > 0 && soft ? 0.8 : 0,
      },
    });
  }

  // 3. Three stacked rubber rafts that slip apart into a clearly spaced single line and roll along the belt.
  const raftDur = 1.48;
  const raftConfigs: readonly {
    tier: number;
    nudgeAt: number;
    dropAt: number;
    color: Role;
    color3: Role;
    lineOffset: number;
  }[] = [
    { tier: 0, nudgeAt: 0.18, dropAt: 0.18, color: 'primary', color3: 'secondary', lineOffset: 0 },
    { tier: 1, nudgeAt: 0.28, dropAt: 0.26, color: 'accent', color3: 'primary', lineOffset: spacing * k },
    { tier: 2, nudgeAt: 0.38, dropAt: 0.35, color: 'accent', color3: 'primary', lineOffset: spacing * 2 * k },
  ];

  // Draw bottom -> middle -> top so stacked rafts layer naturally from the dock upward.
  for (const cfg of raftConfigs) {
    const startY = baseRaftY + cfg.tier * tierStep;
    const endX = stackX + Math.max(0.32 * k, leadTravel - cfg.lineOffset);

    const raftX = (u: number): number => {
      if (u < cfg.nudgeAt) {
        const idle = calm ? 0 : 0.015 * Math.sin(u * 24 + cfg.tier * 1.4);
        return stackX + idle;
      }
      const p = Math.min(1, (u - cfg.nudgeAt) / (0.86 - cfg.nudgeAt));
      // Brisk initial slip off the stack, then steady rolling carry down the wet belt.
      const slip = 0.38 * ease.outCubic(Math.min(1, p / 0.36));
      const roll = 0.62 * Math.max(0, (p - 0.14) / 0.86);
      return stackX + (endX - stackX) * Math.min(1, slip + roll);
    };

    const raftY = (u: number): number => {
      const slatBob = calm || u < cfg.dropAt + 0.14 ? 0 : 0.024 * Math.abs(Math.sin(u * 26 * bSpeed + cfg.tier));
      if (cfg.tier === 0) {
        const nudgeHop = calm || u < cfg.nudgeAt || u > cfg.nudgeAt + 0.12 ? 0 : 0.05 * Math.sin(((u - cfg.nudgeAt) / 0.12) * Math.PI);
        return baseRaftY + nudgeHop + slatBob;
      }
      if (u < cfg.dropAt) return startY;
      const dropSpan = 0.14;
      if (u < cfg.dropAt + dropSpan) {
        const t = (u - cfg.dropAt) / dropSpan;
        return baseRaftY + (startY - baseRaftY) * (1 - ease.in(t));
      }
      // Subtle pneumatic bounce upon landing on the wet rollers.
      const bounceSpan = 0.11;
      const bt = (u - (cfg.dropAt + dropSpan)) / bounceSpan;
      if (!calm && bt >= 0 && bt < 1) {
        return baseRaftY + 0.08 * stackH * Math.sin(bt * Math.PI) * (1 - 0.3 * bt);
      }
      return baseRaftY + slatBob;
    };

    const raftRot = (u: number): number => {
      if (calm) return 0;
      if (cfg.tier === 0) {
        if (u > cfg.nudgeAt && u < cfg.nudgeAt + 0.14) {
          return -0.14 * Math.sin(((u - cfg.nudgeAt) / 0.14) * Math.PI);
        }
        return 0;
      }
      if (u > cfg.dropAt && u < cfg.dropAt + 0.16) {
        return -0.24 * Math.sin(((u - cfg.dropAt) / 0.16) * Math.PI);
      }
      return 0;
    };

    const raftSquish = (u: number): number => {
      if (calm) return 0;
      if (cfg.tier === 0 && u > cfg.nudgeAt && u < cfg.nudgeAt + 0.12) {
        return -0.65 * Math.sin(((u - cfg.nudgeAt) / 0.12) * Math.PI);
      }
      const landU = cfg.dropAt + 0.14;
      if (cfg.tier > 0 && u > landU && u < landU + 0.1) {
        return 0.85 * Math.sin(((u - landU) / 0.1) * Math.PI);
      }
      return 0;
    };

    const raftScale = (u: number): number => {
      if (u < 0.08) return 0.35 + 0.65 * ease.outBack(u / 0.08);
      if (u < 0.8) return 1;
      if (u >= 0.92) return 0;
      return 1 - ease.in((u - 0.8) / 0.12);
    };

    const jitterZ = fx.rand.range(-0.02, 0.02) * rScale * k;
    const raftAlpha = flat ? 1 : keys([0, 0.2], [0.08, 1], [0.8, 0.96], [0.93, 0]);
    for (const slice of [-1, 0, 1] as const) {
      const zOff = jitterZ + slice * 0.08 * rScale * k;
      fx.shape(rubberRaft, {
        name: 'rafts',
        at: 0,
        dur: raftDur,
        facing: 'upright',
        pos: (u) => [raftX(u), raftY(u), zOff],
        rot: raftRot,
        size: [raftHalfW, raftHalfH],
        color: slice < 0 ? cfg.color3 : cfg.color,
        color2: 'core',
        color3: slice < 0 ? cfg.color : cfg.color3,
        glow: slice > 0 ? 0.42 : 0,
        alpha: raftAlpha,
        p: {
          scale: raftScale,
          squish: raftSquish,
          sheen: 0.9 + 0.25 * force,
          bloom: slice > 0 && soft ? 0.78 : 0,
        },
      });
    }
  }

  // 4. Gleaming wet-dock water-sheet wake ribbon trailing behind the nudged single-file rafts.
  const wakeWidth = (0.12 + 0.03 * rScale) * k;
  fx.ribbon({
    name: 'waterWake',
    at: 0.24,
    dur: 1.14,
    segments: 22,
    color: ['accent', 'primary', 'core'],
    glow: 0.72,
    alpha: flat ? 1 : keys([0, 0], [0.14, 0.85], [0.72, 0.72], [0.91, 0]),
    head: ramp(0, 1, ease.outCubic),
    tail: keys([0, 0], [0.42, 0.05], [0.91, 1]),
    width: keys([0, 0], [0.16, wakeWidth], [0.68, wakeWidth * 0.82], [0.9, 0]),
    taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.5,
    path: (s, u) => {
      const x = stackX + leadTravel * s;
      const ripple = calm ? 0 : 0.03 * Math.sin(s * 14 - u * 12);
      return [x, beltY + 0.2 * k + ripple, 0.24 * rScale * k + 0.06 * k * Math.sin(s * Math.PI)];
    },
  });

  // 5. Crisp water droplets kicked up from the wet slats on the nudge and each raft landing, falling under real gravity.
  if (splashN > 0) {
    const totalDrops = Math.max(1, Math.round(splashN * fx.intensity));
    const dropSizeOver = pix
      ? keys([0, 0.5], [0.16, 1], [0.68, 0.8], [1, 0])
      : keys([0, 0.35], [0.18, 1], [0.72, 0.82], [1, 0.12]);

    fx.sprites({
      name: 'splashDrops',
      at: 0.26,
      emit: 0.42,
      sprite: 'drop',
      count: totalDrops,
      life: [0.34, 0.56],
      from: { shape: 'line', from: [stackX + 0.16 * k, beltY + 0.24 * k], to: [stackX + 0.86 * k, beltY + 0.26 * k] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * rScale * k * (0.4 + p.u),
      dir: UP - 0.28,
      spread: calm ? 0.85 : 1.55,
      speed: [1.55 * (0.75 + 0.25 * force), 3.15 * (0.75 + 0.25 * force)],
      drag: 1.45,
      gravity: 6.5,
      size: [0.062 * k, 0.11 * k],
      aspect: [1.1, 1.8],
      sizeOver: dropSizeOver,
      alphaOver: pix ? undefined : fade(0.06, 0.38),
      rot: 'velocity',
      color: ['accent', 'primary', 'core'],
      glow: 0.72,
    });
  }

  // 6. Wet conveyor spray mist curling off the rolling slatted belt under gentle gravity.
  if (mistN > 0) {
    const mistSizeOver = pix
      ? keys([0, 0.45], [0.18, 1], [0.68, 0.8], [1, 0])
      : keys([0, 0.3], [0.22, 1], [0.74, 0.88], [1, 0.12]);

    fx.sprites({
      name: 'foamMist',
      at: 0.28,
      emit: 0.52,
      sprite: 'puff',
      count: Math.max(1, Math.round(mistN * fx.intensity)),
      life: [0.38, 0.6],
      from: { shape: 'line', from: [stackX, beltY + 0.2 * k], to: [stackX + leadTravel * 0.85, beltY + 0.2 * k] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * rScale * k * (0.3 + p.u),
      dir: UP - 0.2,
      spread: 1.4,
      speed: [0.6 * bSpeed, 1.35 * bSpeed],
      drag: 2.3,
      gravity: 1.95,
      size: [0.095 * k, 0.18 * k],
      sizeOver: mistSizeOver,
      alphaOver: pix ? undefined : fade(0.12, 0.44),
      wobble: calm ? undefined : { amp: 0.06, freq: 1.5 },
      color: ['secondary', 'primary', 'accent'],
      glow: 0.32,
    });
  }

  // 7. Warm loading-dock overhead lamp highlighting the stacked rubber rims and rolling belt.
  fx.light({
    name: 'dockLamp',
    at: 0,
    dur: 1.46,
    pos: [stackX * 0.35 + beltCenterX * 0.65, 0.78 * k + lift],
    color: 'accent',
    intensity: keys([0, 0.3], [0.16, 1.05], [0.78, 0.9], [0.94, 0]),
    radius: (2.6 + 1.1 * force) * k,
  });

  // Mechanical brass nudge feel & timed dock/splash sounds.
  if (!calm) {
    fx.feel({ at: 0.26, shake: 0.11 * (0.7 + 0.3 * force), zoom: 0.018 });
  }
  fx.sound('whoosh', { at: 0.08, volume: 0.42, pitch: 0.92 });
  fx.sound('pop', { at: 0.26, volume: 0.56, pitch: 0.85 + 0.18 * force });
  fx.sound('sweep', { at: 0.48, volume: 0.44, pitch: 1.0 + 0.12 * bSpeed });
}

export default defineEffect({
  id: 'water.water-park-raft-conveyor',
  title: 'Water Park Raft Conveyor',
  category: 'water',
  kind: 'debris',
  use: 'A brass dock pusher nudges a three-raft rubber stack so the tubes slip apart into a single line rolling onto a wet slatted conveyor belt; place at the loading dock.',
  find: {
    en: [
      'water park raft conveyor',
      'rubber raft stack',
      'raft nudge',
      'water slide loader',
      'conveyor belt rafts',
      'inflatable tube conveyor',
      'loading dock belt',
      'water park machinery',
    ],
    zh: ['水上乐园皮筏传送带', '充气筏堆叠', '滑道送料', '皮筏推杆', '水上滑梯传送带'],
  },
  events: ['water.splash', 'spawn', 'ui.confirm'],
  source: 'water-park-raft-conveyor/rubber-raft-stack-nudge',
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  // At nudgeForce 1.75, beltSpeed 1.8, raftSize 1.4 and stackHeight 1.6, the widened belt quad and lead raft reach ~3.15 from center [0.22, 0.2].
  extentMax: 3.6,
  center: [0.22, 0.2],
  elemental: true,
  params: {
    nudgeForce: {
      default: 1,
      min: 0.5,
      max: 1.75,
      about: 'Strength of the brass pusher shove, driving how far the raft line rolls onto the belt and boosting splash height.',
    },
    raftSpacing: {
      default: 0.92,
      min: 0.62,
      max: 1.25,
      about: 'Horizontal gap between the three rubber rafts once they slip apart into a single line, in units.',
    },
    stackHeight: {
      default: 1,
      min: 0.6,
      max: 1.6,
      about: 'Vertical height of the initial three-raft stack at the loading dock and the bounce as each upper raft drops.',
    },
    raftSize: {
      default: 1,
      min: 0.65,
      max: 1.4,
      about: 'Overall scale of the three inflatable rubber rafts and the sliding brass pusher paddle.',
    },
    beltSpeed: {
      default: 1,
      min: 0.45,
      max: 1.8,
      about: 'Scrolling speed of the wet slatted conveyor belt and how briskly the rafts roll along it.',
    },
    splashCount: {
      default: 24,
      min: 0,
      max: 48,
      about: 'Water droplets splashed off the wet dock slats by the nudge and raft landings; 0 for none.',
    },
    mistCount: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Fine wet conveyor mist puffs curling off the rolling belt; 0 for none.',
    },
  },
  variants: {
    tropicalSlide: {
      about: 'Bright lagoon water-park dock: vibrant aqua and coral rafts launched briskly with generous splashes.',
      colors: ['#26d9e8', '#0e6e8c', '#ff7b47'],
      params: { nudgeForce: 1.35, splashCount: 38, mistCount: 20, beltSpeed: 1.3 },
    },
    lazyRiver: {
      about: 'Slow sun-warmed float dock: gentle brass nudge, wide spacing and calm emerald-gold rafts with light mist.',
      colors: ['#4cd97b', '#1b6e4e', '#ffd447'],
      speed: 0.72,
      params: { nudgeForce: 0.65, raftSpacing: 1.15, beltSpeed: 0.6, splashCount: 10, mistCount: 18 },
    },
    rushHour: {
      about: 'Fast-cycle wave-pool loader: tall stack of bold crimson-and-gold tubes shoved quickly onto a racing belt.',
      colors: ['#ff4f5e', '#8c1b35', '#ffc83d'],
      speed: 1.3,
      params: { stackHeight: 1.45, nudgeForce: 1.6, beltSpeed: 1.65, raftSize: 1.15, splashCount: 36 },
      shake: 1.5,
    },
    dryDock: {
      about: 'Maintenance dry-test cycle: amber-and-slate rafts sorted onto dry rollers with no water splash or mist.',
      colors: ['#f0a830', '#54667a', '#fff0b3'],
      params: { splashCount: 0, mistCount: 0, raftSpacing: 1.05, stackHeight: 1.2 },
      parts: { splashDrops: { off: true }, foamMist: { off: true } },
      sounds: { whoosh: 'pop' },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
