import { defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { crescentBlade, crescentBladeExtrude } from '../../shapes/crescent-blade.ts';

type Params = 'speed' | 'size' | 'range' | 'thickness' | 'growth' | 'wake' | 'dust' | 'sparks';

const DURATION = 0.92;
// Crescent tip reach inside the shape quad (0.78 * 0.86 ~ 0.67), leaving ample margin for soft glow.
const BLADE_QUAD_SCALE = 1.38;

/** Shared builder for normal and reduced-motion plays; calm removes camera shake/zoom and softens debris speeds. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const size = fx.p.size;
  const range = fx.p.range;
  const speed = fx.p.speed;
  const thick = fx.p.thickness;
  const growth = fx.p.growth;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const layerGlow = flat ? 0 : 1;
  const softLift = 1 + 0.42 * fx.look.edge;

  // With a target the wave flies from the attacker's origin to the target; without one it clears the floor along +x.
  const endSize = size * (1 + growth);
  const yBase = fx.target ? 0 : endSize * 0.86;
  const startX = fx.target ? 0 : -range / 2;
  const goal = fx.target ?? ([range / 2, yBase] as const);
  const dx = goal[0] - startX;
  const dy = goal[1] - yBase;
  const dist = Math.hypot(dx, dy);
  const heading = Math.atan2(dy, dx);
  const cosH = Math.cos(heading);
  const sinH = Math.sin(heading);

  // Flight time scales with range / speed, always leaving clean room for the arrival shatter before DURATION.
  const flight = Math.min(DURATION - 0.3, Math.max(0.16, Math.max(dist, 0.5) / speed));
  const shatterDur = Math.min(0.28, DURATION - flight - 0.06);

  // Self-moving projectile path: crisp initial snap, then steady slicing velocity along +x (above the floor).
  const motionAt = (age: number): readonly [number, number] => {
    const t = Math.min(1, age / flight);
    const k = 0.18 * ease.out(t) + 0.82 * t;
    return [lerp(startX, goal[0], k), Math.max(0, lerp(yBase, goal[1], k))];
  };
  fx.motion(motionAt);
  const sparkAlpha = flat ? 1 : fade(0.05, 0.36);
  const sparkSizeOver = pix ? keys([0, 0.65], [0.14, 1], [0.74, 0.84], [1, 0]) : keys([0, 0.45], [0.14, 1], [0.74, 0.8], [1, 0]);
  const dustAlpha = flat ? 1 : fade(0.08, 0.36);
  const dustSizeOver = pix ? keys([0, 0.55], [0.2, 1], [0.72, 0.82], [1, 0]) : keys([0, 0.4], [0.22, 1], [0.74, 0.78], [1, 0]);

  const wakePhase = fx.rand.angle();
  const bladeDur = flight + 0.05;
  const flyShare = flight / bladeDur;
  // ---- 1. Thin trailing wake and kicked-up floor dust (drawn behind the blade so the crescent cuts cleanly in front).
  const wakeDur = flight + Math.min(0.16, shatterDur * 0.6);
  const wakeFly = flight / wakeDur;
  fx.trail({
    name: 'wake', at: 0, dur: wakeDur, length: fx.p.wake,
    width: keys([0, size * 0.16], [wakeFly, endSize * 0.22], [1, 0]),
    color: ['secondary', 'secondary', 'primary', 'accent'],
    alpha: flat ? 1 : keys([0, 0.82], [wakeFly, 0.86], [1, 0]),
    glow: flat ? 0 : 0.75, segments: 24,
  });
  // Twin spatial slipstream ribbons peeling off the upper and lower crescent bevel flanks into +/-z.
  const ribLen = Math.min(size * 1.15, Math.max(0.28, speed * fx.p.wake * 0.22));
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'wake', at: 0, dur: bladeDur,
      segments: calm ? 10 : 14,
      color: ['secondary', 'primary', 'accent'],
      glow: flat ? 0 : 0.68,
      alpha: flat ? 1 : keys([0, 0.45], [0.14, 0.72], [flyShare, 0.68], [1, 0]),
      width: (u) => {
        const w = size * (0.08 + 0.12 * thick);
        return u <= flyShare ? w : w * Math.max(0, 1 - (u - flyShare) / (1 - flyShare));
      },
      taper: (s) => Math.sin(Math.min(1, s) * Math.PI * 0.88 + 0.12) * Math.pow(s, 0.45),
      path: (s, u) => {
        const trail = (1 - s) * ribLen * (0.4 + 0.6 * Math.min(1, u / Math.max(0.05, flyShare)));
        const lx = -0.18 * size - trail;
        const ly = side * size * (0.56 - 0.12 * (1 - s));
        const rx = lx * cosH - ly * sinH;
        const ry = lx * sinH + ly * cosH;
        const wave = calm ? 0 : Math.sin(wakePhase + s * 4.5 - u * 8) * size * 0.08 * (1 - s);
        const lz = side * (0.14 * size + (1 - s) * size * 0.58) + wave;
        return [rx, ry, lz];
      },
    });
  }
  // Thin stream of energy flecks peeled off the crescent's upright edge and horns, left behind in world space.
  const wakeRate = Math.max(16, Math.round((18 + 20 * fx.p.wake / 0.16) * n));
  fx.sprites({
    name: 'wake', at: 0.01, dur: Math.max(0.1, flight - 0.01), sprite: 'spark', rate: wakeRate,
    depthOffset: (p) => (p.r[3] - 0.5) * size * 1.1 * (0.3 + 0.7 * p.u),
    life: [0.13, 0.25],
    from: {
      shape: 'line',
      from: [-size * 0.22 * cosH + size * 0.74 * sinH, -size * 0.22 * sinH - size * 0.74 * cosH],
      to: [-size * 0.22 * cosH - size * 0.74 * sinH, -size * 0.22 * sinH + size * 0.74 * cosH],
    },
    dir: heading + Math.PI, spread: 0.38, speed: [0.8, 2.2], drag: 3.4, gravity: 0.8,
    size: [0.048, 0.08], aspect: [2.6, 4.4], sizeOver: sparkSizeOver, alphaOver: sparkAlpha,
    color: ['core', 'accent', 'secondary'], glow: layerGlow, world: true,
  });

  // Dust kicked up off the floor beneath the travelling wave (real gravity + wind).
  const dustRate = fx.p.dust * n;
  if (dustRate > 0) {
    fx.sprites({
      name: 'dust', at: 0.02, dur: Math.max(0.1, flight - 0.01), sprite: 'puff', rate: dustRate,
      depthOffset: (p) => (p.r[3] - 0.5) * size * 1.25 * (0.35 + 0.65 * p.u),
      life: [0.2, Math.min(0.36, DURATION - flight - 0.06)],
      from: { shape: 'box', w: size * 0.55, h: 0.14, at: [-size * 0.12 * cosH, -size * 0.84] },
      dir: heading + Math.PI * 0.74, spread: 0.56, speed: calm ? [0.7, 1.4] : [1.2, 2.6],
      gravity: 4.2, drag: 2.0,
      size: [0.14 * softLift, 0.25 * softLift], sizeOver: dustSizeOver, alphaOver: dustAlpha,
      color: ['secondary', 'secondary', 'secondary', 'primary'], glow: soft ? 0.55 : 0, world: true,
    });
  }

  // ---- 2. Launch flash pinned where the attacker threw the blade, snapping out as the wave leaps clear.
  const launchDur = Math.min(0.15, flight * 0.58);
  fx.shape(crescentBlade, {
    name: 'launch', at: 0, dur: launchDur,
    pos: (u) => {
      const m = motionAt(u * launchDur);
      return [startX - m[0], yBase - m[1], -0.04];
    },
    rot: heading,
    size: [size * 0.95, size * 1.18], color: 'accent', color2: 'secondary', color3: 'core',
    glow: flat ? 0 : 0.85, alpha: flat ? 1 : fall(0.15, ease.out),
    p: {
      scale: keys([0, 0.6], [0.28, 0.9], [1, 0]),
      thick: ramp(thick * 0.85, 0.06, ease.out),
      sweep: 0.06,
      bloom: soft ? 1 : 0,
      flare: ramp(0.7, 0),
    },
  });
  fx.sprites({
    name: 'launch', at: 0, sprite: 'spark', count: Math.max(4, Math.round(7 * n)), emit: 0.03,
    depthOffset: (p) => (p.r[3] - 0.5) * size * 0.9 * p.u,
    life: [0.12, 0.22], from: { shape: 'line', from: [0, -size * 0.65], to: [0, size * 0.65] },
    dir: heading, spread: 1.0, speed: [2.4, 5.4], drag: 4.5, gravity: 2.5,
    size: [0.05, 0.082], aspect: [2.4, 4.0], sizeOver: sparkSizeOver, alphaOver: sparkAlpha,
    color: ['core', 'accent', 'primary'], glow: layerGlow, world: true,
  });

  // ---- 3. The upright flying crescent of blade light, growing as it travels and snapping into sparks on arrival.
  const bladeQuad = (u: number): number => {
    const t = Math.min(1, u / flyShare);
    return size * (0.86 + (growth + 0.14) * ease.out(t)) * BLADE_QUAD_SCALE;
  };
  const bladeScale = (u: number): number => {
    if (u < 0.08) return 0.55 + 0.31 * ease.out(u / 0.08);
    if (u <= flyShare) return 0.86;
    return 0.86 * Math.max(0, 1 - (u - flyShare) / (1 - flyShare));
  };
  const bladeThick = (u: number): number => {
    const baseT = Math.min(0.52, thick * (1 + 0.14 * (chunk - 1)));
    if (u <= flyShare) return baseT;
    return baseT * Math.max(0, 1 - (u - flyShare) / (1 - flyShare));
  };
  const baseThick = Math.min(0.52, thick * (1 + 0.14 * (chunk - 1)));
  const bladeBodySpec = crescentBladeExtrude(baseThick, 0.05, { depthScale: 0.95 });
  const bladeEdgeSpec = crescentBladeExtrude(baseThick, 0.05, { edgeOnly: true, depthScale: 1.42 });
  if (soft) {
    fx.shape(glow, {
      name: 'blade', at: 0, dur: bladeDur, pos: [0, 0, -0.06],
      size: [(u) => bladeQuad(u) * 0.62, (u) => bladeQuad(u) * 0.92], rot: heading,
      color: 'secondary', color2: 'primary', glow: 0.88,
      alpha: keys([0, 0.32], [0.12, 0.58], [flyShare, 0.64], [1, 0]),
      p: { radius: 0.96, power: 1.9 },
    });
  }
  fx.mesh({
    name: 'blade', at: 0, dur: bladeDur,
    geometry: bladeBodySpec,
    variation: 0,
    tilt: -heading,
    size: (u) => bladeQuad(u) * (bladeScale(u) / 0.86),
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.85,
    emissive: flat ? 0 : 0.68,
    alpha: flat ? 1 : keys([0, 0.72], [0.08, 1], [flyShare, 1], [1, 0]),
    fallback: {
      shape: crescentBlade,
      spec: {
        name: 'blade', at: 0, dur: bladeDur, size: bladeQuad, rot: heading,
        color: 'primary', color2: 'accent', color3: 'core',
        glow: flat ? 0 : 0.9,
        alpha: flat ? 1 : keys([0, 0.72], [0.08, 1], [flyShare, 1], [1, 0]),
        p: {
          scale: bladeScale,
          thick: bladeThick,
          sweep: 0.05,
          bloom: soft ? 1 : 0,
          flare: (u) => (u > flyShare * 0.84 ? ease.out((u - flyShare * 0.84) / (1 - flyShare * 0.84)) * 0.75 : 0),
        },
      },
    },
  });
  fx.mesh({
    name: 'blade', at: 0, dur: bladeDur,
    geometry: bladeEdgeSpec,
    variation: 0,
    tilt: -heading,
    size: (u) => bladeQuad(u) * (bladeScale(u) / 0.86),
    color: 'accent', color2: 'core', color3: 'primary',
    rim: 0.95,
    emissive: flat ? 0 : 0.92,
    alpha: flat ? 1 : keys([0, 0.8], [0.08, 1], [flyShare, 1], [1, 0]),
    fallback: 'none',
  });

  // ---- 4. Arrival / end-of-range shatter: vertical slash flare + forward fan of sparks and tumbling blade shards.
  const land = { at: flight };
  fx.shape(burst, {
    ...land, name: 'shatter', dur: shatterDur * 0.68,
    size: [
      keys([0, endSize * 0.22], [0.22, endSize * 0.52], [0.6, endSize * 0.3], [1, 0]),
      keys([0, endSize * 0.36], [0.22, endSize * 1.05], [0.6, endSize * 0.62], [1, 0]),
    ],
    rot: heading, color: 'accent', color2: 'core', glow: flat ? 0 : 0.9,
    alpha: flat ? 1 : keys([0, 0.95], [0.42, 0.72], [1, 0]),
    p: { radius: 0.9, spikes: 6, sharp: 2.4, inner: 0.24, jitter: 0.22 },
  });
  const sparkCount = fx.p.sparks * n;
  fx.sprites({
    ...land, name: 'shatter', sprite: 'spark', count: sparkCount, emit: 0.02,
    depthOffset: (p) => (p.r[3] - 0.5) * endSize * 1.45 * p.u,
    life: [shatterDur * 0.55, shatterDur * 0.96],
    from: { shape: 'line', from: [0, -endSize * 0.78], to: [0, endSize * 0.78] },
    dir: heading, spread: 1.35, speed: calm ? [2.2, 4.8] : [3.2, 7.6],
    gravity: 6.5, drag: 3.2,
    size: [0.06, 0.105], aspect: [2.6, 4.6], sizeOver: sparkSizeOver, alphaOver: sparkAlpha,
    color: ['core', 'accent', 'primary'], glow: layerGlow,
  });
  fx.sprites({
    ...land, name: 'shatter', sprite: 'shard', count: Math.max(5, sparkCount * 0.55), emit: 0.02,
    depthOffset: (p) => (p.r[3] - 0.5) * endSize * 1.65 * p.u,
    life: [shatterDur * 0.6, shatterDur * 0.98],
    from: { shape: 'line', from: [0, -endSize * 0.7], to: [0, endSize * 0.7] },
    dir: heading, spread: 1.65, speed: calm ? [1.4, 3.2] : [2.0, 5.0],
    gravity: 8.5, drag: 2.0, spin: [-10, 10],
    size: [0.085, 0.145], sizeOver: sparkSizeOver, alphaOver: sparkAlpha,
    color: ['secondary', 'primary', 'core'], glow: flat ? 0 : 0.85,
  });
  // Brief glint motes hanging where the crescent shattered.
  fx.sprites({
    ...land, name: 'shatter', sprite: 'mote', count: Math.max(4, sparkCount * 0.4), emit: 0.03,
    depthOffset: (p) => (p.r[3] - 0.5) * endSize * 1.35 * p.u,
    life: [shatterDur * 0.5, shatterDur * 0.92],
    from: { shape: 'line', from: [0, -endSize * 0.72], to: [0, endSize * 0.72] },
    dir: heading, spread: 1.8, speed: [0.8, 2.4], drag: 3.0, gravity: 2.2,
    size: [0.065 * softLift, 0.11 * softLift], sizeOver: sparkSizeOver, alphaOver: sparkAlpha,
    color: ['core', 'accent', 'secondary'], glow: layerGlow,
  });

  // ---- 5. Moving blade light, sounds, camera feel and arrival signal.
  const litDur = flight + shatterDur * 0.85;
  const litFly = flight / litDur;
  fx.light({
    name: 'light', at: 0, dur: litDur, color: 'primary',
    intensity: keys([0, 0.85], [litFly, 1.15], [Math.min(0.99, litFly + 0.08), 1.55], [1, 0]),
    radius: endSize * 2.8 + 1.2,
  });

  if (!calm) {
    fx.feel({ at: flight, shake: 0.08, zoom: 0.015 });
  }
  fx.sound('slash', { at: 0, volume: 0.85 });
  fx.sound('whoosh', { at: 0.04, volume: 0.55, pitch: 1.15 });
  fx.sound('sparkle', { at: flight, volume: 0.65, pitch: 1.05 });
  fx.sound('hit', { at: flight, volume: 0.55 });
  fx.signal('hit', flight);
}

export default defineEffect({
  id: 'slash.crescent-wave',
  title: 'Sword wave',
  category: 'slash',
  kind: 'trail',
  use: 'A sword swing throws its crescent edge forward as a projectile. Play it on the attacker pointing along +x (or pass a target); it emits a "hit" signal when the wave breaks.',
  find: {
    en: ['sword wave', 'crescent wave', 'blade projectile', 'energy slash', 'flying slash', 'moonbeam slash', 'sonic blade', 'air slash'],
    zh: ['剑气波', '月牙斩', '飞斩', '剑气', '刀波', '远程斩击'],
  },
  events: ['attack.slash', 'projectile.fire'],
  timing: 'once',
  duration: DURATION,
  extent: 4.1,
  extentMax: 6.4,
  elemental: true,
  params: {
    speed: { default: 9.8, min: 6.8, max: 16, about: 'Flight speed in units per second; faster waves cross their range sooner.' },
    size: { default: 1.22, min: 0.65, max: 1.85, about: 'Half-height of the upright crescent blade in units; it grows slightly as it flies.' },
    range: { default: 5.2, min: 2.4, max: 7.2, about: 'Distance the sword wave flies along +x when no target is given, in units.' },
    thickness: { default: 0.3, min: 0.16, max: 0.46, about: 'Thickness of the crescent blade at its centre belly, as a share of its size.' },
    growth: { default: 0.32, min: 0, max: 0.7, about: 'How much larger the crescent grows over its flight; 0 holds a constant size.' },
    wake: { default: 0.16, min: 0.05, max: 0.34, about: 'Seconds of thin trailing wake kept behind the flying blade.' },
    dust: { default: 28, min: 0, max: 60, about: 'Dust puffs kicked off the floor beneath the wave per second; 0 for none.' },
    sparks: { default: 18, min: 4, max: 36, about: 'Sparks and blade shards bursting out when the crescent reaches the end of its range.' },
  },
  variants: {
    moonbeam: {
      about: 'A sweeping silver-violet lunar arc: tall, wide-growing crescent with a long ribbon wake and gentle dust.',
      colors: ['#7c9bff', '#4b2bbf', '#e6d4ff'],
      params: { size: 1.55, growth: 0.55, wake: 0.28, dust: 14, sparks: 24 },
    },
    flameEdge: {
      about: 'A blazing fire-blade wave: thick orange-crimson crescent tearing forward fast and kicking heavy fiery dust.',
      colors: ['#ff7b1a', '#b81d13', '#ffe45c'],
      params: { speed: 14.5, thickness: 0.42, dust: 52, sparks: 30 },
    },
    airBlade: {
      about: 'A razor-thin emerald wind slice: sleek, narrow crescent gliding cleanly with a wispy wake and no floor dust.',
      colors: ['#00b876', '#0a6354', '#72f038'],
      params: { thickness: 0.2, size: 1.25, growth: 0.45, dust: 0, wake: 0.26 },
    },
    cleaver: {
      about: 'A massive greatsword shockwave: slow, towering, thick golden crescent shattering into a shower of shards.',
      colors: ['#ffc838', '#9e4710', '#fff099'],
      params: { speed: 7.2, size: 1.7, thickness: 0.44, growth: 0.5, dust: 48, sparks: 32 },
    },
    daggerFlick: {
      about: 'A brisk cobalt dart-slash: fast, short-range blade wave with a tight wake and no launch flash.',
      colors: ['#2b6dff', '#182b9c', '#ff4791'],
      params: { speed: 14.5, size: 1.05, range: 3.4, thickness: 0.24, wake: 0.14, dust: 18, sparks: 18 },
      parts: { launch: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
