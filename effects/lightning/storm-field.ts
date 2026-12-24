import { bump, defineEffect, ease, fade, fall, keys, materialPaint, materialShape, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { bolt } from '../../shapes/bolt.ts';
import { crackleField, scorchMark } from '../../shapes/lightning-storm-field.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'radius' | 'strikeRate' | 'boltHeight' | 'boltWidth' | 'jag' | 'scorchSize' | 'sparks' | 'crackle';

// 4 seconds: exact whole number of steps in toon (60 at 15 fps) and pixel (48 at 12 fps), so loops never stutter.
const PERIOD = 4;
const RELEASE = 0.6;
const UP = Math.PI / 2;

/**
 * Strike impact times inside the 4 s loop (in seconds), with natural varying intervals (0.70..1.30 s at default 4).
 * Every strike's telegraph, bolt, scorch (1.0 s) and sparks stay strictly inside [0.06, 3.94] so the 4 s loop seam is 0.
 */
function strikeSchedule(count: number): readonly number[] {
  if (count <= 2) return [0.46, 2.38];
  if (count === 3) return [0.36, 1.54, 2.84];
  if (count === 4) return [0.34, 1.18, 2.22, 3.04];
  if (count === 5) return [0.32, 0.98, 1.74, 2.38, 3.04];
  return [0.3, 0.82, 1.4, 1.94, 2.5, 3.04];
}

/** Local 0..1 progress inside a [start, start + dur] window of the 4 s loop, or -1 outside it. */
function localU(u: number, startSec: number, durSec: number): number {
  const t = u * PERIOD;
  if (t < startSec || t > startSec + durSec) return -1;
  return (t - startSec) / durSec;
}

/** Both full and reduced-motion versions share one builder; `calm` removes high-frequency crackle and second strokes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const H = fx.p.boltHeight;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  const count = Math.max(2, Math.min(6, Math.round(fx.p.strikeRate)));
  const times = strikeSchedule(count);
  const jag = fx.p.jag + 0.15 * fx.look.jitter;
  const boltW = fx.p.boltWidth * fx.look.chunk * k;
  const scorchR = fx.p.scorchSize * (0.8 + 0.2 * k);
  const crackleAmt = fx.p.crackle * (calm ? 0.45 : 1);

  // Bolt quad sizing (matches shapes/bolt.ts contract so kinks, forks and halos never clip at the border).
  const hw = 1.65 + 1.25 * Math.max(0, jag - 0.4) + 0.18 * Math.max(0, H - 3.6);
  const hh = H / 2 + 0.65;
  const mid = H / 2 - 0.32;

  // Pick well-spread ground strike spots across the storm area, deterministic per seed.
  // Vertical spread stays within 0.34 * R so view-space bolts and scorch marks stay aligned and inside the ground
  // area in both top-down and squashed side-view hosts.
  const baseAngle = fx.rand.angle();
  const spots: readonly (readonly [number, number, number])[] = times.map((_, i) => {
    const ang = baseAngle + (i * TAU) / count + fx.rand.range(-0.35, 0.35);
    const dist = R * (0.28 + 0.5 * Math.sqrt(fx.rand.range(0.15, 1)));
    const sx = Math.cos(ang) * dist;
    const sy = Math.sin(ang) * dist * 0.42;
    const lean = fx.rand.range(-0.35, 0.35) * (0.6 + jag) * (H / 4);
    return [sx, sy, lean] as const;
  });

  // Clean shrink-out curves for stop() so flat themes show zero grey ghosts or late pop-ins during release.
  const closeFast = { size: keys([0, 1], [0.26, 0]) };
  const closeMedium = { size: keys([0, 1], [0.55, 0]) };
  const closeField = { size: keys([0, 1], [0.1, 1.03], [0.55, 0]) };

  // ---- 1. Faint ambient static crackle flickering over the ground area between strikes.
  if (crackleAmt > 0.02) {
    fx.shape(crackleField, {
      name: 'crackle',
      space: 'ground',
      size: R * 1.12,
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: soft ? 0.78 : 0.15,
      p: { strength: crackleAmt, radius: 0.84 },
      close: closeField,
    });

    // Tiny stray static sparks dancing quietly over the area; life 0.5 s divides the 4 s period evenly.
    fx.sprites({
      name: 'crackle',
      sprite: 'spark',
      rate: (calm ? 3 : 7) * crackleAmt * n,
      life: [0.25, 0.5],
      from: { shape: 'box', w: R * 1.5, h: R * 0.65, at: [0, 0] },
      dir: UP,
      spread: 2.6,
      speed: [0.4, 1.4],
      gravity: -0.6,
      drag: 3,
      size: [0.045, 0.07],
      aspect: [2.2, 3.6],
      sizeOver: bump(0.3),
      alphaOver: fade(0.15, 0.45),
      color: materialPaint('lightning'),
      glow: 0.9,
      close: closeFast,
    });
  }

  // ---- 2. Each scheduled lightning strike in the 4 s loop: telegraph glow -> jagged forked bolt -> scorch -> sparks.
  const teleDur = 0.2;
  const boltDur = 0.42;
  const scorchDur = 0.9;

  for (let i = 0; i < times.length; i += 1) {
    const hitT = times[i] ?? 0.5;
    const spot = spots[i] ?? [0, 0, 0];
    const [sx, sy, lean] = spot;
    const teleStart = Math.max(0.14, hitT - 0.16);
    const boltStart = Math.max(0.16, hitT - 0.03);
    const scorchStart = hitT;

    // 2a. Brief telegraph glow / converging ground ellipse announcing the incoming strike spot.
    if (flat) {
      fx.shape(solidRing, {
        name: 'telegraph',
        pos: [sx, sy],
        size: [
          (u) => (localU(u, teleStart, teleDur) < 0 ? 0 : scorchR * 0.95),
          (u) => (localU(u, teleStart, teleDur) < 0 ? 0 : scorchR * 0.95 * 0.48),
        ],
        color: 'accent',
        color2: 'secondary',
        glow: 0.2,
        p: {
          radius: (u) => {
            const lu = localU(u, teleStart, teleDur);
            return lu < 0 ? 0.5 : ramp(0.85, 0.22, ease.in)(lu);
          },
          width: (u) => {
            const lu = localU(u, teleStart, teleDur);
            return lu < 0 ? 0 : keys([0, 0.12], [0.5, 0.18], [0.92, 0.2], [1, 0])(lu);
          },
        },
        close: closeFast,
      });
    } else {
      fx.shape(glow, {
        name: 'telegraph',
        pos: [sx, sy],
        size: [
          (u) => {
            const lu = localU(u, teleStart, teleDur);
            return lu < 0 ? 0 : scorchR * ramp(0.45, 1.1, ease.outCubic)(lu);
          },
          (u) => {
            const lu = localU(u, teleStart, teleDur);
            return lu < 0 ? 0 : scorchR * 0.48 * ramp(0.45, 1.1, ease.outCubic)(lu);
          },
        ],
        color: 'accent',
        color2: 'core',
        glow: 0.95,
        alpha: (u) => {
          const lu = localU(u, teleStart, teleDur);
          return lu < 0 ? 0 : keys([0, 0], [0.65, 0.72], [0.9, 0.95], [1, 0])(lu);
        },
        p: { radius: 0.95, power: 1.75 },
        close: closeFast,
      });
    }

    // 2b. Scorched, glowing ground mark left by the strike that cools and shrinks away cleanly.
    fx.shape(scorchMark, {
      name: 'scorch',
      pos: [sx, sy],
      size: [
        (u) => (localU(u, scorchStart, scorchDur) < 0 ? 0 : scorchR),
        (u) => (localU(u, scorchStart, scorchDur) < 0 ? 0 : scorchR * 0.48),
      ],
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: soft ? 0.5 : 0.1,
      alpha: (u) => {
        const lu = localU(u, scorchStart, scorchDur);
        if (lu < 0) return 0;
        return soft ? keys([0, 0.9], [0.08, 1], [0.74, 0.82], [1, 0])(lu) : 1;
      },
      p: {
        size: (u) => {
          const lu = localU(u, scorchStart, scorchDur);
          if (lu < 0) return 0;
          return keys([0, 0.48], [0.1, 1], [0.76, 0.92], [0.95, 0], [1, 0])(lu);
        },
        heat: (u) => {
          const lu = localU(u, scorchStart, scorchDur);
          if (lu < 0) return 0;
          return keys([0, 1.4], [0.22, 1.05], [0.7, 0.38], [1, 0])(lu);
        },
        cracks: 6,
      },
      close: closeMedium,
    });

    // Expanding ground shock ring on soft themes right at impact.
    if (soft) {
      fx.shape(ring, {
        name: 'scorch',
        pos: [sx, sy],
        size: [
          (u) => (localU(u, scorchStart, 0.28) < 0 ? 0 : scorchR * 1.2),
          (u) => (localU(u, scorchStart, 0.28) < 0 ? 0 : scorchR * 1.2 * 0.48),
        ],
        color: 'accent',
        color2: 'core',
        glow: 0.82,
        alpha: (u) => {
          const lu = localU(u, scorchStart, 0.28);
          return lu < 0 ? 0 : fall(0.2, ease.out)(lu) * 0.8;
        },
        p: {
          radius: (u) => {
            const lu = localU(u, scorchStart, 0.28);
            return lu < 0 ? 0.1 : ramp(0.16, 0.88, ease.outCubic)(lu);
          },
          width: (u) => {
            const lu = localU(u, scorchStart, 0.28);
            return lu < 0 ? 0.02 : ramp(0.14, 0.02, ease.out)(lu);
          },
          bloom: 0.7,
        },
        close: closeFast,
      });
    }

    // 2c. The jagged, forked lightning bolt dropping from above onto (sx, sy).
    fx.shape(bolt, {
      name: 'bolts',
      pos: [sx, sy + mid],
      size: [
        (u) => (localU(u, boltStart, boltDur) < 0 ? 0 : hw),
        (u) => (localU(u, boltStart, boltDur) < 0 ? 0 : hh),
      ],
      ...materialShape('lightning'),
      glow: 0.88,
      alpha: (u) => {
        const lu = localU(u, boltStart, boltDur);
        if (lu < 0) return 0;
        return calm
          ? keys([0, 0], [0.16, 0.9], [0.55, 0.75], [1, 0])(lu)
          : keys([0, 0.75], [0.1, 1], [0.55, 0.95], [1, 0])(lu);
      },
      p: {
        hw,
        hh,
        mid,
        len: H,
        jag,
        lean,
        width: (u) => {
          const lu = localU(u, boltStart, boltDur);
          if (lu < 0) return 0;
          return calm
            ? boltW * keys([0, 0.7], [0.2, 1], [0.85, 0.55], [1, 0])(lu)
            : boltW * keys([0, 0.5], [0.1, 1.05], [0.35, 0.72], [0.54, 0.96], [0.86, 0.4], [1, 0])(lu);
        },
        crackle: calm ? 0 : 18,
        settle: 0.24,
        reach: (u) => {
          const lu = localU(u, boltStart, boltDur);
          if (lu < 0) return 0;
          return calm ? 1 : Math.min(1, (lu / 0.11) ** 1.15);
        },
        halo: 0.46,
        glow: (u) => {
          const lu = localU(u, boltStart, boltDur);
          if (lu < 0) return 0;
          return calm
            ? keys([0, 0], [0.18, 0.65], [0.65, 0.35], [1, 0])(lu)
            : keys([0, 0.3], [0.1, 0.95], [0.35, 0.45], [0.54, 0.8], [1, 0])(lu);
        },
        forks: 2,
        grow: (u) => {
          const lu = localU(u, boltStart, boltDur);
          return lu < 0 ? 0 : calm ? 1 : keys([0, 0], [0.13, 1])(lu);
        },
        fade: (u) => {
          const lu = localU(u, boltStart, boltDur);
          return lu < 0 ? 0 : keys([0, 1], [0.54, 1], [0.8, 0])(lu);
        },
        cool: (u) => {
          const lu = localU(u, boltStart, boltDur);
          return lu < 0 ? 0 : keys([0, 0], [0.44, 0], [0.88, 1])(lu);
        },
      },
      close: closeFast,
    });

    // 2d. Sparks spraying up from the strike point and falling back under real gravity.
    if (fx.p.sparks >= 1) {
      fx.sprites({
        name: 'sparks',
        at: hitT,
        dur: PERIOD,
        sprite: 'spark',
        count: fx.p.sparks * n,
        emit: 0.03,
        life: [0.18, 0.38],
        from: { shape: 'disc', r: 0.16, at: [sx, sy] },
        dir: UP,
        spread: 2.6,
        speed: calm ? [1.6, 3.2] : [2.8, 6.2],
        gravity: 13.5,
        drag: 3.2,
        size: [0.055, 0.09],
        aspect: [2.6, 4.4],
        sizeOver: fall(0.28),
        alphaOver: fade(0.04, 0.35),
        color: materialPaint('lightning'),
        glow: 1,
        close: closeFast,
      });
    }
  }

  // ---- 3. Pulsing storm area light timed to each strike.
  fx.light({
    name: 'light',
    pos: [0, 0.8],
    color: 'primary',
    intensity: (u) => {
      let val = 0.18 * crackleAmt;
      for (let i = 0; i < times.length; i += 1) {
        const lu = localU(u, (times[i] ?? 0.5) - 0.02, 0.42);
        if (lu >= 0) val = Math.max(val, 2.2 * keys([0, 0.2], [0.12, 1], [1, 0])(lu));
      }
      return val;
    },
    radius: R * 2.4 + 2,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ---- 4. Camera feel (light seismic jolt on first strike) and storm sounds (looping rain-wind + zap & thunder).
  const firstHit = times[0] ?? 0.24;
  fx.feel({ at: firstHit, shake: 0.16 });
  fx.sound('rain', { loop: true, volume: 0.28, pitch: 0.68 });
  fx.sound('zap', { at: firstHit, volume: 0.55 });
  fx.sound('thunder', { at: firstHit + 0.04, volume: 0.65, pitch: 0.88 });
}

export default defineEffect({
  id: 'lightning.storm-field',
  title: 'Thunderstorm',
  category: 'lightning',
  kind: 'branch',
  objects: [],
  use: 'An area where lightning keeps striking: bolts drop onto different spots across a ground zone, leaving glowing scorch marks with faint static crackle between strikes. Play it centred on the area and stop it when the storm ends.',
  find: {
    en: ['thunderstorm', 'lightning storm', 'storm field', 'lightning area', 'lightning field', 'electric storm', 'call lightning', 'storm zone'],
    zh: ['雷暴', '雷电区域', '雷区', '闪电风暴', '落雷阵', '雷暴场'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 3.8,
  // Bolts climb up from the ground area, so the framing square sits 1 unit above the ground centre.
  center: [0, 1],
  // At max radius 4.2 the ground crackle field reaches 5.7 below center; at max boltHeight 5.5 bolts reach ~5.6 above center.
  extentMax: 6.2,
  elemental: true,
  params: {
    radius: { default: 2.4, min: 1.0, max: 4.2, about: 'Radius of the ground area where lightning strikes, in units.' },
    strikeRate: { default: 4, min: 2, max: 6, about: 'Number of bolts striking per 4 s loop (4 strikes every 0.70 to 1.30 s); rounded to a whole number.' },
    boltHeight: { default: 3.6, min: 2.0, max: 5.5, about: 'How high above the strike spot each bolt starts, in units.' },
    boltWidth: { default: 0.11, min: 0.06, max: 0.2, about: 'Thickness of each falling lightning bolt, in units.' },
    jag: { default: 0.42, min: 0.12, max: 0.9, about: 'How jagged each bolt bends as it drops: 0.12 nearly straight, 0.9 wildly forked.' },
    scorchSize: { default: 1.05, min: 0.45, max: 1.75, about: 'Radius of the glowing scorched ground mark left where each bolt lands, in units.' },
    sparks: { default: 10, min: 0, max: 24, about: 'How many sparks spray up from each strike point; 0 for none.' },
    crackle: { default: 1, min: 0, max: 2, about: 'Strength of the faint electric crackle flickering over the ground area between strikes; 0 turns it off.' },
  },
  variants: {
    tempest: {
      about: 'A furious tempest: six rapid, wide jagged bolts pounding a broad storm zone with heavy spark sprays.',
      params: { radius: 3.6, strikeRate: 6, boltWidth: 0.16, jag: 0.75, sparks: 20, crackle: 1.6 },
      shake: 1.8,
    },
    arcane: {
      about: 'A violet arcane storm: magenta-purple bolts leaving wide glowing scorch craters and diamond static sparks.',
      colors: ['#b85cff', '#48148c', '#f0d6ff', '#ffffff'],
      shapes: { spark: 'diamond' },
      params: { scorchSize: 1.45, crackle: 1.5, jag: 0.6 },
    },
    solar: {
      about: 'A golden judgement field: tall, straight golden-white columns dropping steadily with minimal ground crackle.',
      colors: ['#ffd03b', '#c46a0a', '#fff6cc'],
      params: { strikeRate: 3, boltHeight: 5.0, boltWidth: 0.17, jag: 0.15, crackle: 0.25 },
    },
    squall: {
      about: 'A tight local squall: a compact storm patch with fast thin bolts and no lingering scorch marks.',
      params: { radius: 1.3, strikeRate: 5, boltHeight: 2.6, boltWidth: 0.08, sparks: 12 },
      parts: { scorch: { off: true } },
    },
    static: {
      about: 'A crackling charged field with rare distant bolts: heavy ground static, only two strikes per loop and quiet sound.',
      params: { strikeRate: 2, crackle: 2, sparks: 4, scorchSize: 0.65 },
      volume: 0.55,
      shake: 0.4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
