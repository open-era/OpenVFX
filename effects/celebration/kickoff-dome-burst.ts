import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { clearDome, glassFragments } from '../../shapes/kickoff-dome.ts';

type Param = 'radius' | 'hold' | 'burstReach' | 'shards' | 'shardSize' | 'droplets' | 'spraySpeed' | 'sparkle';

// Play length in seconds: a clear dome snaps up over the kickoff spot, holds for a beat, then bursts outward
// into a floor shock ring, tumbling glass shards, a clear spray and drifting glints. Times below are seconds.
const DUR = 1.25;
const REVEAL = 0.14;
const ERODE = 0.26;
const SHARD_DUR = 0.70;
const RING_DUR = 0.46;
const ECHO_DUR = 0.36;
const SPOT_TAIL = 0.24;
const FLASH_DUR = 0.26;

/** 0 to 1 over a time window in seconds. */
const seg = (t: number, a: number, b: number): number => clamp01((t - a) / Math.max(1e-4, b - a));

function paint(fx: Fx<Param>): void {
  const { radius: radiusIn, hold, burstReach, shards, shardSize, droplets, spraySpeed, sparkle } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0;
  const R = radiusIn * k;
  const burstAt = REVEAL + hold;
  const phase = fx.rand.angle();
  const ringKick = 1 + fx.rand.range(-0.05, 0.06);

  // ---- 1. The clear dome: a ground-aligned dome mesh that snaps up, swells, then erodes and blows outward.
  // Its flat fallback is the clearDome card with the same timing, shattering in blocks as the mesh erodes.
  const domeDur = burstAt + ERODE;
  const domeR = (u: number): number => {
    const t = u * domeDur;
    const born = 0.16 + 0.84 * ease.outCubic(seg(t, 0, REVEAL));
    const swell = 1 + 0.04 * ease.out(seg(t, REVEAL * 0.5, burstAt));
    const blow = burstReach * 0.52 * ease.outCubic(seg(t, burstAt, domeDur));
    return R * (born * swell + blow);
  };
  const domeErode = (u: number): number => ease.in(seg(u * domeDur, burstAt + 0.015, domeDur));
  const softDomeAlpha = keys(
    [0, 0],
    [0.045 / domeDur, 0.9],
    [Math.min(REVEAL, burstAt * 0.7) / domeDur, 0.42],
    [burstAt / domeDur, 0.5],
    [(burstAt + 0.05) / domeDur, 0.95],
    [(burstAt + ERODE * 0.8) / domeDur, 0.9],
    [(burstAt + ERODE * 0.97) / domeDur, 0],
    [1, 0],
  );
  const flatDomeAlpha = keys([0, 0], [0.03 / domeDur, 1], [1, 1]);
  const domeAlpha = solid ? flatDomeAlpha : softDomeAlpha;

  // ---- 2. Contact rings on the floor, drawn under the dome so it stands on them.
  // The kickoff spot ring snaps open under the dome and opens further as it bursts.
  const spotQuad = R * 1.3 * ringKick;
  const spotFrac = R / spotQuad;
  const spotDur = burstAt + SPOT_TAIL;
  const spotR = (u: number): number => {
    const t = u * spotDur;
    const open = 0.14 + (spotFrac - 0.14) * ease.outCubic(seg(t, 0, Math.min(REVEAL, burstAt * 0.8)));
    const release = 0.16 * ease.outCubic(seg(t, burstAt, burstAt + SPOT_TAIL));
    return open + release;
  };
  fx.shape(ring, {
    name: 'spot', space: 'ground', dur: spotDur, size: spotQuad,
    color: 'secondary', color2: 'primary', glow: soft ? 0.42 : 0.08,
    alpha: keys([0, 0], [0.05 / spotDur, 0.92], [(spotDur - 0.22) / spotDur, 0.92], [1, 0]),
    p: { radius: spotR, width: keys([0, 0.085], [0.4, 0.06], [1, 0.025]), bloom: 0.8 },
  });

  // The burst shock ring and its echo spread across the floor from the dome footprint.
  const mainQuad = R * burstReach * 2.2;
  fx.shape(ring, {
    name: 'shockRing', space: 'ground', at: burstAt, dur: RING_DUR, size: mainQuad,
    color: 'primary', color2: 'core', glow: soft ? 0.75 : 0.1,
    alpha: keys([0, 0.95], [0.62, 0.85], [1, 0]),
    p: {
      radius: ramp(0.96 / (burstReach * 2.2), 0.84, ease.outCubic),
      width: ramp(0.095 / burstReach, 0.038 / burstReach, ease.out),
      bloom: 0.9,
    },
  });
  const echoQuad = R * burstReach * 1.9;
  fx.shape(ring, {
    name: 'shockRing', space: 'ground', at: burstAt + 0.09, dur: ECHO_DUR, size: echoQuad,
    color: 'secondary', color2: 'accent', glow: soft ? 0.6 : 0.08,
    alpha: keys([0, 0.85], [0.58, 0.78], [1, 0]),
    p: {
      radius: ramp(0.9 / (burstReach * 1.9), 0.86, ease.outCubic),
      width: ramp(0.07 / burstReach, 0.03 / burstReach, ease.out),
      bloom: 0.8,
    },
  });

  // ---- 3. The dome shell, a ground dome standing on the kickoff spot.
  fx.mesh({
    name: 'dome', geometry: 'dome', dur: domeDur,
    size: domeR, variation: 0.015,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 1, emissive: soft ? 0.8 : 0.42,
    erode: domeErode, alpha: domeAlpha,
    fallback: {
      shape: clearDome,
      spec: {
        dur: domeDur,
        pos: (u: number): [number, number] => [0, 0.5 * domeR(u)],
        size: [(u: number): number => 1.04 * domeR(u), (u: number): number => 0.54 * domeR(u)],
        color: 'primary', color2: 'core', color3: 'secondary',
        alpha: domeAlpha,
        glow: soft ? 0.34 : 0.06,
        p: { rim: 0.965, body: 0.34, shatter: domeErode },
      },
    },
  });

  // ---- 4. Burst flash at the heart of the dome: a soft glow when the theme is soft, a comic star when flat.
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: burstAt, dur: FLASH_DUR, pos: [0, R * 0.55], size: R * 1.65,
      color: 'core', color2: 'primary', glow: 1,
      alpha: keys([0, 0.82], [0.28, 0.65], [1, 0]),
      p: { radius: 1, power: 1.9 },
    });
  } else {
    fx.shape(burst, {
      name: 'flash', at: burstAt, dur: 0.2, pos: [0, R * 0.55], size: R * 1.2, rot: phase,
      color: 'core', color2: 'accent', glow: 0.12,
      alpha: keys([0, 1], [0.55, 1], [1, 0]),
      p: { radius: keys([0, 0.5], [0.35, 0.9], [1, 0.7]), spikes: 9, sharp: 1.6, inner: 0.32, jitter: 0.35 },
    });
  }
  fx.light({
    name: 'flash', at: burstAt, dur: 0.32, pos: [0, R * 0.55], radius: R * 3.1, color: 'core',
    intensity: keys([0, 2.4], [0.22, 1.4], [1, 0]),
  });

  // ---- 5. Rigid glass shards blown off the dome equator in 3D, tumbling, lifted and falling under gravity.
  // Flat hosts draw the glassFragments fan in their place.
  const shardFallbackSize = R * burstReach * 1.5;
  fx.mesh({
    name: 'shards', geometry: 'shards', at: burstAt, dur: SHARD_DUR,
    count: Math.max(1, Math.round(shards * fx.intensity)),
    pos: [0, 0, R * 0.52],
    radius: R * 0.84,
    size: (u: number): number => shardSize * k * ease.outCubic(seg(u, 0, 0.08)) * (1 - ease.inCubic(seg(u, 0.76, 1))),
    variation: 0.38,
    speed: spraySpeed * 0.58,
    lift: spraySpeed * 0.42,
    gravity: 5.2,
    drag: 1.0,
    spin: 7,
    rot: phase,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.85, emissive: soft ? 0.55 : 0.42,
    fallback: {
      shape: glassFragments,
      spec: {
        at: burstAt, dur: SHARD_DUR,
        pos: [0, 0.42 * R],
        size: shardFallbackSize,
        color: 'accent', color2: 'core', color3: 'primary',
        alpha: keys([0, 0], [0.04, 0.95], [0.72, 0.9], [1, 0]),
        glow: soft ? 0.5 : 0.08,
        rot: phase,
        p: {
          shards: Math.min(7, Math.max(1, Math.round(shards))),
          spread: 0.68 * Math.max(0.75, burstReach * 0.85),
          scale: shardSize / 0.15,
        },
      },
    },
  });

  // ---- 6. Clear droplets flung upward and outward in a 3D cone from the dome centre, arcing down under gravity.
  fx.field({
    name: 'droplets', sprite: 'mote', at: burstAt, emit: 0.04,
    count: Math.max(1, Math.round(droplets * fx.intensity)),
    life: [0.34, 0.60],
    from3d: { shape: 'cone', r: 0.92 * R, h: 0.46 * R, at: [0, 0.5 * R, 0] },
    speed: [0.4 * spraySpeed, spraySpeed * 1.05],
    gravity: 4.6, drag: 0.65, dragZ: 0.65,
    size: [0.05 * k, 0.095 * k],
    sizeOver: fall(0.38, ease.out),
    alphaOver: fade(0.06, 0.5),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.75 : 0.15,
  });

  // ---- 7. Sparkling glints drifting outward and up from the broken shell, buoyant under negative gravity.
  fx.field({
    name: 'glints', sprite: 'flare', at: burstAt + 0.02, emit: 0.12,
    count: Math.max(1, Math.round(sparkle * fx.intensity)),
    life: [0.32, 0.52],
    from3d: { shape: 'cone', r: 1.15 * R, h: 0.85 * R, at: [0, 0.45 * R, 0] },
    speed: [0.3, 1.1], gravity: -0.45, drag: 1.5, dragZ: 1.5,
    size: [0.04 * k, 0.075 * k],
    sizeOver: keys([0, 0.35], [0.22, 1], [1, 0.3]),
    alphaOver: fade(0.1, 0.55),
    spin: [-2.2, 2.2],
    color: ['secondary', 'core', 'accent'],
    glow: 0.9,
  });

  fx.sound('shield', { volume: 0.5, pitch: 1.15 });
  fx.sound('pop', { at: burstAt, volume: 0.85, pitch: 1.05 });
  fx.sound('sparkle', { at: burstAt + 0.04, volume: 0.5 });
  fx.feel({ at: burstAt, shake: 0.16, zoom: 0.03 });
}

export default defineEffect({
  id: 'celebration.kickoff-dome-burst',
  title: 'Kickoff clear dome burst',
  category: 'celebration',
  use: 'Play at the kickoff spot when the match starts and a clear dome over the centre snaps up, holds a beat and bursts outward.',
  find: {
    en: ['clear dome bursts kickoff', 'kickoff clear dome', 'kickoff dome burst', 'clear dome burst', 'center spot dome pop', 'shield dome pop at kickoff'],
    zh: ['开球透明穹顶爆裂', '开球穹顶破裂', '透明穹顶爆开', '开球泡泡破裂'],
  },
  events: ['level.start', 'spawn', 'break.glass'],
  timing: 'once',
  duration: DUR,
  extent: 2.45,
  extentMax: 4.4,
  kind: 'rings',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1.05, min: 0.7, max: 1.45, about: 'Radius of the clear dome in units.' },
    hold: { default: 0.18, min: 0.04, max: 0.36, about: 'Seconds the dome holds before it bursts.' },
    burstReach: { default: 1.0, min: 0.6, max: 1.35, about: 'How far the blown shell and shock rings reach past the dome.' },
    shards: { default: 16, min: 5, max: 28, about: 'How many glass shards tumble off the dome.' },
    shardSize: { default: 0.17, min: 0.09, max: 0.26, about: 'Size of each glass shard.' },
    droplets: { default: 56, min: 16, max: 110, about: 'How many clear droplets the burst sprays out.' },
    spraySpeed: { default: 2.7, min: 1.5, max: 4.6, about: 'Outward speed of the droplets and shards.' },
    sparkle: { default: 22, min: 6, max: 44, about: 'How many glints drift off the burst.' },
  },
  variants: {
    glass: {
      about: 'A hard, bright glass dome that snaps apart into many sharp shards and fast droplets.',
      colors: ['#b8f6ff', '#4fd0ff', '#ffffff'],
      params: { shards: 26, shardSize: 0.23, droplets: 34, spraySpeed: 4.2, hold: 0.12 },
      speed: 1.08,
    },
    mini: {
      about: 'A small, quick dome for tight spots, bursting in a compact ring with a light spray.',
      scale: 0.58,
      params: { radius: 0.82, shards: 9, shardSize: 0.12, droplets: 30, sparkle: 12, hold: 0.07 },
      speed: 1.18,
    },
    slow: {
      about: 'A long, wary swell before the dome lets go in a wide, gentle burst.',
      speed: 0.62,
      params: { hold: 0.34, burstReach: 1.3, spraySpeed: 2.2, shardSize: 0.19, droplets: 84, sparkle: 34 },
    },
    radiant: {
      about: 'The shards dissolve into light: a glowing shell outline, wide rings and drifting golden sparkles.',
      colors: ['#ffe9a8', '#ffb347', '#fff6d8'],
      params: { burstReach: 1.24, sparkle: 42, droplets: 72, spraySpeed: 2.6, hold: 0.22 },
      parts: { shards: { off: true } },
    },
  },
  build(fx) {
    paint(fx as Fx<Param>);
  },
});
