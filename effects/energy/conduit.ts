import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { conduitCable, conduitNode, conduitPackets } from '../../shapes/conduit.ts';

type Params = 'length' | 'pulseRate' | 'lineWidth' | 'direction' | 'packetLength' | 'packetWidth' | 'nodeSize' | 'sparks';

// Two seconds: at default pulseRate = 3, packets launch every 2/3 s (0.667 s) as specified in the brief,
// and 2 s is an exact whole number of frames in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
// Quick solid opening: source socket pops on and the carrier line zips across to the target.
const OPEN = 0.2;
const RELEASE = 0.48;

/** Both versions share one builder; `calm` is the reduced-motion one: steady carrier, pulses breathe in place. */
function make(fx: Fx<Params>, calm: boolean): void {
  const defaultLen = fx.p.length;
  const pulses = Math.round(fx.p.pulseRate);
  const lineW = fx.p.lineWidth;
  const dir = fx.p.direction < -0.25 ? -1 : fx.p.direction > 0.25 ? 1 : 0;
  const dashLen = fx.p.packetLength;
  const dashW = fx.p.packetWidth;
  const nodeR = fx.p.nodeSize;
  const sparkCount = fx.p.sparks;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  // Live endpoint: tracks handle.aim() / PlayOptions.target whenever the game moves it; defaults along +x.
  const endPt = (): readonly [number, number] => fx.target ?? [defaultLen, 0];
  const midPt = (): readonly [number, number] => {
    const [ex, ey] = endPt();
    return [ex * 0.5, ey * 0.5];
  };
  const cablePath = (s: number): Vec3 => {
    const [ex, ey] = endPt();
    return [ex * s, ey * s, 0];
  };
  const linkAngle = (): number => {
    const [ex, ey] = endPt();
    return Math.atan2(ey, ex);
  };

  // Quad half-height gives generous room for packet width, ink outline and soft bloom without clipping.
  const bandH = Math.max(dashW * 2.2, lineW * 3.0, 0.42);
  const endMargin = Math.max(nodeR * 0.6, 0.22);

  // Rhythmic terminal pulse synchronized with the packet cadence (peaks when a packet launches or arrives).
  const slots = 0.52 * pulses + 0.32;
  const nodePulse = (atTarget: boolean) => (u: number): number => {
    if (calm) return 0.35 * (0.5 - 0.5 * Math.cos(u * TAU));
    const s = dir === 0 ? 1 : (dir > 0 ? (atTarget ? 1 : 0) : (atTarget ? 0 : 1));
    const ph = ((u * pulses - s * slots - phase) % 1 + 1) % 1;
    // Sharp arrival/launch blip lasting ~24% of a packet interval.
    return ph < 0.24 ? ease.out(1 - ph / 0.24) : 0;
  };

  // Cable and packets thin vertically to 0 in place (staying anchored to both terminals!) before cutting alpha to 0,
  // so flat themes never see a detached floating bar or a translucent ghost.
  const halfSpan = (): number => {
    const [ex, ey] = endPt();
    return Math.max(0.2, Math.hypot(ex, ey) * 0.5);
  };
  const closeLine = {
    size: keys([0, 1], [0.4, 0]),
    alpha: (e: number): number => (e < 0.42 ? 1 : 0),
  };
  const closePacket = {
    p: { dashWidth: keys([0, 1], [0.34, 0]) },
    alpha: (e: number): number => (e < 0.36 ? 1 : 0),
  };
  const closeNode = { size: keys([0, 1], [0.08, 1.06], [0.44, 0]) };
  const closeFast = { size: keys([0, 1], [0.3, 0]) };

  const cableWidth = lineW * (1 + 0.16 * (chunk - 1));
  const ribbonWidth = cableWidth * (flat ? 2.35 : 1.15);
  const packetThickness = dashW * (1 + 0.2 * (chunk - 1));
  const nodeQuad = nodeR / 0.68;

  // ---- Opening (0..OPEN): source terminal snaps on, cable zips across to target, target socket clicks on.
  fx.shape(conduitCable, {
    name: 'cable', loop: false, dur: OPEN, facing: 'upright',
    pos: (): Vec3 => {
      const [mx, my] = midPt();
      return [mx, my, 0];
    },
    size: [() => halfSpan() + endMargin, bandH],
    rot: () => linkAngle(),
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.45,
    p: {
      halfSpan: () => halfSpan(),
      width: cableWidth,
      reach: ramp(0.15, 1, ease.outCubic),
      dir, pulses, phase,
      calm: calm ? 1 : 0, flat: flat ? 1 : 0,
    },
  });
  fx.shape(conduitNode, {
    name: 'nodes', loop: false, dur: OPEN, facing: 'upright', pos: [0, 0, 0.02],
    size: (u) => nodeQuad * (0.4 + 0.6 * ease.outBack(u)),
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.75,
    p: { radius: 0.68, pulse: ramp(0.8, 0, ease.out), flat: flat ? 1 : 0 },
  });
  fx.shape(conduitNode, {
    name: 'nodes', loop: false, at: OPEN * 0.45, dur: OPEN * 0.55, facing: 'upright',
    pos: (): Vec3 => {
      const [ex, ey] = endPt();
      return [ex, ey, 0.02];
    },
    size: (u) => nodeQuad * (0.25 + 0.75 * ease.outBack(u)),
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.75,
    p: { radius: 0.68, pulse: ramp(0.7, 0, ease.out), flat: flat ? 1 : 0 },
  });

  // ---- Standing faintly glowing conduit carrier line between origin and target.
  fx.ribbon({
    name: 'cable', at: OPEN,
    path: cablePath,
    head: 1,
    tail: 0,
    width: (u) => ribbonWidth * (0.94 + 0.14 * (calm ? 0.5 + 0.5 * Math.cos(u * TAU) : 0.5 + 0.5 * Math.cos((u * pulses - phase) * TAU))),
    color: ['secondary', 'primary', 'secondary'],
    alpha: flat ? 1 : 0.85,
    glow: soft ? 0.45 : 0,
    segments: 20,
    close: closeLine,
  });

  // ---- Bright travelling energy packets: short hot dashes with tapering trails gliding along the cable.
  fx.shape(conduitPackets, {
    name: 'packets', at: OPEN, facing: 'upright',
    pos: (): Vec3 => {
      const [mx, my] = midPt();
      return [mx, my, 0.015];
    },
    size: [() => halfSpan() + endMargin, bandH],
    rot: () => linkAngle(),
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: 0.95,
    p: {
      halfSpan: () => halfSpan(),
      pulses,
      dir,
      dashLen,
      dashWidth: packetThickness,
      phase,
      calm: calm ? 1 : 0,
      flat: flat ? 1 : 0,
    },
    close: closePacket,
  });

  // ---- Terminal sockets at both origin and target that pulse subtly as packets depart and arrive.
  fx.shape(conduitNode, {
    name: 'nodes', at: OPEN, facing: 'upright', pos: [0, 0, 0.02], size: nodeQuad,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.75,
    p: { radius: 0.68, pulse: nodePulse(false), flat: flat ? 1 : 0 },
    close: closeNode,
  });
  fx.shape(conduitNode, {
    name: 'nodes', at: OPEN, facing: 'upright',
    pos: (): Vec3 => {
      const [ex, ey] = endPt();
      return [ex, ey, 0.02];
    },
    size: nodeQuad,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.75,
    p: { radius: 0.68, pulse: nodePulse(true), flat: flat ? 1 : 0 },
    close: closeNode,
  });

  // Soft ambient terminal halos on glowing themes only.
  if (soft) {
    fx.shape(glow, {
      name: 'light', facing: 'upright', pos: [0, 0, -0.02], size: nodeR * 2.1,
      color: 'primary', color2: 'core', glow: 0.9,
      alpha: (u) => 0.18 + 0.22 * nodePulse(false)(u), p: { power: 1.9 },
      close: { alpha: keys([0, 1], [0.46, 0]) },
    });
    fx.shape(glow, {
      name: 'light', at: OPEN * 0.5, facing: 'upright',
      pos: (): Vec3 => {
        const [ex, ey] = endPt();
        return [ex, ey, -0.02];
      },
      size: nodeR * 2.1,
      color: 'primary', color2: 'core', glow: 0.9,
      alpha: (u) => 0.18 + 0.22 * nodePulse(true)(u), p: { power: 1.9 },
      close: { alpha: keys([0, 1], [0.46, 0]) },
    });
  }

  // ---- Small sparks flicking off both ends now and then, arcing under real gravity.
  // Max life 0.5 s divides PERIOD = 2 s cleanly so the loop closes seamlessly.
  if (sparkCount > 0) {
    const endRate = (sparkCount * 0.5 / PERIOD) * fx.intensity;
    fx.sprites({
      name: 'sparks', at: OPEN, sprite: 'spark', rate: endRate, life: [0.22, 0.5],
      from: { shape: 'ring', r: nodeR * 0.55 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.65 * p.u,
      speed: calm ? [0.7, 1.3] : [1.6, 3.2], drag: 3.2, gravity: 6.2,
      size: [0.044, 0.068], aspect: [2.4, 3.8], sizeOver: fall(0.3), alphaOver: fade(0.05, 0.35),
      color: ['core', 'primary', 'secondary'], glow: 0.95, close: closeFast,
    });
    // Target-end sparks shift cleanly to the live target position via each().
    fx.sprites({
      name: 'sparks', at: OPEN, sprite: 'spark', rate: endRate, life: [0.22, 0.5],
      from: { shape: 'ring', r: nodeR * 0.55 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.65 * p.u,
      speed: calm ? [0.7, 1.3] : [1.6, 3.2], drag: 3.2, gravity: 6.2,
      size: [0.044, 0.068], aspect: [2.4, 3.8], sizeOver: fall(0.3), alphaOver: fade(0.05, 0.35),
      color: ['core', 'primary', 'secondary'], glow: 0.95, close: closeFast,
      each(p) {
        const [ex, ey] = endPt();
        p.x += ex;
        p.y += ey;
      },
    });
  }

  // ---- Tiny ambient energy motes drifting gently off the link as packets pass.
  // Life up to 0.5 s divides PERIOD = 2 s cleanly. Uses subtle buoyant gravity so Styling.gravity reaches it.
  fx.sprites({
    name: 'motes', at: OPEN, sprite: 'mote', rate: (3 + pulses * 1.4) * fx.intensity, life: [0.28, 0.5],
    from: { shape: 'point' },
    depthOffset: (p) => (p.r[3] - 0.5) * Math.max(dashW * 1.6, 0.28),
    speed: [0.08, 0.3], drag: 2.2, gravity: -0.9,
    size: [0.038, 0.064], sizeOver: bump(0.35), alphaOver: fade(0.1, 0.3),
    color: ['core', 'primary'], glow: 0.85, close: closeFast,
    each(p) {
      const [ex, ey] = endPt();
      const s = 0.08 + 0.84 * p.r[0];
      const len = Math.max(0.2, Math.hypot(ex, ey));
      const nx = -ey / len;
      const ny = ex / len;
      const jitter = (p.r[1] - 0.5) * Math.max(dashW * 1.1, 0.14);
      p.x += ex * s + nx * jitter;
      p.y += ey * s + ny * jitter;
    },
  });

  // ---- Brief crisp power-down flick at both terminals on stop (finishes by 0.28 s < RELEASE = 0.48 s).
  if (sparkCount > 0) {
    const stopShrink = keys([0, 1], [0.65, 0.8], [1, 0]);
    fx.sprites({
      name: 'sparks', when: 'stop', sprite: 'spark', count: Math.max(3, sparkCount * 0.3) * k, emit: 0.04,
      life: [0.14, 0.24], from: { shape: 'ring', r: nodeR * 0.58 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.5 * p.u,
      speed: calm ? [0.7, 1.3] : [1.5, 2.8], drag: 3.8, gravity: 5.5,
      size: [0.044, 0.068], aspect: [2.4, 3.8], sizeOver: stopShrink, alphaOver: fade(0.04, 0),
      color: ['core', 'primary'], glow: 0.9,
    });
    fx.sprites({
      name: 'sparks', when: 'stop', sprite: 'spark', count: Math.max(3, sparkCount * 0.3) * k, emit: 0.04,
      life: [0.14, 0.24], from: { shape: 'ring', r: nodeR * 0.58 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.5 * p.u,
      speed: calm ? [0.7, 1.3] : [1.5, 2.8], drag: 3.8, gravity: 5.5,
      size: [0.044, 0.068], aspect: [2.4, 3.8], sizeOver: stopShrink, alphaOver: fade(0.04, 0),
      color: ['core', 'primary'], glow: 0.9,
      each(p) {
        const [ex, ey] = endPt();
        p.x += ex;
        p.y += ey;
      },
    });
  }

  // ---- Low ambient lights along the link.
  fx.light({
    name: 'light', pos: [0, 0], color: 'primary',
    intensity: (u) => 0.45 + 0.35 * nodePulse(false)(u),
    radius: 2.2, close: { alpha: keys([0, 1], [0.46, 0]) },
  });
  fx.light({
    name: 'light', pos: [defaultLen * 0.5, 0], color: 'primary',
    intensity: (u) => 0.4 + 0.2 * (0.5 - 0.5 * Math.cos(u * TAU * pulses)),
    radius: defaultLen * 0.9 + 1, close: { alpha: keys([0, 1], [0.46, 0]) },
  });

  // ---- Low steady hum, subtle engage tone, quiet power-down on stop.
  fx.sound('portal', { loop: true, pitch: 0.65, volume: 0.34 });
  fx.sound('charge', { pitch: 1.15, volume: 0.4 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.72, volume: 0.42 });
  if (!calm) {
    fx.feel({ shake: 0.025 });
  }
}

export default defineEffect({
  id: 'energy.conduit',
  title: 'Power conduit',
  category: 'energy',
  kind: 'pathpulse',
  objects: ['cable'],
  use: 'Energy flowing calmly along a cable, pipe or power link between two points: play at the source and pass target (or call handle.aim) for the destination.',
  find: {
    en: ['power conduit', 'conduit', 'energy link', 'power cable', 'data line', 'energy flow', 'tether', 'pipe', 'circuit', 'power transfer'],
    zh: ['能量导管', '电缆', '能量连接', '输能管', '数据线', '能量脉冲', '回路'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  extent: 2.5,
  center: [1.8, 0],
  // At length 6, nodeSize 0.48 and sparks 36, the far terminal and sparks reach x ~ 6.95 (5.15 from center x = 1.8).
  extentMax: 5.3,
  elemental: true,
  params: {
    length: { default: 3.6, min: 1.5, max: 6, about: 'Default span from origin to target along +x when the game passes no target, in units.' },
    pulseRate: {
      default: 3, min: 1, max: 6,
      about: 'Bright energy packets travelling along the link per 2 s loop (3 is one every 0.67 s); rounded to a whole number.',
    },
    lineWidth: { default: 0.07, min: 0.035, max: 0.22, about: 'Thickness of the faintly glowing carrier line, in units.' },
    direction: {
      default: 1, min: -1, max: 1,
      about: 'Flow direction: positive flows from origin to target, negative flows back from target to origin, 0 pulses outward from the centre.',
    },
    packetLength: { default: 0.24, min: 0.08, max: 0.42, about: 'Length of each hot travelling dash and its tail, as a share of the conduit span.' },
    packetWidth: { default: 0.2, min: 0.08, max: 0.34, about: 'Thickness of each travelling energy packet, in units.' },
    nodeSize: { default: 0.24, min: 0.1, max: 0.48, about: 'Radius of the glowing terminal sockets at both ends of the conduit, in units.' },
    sparks: { default: 16, min: 0, max: 36, about: 'Small sparks flicking off both terminals per 2 s loop; 0 keeps the link clean.' },
  },
  variants: {
    dataLink: {
      about: 'A crisp cybernetic data fibre: rapid, slim cyan pips streaming along a hairline link with no end sparks.',
      colors: ['#3cf0ff', '#1658a8', '#d8fbff'],
      params: { pulseRate: 6, lineWidth: 0.04, packetLength: 0.11, packetWidth: 0.11, nodeSize: 0.16, sparks: 0 },
      parts: { sparks: { off: true } },
      pitch: 1.4, volume: 0.7,
    },
    overload: {
      about: 'An overloaded power trunk: thick crimson-orange surges pounding down a wide conduit with heavy terminal sparks.',
      colors: ['#ff5226', '#7a1208', '#ffe47a'],
      params: { pulseRate: 5, lineWidth: 0.18, packetLength: 0.34, packetWidth: 0.32, nodeSize: 0.38, sparks: 32 },
      speed: 1.25, pitch: 0.85,
    },
    reverse: {
      about: 'A return feed: emerald power pulses flowing back from the target to the origin with medium comet trails.',
      colors: ['#4cff88', '#116638', '#d8ffe6'],
      params: { direction: -1, pulseRate: 3, packetLength: 0.28, nodeSize: 0.28 },
    },
    tether: {
      about: 'A quiet, slow-beating plasma pipe: long violet waves gliding gently along a thick tube with small terminals.',
      colors: ['#a65cff', '#3d1975', '#ebd6ff'],
      params: { pulseRate: 1, lineWidth: 0.15, packetLength: 0.38, packetWidth: 0.26, nodeSize: 0.14, sparks: 4 },
      speed: 0.7, pitch: 0.7,
    },
    bidirectional: {
      about: 'A balanced two-way relay: golden pulses splitting outward from the midpoint toward both terminals at once.',
      colors: ['#ffc93c', '#8c4800', '#fff5cc'],
      params: { direction: 0, pulseRate: 4, packetLength: 0.18, nodeSize: 0.32, sparks: 18 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
