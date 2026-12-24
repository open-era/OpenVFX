import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { convoyLaneGrid, convoyParcels, lanePortGate } from '../../shapes/tech-packet-convoy-lanes.ts';

type Param = 'parcelCount' | 'laneSpeed' | 'parcelGlow' | 'laneLength' | 'laneWidth' | 'wakeLength' | 'trailRate' | 'sinkMotes';

// Two seconds: exact whole frames in stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const RELEASE = 0.65;
const GONE = 0.78;

/**
 * Evenly spaced glowing data parcels slide along a straight floor-grid lane, lighting up at the start emitter,
 * leaving tapered wakes, and dimming as they sink into the end floor grille.
 * `calm` is the reduced-motion version: parcels hold steady along the lane and breathe softly without sliding.
 */
function packetConvoy(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const count = Math.round(fx.p.parcelCount);
  // Whole parcel slots per 2 s loop so U = 0 and U = 1 align bit-for-bit with zero jump.
  const cycles = calm ? 0 : Math.round(fx.p.laneSpeed);
  const glowAmt = fx.p.parcelGlow;
  const laneL = fx.p.laneLength * k;
  const laneW = fx.p.laneWidth * k;
  const wake = fx.p.wakeLength;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const LANE_UV = 0.82;
  const laneQuadW = (laneL * 0.5) / LANE_UV;
  const laneQuadH = Math.max(0.62, laneW * 0.92);
  const halfLen = laneL * 0.5;

  // Seamless cadence pulse synced to every parcel spawn/sink arrival (integer `cycles` pulses per 2 s period).
  const pulseN = calm ? 1 : cycles;
  const portPulse = (u: number): number => 0.5 + 0.5 * Math.cos(u * TAU * pulseN);

  const laneClose = {
    size: keys([0, 1], [GONE, 0]),
    alpha: flat ? undefined : keys([0, 1], [0.48, 1], [GONE, 0]),
  };
  const parcelClose = {
    size: keys([0, 1], [0.22, 1.06], [GONE - 0.04, 0]),
    alpha: flat ? undefined : keys([0, 1], [0.45, 0.95], [GONE - 0.04, 0]),
  };

  // 1. Straight floor-grid data lane with rails, scrolling directional chevrons and end port sockets.
  fx.shape(convoyLaneGrid, {
    name: 'dataLane',
    space: 'ground',
    size: [laneQuadW, laneQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: 1,
    glow: 0.28,
    p: {
      span: LANE_UV,
      halfH: 0.52 * (laneW / Math.max(0.62, laneW * 0.92)),
      cycles,
      pulse: portPulse,
    },
    close: laneClose,
  });

  // 2. Evenly spaced glowing parcels emerging at the start, gliding along +x with wakes, and dimming & sinking at the end.
  fx.shape(convoyParcels, {
    name: 'parcels',
    space: 'ground',
    size: [laneQuadW, laneQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0.65 * Math.min(1.4, 0.7 + 0.3 * glowAmt),
    p: {
      span: 0.78,
      count,
      cycles,
      glowAmt,
      wake: calm ? wake * 0.45 : wake,
      parcelH: 0.36 * (laneW / Math.max(0.62, laneW * 0.92)),
    },
    close: parcelClose,
  });

  // 3. Synchronized start-emitter and end-sink port brackets pulsing with every parcel transition.
  fx.shape(lanePortGate, {
    name: 'portBeacons',
    space: 'ground',
    size: [laneQuadW, laneQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0.72,
    p: {
      span: LANE_UV,
      halfH: 0.56 * (laneW / Math.max(0.62, laneW * 0.92)),
      pulse: portPulse,
      glowAmt,
    },
    close: laneClose,
  });

  // Pulsing port lights at start emitter and end sink, sharing `portBeacons`.
  fx.light({
    name: 'portBeacons',
    color: 'accent',
    pos: [-halfLen * 0.92, 0],
    intensity: (u) => (0.6 + 0.55 * portPulse(u)) * glowAmt,
    radius: 1.8 * k,
    close: { alpha: keys([0, 1], [GONE, 0]) },
  });
  fx.light({
    name: 'portBeacons',
    color: 'primary',
    pos: [halfLen * 0.92, 0],
    intensity: (u) => (0.55 + 0.45 * portPulse(u)) * glowAmt,
    radius: 1.8 * k,
    close: { alpha: keys([0, 1], [GONE, 0]) },
  });

  // Celebratory shutdown ring pulsing at the end floor sink on stop(), finishing cleanly as the lane shuts down.
  if (flat) {
    fx.shape(solidRing, {
      name: 'portBeacons',
      space: 'ground',
      when: 'stop',
      at: 0.02,
      dur: RELEASE * 0.46,
      pos: [halfLen * 0.62, 0],
      size: 0.68 * k,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: { radius: ramp(0.2, 0.84, ease.outCubic), width: ramp(0.14, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'portBeacons',
      space: 'ground',
      when: 'stop',
      at: 0.02,
      dur: RELEASE * 0.46,
      pos: [halfLen * 0.62, 0],
      size: 0.68 * k,
      color: 'accent',
      color2: 'core',
      alpha: fall(0.15, ease.out),
      glow: 0.88,
      p: { radius: ramp(0.2, 0.84, ease.outCubic), width: ramp(0.14, 0.02, ease.out) },
    });
  }

  // 4. Slipstream data streaks skimming along the convoy (longest life 0.5 s divides PERIOD 2 s).
  if (fx.p.trailRate >= 1) {
    const spdScale = calm ? 0.5 : 0.75 + 0.25 * cycles;
    fx.sprites({
      name: 'slipSparks',
      sprite: 'spark',
      rate: fx.p.trailRate * fx.intensity,
      life: [0.32, 0.5],
      from: { shape: 'box', w: laneL * 0.78, h: laneW * 0.65, at: [-0.08 * laneL, 0] },
      dir: 0,
      spread: 0.22,
      speed: [1.0 * spdScale, 2.2 * spdScale],
      drag: 2.2,
      // Buoyant slight lift so slipstream streaks respond clearly to gravity: 0 and wind.
      gravity: -1.4,
      size: [0.052 * (0.78 + 0.22 * glowAmt), 0.088 * (0.78 + 0.22 * glowAmt)],
      aspect: [2.6, 4.4],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.74, 0.72], [1, 0]) : keys([0, 0.18], [0.22, 1], [0.76, 0.74], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 0.88,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // 5. Cooling data motes sinking downward at the end floor grille (longest life 0.5 s divides PERIOD 2 s).
  if (fx.p.sinkMotes >= 1) {
    fx.sprites({
      name: 'sinkMotes',
      sprite: 'mote',
      rate: fx.p.sinkMotes * fx.intensity,
      life: [0.32, 0.5],
      from: { shape: 'box', w: 0.32, h: laneW * 0.72, at: [halfLen * 0.9, 0.05] },
      dir: -Math.PI / 2,
      spread: 1.1,
      speed: [0.25, 0.75],
      drag: 1.8,
      // Real downward gravity as parcels sink into the floor grid so gravity: 0 and floor reach it.
      gravity: 2.8,
      size: [0.055 * (0.78 + 0.22 * glowAmt), 0.092 * (0.78 + 0.22 * glowAmt)],
      sizeOver: pix ? keys([0, 0.45], [0.18, 1], [0.74, 0.7], [1, 0]) : keys([0, 0.16], [0.22, 1], [0.76, 0.72], [1, 0]),
      alphaOver: pix ? undefined : fade(0.12, 0.35),
      color: ['accent', 'primary', 'secondary'],
      glow: 0.78,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    // Brief release burst at the end intake grille when stop() shuts down the lane.
    fx.sprites({
      name: 'sinkMotes',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(4, fx.p.sinkMotes * 0.75 * k),
      emit: 0.05,
      life: [0.22, 0.38],
      from: { shape: 'box', w: 0.28, h: laneW * 0.65, at: [halfLen * 0.9, 0] },
      dir: 0,
      spread: 2.2,
      speed: [1.1, 2.5],
      drag: 3.0,
      gravity: 3.2,
      size: [0.055, 0.09],
      sizeOver: fall(0.3),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });
  }

  fx.sound('charge', { loop: true, pitch: 1.04, volume: 0.24 });
  fx.sound('sweep', { when: 'stop', pitch: 1.15, volume: 0.55 });
}

export default defineEffect({
  id: 'tech.packet-convoy-lanes',
  title: 'Packet Convoy Lanes',
  category: 'tech',
  kind: 'lamprow',
  objects: ['dataLane', 'portBeacons'],
  use: 'A row of evenly spaced glowing data parcels slides along a straight floor-grid lane, lighting up at the start and sinking at the end. Play along +x along a data corridor or bus.',
  find: {
    en: ['packet convoy', 'data lane', 'glowing parcels', 'packet flow', 'data stream', 'conveyor grid', 'network traffic'],
    zh: ['数据包车队', '数据通道', '光包流', '网络传输', '数据网格'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.25,
  // At max laneLength 4.4, laneWidth 1.45 and parcelGlow 1.85, lane ends and slipstream streaks stay inside 3.55 units.
  extentMax: 3.65,
  center: [0, 0],
  elemental: true,
  source: 'packet-convoy-lanes/glowing-parcel-lane-ferry',
  params: {
    parcelCount: { default: 5, min: 3, max: 8, about: 'Number of evenly spaced glowing parcels riding the data lane at once; rounded to a whole number.' },
    laneSpeed: { default: 3, min: 1, max: 5, about: 'Parcel slots the convoy advances every 2 s loop; rounded to a whole number for a seamless cycle.' },
    parcelGlow: { default: 1, min: 0.35, max: 1.85, about: 'Brightness, core stripe glow and halo strength of each sliding data parcel.' },
    laneLength: { default: 3, min: 1.8, max: 4.4, about: 'Total length in units of the straight data lane from start emitter to end floor sink.' },
    laneWidth: { default: 0.9, min: 0.55, max: 1.45, about: 'Width of the floor-grid data lane and the sliding parcels.' },
    wakeLength: { default: 0.65, min: 0.15, max: 1, about: 'Length of the tapered slipstream wake trailing behind each parcel.' },
    trailRate: { default: 12, min: 0, max: 28, about: 'Slipstream data streaks per second skimming along the convoy; 0 for none.' },
    sinkMotes: { default: 10, min: 0, max: 24, about: 'Cooling data motes per second dropping into the end floor grid; 0 for none.' },
  },
  variants: {
    amberFreight: {
      about: 'Warm amber-and-slate industrial data freight: steady six-parcel convoy with glowing gold cores and rich sink motes.',
      colors: ['#ffb84d', '#495870', '#62e2ff', '#fff9eb'],
      params: { parcelCount: 6, laneSpeed: 2, parcelGlow: 1.35, sinkMotes: 18 },
    },
    hyperBus: {
      about: 'High-speed cyan-and-magenta fiber bus: long wide lane racing at five slots per cycle with long wakes and dense streaks.',
      colors: ['#3ce6ff', '#6a38ff', '#ff59b4', '#ffffff'],
      params: { parcelCount: 7, laneSpeed: 5, laneLength: 4.0, wakeLength: 0.95, trailRate: 26, parcelGlow: 1.5 },
    },
    quietQueue: {
      about: 'Slow emerald-mint trickle lane: three wide-spaced parcels drifting calmly with short wakes and no sparks or sink motes.',
      colors: ['#52e09b', '#215950', '#c2ffde', '#ffffff'],
      params: { parcelCount: 3, laneSpeed: 1, wakeLength: 0.25, parcelGlow: 0.65, trailRate: 0, sinkMotes: 0 },
    },
    compactLink: {
      about: 'A short, brisk inter-node patch lane scaled down for tight circuit boards and hub bridges.',
      scale: 0.74,
      params: { laneLength: 2.0, laneWidth: 0.72, parcelCount: 4, laneSpeed: 4, trailRate: 8 },
    },
  },
  build(fx) {
    packetConvoy(fx, false);
  },
  reduced(fx) {
    packetConvoy(fx, true);
  },
});
