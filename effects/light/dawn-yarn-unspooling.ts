import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { dawnHillCrest, dawnSkeinBall } from '../../shapes/light-dawn-yarn-unspooling.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'strandCount'
  | 'unwindSpeed'
  | 'strandWidth'
  | 'skeinSize'
  | 'slopeDrop'
  | 'drapeWave'
  | 'dewCount'
  | 'fluffSparks';

const DURATION = 1.25;
const PI = Math.PI;
const HILL_HALF_W = 1.48;
const HILL_HALF_H = 1.06;
const PATH_SPAN_X = HILL_HALF_W * 0.72; // 1.065 units left/right, matching the hill contour with generous margin

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const strands = Math.round(fx.p.strandCount);
  const unwindSpeed = fx.p.unwindSpeed;
  const strandW = fx.p.strandWidth;
  const skeinSize = fx.p.skeinSize;
  const slopeDrop = fx.p.slopeDrop;
  const drapeWave = fx.p.drapeWave;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;

  const dropScale = clamp(slopeDrop / 0.95, 0.62, 1.25);
  const grassPos = (s: number): readonly [number, number] => {
    const t = clamp(s, 0, 1);
    const sm = t * t * (3 - 2 * t);
    const x = -PATH_SPAN_X + 2 * PATH_SPAN_X * t;
    const slopeUvY = (0.44 - 0.88 * sm) * dropScale - 0.05 + 0.065 * Math.sin(t * 2 * PI);
    return [x, slopeUvY * HILL_HALF_H];
  };

  // Unwind pacing: higher unwindSpeed sends the glowing skein rolling swiftly down the hillside;
  // slower unwindSpeed savours the gentle descent across the full 1.25 s, always ending cleanly before DURATION.
  const speedNorm = clamp((unwindSpeed - 0.55) / 1.30, 0, 1);
  const rollDur = clamp(0.92 - 0.34 * speedNorm, 0.56, 0.94);
  const ballDur = clamp(rollDur + 0.14, 0.70, 1.08);
  const strandDur = clamp(rollDur + 0.24, 0.80, 1.12);
  const hillDur = clamp(rollDur + 0.22, 0.78, 1.10);
  const ringDur = clamp(0.42 - 0.12 * speedNorm, 0.28, 0.44);

  const rollProgress = (age: number): number => {
    const t = clamp(age / rollDur, 0, 1);
    return ease.inOut(t);
  };
  const crestPos = grassPos(0);
  const ballOffsetY = skeinSize * 0.34;

  // ---- 1. Pearlescent dawn hillside contour: illuminates from crest to valley as the skein rolls,
  //         then sweeps cleanly away from hilltop to valley right behind the yarn tail.
  const hillVis = (u: number): number => {
    if (u < 0.12) return 0.22 + 0.78 * ease.out(u / 0.12);
    if (u < 0.74) return 1;
    const v = 1 - ease.in((u - 0.74) / 0.26);
    return flat && v < 0.30 ? 0 : v;
  };
  const hillTail = (u: number): number => {
    const startU = clamp((rollDur * 0.62) / hillDur, 0.44, 0.68);
    if (u < startU) return 0;
    return ease.in(clamp((u - startU) / Math.max(1 - startU, 0.15), 0, 1)) * 1.05;
  };

  fx.shape(dawnHillCrest, {
    name: 'hillGlow',
    at: 0,
    dur: hillDur,
    pos: [0, 0],
    size: [HILL_HALF_W, HILL_HALF_H],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.38 : 0,
    alpha: flat ? 1 : keys([0, 0.92], [0.74, 1], [1, 0]),
    p: {
      lit: (u) => rollProgress(u * hillDur),
      tail: hillTail,
      drop: slopeDrop,
      vis: hillVis,
    },
  });

  // ---- 2. Crest dawn halo ring: marks the quiet tipping moment at the hilltop crest as the skein starts rolling.
  const ringQuad = skeinSize * 1.18;
  if (flat) {
    fx.shape(solidRing, {
      name: 'crestRing',
      at: 0.02,
      dur: ringDur,
      pos: [crestPos[0], crestPos[1] + ballOffsetY],
      size: ringQuad,
      color: 'secondary',
      color2: 'accent',
      glow: 0,
      p: {
        radius: ramp(0.14, 0.74, ease.outCubic),
        width: keys([0, 0.11], [0.24, 0.14], [0.80, 0.035], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'crestRing',
      at: 0.02,
      dur: ringDur,
      pos: [crestPos[0], crestPos[1] + ballOffsetY],
      size: ringQuad,
      color: 'secondary',
      color2: 'accent',
      glow: 0.88,
      alpha: keys([0, 0.92], [0.64, 0.74], [1, 0]),
      p: {
        radius: ramp(0.14, 0.74, ease.outCubic),
        width: keys([0, 0.11], [0.24, 0.14], [0.80, 0.04], [1, 0]),
      },
    });
  }

  // ---- 3. Unspooling glowing yarn strands (1..5): peel directly off the rolling skein and drape in gentle woollen waves.
  const drawnStrands = calm ? Math.min(2, strands) : strands;
  for (let i = 0; i < drawnStrands; i += 1) {
    const centered = drawnStrands > 1 ? (2 * i) / (drawnStrands - 1) - 1 : 0;
    const isHero = i === Math.floor(drawnStrands / 2);
    const strandThick = strandW * (isHero ? 1.18 : 0.80);
    const waveFreq = 2.5 + 0.65 * (i % 3);
    const wavePhase = i * 1.35;
    const strandLift = 0.09 + 0.06 * centered;

    fx.ribbon({
      name: 'yarnStrands',
      at: 0.02,
      dur: strandDur,
      segments: 24,
      head: (u) => rollProgress(u * strandDur),
      tail: (u) => {
        const settleU = clamp(rollDur / strandDur, 0.52, 0.82);
        if (u < settleU * 0.62) return 0;
        const x = clamp((u - settleU * 0.62) / Math.max(1 - settleU * 0.62, 0.15), 0, 1);
        return ease.in(x) * 0.99;
      },
      path: (s) => {
        const [gx, gy] = grassPos(s);
        const waveEnv = Math.sin(s * PI);
        const dy = strandLift + drapeWave * waveEnv * Math.sin(s * PI * waveFreq + wavePhase) + 0.065 * centered * waveEnv;
        const dx = 0.04 * drapeWave * waveEnv * Math.cos(s * PI * waveFreq + wavePhase);
        return [gx + dx, gy + dy];
      },
      width: (u) => {
        const env = u < 0.10 ? ease.out(u / 0.10) : u > 0.72 ? Math.max(0, 1 - (u - 0.72) / 0.25) : 1;
        return flat && env < 0.34 ? 0 : strandThick * env;
      },
      taper: (s) => Math.pow(Math.sin(s * PI), 0.72),
      color: isHero ? ['core', 'accent', 'primary'] : i % 2 === 0 ? ['accent', 'primary'] : ['secondary', 'accent'],
      alpha: flat ? 1 : keys([0, 0.95], [0.74, 0.92], [1, 0]),
      glow: isHero ? (soft ? 0.92 : 0.22) : soft ? 0.68 : 0,
    });
  }

  // ---- 4. Spinning wound ball of dawn yarn: rolls from crest to valley floor, spinning and shrinking as it unspools.
  const ballVis = (u: number): number => {
    if (u < 0.12) return 0.26 + 0.74 * ease.outBack(u / 0.12);
    if (u < 0.76) return 1;
    const v = 1 - ease.in((u - 0.76) / 0.24);
    return flat && v < 0.30 ? 0 : v;
  };

  fx.shape(dawnSkeinBall, {
    name: 'skeinBall',
    at: 0,
    dur: ballDur,
    pos: (u) => {
      const p = rollProgress(u * ballDur);
      const [gx, gy] = grassPos(p);
      const hop = calm ? 0 : 0.06 * Math.abs(Math.sin(p * PI * 3)) * (1 - p * 0.5);
      return [gx, gy + ballOffsetY + hop];
    },
    size: skeinSize * 1.18,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.50 : 0,
    alpha: flat ? 1 : keys([0, 0.95], [0.78, 1], [1, 0]),
    p: {
      spin: (u) => (calm ? 0.8 * u : -rollProgress(u * ballDur) * PI * 5.2),
      unwind: (u) => rollProgress(u * ballDur),
      vis: ballVis,
    },
  });

  fx.light({
    name: 'skeinBall',
    at: 0,
    dur: Math.min(DURATION - 0.06, ballDur + 0.08),
    pos: [0, 0.08],
    color: 'accent',
    intensity: keys([0, 0.45], [0.35, 1.48], [0.78, 0.95], [1, 0]),
    radius: skeinSize * 4.2,
  });

  // ---- 5. Morning dew motes: two staggered bursts lifting cleanly BEHIND the rolling skein under buoyant negative gravity.
  const dews = Math.round(fx.p.dewCount * k);
  if (dews > 0) {
    const upperCount = Math.max(1, Math.round(dews * 0.5));
    const lowerCount = Math.max(0, dews - upperCount);
    const pA = grassPos(0.06);
    const pM = grassPos(0.50);
    const pB = grassPos(0.94);

    fx.sprites({
      name: 'dewBeads',
      at: clamp(rollDur * 0.24, 0.14, 0.24),
      emit: Math.min(0.28, rollDur * 0.36),
      sprite: 'mote',
      count: upperCount,
      life: [0.38, 0.56],
      from: { shape: 'line', from: [pA[0], pA[1] + 0.14], to: [pM[0], pM[1] + 0.14] },
      dir: PI * 0.5,
      spread: 1.0,
      speed: calm ? [0.22, 0.50] : [0.35, 0.82],
      gravity: -1.4,
      drag: 1.85,
      wobble: calm ? undefined : { amp: 0.12, freq: 4.5 },
      size: [0.055, 0.10],
      sizeOver: pix ? keys([0, 0.65], [0.18, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.78, 0.72], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.28),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.24,
    });

    if (lowerCount > 0) {
      fx.sprites({
        name: 'dewBeads',
        at: clamp(rollDur * 0.56, 0.32, 0.52),
        emit: Math.min(0.24, rollDur * 0.32),
        sprite: 'mote',
        count: lowerCount,
        life: [0.34, 0.48],
        from: { shape: 'line', from: [pM[0], pM[1] + 0.14], to: [pB[0], pB[1] + 0.14] },
        dir: PI * 0.5,
        spread: 1.0,
        speed: calm ? [0.22, 0.50] : [0.35, 0.82],
        gravity: -1.4,
        drag: 1.85,
        wobble: calm ? undefined : { amp: 0.12, freq: 4.5 },
        size: [0.055, 0.10],
        sizeOver: pix ? keys([0, 0.65], [0.18, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.78, 0.72], [1, 0]),
        alphaOver: pix ? undefined : fade(0.06, 0.28),
        color: ['core', 'accent', 'primary'],
        glow: soft ? 0.95 : 0.24,
      });
    }
  }

  // ---- 6. Yarn fluff sparks: sunlit wool flecks & droplets hopping down behind the rolling skein and at valley arrival.
  const sparks = Math.round(fx.p.fluffSparks * k);
  if (sparks > 0) {
    const slopeCount = Math.max(1, Math.round(sparks * 0.55));
    const arrivalCount = Math.max(0, sparks - slopeCount);
    const p1 = grassPos(0.32);
    const p2 = grassPos(0.72);
    const endPt = grassPos(0.96);

    fx.sprites({
      name: 'yarnSparks',
      at: clamp(rollDur * 0.50, 0.28, 0.48),
      emit: Math.min(0.24, rollDur * 0.32),
      sprite: 'spark',
      count: slopeCount,
      life: [0.30, 0.44],
      from: { shape: 'line', from: [p1[0], p1[1] + ballOffsetY], to: [p2[0], p2[1] + ballOffsetY] },
      dir: PI * 0.46,
      spread: 1.75,
      speed: calm ? [0.50, 0.95] : [1.0, 2.05],
      gravity: 2.35,
      drag: 2.45,
      size: [0.052, 0.088],
      aspect: [2.0, 3.6],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.72], [0.18, 1], [0.74, 0.75], [1, 0]) : keys([0, 0.48], [0.16, 1], [0.78, 0.65], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.28),
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.90 : 0.22,
    });

    if (arrivalCount > 0) {
      fx.sprites({
        name: 'yarnSparks',
        at: clamp(rollDur * 0.84, 0.46, 0.80),
        emit: 0.08,
        sprite: 'spark',
        count: arrivalCount,
        life: [0.26, 0.36],
        from: { shape: 'disc', r: skeinSize * 0.32, at: [endPt[0], endPt[1] + ballOffsetY] },
        dir: PI * 0.5,
        spread: 2.1,
        speed: calm ? [0.45, 0.90] : [0.95, 1.95],
        gravity: 2.45,
        drag: 2.5,
        size: [0.050, 0.086],
        aspect: [2.0, 3.5],
        rot: 'velocity',
        sizeOver: pix ? keys([0, 0.72], [0.18, 1], [0.74, 0.75], [1, 0]) : keys([0, 0.48], [0.16, 1], [0.78, 0.65], [1, 0]),
        alphaOver: pix ? undefined : fade(0.05, 0.28),
        color: ['core', 'accent', 'secondary'],
        glow: soft ? 0.90 : 0.22,
      });
    }
  }

  // ---- Feel & sound: quiet dawn chime at the crest, soft silk-thread sweep down the hill, and gentle sparkle settle.
  fx.feel({
    shake: calm ? 0 : 0.04 * fx.intensity,
  });
  fx.sound('sparkle', { at: 0.02, volume: 0.52, pitch: 1.08 + 0.06 * unwindSpeed });
  fx.sound('sweep', { at: 0.08, volume: 0.56, pitch: 0.92 + 0.14 * unwindSpeed });
  fx.sound('pop', { at: Math.min(0.95, rollDur), volume: 0.40, pitch: 1.15 });
}

export default defineEffect({
  id: 'light.dawn-yarn-unspooling',
  title: 'Dawn Yarn Unspooling',
  source: 'dawn-yarn-unspooling/dawn-skein-strand-unwind',
  category: 'light',
  kind: 'trail',
  objects: [],
  use: 'A wound ball of pale dawn light rolls down a misty hillside slope, unspooling luminous braided yarn strands that illuminate the ridge and scatter buoyant morning dew.',
  find: {
    en: ['dawn yarn', 'light thread', 'unspooling light', 'glowing skein', 'sunrise ribbon', 'golden thread', 'wool light', 'morning trail'],
    zh: ['晨光丝线', '光球滚落', '黎明毛线', '光带展开', '晨露丝缕', '金线铺展'],
  },
  events: ['level.start', 'checkpoint', 'spawn'],
  timing: 'once',
  duration: DURATION,
  attack: 0.20,
  center: [0, 0],
  extent: 1.95,
  extentMax: 2.85,
  elemental: true,
  params: {
    strandCount: {
      default: 3,
      min: 1,
      max: 5,
      about: 'Number of luminous dawn yarn strands unspooling behind the rolling skein (1 to 5, rounded to a whole number).',
    },
    unwindSpeed: {
      default: 1,
      min: 0.55,
      max: 1.85,
      about: 'Speed at which the ball of dawn light rolls down the slope and unspools its threads.',
    },
    strandWidth: {
      default: 0.105,
      min: 0.045,
      max: 0.18,
      about: 'Thickness of the glowing yarn ribbons draping across the hillside.',
    },
    skeinSize: {
      default: 0.70,
      min: 0.38,
      max: 0.96,
      about: 'Radius of the spinning wound ball of dawn yarn rolling down from the crest.',
    },
    slopeDrop: {
      default: 0.95,
      min: 0.45,
      max: 1.45,
      about: 'Vertical height drop from the upper hilltop crest down to the valley floor.',
    },
    drapeWave: {
      default: 0.20,
      min: 0.05,
      max: 0.38,
      about: 'Gentle woollen wave and braid amplitude along the unspooled yarn strands.',
    },
    dewCount: {
      default: 18,
      min: 0,
      max: 38,
      about: 'Buoyant morning dew motes lifting off the newly unspooled dawn thread; 0 for none.',
    },
    fluffSparks: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Sparkling wool wisps and sunlit droplets hopping down off the rolling skein; 0 for none.',
    },
  },
  variants: {
    pearlMorning: {
      about: 'Soft pale-gold, rose-pearl, and lavender first light with four fine strands, unhurried roll, and abundant rising dew.',
      colors: ['#ffe39c', '#b86b8f', '#fff3cf'],
      params: { strandCount: 4, unwindSpeed: 0.72, strandWidth: 0.078, dewCount: 32 },
    },
    heatherWeave: {
      about: 'Deep heather-violet and warm amber moorland roll with five thick braided strands, bold drape waves, and a steep slope.',
      colors: ['#d47aff', '#5e2c7d', '#ffd46b'],
      params: { strandCount: 5, strandWidth: 0.15, slopeDrop: 1.35, drapeWave: 0.32 },
    },
    briskBobbin: {
      about: 'A swift single-thread copper-gold sprint rolling rapidly down a gentle slope with an oversized spinning skein.',
      colors: ['#ff9c42', '#8c3b1c', '#fff0a8'],
      params: { strandCount: 1, unwindSpeed: 1.72, skeinSize: 0.90, slopeDrop: 0.62, fluffSparks: 26 },
    },
    mistyHollow: {
      about: 'Cool silver-teal valley mist unwind with slender twin threads, gentle dew, and the hilltop crest ring switched off.',
      colors: ['#76e6db', '#2c5c75', '#e4fff9'],
      params: { strandCount: 2, strandWidth: 0.070, dewCount: 24, fluffSparks: 0 },
      parts: { crestRing: { off: true } },
    },
    looseWoolStrand: {
      about: 'A single thick warm-cream wool strand wriggling across on a wide wavy path with no skein, hill glow, or stray sparks.',
      colors: ['#c98848', '#784a28', '#fae1be'],
      scale: 1.25,
      glow: 0.22,
      params: { strandCount: 1, unwindSpeed: 0.88, strandWidth: 0.18, slopeDrop: 0.45, drapeWave: 0.38, dewCount: 0, fluffSparks: 0 },
      parts: { hillGlow: { off: true }, crestRing: { off: true }, skeinBall: { off: true } },
    },
    driftingWool: {
      about: 'Fine cream wool strands trail across the air as loose flecks drift up and away.',
      colors: ['#bf936d', '#785647', '#f5dfbe'],
      speed: 0.48,
      glow: 0.24,
      scale: 1.38,
      params: { strandCount: 5, strandWidth: 0.085, drapeWave: 0.27, unwindSpeed: 0.86, skeinSize: 0.58, slopeDrop: 0.5, dewCount: 18, fluffSparks: 30 },
      parts: {
        hillGlow: { off: true }, crestRing: { off: true }, skeinBall: { off: true },
        yarnSparks: { size: 0.68 }, dewBeads: { size: 0.78 },
      },
    },
    pastelRibbons: {
      about: 'Five wide candy-pastel pink, sky-blue, and butter-yellow ribbons rolling in lively wavy arcs without the skein or hillside.',
      colors: ['#ff88d4', '#6edaff', '#ffe57f'],
      scale: 1.22,
      glow: 0.50,
      params: { strandCount: 5, unwindSpeed: 0.90, strandWidth: 0.18, slopeDrop: 0.52, drapeWave: 0.38, dewCount: 0, fluffSparks: 0 },
      parts: { hillGlow: { off: true }, crestRing: { off: true }, skeinBall: { off: true } },
    },
    fallingSpool: {
      about: 'A luminous golden spool of dawn yarn drops steeply through open air, paying out one taut glowing thread as it spins and shrinks.',
      colors: ['#ffb62e', '#6f2706', '#ffe27a'],
      glow: 0.68,
      params: { strandCount: 1, unwindSpeed: 1.35, strandWidth: 0.18, skeinSize: 0.70, slopeDrop: 1.45, drapeWave: 0.05, dewCount: 0, fluffSparks: 0 },
      parts: {
        hillGlow: { off: true }, crestRing: { off: true },
        skeinBall: { rotation: -0.68 },
        yarnStrands: { rotation: -0.68, size: 1.15, colors: { core: '#ffe58a', accent: '#ffc63f', primary: '#ff9a17' } },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
