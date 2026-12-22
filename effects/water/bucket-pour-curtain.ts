import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pourPool } from '../../shapes/bucket-pour-curtain.ts';

const DUR = 2;
const GRAV = 7.6;
const VY0 = 0.1;
const AZ = -0.48;
const CA = Math.cos(AZ);
const SA = Math.sin(AZ);
const RIM_R = 0.465;
const RIM_H = 0.95;
const PHI0 = 0.6;
const LIP_X = -0.1;
const LIP_Z = -0.22;
const OPEN = 0.16;

// The pail is two turned solids: a tapered wooden body and a flared metal band around its mouth.
const BODY_SOLID = {
  kind: 'lathe' as const, segments: 12,
  profile: [[0, 0], [0.27, 0], [0.31, 0.03], [0.355, 0.3], [0.4, 0.62], [0.445, 0.86], [0.465, 0.95], [0, 0.95]] as const,
};
const BAND_SOLID = {
  kind: 'lathe' as const, segments: 12,
  profile: [[0.432, 0.845], [0.478, 0.89], [0.488, 0.935], [0.45, 0.975], [0, 0.975]] as const,
};

type P = 'width' | 'thickness' | 'height' | 'reach' | 'tilt' | 'bucket' | 'hold' | 'drops' | 'splash' | 'pool';

export default defineEffect({
  id: 'water.bucket-pour-curtain',
  category: 'water',
  title: 'Thin curtain poured from a bucket',
  use: 'Place on the floor under a tipped bucket when a pail is emptied and a thin sheet of water falls in a curtain.',
  find: {
    en: ['thin water curtain from bucket', 'bucket pouring a thin sheet of water', 'tips a pail into a water curtain', 'thin waterfall from a bucket', 'water sheeting out of a tipped bucket'],
    zh: ['水桶倒出薄水帘', '倾斜水桶倒水', '桶里流下的薄水幕', '水桶倾倒成水帘', '薄薄的水帘'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DUR,
  center: [0.08, 0.82], extent: 1.5, extentMax: 1.82,
  kind: 'drops', objects: ['bucket'], elemental: true,
  params: {
    width: { default: 0.68, min: 0.44, max: 1.02, about: 'Width of the pouring sheet where it reaches the floor.' },
    thickness: { default: 0.15, min: 0.09, max: 0.23, about: 'Thickness of the bright streams and lip roll on the sheet.' },
    height: { default: 1.42, min: 1.14, max: 1.66, about: 'Height of the bucket lip above the floor.' },
    reach: { default: 0.62, min: 0.36, max: 0.92, about: 'How far the pour arcs out from the lip before landing.' },
    tilt: { default: 1.02, min: 0.8, max: 1.24, about: 'How far the bucket tips while it pours, in radians.' },
    bucket: { default: 0.72, min: 0.56, max: 0.88, about: 'Size of the pail and its bail handle.' },
    hold: { default: 0.7, min: 0.42, max: 0.82, about: 'Seconds the bucket pours steadily before it empties.' },
    drops: { default: 24, min: 12, max: 40, about: 'Number of beads that peel off the curtain.' },
    splash: { default: 1, min: 0.55, max: 1.5, about: 'Strength and spread of the splash where the curtain lands.' },
    pool: { default: 1, min: 0.72, max: 1.32, about: 'Size of the wet pool spreading on the floor.' },
  },
  variants: {
    trickle: { about: 'A narrow, barely tipped pail lets a quick thin trickle fall over a short pour.',
      params: { width: 0.5, thickness: 0.1, hold: 0.46, tilt: 0.84, drops: 14, reach: 0.48, pool: 0.76 } },
    broadsheet: { about: 'A large pail pours a wide, bright curtain that spreads a great pool and splash.',
      colors: ['#38d9ff', '#155a9c', '#a9f3ff', '#ffffff'],
      params: { width: 0.98, thickness: 0.22, reach: 0.86, hold: 0.8, bucket: 0.86, tilt: 1.2, pool: 1.28, splash: 1.35 } },
    heavyBeads: { about: 'A short pour breaks into many heavy beads that splatter far across the floor.',
      params: { hold: 0.44, drops: 38, splash: 1.45, thickness: 0.19, width: 0.6, height: 1.62 } },
    violetDusk: { about: 'A tall, slower violet pour drops a thin curtain from a small pail into a calm pool.',
      speed: 0.86, colors: ['#a06bff', '#3a1e70', '#d9b3ff', '#fff2ff'],
      params: { height: 1.62, hold: 0.78, tilt: 1.1, width: 0.64, thickness: 0.17, reach: 0.72 } },
  },
  build(fx) {
    const { width, thickness, height, reach, tilt, bucket, hold, drops, splash, pool } = fx.p as Record<P, number>;
    const k = Math.sqrt(fx.intensity);
    const seedPhase = fx.rand.range(0, Math.PI * 2);
    const bow = fx.rand.range(-0.05, 0.05);

    // Schedule: the pail tips over OPEN, pours for `hold`, then empties as the trailing water falls for T.
    const T = (VY0 + Math.sqrt(VY0 * VY0 + 2 * GRAV * height)) / GRAV;
    const tStop = OPEN + hold;
    const tLand0 = OPEN + T;
    const tBack0 = tStop + 0.03;
    const tVanishEnd = Math.min(DUR - 0.06, tStop + 0.72);
    const tVanishStart = Math.min(tVanishEnd - 0.14, tStop + 0.44);
    const b0 = 0.16;

    // Pail base world position (world axes: right, height, toward viewer) that puts its lip at the target.
    const s = bucket;
    const bPour = tilt;
    const cB = Math.cos(bPour);
    const sB = Math.sin(bPour);
    const rimReach = RIM_R * cB + RIM_H * sB;
    const Bx = LIP_X - s * CA * rimReach;
    const By = height - s * (RIM_H * cB - RIM_R * sB);
    const Bz = LIP_Z + s * SA * rimReach;

    /** World (right, height, toward viewer) of a point in the pail's local axes at tilt b. */
    const localToWorld = (lx: number, ly: number, lz: number, b: number): [number, number, number] => {
      const cb = Math.cos(b);
      const sb = Math.sin(b);
      const along = lx * cb + lz * sb;
      return [Bx + s * (CA * along + SA * ly), By + s * (lz * cb - lx * sb), Bz - s * (SA * along + CA * ly)];
    };
    const rimPoint = (phi: number, b: number): [number, number, number] =>
      localToWorld(RIM_R * Math.cos(phi), RIM_R * Math.sin(phi), RIM_H, b);

    const tiltAt = (t: number): number => {
      const up = ease.outCubic(clamp01(t / 0.18));
      const back = ease.smooth(clamp01((t - tBack0) / 0.3));
      return b0 + (tilt - b0) * up * (1 - back);
    };
    const appear = (t: number): number => ease.outCubic(clamp01(t / 0.11));
    const vanish = (t: number): number => 1 - ease.smooth(clamp01((t - tVanishStart) / (tVanishEnd - tVanishStart)));
    const pailScale = (t: number): number => appear(t) * vanish(t);

    const landX = LIP_X + reach * CA;
    const landZ = LIP_Z + reach * (-SA);
    const sheetTaper = (q: number): number => 0.42 + 0.58 * Math.pow(q, 0.85);
    const bulgeOf = (q: number): number => 0.34 * width * (0.16 + 0.84 * Math.pow(q, 0.85));

    // ---- 1. Wet pool on the floor, spreading where the curtain lands.
    const poolHalfX = (0.2 + 0.42 * width) * pool;
    const poolHalfY = (0.26 + 0.2 * width) * pool;
    const poolAt = Math.max(0.26, tLand0 - 0.14);
    fx.shape(pourPool, {
      name: 'puddle', space: 'ground', at: poolAt, dur: DUR - poolAt,
      pos: [landX + 0.01, -(landZ + 0.01), 0.012],
      size: [poolHalfX, poolHalfY],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.12,
      alpha: keys([0, 0], [0.14, 1], [0.6, 1], [0.86, 0], [1, 0]),
      p: {
        grow: keys([0, 0.34], [0.3, 0.92], [0.62, 1], [0.8, 1], [0.94, 0.72], [1, 0.72]),
        phase: seedPhase,
        sheen: keys([0, 0.35], [0.4, 0.55], [1, 0.3]),
      },
    });

    // ---- 2. Ripples spreading on the wet floor where the falling sheet strikes.
    const rippleReach = (0.34 + 0.36 * width) * (0.75 + 0.25 * splash);
    const ripple = (at: number, rx: number, rz: number, lift: number): void => {
      fx.shape(ring, {
        name: 'ripples', space: 'ground', at, dur: 0.28, pos: [rx, -rz, lift],
        size: (u) => rippleReach * (0.2 + 0.95 * ease.outCubic(u)),
        color: 'core', color2: 'accent', glow: 0.35,
        p: { radius: 0.55, width: (u) => 0.16 * (1 - 0.78 * u) + 0.03, bloom: 0.55 },
        alpha: (u) => 1 - u * u,
      });
    };
    ripple(tLand0 + 0.04, landX - 0.16 * width + bow * 0.6, landZ + 0.2 * width + 0.02 * Math.sin(seedPhase), 0.014);
    ripple(tLand0 + hold * 0.58 + 0.04, landX + 0.24 * width - bow * 0.6, landZ + 0.06 * width, 0.018);

    // ---- 3. The pail: a tapered wooden body and a flared metal band, tipped to pour.
    fx.mesh({
      name: 'bucket', at: 0, dur: tVanishEnd, geometry: BODY_SOLID,
      size: (u) => bucket * pailScale(u * tVanishEnd),
      pos: [Bx, -Bz, By], rot: 0, tilt: (u) => tiltAt(u * tVanishEnd), variation: 0,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.45, emissive: 0.08, fallback: 'none',
    });
    fx.mesh({
      name: 'bucket', at: 0, dur: tVanishEnd, geometry: BAND_SOLID,
      size: (u) => bucket * pailScale(u * tVanishEnd),
      pos: [Bx, -Bz, By], rot: 0, tilt: (u) => tiltAt(u * tVanishEnd), variation: 0,
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.14, fallback: 'none',
    });
    // Bail handle hinged on the rim and leaning back over the pail.
    const handleRise = 0.42;
    const handleSwing = 0.55;
    fx.ribbon({
      name: 'bucket', at: 0, dur: tVanishEnd, segments: 12,
      path: (q, u) => {
        const b = tiltAt(u * tVanishEnd);
        const th = q * Math.PI;
        const sn = Math.sin(th);
        return localToWorld(-handleRise * sn * Math.sin(handleSwing), RIM_R * Math.cos(th), RIM_H + handleRise * sn * Math.cos(handleSwing), b);
      },
      width: (u) => 0.048 * (bucket / 0.72) * pailScale(u * tVanishEnd),
      taper: (q) => 0.78 + 0.22 * Math.sin(Math.PI * q),
      color: ['secondary', 'primary', 'core'], glow: 0.2,
    });

    // ---- 4. The pouring curtain: a thin sheet arcing from the lip to the floor.
    const curtainDur = hold + T;
    const tOf = (u: number): number => OPEN + u * curtainDur;
    const head = (u: number): number => clamp01((u * curtainDur) / T);
    const tail = (u: number): number => clamp01((u * curtainDur - hold) / T);
    const thin = (u: number): number => 1 - 0.16 * clamp01((u * curtainDur - hold) / T);

    const lipAt = (t: number, q: number, out: [number, number, number]): [number, number, number] => {
      const b = tiltAt(Math.min(tStop, Math.max(OPEN, t - q * T)));
      const lip = rimPoint(0, b);
      const yTop = lip[1];
      const y = yTop + VY0 * T * q - (yTop + VY0 * T) * q * q;
      out[0] = lip[0] + reach * CA * q + bow * Math.sin(Math.PI * q);
      out[1] = Math.max(0, y);
      out[2] = lip[2] + reach * (-SA) * q;
      return out;
    };
    // Sheet body: broad and thin, wider at the floor, bright near the lip and deeper below.
    fx.ribbon({
      name: 'curtain', at: OPEN, dur: curtainDur, head, tail, segments: 20,
      path: (q, u) => lipAt(tOf(u), q, [0, 0, 0]),
      width: (u) => width * thin(u),
      taper: sheetTaper,
      color: ['core', 'accent', 'accent', 'secondary'], glow: 0.14,
    });
    // Two bright stream edges bowed forward in depth, giving the sheet its 3D curve.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'curtain', at: OPEN, dur: curtainDur, head, tail, segments: 16,
        path: (q, u) => {
          const t = tOf(u);
          const p = lipAt(t, q, [0, 0, 0]);
          const half = 0.5 * width * sheetTaper(q);
          return [p[0] + side * half, p[1], p[2] + bulgeOf(q)];
        },
        width: (u) => thickness * 0.62 * thin(u),
        taper: (q) => 0.45 + 0.55 * Math.pow(q, 0.85),
        color: ['core', 'accent', 'secondary'], glow: 0.34,
      });
    }
    // A bright central stream riding just in front of the sheet.
    fx.ribbon({
      name: 'curtain', at: OPEN, dur: curtainDur, head, tail, segments: 16,
      path: (q, u) => {
        const p = lipAt(tOf(u), q, [0, 0, 0]);
        return [p[0] - 0.04 * width * Math.sin(Math.PI * q), p[1], p[2] + 0.016 + 0.3 * bulgeOf(q)];
      },
      width: (u) => thickness * 0.8 * thin(u),
      taper: (q) => 0.28 + 0.52 * Math.pow(q, 0.85),
      color: ['core', 'accent', 'accent'], glow: 0.42,
    });
    // The rolling crest of water as it spills over the rim.
    const rollDur = hold + 0.16;
    const flow = (t: number): number => ease.smooth(clamp01((t - 0.12) / 0.13)) * ease.smooth(clamp01((tStop + 0.1 - t) / 0.11));
    fx.ribbon({
      name: 'curtain', at: 0.1, dur: rollDur, segments: 14,
      path: (q, u) => {
        const t = 0.1 + u * rollDur;
        const b = tiltAt(t);
        const phi = (q * 2 - 1) * PHI0;
        return localToWorld((RIM_R + 0.022) * Math.cos(phi), (RIM_R + 0.022) * Math.sin(phi), RIM_H + 0.012, b);
      },
      width: (u) => thickness * 1.55 * flow(0.1 + u * rollDur) * k,
      color: ['accent', 'core', 'accent'], glow: 0.5,
    });

    // ---- 5. Beads peeling off the lip and falling to the floor.
    const lipL = rimPoint(-PHI0, bPour);
    const lipR = rimPoint(PHI0, bPour);
    const beadFall = (0.5 + Math.sqrt(0.25 + 2 * 10 * height)) / 10;
    const beadBase = thickness * 0.62 * k;
    const beadCount = Math.max(1, Math.round(drops * fx.intensity));
    const beadDrift = reach * (-SA) * 0.95;
    fx.sprites({
      name: 'spray', at: OPEN + 0.02, dur: hold + beadFall * 1.14, count: beadCount, emit: hold,
      sprite: 'mote',
      from: { shape: 'line', from: [lipL[0], lipL[1]], to: [lipR[0], lipR[1]] },
      dir: -0.95, spread: 0.8, speed: [0.4 * k, 1.0 * k], gravity: 10,
      life: [beadFall * 0.86, beadFall * 1.12],
      size: [beadBase * 0.72, beadBase * 1.15], aspect: [1.1, 1.5], rot: 'velocity',
      velocityStretch: 0.18,
      color: ['core', 'accent', 'secondary'], glow: 0.28,
      sizeOver: keys([0, 0.55], [0.1, 1], [0.74, 0.95], [0.96, 0]),
      depthOffset: (p) => LIP_Z + (p.r[3] - 0.5) * s * RIM_R * 1.1 + beadDrift * (1 - (1 - p.u) ** 2),
      each: (p) => { if (p.y < 0.04) p.alpha *= clamp01(p.y / 0.04); },
    });

    // ---- 6. Fine splash spray kicking up along the landing strip.
    const emitSpan = hold + 0.04;
    const splashLife: [number, number] = [0.16, 0.27];
    const splashCount = Math.max(1, Math.round(60 * splash * fx.intensity));
    const splashSpeed = Math.sqrt(splash);
    fx.sprites({
      name: 'spray', at: tLand0, dur: emitSpan + splashLife[1], count: splashCount, emit: emitSpan,
      sprite: 'mote',
      from: { shape: 'box', w: width * 0.92, h: 0.02, at: [landX + 0.01, 0.03] },
      dir: Math.PI / 2, spread: 1.5, speed: [0.55 * splashSpeed * k, 1.3 * splashSpeed * k], gravity: 10.5,
      life: splashLife,
      size: [0.036 * k, 0.068 * k], aspect: [1, 1.25], rot: 'velocity', velocityStretch: 0.15,
      color: ['core', 'accent', 'secondary'], glow: 0.3,
      sizeOver: keys([0, 0.6], [0.12, 1], [0.72, 0.9], [0.96, 0]),
      depthOffset: (p) => landZ + 0.05 + (p.r[3] - 0.5) * width * 0.55,
      each: (p) => { if (p.y < 0.035) p.alpha *= clamp01(p.y / 0.035); },
    });

    // ---- Sounds.
    fx.sound('water', { at: OPEN + 0.02, volume: 0.3, pitch: 1.04 });
    fx.sound('splash', { at: tLand0, volume: 0.26, pitch: 1.08 });
    fx.sound('drip', { at: tStop + T * 0.62, volume: 0.28, pitch: 1.12 });
    fx.sound('drip', { at: tStop + T * 0.94, volume: 0.2, pitch: 1.32 });
  },
});
