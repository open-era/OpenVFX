import { defineEffect, ease, fade, fall, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, screenTint } from '../../shapes/basic.ts';
import { arenaBeam, arenaPool, arenaRig } from '../../shapes/light-arena-lights-dip.ts';

type Params =
  | 'lampCount'
  | 'rigWidth'
  | 'rigHeight'
  | 'beamSpread'
  | 'dipDepth'
  | 'dipTime'
  | 'surgeBoost'
  | 'sparks';

// Total duration in seconds. Every visual layer closes cleanly to 0 by CLOSE_END so the tail is completely empty.
const DURATION = 1.8;
const OPEN_END = 0.06;
const DIP_START = 0.24;
const CLOSE_START = 1.32;
const CLOSE_END = 1.56;

/** Clamped 0..1 linear progress between `a` and `b`. */
function span01(t: number, a: number, b: number): number {
  if (b <= a) return t >= b ? 1 : 0;
  return Math.max(0, Math.min(1, (t - a) / (b - a)));
}

/** Smooth closing multiplier (1 until CLOSE_START, eased down to 0 by CLOSE_END) in effect seconds. */
function closeFactor(t: number): number {
  if (t <= CLOSE_START) return 1;
  const c = 1 - ease.inCubic(span01(t, CLOSE_START, CLOSE_END));
  return c < 0.09 ? 0 : c;
}

/** Full-scale start (arena lights are already lit overhead) with clean closing shrink to zero. */
function envelope(t: number): number {
  const open = 0.86 + 0.14 * ease.outCubic(span01(t, 0, OPEN_END));
  return open * closeFactor(t);
}

/** Soft fade-in alpha for soft themes only, paired with clean closing. */
function softAlphaIn(t: number): number {
  return (0.62 + 0.38 * ease.out(span01(t, 0, OPEN_END))) * closeFactor(t);
}

/**
 * Arena power level curve at absolute effect time `t`, with per-lamp stagger offset `lag`:
 * starts bright (1.0), sags sharply down to `trough` during the brownout, holds for `dipTime`,
 * then recovers with a brief generator surge (`1 + surgeExtra`) before settling back to full power.
 */
function lampPowerAt(
  t: number,
  lag: number,
  dipDepth: number,
  dipTime: number,
  surgeBoost: number,
  calm: boolean,
): number {
  const trough = Math.max(0.08, 1 - dipDepth);
  const sagDownEnd = DIP_START + 0.16 + lag * 0.55;
  const recoverStart = Math.min(CLOSE_START - 0.34, DIP_START + 0.16 + dipTime + lag);
  const surgePeak = Math.min(CLOSE_START - 0.14, recoverStart + 0.2);
  const settleEnd = Math.min(CLOSE_START - 0.02, surgePeak + 0.18);
  const peakVal = 1 + (calm ? 0.08 : 0.18) * Math.min(surgeBoost, 1.9);

  if (t < DIP_START + lag * 0.4) {
    return 0.75 + 0.25 * ease.outCubic(span01(t, 0, OPEN_END));
  }
  if (t < sagDownEnd) {
    const k = ease.inCubic(span01(t, DIP_START + lag * 0.4, sagDownEnd));
    return 1 + (trough - 1) * k;
  }
  if (t < recoverStart) {
    // Gentle single slow voltage sag breath in the trough (strictly below 1.5 Hz, never rapid flashing).
    const u = span01(t, sagDownEnd, recoverStart);
    const sagRipple = calm ? 0 : -0.05 * dipDepth * Math.sin(u * Math.PI);
    return Math.max(0.08, trough + sagRipple);
  }
  if (t < surgePeak) {
    const k = ease.outBack(span01(t, recoverStart, surgePeak));
    return Math.max(trough, trough + (peakVal - trough) * Math.min(1.06, k));
  }
  const k = ease.out(span01(t, surgePeak, settleEnd));
  return peakVal + (1 - peakVal) * k;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(2, Math.min(6, Math.round(fx.p.lampCount)));
  const rigW = fx.p.rigWidth;
  const rigH = fx.p.rigHeight;
  const beamSp = fx.p.beamSpread;
  const dipDepth = fx.p.dipDepth;
  const dipTime = fx.p.dipTime;
  const surgeBoost = fx.p.surgeBoost;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Vertical layout centred near [0, 0] across the full rigHeight range.
  const floorY = -rigH * 0.44;
  const rigY = rigH * 0.56;
  const lampY = rigY - 0.16;
  const rigSpan = rigW * 0.76;

  // Per-lamp stagger: symmetric outer-to-inner (or slight seed-chosen direction) so recovery cascades cleanly.
  const dir = fx.rand.sign();
  const maxStagger = calm ? 0.04 : 0.13;
  const lagOf = (i: number): number => {
    if (count <= 1) return 0;
    const f = i / (count - 1);
    const ordered = dir > 0 ? f : 1 - f;
    return ordered * maxStagger;
  };

  // Average arena power curve for the shared truss, floor pool, dim vignette, and scene light.
  const avgPowerAt = (t: number): number =>
    lampPowerAt(t, maxStagger * 0.45, dipDepth, dipTime, surgeBoost, calm);

  const firstRecover = Math.min(CLOSE_START - 0.34, DIP_START + 0.16 + dipTime);
  const lastRecover = Math.min(CLOSE_START - 0.2, firstRecover + maxStagger + 0.18);

  // ---- 1. Subtle radial brownout screen dim wash peaking strictly during the dip trough and lifting on recovery.
  const washRole: Role = fx.recoloured('dimWash', true) ? 'primary' : 'secondary';
  const washStart = DIP_START + 0.04;
  const washEnd = Math.min(CLOSE_START - 0.18, firstRecover + 0.16);
  const washDur = Math.max(0.24, washEnd - washStart);
  const maxWashAlpha = Math.min(0.22, (0.09 + 0.12 * dipDepth) * (soft ? 1 : 0.65));
  fx.post(screenTint, {
    name: 'dimWash',
    at: washStart,
    dur: washDur,
    anchored: true,
    color: washRole,
    alpha: (u) => {
      const rise = ease.out(span01(u, 0, 0.28));
      const drop = 1 - ease.inCubic(span01(u, 0.62, 1));
      return maxWashAlpha * rise * drop;
    },
    p: { radial: 0.86 },
  });

  // ---- 2. Elliptical arena floor light pool (ground space): contracts and dims in the trough, then surges back wide.
  const poolHalfW = rigW * 0.54;
  const poolHalfH = 0.32 + 0.12 * surgeBoost;
  fx.shape(arenaPool, {
    name: 'floorPool',
    space: 'ground',
    at: 0,
    dur: CLOSE_END,
    pos: [0, floorY],
    size: [
      (u) => poolHalfW * envelope(u * CLOSE_END),
      (u) => poolHalfH * envelope(u * CLOSE_END),
    ],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    alpha: flat
      ? 1
      : (u) => {
          const t = u * CLOSE_END;
          const pw = avgPowerAt(t);
          return (0.38 + 0.6 * Math.min(1, pw)) * softAlphaIn(t);
        },
    glow: soft ? 0.82 : 0.2,
    p: {
      power: (u) => avgPowerAt(u * CLOSE_END) * closeFactor(u * CLOSE_END),
      surge: (u) => {
        const t = u * CLOSE_END;
        return ease.outCubic(span01(t, firstRecover + 0.02, Math.min(CLOSE_START, lastRecover + 0.24)));
      },
      scale: (u) => closeFactor(u * CLOSE_END),
    },
  });

  // ---- 3. Downward volumetric arena floodlight beams (one per lamp pod), dipping and recovering in sync with each lamp.
  const beamBottomY = floorY + 0.05;
  const beamDrop = Math.max(0.52, lampY - beamBottomY);
  const beamHalfH = beamDrop / 1.68;
  const beamCenterY = (lampY + beamBottomY) * 0.5;
  const beamHalfW = 0.36 + 0.3 * beamSp;
  const coneSpread = Math.min(0.8, 0.44 + 0.2 * beamSp);

  for (let i = 0; i < count; i += 1) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const x = (frac - 0.5) * rigSpan;
    const lag = lagOf(i);
    // Outer lamps angle gently inward toward the arena centre so all beams stay grounded inside the floor pool.
    const aim = (0.5 - frac) * 0.26;

    fx.shape(arenaBeam, {
      name: 'beams',
      at: 0,
      dur: CLOSE_END,
      pos: [x, beamCenterY],
      size: [beamHalfW, beamHalfH],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: flat
        ? 1
        : (u) => {
            const t = u * CLOSE_END;
            const pw = lampPowerAt(t, lag, dipDepth, dipTime, surgeBoost, calm);
            return (0.28 + 0.7 * Math.min(1, pw)) * softAlphaIn(t);
          },
      glow: soft ? 0.9 : 0.2,
      p: {
        power: (u) => lampPowerAt(u * CLOSE_END, lag, dipDepth, dipTime, surgeBoost, calm),
        spread: coneSpread,
        aim,
        scale: (u) => envelope(u * CLOSE_END),
      },
    });
  }

  // ---- 4. Overhead steel arena lighting truss and hanging floodlight housings in one unified draw pass (objects: ['rig']).
  const trussHalfW = rigW * 0.52;
  const rigHalfH = 0.34;
  fx.shape(arenaRig, {
    name: 'rig',
    at: 0,
    dur: CLOSE_END,
    pos: [0, rigY - 0.04],
    size: [trussHalfW, rigHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : (u) => softAlphaIn(u * CLOSE_END),
    glow: soft ? 0.68 : 0.15,
    p: {
      power: (u) => avgPowerAt(u * CLOSE_END),
      count,
      tilt: (u) => {
        const t = u * CLOSE_END;
        const pL = lampPowerAt(t, lagOf(0), dipDepth, dipTime, surgeBoost, calm);
        const pR = lampPowerAt(t, lagOf(count - 1), dipDepth, dipTime, surgeBoost, calm);
        return Math.max(-0.6, Math.min(0.6, pR - pL));
      },
      scale: (u) => envelope(u * CLOSE_END),
    },
  });

  // ---- 5. Crisp starburst recovery flares popping at each floodlight pod as full power locks back in.
  for (let i = 0; i < count; i += 1) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const x = (frac - 0.5) * rigSpan;
    const lag = lagOf(i);
    const tFlare = Math.min(CLOSE_START - 0.22, DIP_START + 0.16 + dipTime + lag + 0.08);
    const flareDur = Math.min(0.34, Math.max(0.18, CLOSE_END - tFlare - 0.06));
    const flareR = (0.22 + 0.16 * Math.min(surgeBoost, 1.9)) * (calm ? 0.74 : 1) * Math.min(1.22, k);

    fx.shape(burst, {
      name: 'flares',
      at: tFlare,
      dur: flareDur,
      pos: [x, lampY - 0.02],
      size: (u) => {
        const up = ease.outBack(Math.min(1, u / 0.26));
        const down = u < 0.26 ? 1 : 1 - ease.inCubic((u - 0.26) / 0.74);
        return flareR * up * down;
      },
      rot: calm ? 0 : ramp(0, 0.52 * dir, ease.out),
      color: 'accent',
      color2: 'core',
      alpha: flat ? 1 : fall(0.24, ease.out),
      glow: soft ? 1 : 0.3,
      p: { radius: 0.9, spikes: 6, sharp: 1.9, inner: 0.24, jitter: 0.35 },
    });
  }

  // ---- 6. Voltage-sag sparks popping from the rig at the brownout, plus drifting illuminated motes on recovery.
  if (fx.p.sparks > 0) {
    const total = Math.max(2, Math.round(fx.p.sparks * fx.intensity));
    const sagCount = Math.max(1, Math.round(total * 0.45));
    const dustCount = Math.max(1, total - sagCount);

    // Ballast voltage-sag sparks arcing out from the overhead truss with real gravity.
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: DIP_START + 0.02,
      dur: 0.58,
      emit: 0.22,
      count: sagCount,
      from: { shape: 'line', from: [-rigSpan * 0.46, lampY], to: [rigSpan * 0.46, lampY] },
      dir: -Math.PI * 0.5,
      spread: 2.2,
      speed: calm ? [0.25, 0.65] : [0.65, 1.75],
      gravity: 2.4,
      drag: 1.9,
      life: [0.24, 0.38],
      size: [0.055, 0.095],
      aspect: [1.8, 3.2],
      rot: 'velocity',
      sizeOver: fall(0.22, ease.in),
      alphaOver: pix ? 1 : fade(0.08, 0.32),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.95 : 0.2,
    });

    // Illuminated arena motes drifting gently down through the recovering beams.
    const dustAt = Math.min(CLOSE_START - 0.45, firstRecover);
    const dustDur = Math.max(0.22, CLOSE_START - dustAt - 0.08);
    fx.sprites({
      name: 'sparks',
      sprite: 'mote',
      at: dustAt,
      dur: dustDur,
      emit: Math.min(0.18, dustDur * 0.5),
      count: dustCount,
      from: { shape: 'box', w: rigSpan * 0.9, h: beamDrop * 0.62, at: [0, beamCenterY] },
      speed: calm ? [0.08, 0.18] : [0.16, 0.44],
      gravity: 0.85,
      drag: 1.5,
      life: [0.24, 0.38],
      size: [0.055, 0.095],
      sizeOver: fall(0.25),
      alphaOver: pix ? 1 : fade(0.14, 0.3),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.85 : 0.2,
    });
  }

  // ---- 7. Dynamic arena scene light dipping during the brownout and surging bright on recovery.
  fx.light({
    name: 'light',
    at: 0,
    dur: CLOSE_END,
    pos: [0, floorY * 0.3],
    color: 'primary',
    radius: 2.2 + 1.2 * surgeBoost,
    intensity: (u) => {
      const t = u * CLOSE_END;
      return (0.25 + 1.45 * avgPowerAt(t)) * k * closeFactor(t);
    },
  });

  // ---- 8. Sounds & subtle camera feel: power-down sag, electrical crackle, staggered relay clicks, recovery surge.
  fx.sound('whoosh', { at: DIP_START, pitch: 0.56, volume: 0.6 });
  fx.sound('zap', { at: DIP_START + 0.06, pitch: 0.84, volume: 0.42 });
  for (let i = 0; i < Math.min(4, count); i += 1) {
    const tClick = Math.min(CLOSE_START - 0.16, DIP_START + 0.16 + dipTime + lagOf(i));
    fx.sound('pop', { at: tClick, pitch: 0.86 + i * 0.1, volume: 0.52 });
  }
  fx.sound('sparkle', { at: Math.min(CLOSE_START - 0.1, lastRecover), pitch: 1.06, volume: 0.65 });
  if (!calm) {
    fx.feel({ at: Math.min(CLOSE_START - 0.1, lastRecover), shake: 0.06 * k, zoom: 0.025 });
  }
}

export default defineEffect({
  id: 'light.arena-lights-dip',
  title: 'Arena Lights Dip and Recover',
  category: 'light',
  use: 'Play over a stadium, ring, stage or boss arena when overhead floodlights suffer a dramatic power dip and surge back to full illumination.',
  find: {
    en: [
      'arena lights dip and recover',
      'arena lights dip',
      'stadium lights dip',
      'arena brownout',
      'power dip',
      'lights dim and recover',
      'floodlights flicker',
      'stage lights brownout',
      'generator recovery',
      'voltage sag',
    ],
    zh: ['竞技场灯光骤暗恢复', '体育场灯光闪烁恢复', '电压骤降灯光恢复', '舞台灯光暗下再亮起', '球场泛光灯断电恢复'],
  },
  events: ['level.start', 'attack.warning'],
  timing: 'once',
  duration: DURATION,
  elemental: true,
  extent: 2.1,
  center: [0, 0],
  extentMax: 2.95,
  kind: 'lightcast',
  objects: ['rig'],
  params: {
    lampCount: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of overhead arena floodlight pods along the truss; rounded to a whole number.',
    },
    rigWidth: {
      default: 3.1,
      min: 1.8,
      max: 4.2,
      about: 'Span of the overhead lighting truss and arena floor light wash, in units.',
    },
    rigHeight: {
      default: 1.65,
      min: 1.05,
      max: 2.2,
      about: 'Height of the overhead lighting truss above the arena floor, in units.',
    },
    beamSpread: {
      default: 1.0,
      min: 0.5,
      max: 1.65,
      about: 'Width of each downward stadium floodlight beam cone.',
    },
    dipDepth: {
      default: 0.84,
      min: 0.4,
      max: 0.96,
      about: 'How deeply the arena lights dim during the brownout (0.4 mild sag, 0.96 near blackout).',
    },
    dipTime: {
      default: 0.46,
      min: 0.22,
      max: 0.72,
      about: 'Seconds the lights stay dipped before the backup generators kick back in.',
    },
    surgeBoost: {
      default: 1.15,
      min: 0.45,
      max: 1.9,
      about: 'Strength of the recovery power surge, floor light wash and lock-in flares.',
    },
    sparks: {
      default: 22,
      min: 0,
      max: 48,
      about: 'Voltage-sag sparks and drifting illuminated motes across the arena; 0 for none.',
    },
  },
  variants: {
    brownout: {
      about: 'A heavy amber sodium-lamp brownout across a wide six-lamp stadium rig with slow recovery and thick sparks.',
      colors: ['#ffad33', '#b84b0f', '#ffe899'],
      params: { lampCount: 6, rigWidth: 3.9, dipDepth: 0.92, dipTime: 0.66, surgeBoost: 1.45, sparks: 42 },
    },
    bossEntrance: {
      about: 'A dramatic crimson blackout dip on a tall three-lamp ring truss with an intense scarlet recovery surge.',
      colors: ['#ff3b5c', '#7a122e', '#ffd4dc'],
      params: { lampCount: 3, rigWidth: 2.5, rigHeight: 2.05, dipDepth: 0.95, dipTime: 0.58, surgeBoost: 1.75 },
      volume: 1.2,
    },
    fluorescentFlicker: {
      about: 'A brisk cool-cyan indoor arena voltage sag with wide overlapping beams and bright white lock-in flares.',
      colors: ['#5ce1ff', '#1c5eb8', '#e6fbff'],
      params: { lampCount: 5, beamSpread: 1.45, dipDepth: 0.72, dipTime: 0.24, surgeBoost: 1.55, sparks: 14 },
    },
    emergencyBackup: {
      about: 'A compact two-lamp emerald backup-generator dip and recovery with narrow cones and no screen vignette.',
      colors: ['#47e68a', '#167a47', '#d2ffe6'],
      params: { lampCount: 2, rigWidth: 2.1, rigHeight: 1.25, beamSpread: 0.68, dipDepth: 0.88, surgeBoost: 0.9 },
      parts: { dimWash: { off: true } },
    },
    cleanCue: {
      about: 'A spare, spark-free broadcast lighting dip in electric violet with a crisp gentle recovery.',
      colors: ['#a77dff', '#4b2bb5', '#f0e6ff'],
      params: { lampCount: 4, dipDepth: 0.65, dipTime: 0.34, sparks: 0, surgeBoost: 0.85 },
      parts: { flares: { size: 0.72 } },
    },
    tinyWindowSurge: {
      about: 'A tiny warm two-light window that dips dark then snaps bright on a voltage surge.',
      colors: ['#ffc94d', '#a86a1a', '#fff7dc'],
      scale: 0.48,
      glow: 1.25,
      params: { lampCount: 2, rigWidth: 1.8, rigHeight: 1.05, beamSpread: 0.6, dipDepth: 0.96, dipTime: 0.22, surgeBoost: 1.9, sparks: 2 },
      parts: { dimWash: { off: true }, flares: { size: 1.15 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
