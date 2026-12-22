import { clamp01, defineEffect, ease, fade, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { glassBeaconTower, pingWaveRing } from '../../shapes/tech-latency-ping-rings.ts';

type Param =
  | 'ringSpeed'
  | 'ringWidth'
  | 'returnDelay'
  | 'valleyGap'
  | 'beaconScale'
  | 'ringHeight'
  | 'echoDim'
  | 'sparkCount';

function buildPingRings(fx: Fx<Param>, calm: boolean): void {
  const { ringSpeed, ringWidth, returnDelay, valleyGap, beaconScale, ringHeight, echoDim, sparkCount } = fx.p;
  const soft = fx.look.edge > 0.2;
  const lightBg = fx.look.backdrop === 'light';
  const own = (part: string): boolean => fx.recoloured(part, true);

  const halfGap = valleyGap * 0.5;
  const TOTAL_VIS = 1.46;

  // Compute round-trip schedule so outbound trip, far-beacon pause, and dimmer return trip fill the timeline cleanly.
  const baseTrip = 0.44 / Math.max(0.45, ringSpeed);
  const availForTrips = Math.max(0.42, TOTAL_VIS - 0.26 - returnDelay);
  const outDur = Math.min(baseTrip, availForTrips * 0.47);
  const retDur = Math.min(baseTrip * 1.12, availForTrips * 0.53);

  const outStart = 0.08;
  const outEnd = outStart + outDur;
  const retStart = outEnd + returnDelay;
  const retEnd = Math.min(TOTAL_VIS - 0.1, retStart + retDur);

  // Clean geometric enter/exit for the two opposite valley beacons (zero flat-theme ghosts).
  const beaconOpen = (u: number): number => {
    const enter = ease.outCubic(clamp01(u / 0.07));
    const exit = 1 - ease.inCubic(clamp01((u - 0.85) / 0.12));
    return enter * exit;
  };

  // Flash envelope for Beacon A (left): bright flash at launch, calm wait, soft echo glow when return ring arrives.
  const flashA = (u: number): number => {
    const t = u * TOTAL_VIS;
    const launch = Math.exp(-(((t - (outStart + 0.03)) / 0.09) ** 2));
    const recv = Math.exp(-(((t - (retEnd - 0.02)) / 0.11) ** 2)) * (0.48 + 0.38 * echoDim);
    return clamp01(Math.max(launch, recv));
  };

  // Flash envelope for Beacon B (right): catches outbound ring, holds charge across returnDelay, flashes brightly on reply.
  const flashB = (u: number): number => {
    const t = u * TOTAL_VIS;
    const catchFlash = Math.exp(-(((t - outEnd) / 0.08) ** 2)) * 0.72;
    const replyFlash = Math.exp(-(((t - (retStart + 0.03)) / 0.1) ** 2));
    const hold = t > outEnd && t < retStart ? 0.48 : 0;
    return clamp01(Math.max(catchFlash, Math.max(replyFlash, hold)));
  };

  const beaconW = 0.88 * beaconScale;
  const beaconH = 1.14 * beaconScale;
  const beaconGlass: Role = own('glassBeacons') ? 'primary' : 'primary';
  const beaconFlash: Role = own('glassBeacons') ? 'accent' : 'accent';

  // 1. Two thick stacked glass beacons on opposite sides of the dark valley, taking turns flashing.
  for (const dz of [-0.08, -0.04, 0]) {
    fx.shape(glassBeaconTower, {
      name: 'glassBeacons',
      facing: 'upright',
      at: 0,
      dur: TOTAL_VIS,
      pos: [-halfGap, 0, dz * beaconScale],
      size: [beaconW, beaconH],
      color: beaconGlass,
      color2: beaconFlash,
      color3: 'secondary',
      alpha: keys([0, 0], [0.05, 1], [0.88, 1], [0.98, 0]),
      glow: dz < 0 ? 0 : soft && !lightBg ? 0.36 : 0,
      p: { scale: beaconOpen, flash: flashA, side: -1 },
    });
    fx.shape(glassBeaconTower, {
      name: 'glassBeacons',
      facing: 'upright',
      at: 0,
      dur: TOTAL_VIS,
      pos: [halfGap, 0, dz * beaconScale],
      size: [beaconW, beaconH],
      color: beaconGlass,
      color2: beaconFlash,
      color3: 'secondary',
      alpha: keys([0, 0], [0.05, 1], [0.88, 1], [0.98, 0]),
      glow: dz < 0 ? 0 : soft && !lightBg ? 0.36 : 0,
      p: { scale: beaconOpen, flash: flashB, side: 1 },
    });
  }

  // Alternating beacon lights on opposite sides of the valley.
  fx.light({
    name: 'glassBeacons',
    at: 0,
    dur: TOTAL_VIS,
    pos: [-halfGap, 0.12 * beaconScale],
    color: 'primary',
    radius: 2.0 * beaconScale,
    intensity: (u) => (0.2 + 1.4 * flashA(u)) * beaconOpen(u) * fx.intensity,
  });
  fx.light({
    name: 'glassBeacons',
    at: 0,
    dur: TOTAL_VIS,
    pos: [halfGap, 0.12 * beaconScale],
    color: 'accent',
    radius: 2.0 * beaconScale,
    intensity: (u) => (0.15 + 1.4 * flashB(u)) * beaconOpen(u) * fx.intensity,
  });

  // 2. Outbound ping ring: bright ring sweeping forward in 3D from Beacon A to Beacon B.
  const ringQuad = ringHeight * 1.14;
  const baseBandW = (soft ? 0.115 : 0.155) * ringWidth;
  const zArc = 0.42 * ringHeight;
  fx.shape(pingWaveRing, {
    name: 'outboundPing',
    facing: 'upright',
    at: outStart,
    dur: outDur,
    pos: (u) => {
      const s = ease.inOut(u);
      return [lerp(-halfGap + 0.18 * beaconScale, halfGap - 0.18 * beaconScale, s), 0.12 * beaconScale, Math.sin(s * Math.PI) * zArc];
    },
    size: [ringQuad * 0.78, ringQuad],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: keys([0, 0], [0.08, 1], [0.88, 1], [1, 0]),
    glow: soft && !lightBg ? 0.74 : 0,
    p: {
      radius: (u) => lerp(0.28, 0.62, Math.sin(u * Math.PI)),
      width: (u) => baseBandW * (0.58 + 0.42 * Math.sin(u * Math.PI)),
      dir: 1,
      dim: keys([0, 0.35], [0.14, 1], [0.86, 1], [1, 0]),
      tilt: calm ? 0.5 : 0.46,
    },
  });

  // Crisp horizontal launch pulse ring right around Beacon A as the outbound ping leaves.
  fx.shape(ring, {
    name: 'outboundPing',
    facing: 'floor',
    at: outStart,
    dur: Math.min(0.32, outDur * 0.95),
    pos: [-halfGap, 0.12 * beaconScale, 0],
    size: 0.84 * beaconScale + ringHeight * 0.2,
    color: 'primary',
    color2: 'accent',
    alpha: fall(0.4),
    glow: soft && !lightBg ? 0.72 : 0,
    p: {
      radius: (u) => lerp(0.18, 0.84, ease.outCubic(u)),
      width: (u) => lerp((soft ? 0.18 : 0.22) * Math.min(1.4, ringWidth), 0.025, ease.out(u)),
      bloom: soft ? 0.6 : 0,
    },
  });

  // 3. Return echo ring: Beacon B answers along the rear 3D arc after returnDelay.
  const actualRetDur = Math.max(0.18, retEnd - retStart);
  const echoLevel = lerp(0.5, 0.92, clamp01((echoDim - 0.25) / 0.67));
  fx.shape(pingWaveRing, {
    name: 'returnEcho',
    facing: 'upright',
    at: retStart,
    dur: actualRetDur,
    pos: (u) => {
      const s = ease.inOut(u);
      return [lerp(halfGap - 0.18 * beaconScale, -halfGap + 0.18 * beaconScale, s), 0.12 * beaconScale, -Math.sin(s * Math.PI) * zArc];
    },
    size: [ringQuad * 0.74, ringQuad * 0.92],
    color: own('returnEcho') ? 'primary' : 'secondary',
    color2: 'accent',
    color3: 'secondary',
    alpha: keys([0, 0], [0.08, echoLevel], [0.68, echoLevel * 0.78], [0.96, 0]),
    glow: soft && !lightBg ? 0.55 * echoLevel : 0,
    p: {
      radius: (u) => lerp(0.26, 0.58, Math.sin(u * Math.PI * 0.94)),
      width: (u) => baseBandW * (0.72 + 0.28 * echoDim) * (1 - 0.42 * ease.in(u)),
      dir: -1,
      dim: (u) => echoLevel * keys([0, 0.4], [0.12, 1], [0.7, 0.72], [0.97, 0])(u),
      tilt: calm ? 0.5 : 0.46,
    },
  });

  // Answer horizontal flash ring right around Beacon B when it launches the return echo.
  fx.shape(ring, {
    name: 'returnEcho',
    facing: 'floor',
    at: retStart,
    dur: Math.min(0.3, actualRetDur * 0.92),
    pos: [halfGap, 0.12 * beaconScale, 0],
    size: (0.78 * beaconScale + ringHeight * 0.18) * (0.76 + 0.24 * echoDim),
    color: 'accent',
    color2: 'secondary',
    alpha: fall(0.38),
    glow: soft && !lightBg ? 0.66 : 0,
    p: {
      radius: (u) => lerp(0.18, 0.82, ease.outCubic(u)),
      width: (u) => lerp((soft ? 0.17 : 0.21) * Math.min(1.4, ringWidth), 0.025, ease.out(u)),
      bloom: soft ? 0.52 : 0,
    },
  });

  // 4. Signal bridge: slender outbound and dimmer return carrier-wave ribbons curving in 3D across the valley.
  const arcLift = (calm ? 0.08 : 0.18) * ringHeight;
  const bridgeW = (0.075 + 0.055 * ringWidth) * (soft ? 1.0 : 1.15);
  fx.ribbon({
    name: 'signalBridge',
    at: outStart,
    dur: outDur + 0.1,
    path: (s) => [
      lerp(-halfGap + 0.18 * beaconScale, halfGap - 0.18 * beaconScale, s),
      0.12 * beaconScale + Math.sin(s * Math.PI) * arcLift,
      Math.sin(s * Math.PI) * zArc,
    ],
    head: (u) => ease.inOut(clamp01(u / 0.8)),
    tail: (u) => ease.inOut(clamp01((u - 0.32) / 0.62)),
    width: keys([0, bridgeW * 0.65], [0.35, bridgeW], [0.78, bridgeW * 0.65], [0.95, 0]),
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
    color: ['secondary', 'primary', 'accent'],
    alpha: fall(0.75),
    glow: soft && !lightBg ? 0.58 : 0,
    segments: 24,
  });

  fx.ribbon({
    name: 'signalBridge',
    at: retStart,
    dur: actualRetDur + 0.06,
    path: (s) => [
      lerp(halfGap - 0.18 * beaconScale, -halfGap + 0.18 * beaconScale, s),
      0.12 * beaconScale - Math.sin(s * Math.PI) * arcLift * 0.85,
      -Math.sin(s * Math.PI) * zArc,
    ],
    head: (u) => ease.inOut(clamp01(u / 0.82)),
    tail: (u) => ease.inOut(clamp01((u - 0.32) / 0.62)),
    width: keys([0, bridgeW * 0.58 * echoLevel], [0.32, bridgeW * (0.55 + 0.4 * echoLevel)], [0.76, bridgeW * 0.45 * echoLevel], [0.95, 0]),
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
    color: ['secondary', 'secondary', 'accent'],
    alpha: fall(0.68),
    glow: soft && !lightBg ? 0.48 * echoLevel : 0,
    segments: 24,
  });

  // 5. Fine beacon-glass glints and ionized sparks shed at each beacon flash, gently settling with real gravity.
  if (sparkCount >= 1) {
    const total = Math.max(4, Math.round(sparkCount * (calm ? 0.45 : 1) * fx.intensity));
    const leftN = Math.max(2, Math.round(total * 0.55));
    const rightN = Math.max(2, total - leftN);
    const sparkSz = (0.08 + 0.03 * beaconScale) * (soft ? 1.25 : 1.08);

    fx.sprites({
      name: 'valleySparks',
      sprite: 'flare',
      at: outStart,
      emit: 0.06,
      count: leftN,
      life: [0.24, 0.42],
      from: { shape: 'ring', r: 0.28 * beaconScale, at: [-halfGap, 0.14 * beaconScale] },
      depth: 0.9 * beaconScale,
      depthOffset: p => (p.r[2] - 0.5) * 0.9 * beaconScale,
      dir: 0,
      spread: Math.PI * 1.4,
      speed: calm ? [0.45, 1.0] : [1.0, 2.25],
      gravity: calm ? 1.6 : 3.2,
      drag: 2.0,
      size: [sparkSz * 0.8, sparkSz * 1.42],
      sizeOver: keys([0, 0.3], [0.22, 1], [0.72, 0.75], [1, 0]),
      rot: [0, 6.28],
      spin: [-3, 3],
      color: own('valleySparks') ? ['primary', 'accent'] : ['accent', 'primary', 'secondary'],
      alpha: 0.96,
      alphaOver: fade(0.08, 0.4),
      glow: soft && !lightBg ? 0.72 : 0,
    });

    const rightMaxLife = Math.min(0.4, Math.max(0.18, TOTAL_VIS - retStart - 0.14));
    fx.sprites({
      name: 'valleySparks',
      sprite: 'mote',
      at: retStart,
      emit: 0.06,
      count: rightN,
      life: [rightMaxLife * 0.55, rightMaxLife],
      from: { shape: 'ring', r: 0.28 * beaconScale, at: [halfGap, 0.14 * beaconScale] },
      depth: 0.9 * beaconScale,
      depthOffset: p => (p.r[2] - 0.5) * 0.9 * beaconScale,
      dir: Math.PI,
      spread: Math.PI * 1.4,
      speed: calm ? [0.4, 0.9] : [0.9, 2.0],
      gravity: calm ? 1.6 : 3.2,
      drag: 2.0,
      size: [sparkSz * 0.74, sparkSz * 1.3],
      sizeOver: fall(0.45),
      color: own('valleySparks') ? ['secondary', 'primary'] : ['accent', 'secondary', 'primary'],
      alpha: 0.94,
      alphaOver: fall(0.5),
      glow: soft && !lightBg ? 0.58 : 0,
    });
  }

  fx.sound('sparkle', { at: outStart, pitch: 1.2, volume: 0.45 });
  fx.sound('whoosh', { at: outStart + 0.04, pitch: 1.05, volume: 0.28 });
  fx.sound('sparkle', { at: retStart, pitch: 0.88, volume: 0.34 * (0.5 + 0.5 * echoDim) });
}

export default defineEffect({
  id: 'tech.latency-ping-rings',
  title: 'Latency ping rings',
  category: 'tech',
  use: 'Two glass beacons across a dark gap take turns flashing, sending a bright light ring out and receiving a dimmer return echo ring.',
  find: {
    en: ['latency ping', 'round trip ring', 'glass beacons', 'network ping', 'signal echo', 'relay pulse', 'tech wave'],
    zh: ['延迟脉冲环', '往返信号环', '双信标应答', '网络心跳'],
  },
  events: ['ui.ready', 'ui.confirm'],
  timing: 'once',
  duration: 1.55,
  extent: 2.7,
  extentMax: 4.3,
  elemental: true,
  params: {
    ringSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.8,
      about: 'How fast the outbound ping ring and return echo ring cross the gap between beacons.',
    },
    ringWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.9,
      about: 'Thickness of the travelling light rings and the carrier-wave bridge arcs.',
    },
    returnDelay: {
      default: 0.15,
      min: 0.03,
      max: 0.34,
      about: 'Pause at the far beacon before it flashes back its dimmer answer ring, in seconds.',
    },
    valleyGap: {
      default: 3.2,
      min: 1.8,
      max: 4.8,
      about: 'Horizontal distance across the dark valley between the two glass beacons, in effect units.',
    },
    beaconScale: {
      default: 1.0,
      min: 0.65,
      max: 1.5,
      about: 'Size of the two faceted glass beacon towers and their launch pulse halos.',
    },
    ringHeight: {
      default: 1.2,
      min: 0.6,
      max: 1.85,
      about: 'Vertical height of the foreshortened ping and echo wave rings crossing the gap.',
    },
    echoDim: {
      default: 0.65,
      min: 0.25,
      max: 0.92,
      about: 'Relative brightness and thickness of the answering return ring compared to the outbound ping.',
    },
    sparkCount: {
      default: 16,
      min: 0,
      max: 32,
      about: 'How many fine beacon glints and sparks scatter when each glass beacon flashes; 0 for none.',
    },
  },
  variants: {
    lowLatency: {
      about: 'A snappy fibre-fast cyan round trip with narrow rapid rings, near-instant turnaround and bright sparks.',
      colors: ['#38e8ff', '#1b4f9c', '#a3ffda'],
      speed: 1.35,
      params: { ringSpeed: 1.65, returnDelay: 0.04, ringWidth: 0.65, echoDim: 0.85, sparkCount: 24 },
    },
    highLag: {
      about: 'A strained amber-and-crimson slow link across a wide gap with a long turnaround pause and faint return echo.',
      colors: ['#ff9c38', '#6b1d2a', '#ff3b5c'],
      speed: 0.78,
      params: { valleyGap: 4.2, ringSpeed: 0.65, returnDelay: 0.32, echoDim: 0.32, ringWidth: 1.35 },
    },
    radarPulse: {
      about: 'A crisp emerald sonar exchange with tall bold rings and no carrier bridge ribbons.',
      colors: ['#44f08c', '#145c3e', '#d6ff6b'],
      params: { ringHeight: 1.65, ringWidth: 1.55, beaconScale: 0.85 },
      parts: { signalBridge: { off: true } },
    },
    quietRelay: {
      about: 'A calm violet night-watch beacon exchange across a short gap with no loose sparks.',
      colors: ['#a78bfa', '#3b2478', '#f0abfc'],
      params: { valleyGap: 2.2, beaconScale: 1.25, ringSpeed: 0.85, returnDelay: 0.22 },
      parts: { valleySparks: { off: true } },
    },
  },
  source: 'latency-ping-rings/glass-beacon-round-trip-ring',
  build(fx) {
    buildPingRings(fx, false);
  },
  reduced(fx) {
    buildPingRings(fx, true);
  },
});
