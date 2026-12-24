import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { tripodRig } from '../../shapes/tech-tripod-leg-spread.ts';

type Params =
  | 'lockSnap'
  | 'legSpeed'
  | 'glintSize'
  | 'spreadAngle'
  | 'rigScale'
  | 'arcWidth'
  | 'sparkCount'
  | 'dustCount';

const UP = Math.PI / 2;
// Total one-shot duration in seconds.
const DUR = 1.4;
// Extra quad margin for soft rings so their glow never clips against quad borders.
const RING_ROOM = 1.25;

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const snap = fx.p.lockSnap;
  const speed = fx.p.legSpeed;
  const gSize = fx.p.glintSize;
  const spread = fx.p.spreadAngle;
  const scale = fx.p.rigScale;
  const k = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;

  const hot: Role = onLight ? 'accent' : 'core';
  const sparkPaint: readonly Role[] = onLight ? ['accent', 'primary'] : ['core', 'accent'];
  const dustPaint: readonly Role[] = ['secondary', 'accent', 'primary'];
  const arcPaint: readonly Role[] = onLight ? ['secondary', 'accent', 'primary'] : ['secondary', 'accent', 'core'];

  // Subtle per-play stance lean & lock timing jitter so every play feels mechanical and alive.
  const lean = calm ? 0 : (fx.rand.next() - 0.5) * 0.14;
  const shiftX = (fx.rand.next() - 0.5) * 0.12;

  // Timing of the leg swing and mechanical lock click, controlled cleanly by `legSpeed`.
  const openTime = clamp01(0.32 / speed) * DUR;
  const lockAt = Math.max(0.18, Math.min(0.66, openTime));
  const rigDur = DUR * 0.9;
  const quad = scale * 1.18;
  const hubY = 0.04 * scale + 0.38 * quad;
  const legLen = 1.1 * quad;
  const footY = hubY - Math.cos(spread + 0.06) * legLen;
  const footX = Math.sin(spread + 0.06) * legLen;

  // Clean opening/closing scale for flat themes (no alpha ghosts or pixel checkers).
  const flatExit = (u: number): number => {
    const enter = ease.outCubic(clamp01(u / 0.08));
    const leave = 1 - ease.inCubic(clamp01((u - 0.76) / 0.17));
    const s = enter * leave;
    return flat && s < 0.28 ? 0 : s;
  };
  const softFade = keys([0, 0], [0.06, 1], [0.74, 1], [0.93, 0], [1, 0]);

  // ---- 1. Ground-plane stance ring where the tripod feet plant on the cobbled square ----
  const padAt = Math.max(0.08, lockAt - 0.04);
  const padDur = Math.min(DUR - 0.14 - padAt, 0.78);
  const padSize = Math.max(0.7, footX * 1.16);
  const padW = Math.max(0.08 * chunk, pix ? 0.11 / Math.max(padSize, 0.4) : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'stance', at: padAt, dur: padDur, space: 'ground', pos: [shiftX, footY],
      size: (u) => padSize * (0.45 + 0.55 * ease.outCubic(clamp01(u / 0.24))),
      color: 'secondary', color2: 'accent', glow: 0,
      p: { radius: 0.84, width: keys([0, padW], [0.65, padW * 0.85], [0.9, 0], [1, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'stance', at: padAt, dur: padDur, space: 'ground', pos: [shiftX, footY],
      size: (u) => padSize * RING_ROOM * (0.45 + 0.55 * ease.outCubic(clamp01(u / 0.24))),
      color: 'secondary', color2: 'accent', glow: 1,
      alpha: keys([0, 0], [0.14, 0.86], [0.62, 0.55], [0.88, 0], [1, 0]),
      p: { radius: 0.84 / RING_ROOM, width: 0.095 / RING_ROOM, bloom: 0.72 },
    });
  }

  // ---- 2. Mechanical leg-tip sweep arc ribbons tracing the outward swing into lock ----
  const arcW = fx.p.arcWidth;
  if (arcW > 0) {
    const arcDur = Math.min(DUR - 0.22, lockAt + 0.34);
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'arcs', at: 0.04, dur: arcDur,
        path: (s, u) => {
          const swingU = clamp01((u * arcDur) / Math.max(lockAt, 0.12));
          const maxA = (0.06 + spread) * ease.inOut(swingU);
          const a = 0.06 + s * (maxA - 0.06);
          const r = legLen * (0.86 + 0.12 * s);
          return [shiftX + side * Math.sin(a) * r, hubY - Math.cos(a) * r];
        },
        head: (u) => ease.outCubic(clamp01(u / 0.52)),
        tail: (u) => ease.inCubic(clamp01((u - 0.4) / 0.52)),
        width: (u) => 0.15 * arcW * scale * keys([0, 0], [0.16, 1], [0.7, 0.72], [0.94, 0], [1, 0])(u),
        taper: (s) => Math.sin(s * Math.PI),
        color: arcPaint,
        alpha: 0.94,
        glow: soft ? 0.92 : 0,
        segments: 16,
      });
    }
  }

  // ---- 3. The unfolding 3-legged tripod with smooth swing, crisp clamp overshoot snap & running catch glint ----
  fx.shape(tripodRig, {
    name: 'tripod', dur: rigDur, pos: [shiftX, 0.04 * scale],
    size: (u) => quad * (flat ? flatExit(u) : 0.92 + 0.08 * ease.outCubic(clamp01(u / 0.12))),
    rot: (u) => lean * ease.outCubic(clamp01((u * rigDur) / Math.max(lockAt, 0.1))),
    color: 'primary', color2: 'secondary', color3: hot,
    glow: soft ? 0.68 : 0,
    alpha: flat ? 1 : softFade,
    p: {
      open: (u) => {
        const t = u * rigDur;
        const p = clamp01(t / Math.max(lockAt, 0.1));
        if (p < 1) return ease.inOut(p);
        // Crisp damped overshoot bounce right when the leg clamp clicks into place.
        const after = clamp01((t - lockAt) / 0.24);
        const bounce = calm ? 0 : Math.sin(after * Math.PI * 2) * (1 - after) * 0.1 * snap;
        return 1 + bounce;
      },
      spread,
      glint: (u) => {
        const t = u * rigDur;
        return clamp01((t - lockAt * 0.85) / 0.44);
      },
      glintSize: gSize,
      bloom: soft ? 0.88 : 0,
    },
  });

  // ---- 4. Sharp metallic lock-click ring snapping out of the crown clamp ----
  const clickDur = Math.min(DUR - 0.14 - lockAt, 0.34);
  const clickSize = (0.64 + 0.26 * snap) * scale;
  const clickFlatW = Math.max(0.085 * chunk, pix ? 0.11 / Math.max(clickSize, 0.35) : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing', at: lockAt, dur: clickDur, pos: [shiftX, hubY - 0.04 * scale],
      size: clickSize, color: 'accent', color2: 'primary', glow: 0,
      p: { radius: ramp(0.22, 0.92, ease.outCubic), width: ramp(clickFlatW, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing', at: lockAt, dur: clickDur, pos: [shiftX, hubY - 0.04 * scale],
      size: clickSize * RING_ROOM, color: 'accent', color2: hot, glow: 1,
      alpha: keys([0, 0], [0.12, 0.96], [0.74, 0], [1, 0]),
      p: {
        radius: ramp(0.2 / RING_ROOM, 0.92 / RING_ROOM, ease.outCubic),
        width: ramp(0.13 / RING_ROOM, 0.03 / RING_ROOM, ease.out),
        bloom: 0.82,
      },
    });
  }

  // ---- 5. Metallic click sparks & catch glints snapping off the hinge and mid-leg clamps ----
  const sparkN = Math.round(fx.p.sparkCount * k);
  if (sparkN > 0) {
    const sparkLifeMax = Math.min(0.34, Math.max(0.18, DUR - 0.16 - lockAt));
    fx.sprites({
      name: 'glints', at: lockAt, sprite: 'spark', count: Math.max(4, Math.round(sparkN * 0.65)), emit: 0.04,
      life: [sparkLifeMax * 0.55, sparkLifeMax],
      from: { shape: 'ring', r: 0.18 * scale, at: [shiftX, hubY - 0.04 * scale] },
      speed: [1.7 * snap, 3.4 * snap], gravity: 6.5, drag: 2.6,
      size: [0.055 * Math.sqrt(gSize), 0.092 * Math.sqrt(gSize)], aspect: [1.8, 3.2], rot: 'velocity',
      sizeOver: pix ? keys([0, 0.6], [0.22, 1], [0.75, 0.7], [1, 0]) : keys([0, 0.42], [0.18, 1], [1, 0]),
      alpha: pix ? 1 : 0.96, alphaOver: pix ? undefined : fade(0.05, 0.42),
      color: sparkPaint, glow: soft ? 1 : 0,
    });
    // Bright metallic star glints flashing along the left & right leg catches.
    const catchY = hubY - Math.cos(spread + 0.06) * legLen * 0.46;
    const catchX = Math.sin(spread + 0.06) * legLen * 0.46;
    fx.sprites({
      name: 'glints', at: lockAt + 0.05, sprite: 'flare', count: Math.max(4, Math.round(sparkN * 0.35)), emit: 0.08,
      life: [sparkLifeMax * 0.5, sparkLifeMax * 0.85],
      from: { shape: 'line', from: [shiftX - catchX, catchY], to: [shiftX + catchX, catchY] },
      dir: UP, spread: 2.4, speed: [0.65, 1.5], gravity: 4.0, drag: 2.4,
      size: [0.082 * Math.sqrt(gSize), 0.14 * Math.sqrt(gSize)],
      sizeOver: pix ? keys([0, 0.5], [0.22, 1], [1, 0]) : keys([0, 0.35], [0.2, 1], [1, 0]),
      rot: [-0.4, 0.4], spin: calm ? 0 : [-4, 4],
      alpha: pix ? 1 : 0.96, alphaOver: pix ? undefined : fade(0.06, 0.42),
      color: sparkPaint, glow: soft ? 1 : 0,
    });
  }

  // ---- 6. Cobble dust puffs kicked up where the tripod feet plant on the square ----
  const dustN = Math.round(fx.p.dustCount * k);
  if (dustN > 0) {
    const dustAt = Math.min(DUR - 0.42, lockAt + 0.02);
    const dustLifeMax = Math.min(0.4, Math.max(0.22, DUR - 0.16 - dustAt));
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'footDust', at: dustAt, sprite: 'puff', count: Math.max(3, Math.round(dustN * 0.5)), emit: 0.05,
        life: [dustLifeMax * 0.55, dustLifeMax],
        from: { shape: 'disc', r: 0.13 * scale, at: [shiftX + side * footX, footY + 0.05] },
        dir: UP - side * 0.55, spread: 1.0, speed: [0.95, 2.0], gravity: 4.4, drag: 2.2,
        size: [0.085 * scale, 0.145 * scale],
        sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.35], [0.25, 1], [0.8, 1.1], [1, 0]),
        alpha: pix ? 1 : 0.86, alphaOver: pix ? undefined : fade(0.08, 0.4),
        color: dustPaint, glow: soft ? 0.58 : 0,
      });
    }
  }

  // ---- 7. Light, crisp metallic click feel and sounds ----
  fx.light({
    name: 'light', at: lockAt, dur: Math.min(DUR - 0.12 - lockAt, 0.45),
    pos: [shiftX, hubY - 0.04 * scale], color: 'primary',
    intensity: keys([0, 0], [0.14, 1.2 * Math.sqrt(gSize)], [1, 0]),
    radius: 2.5 * scale + 0.6,
  });
  fx.feel({ shake: 0.12 * Math.min(1.5, snap), zoom: 0.018 });
  fx.sound('whoosh', { at: 0.02, volume: 0.42 });
  fx.sound('hit', { at: lockAt, volume: 0.65 });
  fx.sound('sparkle', { at: lockAt + 0.05, volume: 0.45 });
}

export default defineEffect({
  id: 'tech.tripod-leg-spread',
  title: 'Tripod Leg Spread',
  category: 'tech',
  kind: 'jolt',
  objects: ['tripod'],
  source: 'tripod-leg-spread/tripod-leg-lock-click',
  use: 'A folded tripod swings its three legs open into a locked stance with a bright metal click, a running catch glint and small puffs of foot dust. Play it where a tripod, turret or field scanner deploys.',
  find: {
    en: [
      'tripod', 'leg spread', 'lock click', 'deploy', 'turret deploy', 'camera tripod',
      'metal click', 'mechanical unfold', 'clamp lock', 'scanner stand', 'gadget setup',
    ],
    zh: ['三脚架', '展开', '机械锁定', '部署', '金属光泽', '卡扣', '支架'],
  },
  events: ['spawn', 'land', 'ui.ready'],
  timing: 'once',
  duration: DUR,
  attack: 0.12,
  extent: 2.25,
  center: [0, 0.02],
  extentMax: 3.8,
  elemental: true,
  params: {
    lockSnap: { default: 1, min: 0.25, max: 2, about: 'Strength of the mechanical overshoot snap, click ring and spark kick when the legs lock.' },
    legSpeed: { default: 1, min: 0.55, max: 1.75, about: 'How briskly the tripod legs swing outward from folded to locked stance.' },
    glintSize: { default: 1, min: 0.35, max: 2, about: 'Size and brilliance of the metallic glint racing down the catch and click sparks.' },
    spreadAngle: { default: 0.58, min: 0.3, max: 0.85, about: 'How wide the outer tripod legs splay apart in radians.' },
    rigScale: { default: 1.25, min: 0.7, max: 1.7, about: 'Overall scale of the unfolding tripod and its ground stance ring.' },
    arcWidth: { default: 1, min: 0, max: 2, about: 'Width of the mechanical sweep arcs tracing each leg tip; 0 for none.' },
    sparkCount: { default: 18, min: 0, max: 44, about: 'Metallic click sparks snapping out of the hinge catch on lock; 0 for none.' },
    dustCount: { default: 16, min: 0, max: 40, about: 'Small dust puffs kicked up where the tripod feet plant on the ground; 0 for none.' },
  },
  variants: {
    chromeClick: {
      about: 'A brushed chrome studio tripod with bright icy catch glints, brisk unfold and sharp snap.',
      colors: ['#8ce8ff', '#3b5c78', '#ffffff'],
      glow: 1.25,
      params: { glintSize: 1.65, lockSnap: 1.5, legSpeed: 1.3 },
    },
    brassField: {
      about: 'A wide antique brass surveyor tripod opening deliberately over dusty cobblestones.',
      colors: ['#f0b846', '#7a4b1a', '#fff0a8'],
      speed: 0.78,
      params: { spreadAngle: 0.78, dustCount: 34, legSpeed: 0.72 },
    },
    turretDeploy: {
      about: 'A heavy tactical deployment with oversized stance, hard lock recoil and a shower of sparks.',
      colors: ['#ff5a2a', '#6e2214', '#ffe066'],
      params: { rigScale: 1.45, spreadAngle: 0.8, lockSnap: 1.85, sparkCount: 40 },
    },
    stealthFold: {
      about: 'A quiet, narrow night-shoot setup in deep indigo with no sparks or sweep arcs.',
      colors: ['#6b7dff', '#262d66', '#c4d0ff'],
      speed: 0.85,
      params: { spreadAngle: 0.38, arcWidth: 0, sparkCount: 0, dustCount: 8 },
    },
    compactPod: {
      about: 'A small tabletop tripod snapping open fast and tight.',
      speed: 1.35,
      params: { rigScale: 0.75, spreadAngle: 0.48, dustCount: 10, sparkCount: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
