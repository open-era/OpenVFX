import { defineEffect, fade, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Setting = 'count' | 'heartSize' | 'spacing' | 'drop' | 'sway' | 'cycles' | 'sag' | 'pulse' | 'sparkles';

/** Hand-tuned plump heart outline in local units: half-height 1, width about 1.84, with a rounded top notch. */
const HEART: readonly Vec2[] = [
  [0, 0.66], [0.045, 0.6853], [0.0872, 0.7466], [0.1522, 0.8218], [0.3332, 0.9222], [0.5399, 0.933],
  [0.7304, 0.8521], [0.8662, 0.696], [0.9197, 0.4961], [0.8802, 0.2929], [0.7557, 0.1276], [0.5977, -0.0211],
  [0.4572, -0.1948], [0.3307, -0.3865], [0.2147, -0.5893], [0.1056, -0.7962], [0, -1], [-0.1056, -0.7962],
  [-0.2147, -0.5893], [-0.3307, -0.3865], [-0.4572, -0.1948], [-0.5977, -0.0211], [-0.7557, 0.1276],
  [-0.8802, 0.2929], [-0.9197, 0.4961], [-0.8662, 0.696], [-0.7304, 0.8521], [-0.5399, 0.933],
  [-0.3332, 0.9222], [-0.1522, 0.8218], [-0.0872, 0.7466], [-0.045, 0.6853],
];

/** Height of the dip at the top of the heart, in heart units: where the cord is tied. */
const NOTCH = 0.66;

/** The heart solid, lowered so the mesh origin (the cord's tie point) is the swing pivot in space. */
function heartSolid(dropLocal: number) {
  const outline: Vec2[] = HEART.map(([x, y]) => [x, y - dropLocal] as const);
  return { kind: 'extrude' as const, outline, depth: 0.34, bevel: 0.09 };
}

/** A thin round cord from the pivot at the origin down to the heart's notch. */
function cordSolid(length: number, radius: number) {
  const profile: Vec2[] = [[radius, -length], [radius, 0]];
  return { kind: 'lathe' as const, profile, segments: 6 };
}

/** A curved rail solid: flat ends past the outer pivots, dipping at the middle. */
function railSolid(half: number, outer: number, sag: number, w: number) {
  const yC = (x: number): number => {
    const t = Math.max(-1, Math.min(1, x / half));
    return -sag * (1 - t * t);
  };
  const segments = 10;
  const xs: number[] = [-outer, -half];
  for (let i = 1; i < segments; i += 1) xs.push(-half + (2 * half * i) / segments);
  xs.push(half, outer);
  const top: Vec2[] = xs.map((x) => [x, yC(x) + w / 2] as const);
  const bottom: Vec2[] = xs.slice().reverse().map((x) => [x, yC(x) - w / 2] as const);
  const outline: Vec2[] = [...top, ...bottom];
  return { kind: 'extrude' as const, outline, depth: w * 1.15, bevel: w * 0.26 };
}

/** One builder for the full effect and its calm reduced-motion version (motion 1 or a small share). */
function hanger(motion: number) {
  return function build(fx: Fx<Setting>): void {
    const { count, heartSize, spacing, drop, sway, cycles, sag, pulse, sparkles } = fx.p;
    const n = Math.max(2, Math.round(count));
    const turns = Math.max(1, Math.round(cycles));
    const k = Math.sqrt(fx.intensity);
    const size = heartSize * k;
    // The rail stands high enough that the lowest heart stays above the floor at every setting.
    const railH = 3.35 * k;
    const pitch = spacing * size;
    const half = ((n - 1) * pitch) / 2;
    const drive = sway * motion;
    const phase = fx.rand.range(0, 1);
    const dropK = drop * k;
    const sagK = Math.min(sag * k, half * 0.5);
    const cordW = 0.17 * size;
    const cordR = Math.max(0.012, cordW / 2);
    const railW = cordW * 1.9;
    const railOuter = half + size * 0.55;
    const pulseAmp = 0.065 * pulse * (0.4 + 0.6 * motion);
    const pace = 0.35 + 0.65 * motion;
    const soft = fx.look.edge > 0.2;

    // Every heart shares one swing clock and one heartbeat, so the whole row moves in sync.
    const swing = (u: number): number => TAU * turns * u + TAU * phase;
    const angle = (u: number): number => drive * Math.sin(swing(u));
    const beat = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * 2 * (turns * u + phase - 0.25));
    const swell = (u: number): number => 1 + pulseAmp * beat(u);
    const riseY = dropK + size * NOTCH;
    const heartY = railH - sagK - riseY * 0.96;

    if (soft) {
      const glowW = (half + size * 1.65) * 1.14;
      const glowH = size * 2.15 * 0.866;
      const glowY = 0.866 * heartY;
      const glowS = (u: number): number => 1 + 0.05 * Math.min(1.6, pulse) * motion * (beat(u) - 0.5) * 2;
      fx.shape(glow, {
        name: 'glow', pos: [0, glowY, -0.36],
        size: [(u: number) => glowW * glowS(u), (u: number) => glowH * glowS(u)] as const,
        color: 'accent', color2: 'core',
        alpha: (u) => 0.5 + 0.22 * Math.min(1.6, pulse) * (beat(u) - 0.5) * 2,
        p: { radius: 1, power: 2 },
        close: { size: keys([0, 1], [0.16, 0.94], [0.86, 0]) },
      });
    }

    fx.mesh({
      name: 'rail', geometry: railSolid(half, railOuter, sagK, railW),
      pos: [0, 0, railH], size: 1, tilt: 0, rot: 0, variation: 0, spin: 0,
      color: 'secondary', color2: 'accent', color3: 'core', rim: 0.42, emissive: 0.24,
      fallback: 'none', close: { size: keys([0, 1], [0.16, 0.94], [0.48, 0]) },
    });

    const row: { x: number; y: number; heart: number; cordLen: number; yaw: number }[] = [];
    for (let i = 0; i < n; i += 1) {
      const t = n > 1 ? (i - (n - 1) / 2) / ((n - 1) / 2) : 0;
      row.push({
        x: (i - (n - 1) / 2) * pitch,
        y: railH - sagK * (1 - t * t),
        heart: size * fx.rand.range(0.96, 1.04),
        cordLen: dropK * fx.rand.range(0.97, 1.03),
        yaw: fx.rand.range(-0.2, 0.2),
      });
    }
    const cordClose = { size: keys([0, 1], [0.16, 0.9], [0.42, 0]) };
    const heartClose = { size: keys([0, 1], [0.18, 0.96], [0.66, 0.28], [0.86, 0]) };

    for (const { x, y, cordLen } of row) {
      fx.mesh({
        name: 'cords', geometry: cordSolid(cordLen, cordR),
        pos: [x, 0, y], size: swell, tilt: (u) => -angle(u), rot: 0, variation: 0, spin: 0,
        color: 'accent', color2: 'secondary', color3: 'core', rim: 0.34, emissive: 0.16,
        fallback: 'none', close: cordClose,
      });
    }
    for (const { x, y, heart, cordLen, yaw } of row) {
      fx.mesh({
        name: 'hearts', geometry: heartSolid(cordLen / heart + NOTCH),
        pos: [x, 0, y], size: (u) => heart * swell(u), tilt: (u) => -angle(u), rot: yaw, variation: 0, spin: 0,
        color: 'good', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.34,
        fallback: 'none', close: heartClose,
      });
    }

    fx.sprites({
      name: 'motes', sprite: 'cross', rate: sparkles * fx.intensity,
      life: [0.75, 1.5],
      from: { shape: 'box', w: 2 * (half + size * 0.9), h: size * 1.5, at: [0, 0.866 * heartY + size * 0.45] },
      dir: Math.PI / 2, spread: 0.75,
      speed: [0.08 * k * pace, 0.28 * k * pace],
      gravity: -0.65 * k * pace, drag: 0.42,
      size: [0.06 * k, 0.115 * k],
      sizeOver: keys([0, 0.6], [0.16, 1], [0.72, 0.85], [1, 0.3]),
      alphaOver: fade(0.16, 0.42),
      color: ['core', 'good', 'accent'], glow: 0.85,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * k * (0.4 + 0.6 * p.u),
      close: { size: keys([0, 1], [0.4, 1], [0.86, 0]) },
    });

    fx.sound('heal', { loop: true, volume: 0.24, pitch: 1.12 });
  };
}

export default defineEffect({
  id: 'heal.hanging-hearts',
  title: 'Hanging health hearts',
  category: 'heal',
  use: 'Hang above a healer, stall or character to show a row of health hearts swaying together in sync.',
  find: {
    en: ['hanging health hearts swaying together', 'health hearts hanging in a row', 'swaying heart row', 'hanging hearts in sync', 'heart garland sway'],
    zh: ['悬挂的治疗爱心一起摇摆', '成排爱心同步摇摆', '悬挂血量爱心', '爱心挂饰摇晃'],
  },
  events: ['heal', 'buff.regen'],
  timing: 'loop',
  duration: 3,
  release: 0.55,
  attack: 0,
  extent: 2.4,
  extentMax: 5.4,
  center: [0, 2.1],
  kind: 'cord',
  objects: ['rail', 'cords', 'hearts'],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of health hearts hanging in the row.' },
    heartSize: { default: 0.5, min: 0.36, max: 0.6, about: 'Size of each heart: half its height in units.' },
    spacing: { default: 2.6, min: 2.2, max: 2.9, about: 'Distance between hanging points in heart sizes.' },
    drop: { default: 1.05, min: 0.6, max: 1.4, about: 'Length of each cord from the rail to its heart in units.' },
    sway: { default: 0.34, min: 0.12, max: 0.58, about: 'Peak swing angle of the cords in radians.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole swings per loop, rounded to keep the rhythm in step.' },
    sag: { default: 0.22, min: 0, max: 0.45, about: 'How far the middle of the rail dips below its ends in units; 0 hangs it straight.' },
    pulse: { default: 1, min: 0, max: 2, about: 'Depth of the heartbeat swell on the hearts and cords; 0 leaves them still.' },
    sparkles: { default: 16, min: 0, max: 36, about: 'Healing sparkles rising around the hearts each second; 0 for none.' },
  },
  variants: {
    mini: { about: 'Two small hearts on short cords for a compact corner.', params: { count: 2, heartSize: 0.38, spacing: 2.35, drop: 0.65, sag: 0.12, sway: 0.22, sparkles: 8, pulse: 0.6 } },
    festive: { about: 'Five large hearts on long cords swinging wide with a strong beat.', params: { count: 5, heartSize: 0.58, spacing: 2.3, drop: 1.3, sag: 0.38, sway: 0.5, cycles: 2, pulse: 1.6, sparkles: 28 } },
    slow: { about: 'A slow, deep sway with long cords and a heavy heartbeat.', speed: 0.6, params: { drop: 1.35, sway: 0.28, pulse: 1.6, sparkles: 10 } },
    golden: { about: 'Warm golden hearts for a lucky charm or reward shelf.', colors: ['#ffd54a', '#ff8a2b', '#fff1a8'], params: { pulse: 1.4, sparkles: 20 } },
  },
  build: hanger(1),
  reduced: hanger(0.16),
});
