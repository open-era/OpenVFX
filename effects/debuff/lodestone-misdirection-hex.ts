import { defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { compassDial, hexNeedle } from '../../shapes/debuff-lodestone-misdirection-hex.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'pullAngle'
  | 'trembleRate'
  | 'glintAmount'
  | 'compassSize'
  | 'threadReach'
  | 'trembleAmp'
  | 'fieldGlow'
  | 'filings';

/** Two seconds is an exact whole number of frames at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 2;
const RELEASE = 0.55;
const ROOM = 1.28;

/** Release closing curve: slight swell then brisk collapse to zero. */
function closeIn(e: number): number {
  if (e < 0.14) return 1 + 0.06 * ease.out(e / 0.14);
  return 1.06 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.72)));
}

/** Shared builder for full and reduced-motion versions (`calm` softens needle shudder and pulse amplitude). */
function make(fx: Fx<Params>, calm: boolean): void {
  const pullAngle = fx.p.pullAngle;
  const trembleRate = Math.max(1, Math.round(fx.p.trembleRate));
  const compSc = fx.p.compassSize;
  const reach = fx.p.threadReach;
  const amp = calm ? fx.p.trembleAmp * 0.35 : fx.p.trembleAmp;
  const glowAmt = fx.p.fieldGlow;
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const solidFlag = flat ? 1 : 0;

  // Live reactive input `hex` (default 1, clamped 0.25..1.8) lets a game dynamically drive the magnetic pull!
  const hexLive = (): number => Math.max(0.25, Math.min(1.8, fx.input('hex', 1)));

  // Seamless cyclic needle bearing (clockwise radians from +y North).
  // Every harmonic uses integer multiples of 2*PI*u so u=0 and u=1 join exactly!
  const needleBearing = (u: number): number => {
    const h = hexLive();
    const basePull = Math.min(2.75, pullAngle * (0.72 + 0.28 * h));
    const slowTug = Math.sin(u * Math.PI * 2) * (calm ? 0.04 : 0.12);
    const quiver = Math.sin(u * Math.PI * 2 * trembleRate) * amp * (0.65 + 0.35 * Math.cos(u * Math.PI * 2));
    return basePull + slowTug + quiver;
  };

  // Flat themes snap to 0 below 0.26 on close so zero stray pixels remain during release.
  const flatClose = (e: number): number => {
    const s = closeIn(e);
    return s < 0.26 ? 0 : s;
  };
  const shapeClose = flat
    ? { size: flatClose }
    : { size: closeIn, alpha: keys([0, 1], [0.78, 0]) };
  const ribbonClose = flat
    ? { size: (e: number) => (e > 0.5 ? 0 : flatClose(e)), alpha: keys([0, 1], [0.5, 0]) }
    : { size: closeIn, alpha: keys([0, 1], [0.65, 0]) };
  const shrinkOut = { size: keys([0, 1], [0.36, 0]) };
  const breathe = pulse(1);

  // ---- 1. Repeating magnetic curse pulse ring expanding outward from the compass
  if (flat) {
    fx.shape(solidRing, {
      name: 'hexPulse',
      size: 1.56 * compSc,
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: 0,
      p: {
        radius: (u) => 0.34 + 0.6 * ease.outCubic(u),
        width: keys([0, 0.08 * chunk], [0.18, 0.095 * chunk * Math.min(1.5, 0.65 + 0.35 * glowAmt)], [0.88, 0], [1, 0]),
      },
      close: { size: flatClose },
    });
  } else {
    fx.shape(ring, {
      name: 'hexPulse',
      size: 1.56 * compSc * ROOM,
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: 0.78,
      alpha: keys([0, 0], [0.15, 0.58 * Math.min(1.4, glowAmt)], [0.78, 0.25], [1, 0]),
      p: {
        radius: (u) => (0.34 + 0.58 * ease.outCubic(u)) / ROOM,
        width: ramp((0.088 * Math.min(1.5, 0.65 + 0.35 * glowAmt)) / ROOM, 0.018 / ROOM),
        bloom: 0.72,
      },
      close: shapeClose,
    });
  }

  // ---- 2. Ornate brass pocket compass case, 8-point rose and pulsing magnetic pull sector
  fx.shape(compassDial, {
    name: 'compassDial',
    size: 1.28 * compSc,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.35 : 0,
    p: {
      pull: (u) => Math.max(0.3, Math.min(2.75, pullAngle * (0.72 + 0.28 * hexLive()) + Math.sin(u * Math.PI * 2) * 0.08)),
      glow: glowAmt,
      pulse: (u) => (calm ? 0.25 : u),
      solid: solidFlag,
    },
    close: shapeClose,
  });

  // ---- 3. Luminous wrong-bearing light thread & twin bent magnetic dipole field arcs
  // Main wrong-bearing thread shooting straight out from the trembling needle tip along the false bearing.
  fx.ribbon({
    name: 'bearingThread',
    path: (s, u): Vec2 => {
      const b = needleBearing(u);
      const dx = Math.sin(b);
      const dy = Math.cos(b);
      const px = dy;
      const py = -dx;
      const r0 = 0.52 * compSc;
      const len = reach * (0.88 + 0.12 * Math.sin(u * Math.PI * 2));
      const dist = r0 + s * len;
      const wave = calm ? 0 : Math.sin(s * Math.PI * 3 - u * Math.PI * 2 * trembleRate) * 0.065 * Math.sin(s * Math.PI) * compSc;
      return [dx * dist + px * wave, dy * dist + py * wave];
    },
    width: (u) => (0.076 + 0.052 * glowAmt) * compSc * (0.86 + 0.14 * breathe(u)),
    taper: (s) => (1 - 0.6 * s) * Math.sin(Math.min(1, s * 6) * Math.PI * 0.5),
    color: ['primary', 'core'],
    glow: soft ? 0.95 : 0,
    alpha: flat ? 1 : (u) => 0.82 + 0.16 * breathe(u),
    close: ribbonClose,
  });

  // Twin curved magnetic dipole field lines bending sideways from True North toward the false bearing!
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'bearingThread',
      path: (s, u): Vec2 => {
        const b = needleBearing(u);
        // Curve starts near North (0 rad) at rim and bends smoothly toward false bearing `b`
        const ang = b * (0.12 + 0.88 * Math.pow(s, 0.84));
        const bulge = Math.sin(s * Math.PI) * (0.34 + 0.24 * reach * 0.5) * side;
        const rad = (0.74 + 0.56 * s * (reach / 1.35)) * compSc + bulge * compSc * 0.55;
        const flutter = calm ? 0 : Math.sin(s * Math.PI * 2 - u * Math.PI * 2 * 2) * 0.03 * compSc;
        return [Math.sin(ang) * (rad + flutter), Math.cos(ang) * (rad + flutter)];
      },
      width: (u) => (0.048 + 0.036 * glowAmt) * compSc * (0.84 + 0.16 * breathe(u)),
      taper: (s) => 0.22 + 0.78 * Math.sin(s * Math.PI),
      color: side > 0 ? ['accent', 'primary'] : ['secondary', 'accent'],
      glow: soft ? 0.82 : 0,
      alpha: flat ? 1 : (u) => 0.68 + 0.22 * breathe(u),
      close: ribbonClose,
    });
  }

  // ---- 4. Swinging & trembling diamond brass compass needle
  fx.shape(hexNeedle, {
    name: 'needle',
    size: 1.08 * compSc,
    // OpenVFX `rot` is counter-clockwise radians; clockwise bearing `b` maps to `-b`.
    rot: (u) => -needleBearing(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.52 : 0,
    p: {
      glint: (u) => Math.max(0.3, (fx.p.glintAmount / 16) * (0.75 + 0.35 * breathe(u))),
      solid: solidFlag,
    },
    close: shapeClose,
  });

  // ---- 5. Magnetized iron filings pulled sideways along the hexed bearing & falling under real gravity
  // Max life 0.5 s divides PERIOD (2 s) cleanly for exact seamless looping.
  if (fx.p.filings > 0) {
    const filingSizeOver = pix
      ? keys([0, 0.4], [0.22, 1], [0.72, 0.6], [1, 0])
      : keys([0, 0.4], [0.2, 1], [0.78, 0.65], [1, 0.15]);
    // Direction of wrong bearing in standard math angle (0 = +x, +PI/2 = +y): `PI/2 - pullAngle`
    const pullDir = Math.PI / 2 - pullAngle;
    fx.sprites({
      name: 'filings',
      sprite: 'spark',
      rate: fx.p.filings * n,
      life: [0.3, 0.5],
      from: { shape: 'ring', r: 0.62 * compSc },
      dir: pullDir,
      spread: 1.05,
      speed: [0.65 * compSc, 1.55 * compSc * Math.min(1.5, reach / 1.1)],
      drag: 1.9,
      gravity: 3.1,
      size: [0.042 * (0.75 + 0.25 * compSc), 0.08 * (0.75 + 0.25 * compSc)],
      aspect: [1.8, 3.2],
      sizeOver: filingSizeOver,
      alphaOver: pix ? undefined : fade(0.12, 0.38),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.72 : 0,
      close: shrinkOut,
    });
  }

  // ---- 6. Shimmering bearing glint sparks flickering off the trembling needle tip & thread
  if (fx.p.glintAmount > 0) {
    const glintSizeOver = pix
      ? keys([0, 0.45], [0.2, 1], [0.7, 0.6], [1, 0])
      : keys([0, 0.4], [0.2, 1], [0.76, 0.62], [1, 0.15]);
    const tipX = Math.sin(pullAngle) * 0.54 * compSc;
    const tipY = Math.cos(pullAngle) * 0.54 * compSc;
    const pullDir = Math.PI / 2 - pullAngle;
    fx.sprites({
      name: 'glints',
      sprite: 'spark',
      rate: fx.p.glintAmount * n,
      life: [0.28, 0.5],
      from: { shape: 'disc', r: 0.34 * compSc, at: [tipX, tipY] },
      dir: pullDir,
      spread: 1.25,
      speed: [0.55 * reach, 1.45 * reach],
      drag: 2.2,
      gravity: -1.15,
      size: [0.045 * (0.75 + 0.25 * compSc), 0.088 * (0.75 + 0.25 * compSc)],
      aspect: [2, 3.6],
      sizeOver: glintSizeOver,
      alphaOver: pix ? undefined : fade(0.1, 0.38),
      color: ['core', 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });
  }

  // ---- 7. Ambient hex light, release snap ring and start/stop audio cues
  fx.light({
    name: 'light',
    pos: [Math.sin(pullAngle) * 0.25 * compSc, Math.cos(pullAngle) * 0.25 * compSc],
    color: 'primary',
    intensity: (u) => (0.65 + 0.35 * breathe(u)) * glowAmt * Math.sqrt(n),
    radius: 2.2 * compSc + reach * 0.9,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // Crisp hex-break release ring when the game calls stop()
  if (flat) {
    fx.shape(solidRing, {
      name: 'hexPulse',
      when: 'stop',
      dur: RELEASE * 0.72,
      loop: false,
      size: 1.15 * compSc,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: { radius: ramp(0.42, 0.9, ease.out), width: ramp(0.085 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'hexPulse',
      when: 'stop',
      dur: RELEASE * 0.76,
      loop: false,
      size: 1.15 * compSc * ROOM,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.85,
      alpha: keys([0, 0.72], [1, 0]),
      p: { radius: ramp(0.4 / ROOM, 0.9 / ROOM, ease.out), width: ramp(0.08 / ROOM, 0.015 / ROOM), bloom: 0.75 },
    });
  }

  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.025, zoom: 0.012 });
  }

  fx.sound('whoosh', { at: 0.02, volume: 0.42, pitch: 1.18 });
  fx.sound('rise', { at: 0.06, volume: 0.34, pitch: 0.94, loop: true });
  fx.sound('pop', { when: 'stop', volume: 0.38, pitch: 1.28 });
}

export default defineEffect({
  id: 'debuff.lodestone-misdirection-hex',
  title: 'Lodestone Misdirection Hex',
  category: 'debuff',
  kind: 'hud',
  objects: ['compassDial', 'needle'],
  source: 'lodestone-misdirection-hex/ferrow-needle-sideways-pull',
  use: 'A brass compass needle swings sideways away from true north under a magnetic hex, trembling along a glowing wrong-bearing thread; play it for confusion, disorientation or curse states and stop it when cleansed.',
  find: {
    en: [
      'lodestone hex',
      'misdirection',
      'compass needle',
      'magnetic curse',
      'confusion debuff',
      'wrong bearing',
      'iron filings',
      'lost north',
    ],
    zh: ['磁石迷向咒', '罗盘指针', '磁场诅咒', '混乱减益', '偏离正北', '铁屑牵引'],
  },
  events: ['debuff.confuse', 'debuff.curse'],
  timing: 'reactive',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  center: [0.22, 0],
  extent: 2.45,
  // At compassSize 1.45, threadReach 2.1 and filings 34, the pulled bearing thread and filings stay inside 4.2.
  extentMax: 4.2,
  elemental: true,
  params: {
    pullAngle: {
      default: 1.57,
      min: 0.45,
      max: 2.55,
      about: 'Sideways angle in radians the magnetic hex drags the compass needle away from true north; 1.57 is a quarter turn.',
    },
    trembleRate: {
      default: 4,
      min: 1,
      max: 7,
      about: 'Back-and-forth tremble cycles of the hexed needle per 2 s loop; rounded to a whole number.',
    },
    glintAmount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Shimmering magnetic glint sparks flickering off the needle tip and bearing thread per second; 0 for none.',
    },
    compassSize: {
      default: 1,
      min: 0.6,
      max: 1.45,
      about: 'Scale radius of the brass pocket compass case, engraved rose and swinging needle, in units.',
    },
    threadReach: {
      default: 1.35,
      min: 0.7,
      max: 2.1,
      about: 'Outward length of the glowing wrong-bearing light thread and bent dipole field arcs, in units.',
    },
    trembleAmp: {
      default: 0.16,
      min: 0.03,
      max: 0.36,
      about: 'Angular amplitude of the compass needle quiver around the false bearing, in radians.',
    },
    fieldGlow: {
      default: 1,
      min: 0.25,
      max: 1.85,
      about: 'Strength of the magnetic deflection sector, hex pulse rings and bearing thread glow.',
    },
    filings: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Magnetized iron filings pulled sideways and dropping around the compass per second; 0 for none.',
    },
  },
  variants: {
    lodestoneCurse: {
      about: 'The signature sapphire-and-brass misdirection hex: sharp quarter-turn pull, glowing cobalt field arcs and steady falling filings.',
      colors: ['#4cc9ff', '#9c6e2f', '#7b5cff', '#eaf8ff'],
      params: { pullAngle: 1.57, trembleRate: 5, fieldGlow: 1.35, filings: 22 },
    },
    poleReversal: {
      about: 'A violent violet-and-crimson magnetic inversion: extreme southward pull, frantic needle shudder, long threads and bright glints.',
      colors: ['#ff4d8d', '#3e2d6e', '#5ce6ff', '#fff0f6'],
      speed: 1.25,
      params: { pullAngle: 2.45, trembleRate: 7, trembleAmp: 0.32, threadReach: 1.85, glintAmount: 30 },
    },
    moorDrift: {
      about: 'A slow eerie emerald-marsh compass creep: gentle sideways drift, lush field glow, heavy filings and no bright glint sparks.',
      colors: ['#4ef0a8', '#2f524a', '#ffd24c', '#effff7'],
      speed: 0.78,
      params: { pullAngle: 1.05, trembleRate: 2, fieldGlow: 1.5, glintAmount: 0, filings: 26 },
    },
    pocketCharm: {
      about: 'A compact travel-compass hex: slender dial, short delicate bearing thread and subtle tremble with iron filings switched off.',
      params: { compassSize: 0.72, threadReach: 0.85, trembleAmp: 0.08, filings: 0, glintAmount: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
