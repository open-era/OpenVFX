import { bump, clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pingAura, pingBadge } from '../../shapes/ping.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'dotSize' | 'ringCount' | 'hold' | 'ringReach' | 'ringWidth' | 'glowSize' | 'labelSize' | 'glints';

/** Full effect ceiling so max hold (1.25 s) finishes popping, holding and fading cleanly inside duration. */
const DURATION = 1.75;
const POP_DUR = 0.18;
const EXIT_DUR = 0.28;
/**
 * Height of the notification badge's centre above the floor, in effect units. In space the breathing glow pool and
 * the ripple rings lie on the floor while the badge stands upright above them; the play is declared centred at the
 * same height so flat 2D hosts cancel the lift exactly and keep the 2D sheet where it was.
 */
const FLOOR_LIFT = 0.32;

/** Shared builder; `calm` is the reduced-motion version: softer pop, gentler pulse, no sparkle spin. */
function make(fx: Fx<Params>, calm: boolean): void {
  const dotR = fx.p.dotSize;
  const ringCount = Math.max(1, Math.min(4, Math.round(fx.p.ringCount)));
  const holdDur = fx.p.hold;
  const ringReach = fx.p.ringReach;
  const ringWeight = fx.p.ringWidth;
  const glowR = fx.p.glowSize;
  const labelH = fx.p.labelSize;
  const glintCount = Math.round(fx.p.glints);

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const totalDur = Math.min(DURATION - 0.03, POP_DUR + holdDur + EXIT_DUR);
  const holdStart = POP_DUR / totalDur;
  const exitStart = (POP_DUR + holdDur) / totalDur;

  // ---- 1. Slow breathing hold glow behind the dot ----
  const glowAt = 0.05;
  const glowDur = Math.max(0.35, totalDur - glowAt);
  const glowExitStart = Math.max(0.35, (POP_DUR + holdDur - glowAt) / glowDur);
  const breathCycles = calm ? 1.0 : 1.5;
  if (flat) {
    // Flat themes have no see-through glow: six crisp breathing shine ticks that shrink cleanly to zero at exit.
    fx.shape(pingAura, {
      name: 'glow',
      space: 'ground',
      pos: [0, FLOOR_LIFT],
      at: glowAt,
      dur: glowDur,
      size: Math.max(dotR * 1.9, glowR * 0.96) * k,
      color: 'secondary',
      color2: 'accent',
      glow: 0,
      p: {
        flat: 1,
        inner: (u) => {
          const holdU = clamp01((u - 0.12) / Math.max(0.1, glowExitStart - 0.12));
          const breathe = 0.5 + (calm ? 0.04 : 0.09) * Math.sin(holdU * TAU * breathCycles);
          return breathe;
        },
        len: (u) => {
          if (u >= 0.92) return 0;
          const intro = ease.outCubic(clamp01(u / 0.16));
          const holdU = clamp01((u - 0.12) / Math.max(0.1, glowExitStart - 0.12));
          const pulse = 0.82 + (calm ? 0.1 : 0.24) * (0.5 + 0.5 * Math.sin(holdU * TAU * breathCycles));
          const exit = u > glowExitStart ? 1 - ease.inCubic(clamp01((u - glowExitStart) / (0.92 - glowExitStart))) : 1;
          return 0.24 * intro * pulse * exit;
        },
        thick: (u) => {
          if (u >= 0.86) return 0;
          const intro = ease.outCubic(clamp01(u / 0.14));
          const exit = u > glowExitStart ? 1 - ease.in(clamp01((u - glowExitStart) / (0.86 - glowExitStart))) : 1;
          const t = 0.12 * intro * exit;
          return t < 0.072 ? 0 : t;
        },
      },
    });
  } else {
    fx.shape(pingAura, {
      name: 'glow',
      space: 'ground',
      pos: [0, FLOOR_LIFT],
      at: glowAt,
      dur: glowDur,
      size: (u) => {
        const intro = ease.outCubic(clamp01(u / 0.16));
        const holdU = clamp01((u - 0.12) / Math.max(0.1, glowExitStart - 0.12));
        const breathe = 0.88 + (calm ? 0.06 : 0.15) * Math.sin(holdU * TAU * breathCycles);
        return glowR * k * intro * breathe;
      },
      color: 'secondary',
      color2: 'accent',
      glow: 0.9,
      alpha: (u) => {
        const intro = ease.out(clamp01(u / 0.16));
        const holdU = clamp01((u - 0.12) / Math.max(0.1, glowExitStart - 0.12));
        const breathe = 0.44 + (calm ? 0.1 : 0.24) * (0.5 + 0.5 * Math.sin(holdU * TAU * breathCycles));
        const exit = u > glowExitStart ? 1 - ease.inOut(clamp01((u - glowExitStart) / (1 - glowExitStart))) : 1;
        return intro * breathe * exit;
      },
      p: { flat: 0, power: 1.9 },
    });
  }

  // ---- 2. Concentric thin ripple rings expanding outward 0.15 s apart ----
  const ringColors: readonly (readonly [Role, Role])[] = [
    ['accent', 'primary'],
    ['secondary', 'accent'],
    ['primary', 'accent'],
    ['accent', 'secondary'],
  ];
  const ringDur = calm ? 0.62 : 0.54;
  for (let i = 0; i < ringCount; i += 1) {
    const at = 0.03 + i * 0.15;
    if (at + 0.12 < totalDur) {
      const dur = Math.min(ringDur, totalDur - at);
      const [c0, c1] = ringColors[i % ringColors.length] ?? ['accent', 'primary'];
      const reach = ringReach * (0.9 + 0.1 * (i / Math.max(1, ringCount - 1))) * k;
      if (flat) {
        const startW = Math.min(0.24, 0.14 * ringWeight);
        const minW = 0.085;
        fx.shape(solidRing, {
          name: 'rings',
          space: 'ground',
          pos: [0, FLOOR_LIFT],
          at,
          dur,
          size: reach,
          color: c0,
          color2: c1,
          glow: 0,
          p: {
            radius: ramp(Math.min(0.32, (dotR * 0.85) / Math.max(0.4, reach)), 0.92, ease.outCubic),
            width: (u) => {
              if (u >= 0.84) return 0;
              const w = startW + (minW - startW) * ease.out(u / 0.84);
              return w;
            },
          },
        });
      } else {
        const startW = Math.min(0.16, 0.088 * ringWeight);
        fx.shape(ring, {
          name: 'rings',
          space: 'ground',
          pos: [0, FLOOR_LIFT],
          at,
          dur,
          size: reach,
          color: c0,
          color2: c1,
          glow: 0.85,
          alpha: keys([0, 0.92], [0.22, 0.82], [0.72, 0.35], [1, 0]),
          p: {
            radius: ramp(Math.min(0.3, (dotR * 0.82) / Math.max(0.4, reach)), 0.94, ease.outCubic),
            width: ramp(startW, Math.max(0.016, startW * 0.22), ease.out),
            bloom: calm ? 0.5 : 0.9,
          },
        });
      }
    }
  }

  // ---- 3. Central notification dot popping in with an overshoot, holding, then exiting cleanly ----
  const badgeQuad = dotR * 1.38 * k;
  const popCurve = calm
    ? keys([0, 0.34], [0.55, 1.08], [1, 1])
    : keys([0, 0.3], [0.46, 1.28], [0.74, 0.95], [1, 1]);
  fx.shape(pingBadge, {
    name: 'dot',
    // Upright plate standing at the centre of the floor rings, fixed in the scene and leaning slightly back.
    pos: [0, FLOOR_LIFT, -FLOOR_LIFT],
    facing: [0, 0.22, 0.975],
    at: 0,
    dur: totalDur,
    size: (u) => {
      if (u <= holdStart) {
        return badgeQuad * popCurve(clamp01(u / Math.max(0.01, holdStart)));
      }
      if (u <= exitStart) {
        const holdU = clamp01((u - holdStart) / Math.max(0.01, exitStart - holdStart));
        const pulse = 1 + (calm ? 0.02 : 0.045) * Math.sin(holdU * TAU * breathCycles);
        return badgeQuad * pulse;
      }
      const exitU = clamp01((u - exitStart) / Math.max(0.01, 1 - exitStart));
      if (flat) {
        return badgeQuad * keys([0, 1], [0.55, 0.72], [0.85, 0.26], [0.86, 0])(exitU);
      }
      return badgeQuad * (1 - 0.35 * ease.in(exitU));
    },
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.65 : 0,
    alpha: flat
      ? 1
      : (u) => {
          if (u <= exitStart) return clamp01(u / 0.018);
          return 1 - ease.inCubic(clamp01((u - exitStart) / Math.max(0.01, 1 - exitStart)));
        },
    p: { radius: 0.72, rim: 0.3, glint: 1, bloom: calm ? 0.45 : 0.95 },
  });

  // ---- 4. Polite shimmer glints twinkling gently around the badge ----
  if (glintCount >= 1) {
    const glintSpread = Math.max(0.35, dotR * 1.45);
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at: 0.06,
      count: glintCount * fx.intensity,
      emit: Math.min(0.45, holdDur * 0.45),
      life: [0.34, Math.min(0.62, totalDur * 0.45)],
      from: { shape: 'ring', r: glintSpread, at: [0, FLOOR_LIFT] },
      // Spatial cloud around the upright badge: the sphere matches the 2D ring radius and fans out in depth.
      flight: { from3d: { shape: 'sphere', at: [0, FLOOR_LIFT, -FLOOR_LIFT], r: glintSpread }, tilt: 0.55 },
      depthOffset: (p) => (p.r[0] - 0.5) * 0.62 * (0.35 + 0.65 * p.u),
      speed: [0.45 * k, 1.15 * k],
      drag: 3.4,
      gravity: -0.65,
      size: [0.09, 0.17],
      sizeOver: bump(0.28),
      rot: [0, TAU],
      spin: calm ? 0 : [-2.5, 2.5],
      alphaOver: fade(0.1, 0.38),
      color: ['accent', 'core'],
      glow: soft ? 0.95 : 0.15,
    });
  }

  // ---- 5. Optional sliding label beside the dot (hidden automatically when the game passes no text) ----
  const labelAt = 0.08;
  const labelDur = Math.max(0.35, totalDur - labelAt);
  const labelIn = Math.min(0.36, 0.22 / labelDur);
  const labelExitStart = Math.max(0.42, (POP_DUR + holdDur - labelAt) / labelDur);
  const startX = dotR * k + 0.18;
  const restX = dotR * k + 0.42 + labelH * 0.78;
  fx.text({
    name: 'label',
    at: labelAt,
    dur: labelDur,
    color: 'primary',
    size: (u) => {
      if (u <= labelIn) return labelH * (0.72 + 0.28 * ease.outCubic(clamp01(u / labelIn)));
      if (u <= labelExitStart) return labelH;
      const exitU = clamp01((u - labelExitStart) / Math.max(0.01, 1 - labelExitStart));
      if (flat) {
        return labelH * keys([0, 1], [0.55, 0.72], [0.84, 0.28], [0.85, 0])(exitU);
      }
      return labelH * (1 - 0.12 * ease.in(exitU));
    },
    pos: (u) => {
      const slide = ease.outCubic(clamp01(u / labelIn));
      const driftOut = u > labelExitStart ? 0.14 * ease.in(clamp01((u - labelExitStart) / (1 - labelExitStart))) : 0;
      return [startX + (restX - startX) * slide + driftOut, FLOOR_LIFT];
    },
    alpha: flat
      ? fade(0.05, 0)
      : (u) => {
          if (u <= labelIn) return ease.out(clamp01(u / labelIn));
          if (u <= labelExitStart) return 1;
          return 1 - ease.inCubic(clamp01((u - labelExitStart) / Math.max(0.01, 1 - labelExitStart)));
        },
  });

  // ---- 6. Subtle UI light & polite chime ----
  fx.light({
    name: 'glow',
    pos: [0, FLOOR_LIFT],
    dur: totalDur,
    color: 'primary',
    radius: Math.max(1.4, ringReach * 1.35),
    intensity: (u) => {
      const intro = ease.out(clamp01(u / 0.14));
      const exit = u > exitStart ? 1 - ease.in(clamp01((u - exitStart) / Math.max(0.01, 1 - exitStart))) : 1;
      const pulse = 0.55 + 0.2 * Math.sin(u * TAU * breathCycles);
      return (calm ? 0.65 : 0.9) * intro * pulse * exit;
    },
  });

  fx.sound('pop', { at: 0, volume: 0.55, pitch: 1.35 });
  fx.sound('sparkle', { at: 0.12, volume: 0.45, pitch: 1.24 });
}

export default defineEffect({
  id: 'ui.notification',
  title: 'Notification ping',
  category: 'ui',
  use: 'A polite HUD attention ping for a new message, quest update or saved game: place on the badge or icon and pass optional text to slide a label beside it.',
  find: {
    en: ['notification', 'ping', 'badge', 'hud alert', 'quest update', 'new message', 'saved game', 'ui dot', 'indicator'],
    zh: ['通知提示', '红点提示', '消息提醒', '任务更新', '存档提示', '界面提示', '徽章闪烁'],
  },
  events: ['checkpoint', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  center: [0.25, FLOOR_LIFT],
  // At ringReach 2.0, dotSize 0.48 and labelSize 0.72, rings reach 2.25 left of center [0.25, 0] and label reaches ~2.2 right.
  extentMax: 2.5,
  needs: ['text'],
  params: {
    dotSize: { default: 0.28, min: 0.14, max: 0.48, about: 'Radius of the central notification dot, in units.' },
    ringCount: { default: 2, min: 1, max: 4, about: 'Number of thin concentric rings rippling out 0.15 s apart; rounded to a whole number.' },
    hold: { default: 1.0, min: 0.35, max: 1.25, about: 'Seconds the dot, slow glow and label stay visible before fading out.' },
    ringReach: { default: 1.25, min: 0.65, max: 2.0, about: 'How far the ripple rings expand from the dot, in units.' },
    ringWidth: { default: 1, min: 0.5, max: 2.0, about: 'Thickness of the ripple rings; 2 is twice as bold.' },
    glowSize: { default: 0.85, min: 0.4, max: 1.5, about: 'Size of the slow breathing glow held behind the dot, in units.' },
    labelSize: { default: 0.42, min: 0.24, max: 0.72, about: 'Height of the optional sliding label beside the dot, in units.' },
    glints: { default: 6, min: 0, max: 16, about: 'Small UI shimmer glints twinkling around the dot; 0 for none.' },
  },
  variants: {
    quest: {
      about: 'A warm golden quest-update ping: three wide ripples, shimmering amber glints and a lingering hold.',
      colors: ['#ffd24c', '#e6841c', '#fff6c2'],
      params: { dotSize: 0.32, ringCount: 3, hold: 1.2, ringReach: 1.55, glints: 12 },
      pitch: 1.08,
    },
    saved: {
      about: 'A calm emerald save-game confirmation: a single compact ripple, gentle breathing glow and brief polite hold.',
      colors: ['#4cf098', '#159e72', '#d2ffe6'],
      params: { dotSize: 0.24, ringCount: 1, hold: 0.8, ringReach: 0.95, glowSize: 0.7, glints: 4 },
      volume: 0.75,
      pitch: 0.94,
    },
    unread: {
      about: 'A crisp coral new-message badge: larger dot, three bold rings and no sparkles for clean inbox alerts.',
      colors: ['#ff5470', '#b81d4e', '#ffd4dc'],
      params: { dotSize: 0.38, ringCount: 3, ringWidth: 1.5, hold: 1.05 },
      parts: { glints: { off: true } },
      pitch: 1.18,
    },
    minimal: {
      about: 'An understated silver dot-and-ring ping with no label and no glints, for quiet interface nudges.',
      colors: ['#d8ecff', '#6ca4d9', '#ffffff'],
      params: { dotSize: 0.22, ringCount: 2, hold: 0.65, ringReach: 0.9, glowSize: 0.6 },
      parts: { label: { off: true }, glints: { off: true } },
      volume: 0.65,
    },
    urgent: {
      about: 'An attention-grabbing magenta-violet system notice: four wide bold ripples, larger label and lively glints.',
      colors: ['#ff4fd8', '#6e3bff', '#ffe066'],
      params: { dotSize: 0.36, ringCount: 4, ringReach: 1.75, ringWidth: 1.6, labelSize: 0.56, glints: 12, hold: 1.25 },
      volume: 1.2,
      pitch: 1.12,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
