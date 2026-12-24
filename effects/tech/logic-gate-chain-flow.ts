import { bump, clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { andGateCoreGlow, phenolicGatePlate } from '../../shapes/tech-logic-gate-chain-flow.ts';

type Param =
  | 'bothInputsGap'
  | 'glowStrength'
  | 'plateScale'
  | 'wireReach'
  | 'pulseWidth'
  | 'pulseRate'
  | 'sparkRate'
  | 'moteCount';

/** Dogleg input wire sweeping forward from rear bus depth into the plate's upper (+1) or lower (-1) input pin. */
function inputWirePoint(s: number, side: 1 | -1, plateW: number, wireLen: number, plateH: number, reach: number, pinZ: number): Vec3 {
  const pinX = -plateW * 0.56;
  const pinY = side * plateH * 0.2;
  const bendX = pinX - wireLen * 0.42;
  const startX = pinX - wireLen;
  const outerY = side * (plateH * 0.2 + wireLen * 0.28);
  const backZ = -0.26 * reach;
  const z = backZ + (pinZ - backZ) * Math.min(1, s / 0.72);
  if (s < 0.46) {
    const t = s / 0.46;
    return [startX + (bendX - startX) * t, outerY, z];
  }
  if (s < 0.68) {
    const t = (s - 0.46) / 0.22;
    return [bendX + (pinX - bendX) * 0.45 * t, outerY + (pinY - outerY) * t, z];
  }
  const t = (s - 0.68) / 0.32;
  const midX = bendX + (pinX - bendX) * 0.45;
  return [midX + (pinX - midX) * t, pinY, z];
}

/** Stepped output bus trace running rightward out of the AND gate's output terminal back to chassis depth. */
function outputWirePoint(s: number, plateW: number, wireLen: number, plateH: number, reach: number, pinZ: number): Vec3 {
  const pinX = plateW * 0.56;
  const endX = pinX + wireLen;
  const stepY = plateH * 0.14;
  const backZ = -0.26 * reach;
  const z = pinZ + (backZ - pinZ) * Math.max(0, (s - 0.28) / 0.72);
  if (s < 0.36) {
    const t = s / 0.36;
    return [pinX + (endX - pinX) * 0.36 * t, 0, z];
  }
  if (s < 0.52) {
    const t = (s - 0.36) / 0.16;
    return [pinX + (endX - pinX) * (0.36 + 0.16 * t), stepY * t, z];
  }
  const t = (s - 0.52) / 0.48;
  return [pinX + (endX - pinX) * (0.52 + 0.48 * t), stepY, z];
}

function buildLogicGate(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  const s = fx.p.plateScale * k;
  const reach = fx.p.wireReach * k;
  const plateW = 1.42 * s;
  const plateH = 1.18 * s;
  const wireLen = 1.52 * reach;
  const cycles = Math.max(1, Math.round(fx.p.pulseRate));
  const basePulseW = fx.p.pulseWidth * k * (solid ? Math.min(1.28, chunk * 0.82) : 1);
  const wireW = Math.max(0.088, basePulseW * 0.56);
  const plateD = 0.14 * s;
  const pinZ = 0.015 * s;
  const spreadZ = fx.rand.range(0.85, 1.15);

  // Live reactive helpers: games can drive 'gap', 'glow', 'inputA' and 'inputB' via handle.set().
  const liveGap = (): number => clamp01(fx.input('gap', fx.p.bothInputsGap) / 0.55);
  const liveGlow = (): number => Math.max(0.2, Math.min(2.4, fx.input('glow', fx.p.glowStrength)));
  const liveMatch = (): number => {
    const a = clamp01(fx.input('inputA', 1));
    const b = clamp01(fx.input('inputB', 1));
    const sync = 1 - 0.72 * liveGap();
    return clamp01(0.15 + 0.85 * a * b * sync);
  };

  // Beat phase 0..1 repeating `cycles` whole times per 2 s period (exact seamless loop).
  const beat = (u: number): number => {
    const ph = (u * cycles) % 1;
    return ph < 0 ? ph + 1 : ph;
  };

  // Coincidence ignition envelope: flares sharply when both inputs arrive at ph = 0.36, then cools back down.
  const litCurve = (u: number): number => {
    if (calm) {
      const ph = beat(u);
      const gentle = 0.35 + 0.65 * (0.5 - 0.5 * Math.cos(ph * 6.2831853));
      return clamp01(gentle * liveMatch() * (0.65 + 0.35 * Math.min(liveGlow(), 1.6)));
    }
    const ph = beat(u);
    const match = liveMatch();
    const gBoost = 0.68 + 0.32 * Math.min(liveGlow(), 1.8);
    if (ph < 0.28) return clamp01(0.14 * match * gBoost);
    if (ph < 0.38) {
      const t = (ph - 0.28) / 0.1;
      return clamp01((0.14 + 0.86 * ease.outCubic(t)) * match * gBoost);
    }
    if (ph < 0.84) {
      const t = (ph - 0.38) / 0.46;
      return clamp01((0.14 + 0.86 * (1 - ease.out(t))) * match * gBoost);
    }
    return clamp01(0.14 * match * gBoost);
  };

  const ringProgress = (u: number): number => {
    const ph = beat(u);
    if (ph < 0.34 || ph > 0.86) return 1;
    return clamp01((ph - 0.34) / 0.52);
  };

  // Release closing curves: traces disconnect cleanly first (e = 0..0.24) while the plate holds full size
  // (preventing any floating gap between wire ends and plate), then the plate snaps shut cleanly by e = 0.6.
  const plateClose = {
    size: (e: number): number => (e < 0.7 ? 1 + 0.04 * ease.out(e / 0.7) : 1.04 * (1 - (e - 0.7) / 0.3)),
    alpha: solid ? 1 : keys([0, 1], [0.4, 1], [0.66, 0]),
    p: {
      open: keys([0, 1], [0.22, 1], [0.6, 0]),
      glow: keys([0, 1.35], [0.34, 0]),
    },
  };
  const traceClose = {
    size: keys([0, 1], [0.1, 0.85], [0.18, 0]),
    alpha: solid ? keys([0, 1], [0.18, 1], [0.24, 0]) : keys([0, 1], [0.22, 0]),
  };

  // 1. Standing copper input wires + travelling dual input signal pulses (Input B staggered by `bothInputsGap`).
  const sides: readonly (1 | -1)[] = [1, -1];
  for (const side of sides) {
    fx.ribbon({
      name: 'inputTraces',
      segments: 16,
      path: (t) => inputWirePoint(t, side, plateW, wireLen, plateH, reach, pinZ),
      head: 1,
      tail: 0,
      width: wireW,
      taper: () => 1,
      color: ['secondary', 'accent'],
      alpha: solid ? 1 : 0.78,
      glow: soft ? 0.22 : 0,
      close: traceClose,
    });

    // Travelling pulse packet along the wire: Input A leads, Input B shifts by `bothInputsGap`.
    fx.ribbon({
      name: 'inputTraces',
      segments: 18,
      path: (t) => { const [px, py, pz] = inputWirePoint(t, side, plateW, wireLen, plateH, reach, pinZ); return [px, py, pz + 0.02]; },
      head: (u) => {
        const shift = side === -1 ? liveGap() * 0.26 : 0;
        const ph = beat(u) - shift;
        if (ph <= 0.02 || ph >= 0.46) return 0;
        return clamp01((ph - 0.02) / 0.34);
      },
      tail: (u) => {
        const shift = side === -1 ? liveGap() * 0.26 : 0;
        const ph = beat(u) - shift;
        if (ph <= 0.14 || ph >= 0.46) return 0;
        return clamp01((ph - 0.14) / 0.32);
      },
      width: (u) => {
        const shift = side === -1 ? liveGap() * 0.26 : 0;
        const ph = beat(u) - shift;
        if (ph <= 0.02 || ph >= 0.46) return 0;
        const env = Math.sin(clamp01((ph - 0.02) / 0.44) * Math.PI);
        return basePulseW * (0.45 + 0.55 * env) * (0.75 + 0.25 * Math.min(liveGlow(), 1.6));
      },
      taper: (t) => 0.45 + 0.55 * Math.sin(t * Math.PI),
      color: ['primary', 'accent', 'core'],
      alpha: solid ? 1 : 0.94,
      glow: soft ? 0.85 : 0,
      close: traceClose,
    });
  }

  // 2. Standing copper output bus + coincidence output pulse launching when the AND gate fires.
  fx.ribbon({
    name: 'outputTrace',
    segments: 16,
    path: (t) => outputWirePoint(t, plateW, wireLen, plateH, reach, pinZ),
    head: 1,
    tail: 0,
    width: wireW * 1.1,
    taper: () => 1,
    color: ['secondary', 'accent'],
    alpha: solid ? 1 : 0.8,
    glow: soft ? 0.24 : 0,
    close: traceClose,
  });

  fx.ribbon({
    name: 'outputTrace',
    segments: 18,
    path: (t) => { const [px, py, pz] = outputWirePoint(t, plateW, wireLen, plateH, reach, pinZ); return [px, py, pz + 0.02]; },
    head: (u) => {
      const ph = beat(u);
      if (ph <= 0.36 || ph >= 0.88) return 0;
      return ease.outCubic(clamp01((ph - 0.36) / 0.34));
    },
    tail: (u) => {
      const ph = beat(u);
      if (ph <= 0.48 || ph >= 0.88) return 0;
      return clamp01((ph - 0.48) / 0.4);
    },
    width: (u) => {
      const ph = beat(u);
      if (ph <= 0.36 || ph >= 0.88) return 0;
      const env = Math.sin(clamp01((ph - 0.36) / 0.52) * Math.PI);
      const strength = 0.32 + 0.88 * liveMatch() * Math.min(liveGlow(), 1.8) * 0.65;
      return basePulseW * 1.18 * env * strength;
    },
    taper: (t) => 0.4 + 0.6 * Math.sin(t * Math.PI),
    color: ['accent', 'core', 'primary'],
    alpha: solid ? 1 : 0.96,
    glow: soft ? 0.95 : 0,
    close: traceClose,
  });

  // 3. Thick phenolic circuit board module with back/mid chassis slabs and front plate carrying the AND symbol.
  for (const [pz, trim] of [[-plateD, 1], [-0.5 * plateD, 1], [0, 0]] as const) {
    fx.shape(phenolicGatePlate, {
      name: 'gatePlate',
      facing: 'upright',
      pos: [0, 0, pz],
      size: [plateW, plateH],
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      alpha: solid ? 1 : 0.98,
      glow: trim ? 0 : (soft ? 0.16 : 0),
      p: {
        lit: litCurve,
        glow: liveGlow,
        open: 1,
        bloom: soft ? 0.85 : 0,
        trim,
      },
      close: plateClose,
    });
  }

  // 4. Dedicated raised luminous coincidence lamp mounted proud on the front face of the AND gate plate.
  fx.shape(andGateCoreGlow, {
    name: 'gateSymbolGlow',
    facing: 'upright',
    pos: [0, 0, 0.068 * s],
    size: [plateW * 0.96, plateH * 0.96],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    alpha: solid ? 1 : 0.95,
    glow: soft ? 0.95 : 0,
    p: {
      lit: litCurve,
      glow: liveGlow,
      open: 1,
      pulse: calm ? 0.5 : ringProgress,
      bloom: soft ? 0.95 : 0,
    },
    close: plateClose,
  });

  // 5. Electrical relay contact sparks popping off the terminal pins and falling under real gravity.
  // Max life 0.5 s divides the 2 s period evenly so the loop closes seamlessly.
  if (fx.p.sparkRate >= 1) {
    fx.sprites({
      name: 'relaySparks',
      sprite: 'spark',
      rate: fx.p.sparkRate * n,
      life: [0.22, 0.5],
      depthOffset: (p) => 0.04 * s + (p.r[3]! - 0.35) * spreadZ * (0.28 + p.u * 0.95),
      from: { shape: 'ring', r: 0.68 * s },
      spread: 6.283,
      speed: calm ? [0.6 * k, 1.3 * k] : [1.3 * k, 2.8 * k],
      drag: 3.4,
      gravity: 3.4 * k,
      size: [0.055 * k, 0.095 * k],
      aspect: [1.8, 3.2],
      rot: 'velocity',
      sizeOver: fall(0.32),
      alphaOver: solid ? 1 : fall(0.4),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0,
      close: { size: keys([0, 1], [0.36, 0]) },
    });

    // Crisp contact discharge pop when the circuit powers off.
    fx.sprites({
      name: 'relaySparks',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(6, Math.round(fx.p.sparkRate * 0.8 * n)),
      life: [0.16, 0.34],
      depthOffset: (p) => 0.04 * s + (p.r[3]! - 0.35) * spreadZ * (0.28 + p.u * 0.95),
      from: { shape: 'ring', r: 0.66 * s },
      spread: 6.283,
      speed: calm ? [0.8 * k, 1.6 * k] : [1.8 * k, 3.6 * k],
      drag: 3.8,
      gravity: 3.8 * k,
      size: [0.055 * k, 0.095 * k],
      aspect: [1.8, 3.0],
      rot: 'velocity',
      sizeOver: fall(0.3),
      alphaOver: solid ? 1 : fall(0.45),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.95 : 0,
    });
  }

  // 6. Warm ionised motes lifting gently off the energised phenolic plate (buoyant negative gravity).
  if (fx.p.moteCount >= 1) {
    fx.sprites({
      name: 'signalMotes',
      sprite: 'mote',
      rate: fx.p.moteCount * n,
      life: [0.35, 0.5],
      depthOffset: (p) => 0.02 * s + (p.r[3]! - 0.4) * spreadZ * (0.35 + p.u * 0.85),
      from: { shape: 'box', w: 1.55 * s, h: 1.15 * s },
      dir: Math.PI * 0.5,
      spread: 1.4,
      speed: [0.25 * k, 0.72 * k],
      drag: 2.0,
      gravity: -0.75 * k,
      size: [0.055 * k, 0.095 * k],
      sizeOver: bump(0.35),
      alphaOver: solid ? 1 : bump(0.35),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.8 : 0,
      close: { size: keys([0, 1], [0.36, 0]) },
    });
  }

  // 7. Switching lamp light cast by the lit AND gate symbol.
  fx.light({
    name: 'gateLight',
    color: 'accent',
    radius: 4.4 * s,
    intensity: (u) => (calm ? 0.85 : 1.55) * (0.25 + 0.75 * litCurve(u)) * Math.min(liveGlow(), 1.8),
    close: { alpha: keys([0, 1], [0.45, 0]) },
  });

  if (!calm) {
    fx.feel({ at: 0.06, shake: 0.05 });
    fx.feel({ when: 'stop', shake: 0.06 });
  }
  fx.sound('charge', { loop: true, pitch: 0.92, volume: 0.36 });
  fx.sound('zap', { at: 0.06, pitch: 1.12, volume: 0.5 });
  fx.sound('pop', { when: 'stop', pitch: 0.86, volume: 0.52 });
}

export default defineEffect({
  id: 'tech.logic-gate-chain-flow',
  title: 'Logic gate chain flow',
  category: 'tech',
  objects: ['gatePlate'],
  kind: 'pathpulse',
  use: 'Two input wires feed pulses into a phenolic AND-gate plate whose painted symbol lights brightly when both inputs coincide within the same beat and sends a surge down the output bus. Place it on a puzzle circuit node or control panel.',
  find: {
    en: [
      'logic gate',
      'and gate',
      'circuit flow',
      'phenolic plate',
      'signal pulse',
      'control panel',
      'relay lamp',
      'wire trace',
      'circuit puzzle',
      'logic chain',
    ],
    zh: ['逻辑门', '与门', '电路脉冲', '胶木电路板', '信号流', '控制面板', '电路解谜'],
  },
  events: ['charge.gather', 'ui.target', 'objective'],
  timing: 'reactive',
  duration: 2,
  release: 0.5,
  attack: 0.14,
  extent: 2.8,
  extentMax: 4.1,
  elemental: true,
  source: 'logic-gate-chain-flow/phenolic-and-gate-glow',
  params: {
    bothInputsGap: {
      default: 0.06,
      min: 0,
      max: 0.55,
      about: 'Timing gap between the upper and lower input pulses: 0 fires both together for peak AND coincidence glow, 0.55 staggers them apart for a dim partial latch. Also driven live via handle.set("gap", n).',
    },
    glowStrength: {
      default: 1.15,
      min: 0.35,
      max: 2,
      about: 'Brightness, core halo and bloom of the lit AND gate symbol and output surge. Also driven live via handle.set("glow", n).',
    },
    plateScale: {
      default: 1,
      min: 0.6,
      max: 1.5,
      about: 'Size of the bevelled phenolic circuit plate, corner rivets and painted AND gate symbol.',
    },
    wireReach: {
      default: 1,
      min: 0.55,
      max: 1.55,
      about: 'How far the dual input wires and stepped output bus extend outward from the phenolic plate.',
    },
    pulseWidth: {
      default: 0.14,
      min: 0.06,
      max: 0.26,
      about: 'Thickness of the travelling signal pulses moving along the input wires and output bus.',
    },
    pulseRate: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Signal pulse cycles through the AND gate every 2 seconds; rounded to a whole number so the loop closes seamlessly.',
    },
    sparkRate: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Electrical relay contact sparks popping off the terminal pins per second; 0 for none.',
    },
    moteCount: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Warm ionised dust motes drifting upward off the energised phenolic plate per second; 0 for none.',
    },
  },
  variants: {
    amberBench: {
      about: 'Vintage brown phenolic circuit plate with warm amber-gold lamp glow and steady single-beat pulses.',
      colors: ['#ffbe42', '#8a4b2a', '#ffe88a', '#fff7d6'],
      params: { bothInputsGap: 0.04, glowStrength: 1.45, pulseRate: 1, pulseWidth: 0.18 },
    },
    overclock: {
      about: 'Rapid three-beat cyan-violet logic pulses driving thick blazing surges and heavy relay sparks.',
      colors: ['#4df7ff', '#3a3494', '#ff54c8', '#ffffff'],
      params: { bothInputsGap: 0, glowStrength: 1.9, pulseRate: 3, pulseWidth: 0.22, sparkRate: 28, wireReach: 1.32 },
    },
    desyncFault: {
      about: 'Out-of-sync red-amber inputs staggered wide apart, leaving only a dim flickering gate latch.',
      colors: ['#ff5e3a', '#6e2d3b', '#ffb84d', '#ffe2d6'],
      params: { bothInputsGap: 0.52, glowStrength: 0.55, pulseRate: 2, sparkRate: 6 },
    },
    quietBoard: {
      about: 'Compact, clean schematic logic gate with crisp pulse tracks and no loose sparks or drifting motes.',
      scale: 0.8,
      params: { plateScale: 0.85, wireReach: 0.85, pulseWidth: 0.1, glowStrength: 0.9, sparkRate: 0, moteCount: 0 },
    },
  },
  build(fx) {
    buildLogicGate(fx, false);
  },
  reduced(fx) {
    buildLogicGate(fx, true);
  },
});
