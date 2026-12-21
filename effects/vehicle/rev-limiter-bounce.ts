import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import {
  revLimiterFlame,
  revPipeBarrelMesh,
  revPipeCollarMesh,
  revPipeFlangeMesh,
} from '../../shapes/vehicle-rev-limiter-bounce.ts';

type Params = 'flameLength' | 'burstCount' | 'stutterRate' | 'flameWidth' | 'pipeSize' | 'shockRings' | 'sparks' | 'embers';

// Two seconds: a whole number of drawings in stepped themes (30 at 15 fps, 24 at 12 fps), so the limiter stutter loops cleanly.
const PERIOD = 2;
const OPEN = 0.25;
const RELEASE = 0.55;
const PIPE_HEIGHT = 1.1;
const PIPE_INSET = PIPE_HEIGHT * (2 - Math.sqrt(3));

/** Clean closing scale for both soft and flat themes: contracts smoothly to zero before RELEASE ends. */
function closeScale(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
    const s = 1.04 * (1 - ease.in(Math.min(1, (e - 0.12) / (flat ? 0.64 : 0.7))));
    return flat && s < 0.2 ? 0 : s;
  };
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1)));
  return t * t * (3 - 2 * t);
}

/** Matches REV_GLSL revStutter exactly so the 3D shock rings and bore glow lock to the flame bursts. */
function revStutter(u: number, bursts: number, rate: number): readonly [number, number] {
  const n = Math.max(2, Math.min(5, Math.floor(bursts + 0.5)));
  const slot = 1 / n;
  const idx = Math.min(n - 1, Math.floor(u / slot));
  const local = Math.max(0, Math.min(1, (u - idx * slot) / slot));
  const duty = Math.max(0.48, Math.min(0.92, 1.05 - 0.32 * Math.max(0.55, Math.min(1.6, rate))));
  const env = smoothstep(0, 0.1, local) * (1 - smoothstep(duty * 0.25, duty, local));
  const decay = 1 - (idx / n) * 0.44;
  return [0.36 + 0.64 * env * decay, local];
}

/** Shared builder for full and reduced-motion plays. `calm` reduces burst count to a smooth gentle pulse and drops shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { flameLength: L, burstCount, stutterRate, flameWidth, pipeSize, shockRings: ringParam, sparks: sparkRate, embers: emberRate } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const scale = Math.sqrt(L / 1.55);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const bursts = calm ? 2 : Math.round(burstCount);
  const rate = calm ? Math.min(stutterRate, 0.85) : stutterRate;
  const phase = fx.rand.next();

  // Exact shared world x-coordinate of the exhaust pipe mouth so pipe, flame jet, rings and sparks lock together at every size.
  const mouthX = -0.36 * L;
  const pipeQuad = 0.8 * pipeSize * scale;
  const flameQuad = L * 0.92;
  const pipeX = mouthX - 0.42 * pipeQuad;
  const flamePos: Vec3 = [mouthX + 0.82 * flameQuad, PIPE_HEIGHT, -PIPE_INSET];

  const closeS = closeScale(flat);
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const openAlpha = flat ? 1 : ramp(0.45, 1, ease.outCubic);
  const openPipeSize = (u: number): number => pipeQuad * (flat ? 0.55 + 0.45 * ease.outCubic(u) : 0.86 + 0.14 * ease.outCubic(u));

  // ---- Opening (0..OPEN): the hollow steel exhaust pipe, flange and collar settle into place as the first limiter pop ignites.
  const pipeMeshPos: Vec3 = [pipeX, PIPE_INSET, PIPE_HEIGHT];
  const openPipeParts = [
    { geometry: revPipeFlangeMesh, color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const, rim: 0.55, emissive: flat ? 0.08 : 0.16 },
    { geometry: revPipeBarrelMesh, color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const, rim: 0.65, emissive: flat ? 0.1 : 0.25 },
    { geometry: revPipeCollarMesh, color: 'accent' as const, color2: 'primary' as const, color3: 'core' as const, rim: 0.72, emissive: flat ? 0.15 : 0.42 },
  ];
  for (const part of openPipeParts) {
    fx.mesh({
      name: 'exhaustPipe',
      loop: false,
      dur: OPEN,
      pos: pipeMeshPos,
      rot: 0,
      tilt: 0,
      variation: 0,
      size: openPipeSize,
      color: part.color,
      color2: part.color2,
      color3: part.color3,
      alpha: openAlpha,
      rim: part.rim,
      emissive: part.emissive,
      geometry: part.geometry,
      fallback: 'none',
    });
  }

  // ---- Standing loop (at OPEN, repeating every PERIOD = 2 s) ----

  // 1. Stuttering supersonic exhaust flame plume on two crossed planes along +x so it holds volume from every angle.
  const jetClose = flat
    ? { p: { width: keys([0, 1], [0.36, 0]) }, size: keys([0, 1], [0.36, 1], [0.4, 0]), alpha: keys([0, 1], [0.36, 1], [0.4, 0]) }
    : { p: { width: keys([0, 1], [0.38, 0]) }, alpha: keys([0, 1], [0.36, 0]) };
  const flamePlanes: readonly Vec3[] = [[0, 0, 1], [0, 1, 0]];
  for (let i = 0; i < flamePlanes.length; i++) {
    fx.shape(revLimiterFlame, {
      name: 'flameJet',
      at: OPEN,
      pos: flamePos,
      facing: flamePlanes[i]!,
      size: flameQuad,
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      alpha: i === 0 || flat ? 1 : 0.85,
      glow: flat ? 0.25 : i === 0 ? 1 : 0.85,
      p: { bursts, rate, width: flameWidth, phase, solid: flat ? 1 : 0 },
      close: jetClose,
    });
  }

  // 2. 3D pressure shock ring loop racing along +x in space around the exhaust flame on each fuel-cut stutter.
  const ringScale = Math.max(0.25, Math.min(1.8, ringParam));
  const ringWidthScale = Math.max(0.4, Math.min(1.6, ringParam));
  const ringClose = flat
    ? { size: keys([0, 1], [0.38, 0]), alpha: keys([0, 1], [0.36, 1], [0.4, 0]) }
    : { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.38, 0]) };
  fx.ribbon({
    name: 'shockRings',
    at: OPEN,
    segments: 36,
    taper: () => 1,
    path: (s: number, u: number): Vec3 => {
      const [, local] = revStutter(u, bursts, rate);
      const invL = 1 - local;
      const travel = 1 - invL * invL;
      const cx = mouthX + 1.24 * travel * flameQuad;
      const rx = (0.09 + 0.12 * travel) * ringScale * flameQuad;
      const ry = (0.26 + 0.38 * travel) * ringScale * flameQuad;
      const rz = Math.sqrt(Math.max(0.002, ry * ry - rx * rx));
      const a = s * TAU;
      return [cx + rx * Math.cos(a), PIPE_HEIGHT + ry * Math.sin(a), rz * Math.cos(a) - PIPE_INSET];
    },
    width: (u: number): number => {
      const [, local] = revStutter(u, bursts, rate);
      const invL = 1 - local;
      const travel = 1 - invL * invL;
      const env = smoothstep(0, 0.08, local) * (1 - smoothstep(0.55, 0.98, local));
      const ringW = (0.048 + (0.02 - 0.048) * travel) * ringWidthScale * flameQuad;
      return 2 * ringW * env;
    },
    color: ['accent', 'primary', 'core', 'primary', 'accent'],
    glow: flat ? 0.25 : 0.95,
    close: ringClose,
  });

  // 3. Solid hollow bevel-cut steel exhaust pipe, flared flange, raised heat-blued collar ring, and pulsing glowing bore mouth.
  for (const part of openPipeParts) {
    fx.mesh({
      name: 'exhaustPipe',
      at: OPEN,
      pos: pipeMeshPos,
      rot: 0,
      tilt: 0,
      variation: 0,
      size: pipeQuad,
      color: part.color,
      color2: part.color2,
      color3: part.color3,
      rim: part.rim,
      emissive: part.emissive,
      geometry: part.geometry,
      fallback: 'none',
      close: flat
        ? { size: closeS }
        : { size: closeS, alpha: keys([0, 1], [0.55, 0.45], [0.84, 0]) },
    });
  }
  fx.shape(glow, {
    name: 'exhaustPipe',
    at: OPEN,
    pos: [mouthX - 0.02 * pipeQuad, PIPE_HEIGHT, -PIPE_INSET],
    facing: [1, 0, 0],
    size: (u) => pipeQuad * (0.2 + 0.05 * revStutter(u, bursts, rate)[0]),
    color: 'core',
    color2: 'primary',
    alpha: (u) => (flat ? 0.85 : 0.62 + 0.36 * revStutter(u, bursts, rate)[0]),
    glow: flat ? 0.25 : 0.95,
    p: { power: 1.8 },
    close: { size: closeS, alpha: keys([0, 1], [0.55, 0.35], [0.82, 0]) },
  });

  // 4. Hot metallic exhaust sparks shooting along +x in a 3D cone and arcing downward under real gravity (max life 0.5 s divides PERIOD = 2 s).
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    rate: sparkRate * fx.intensity,
    life: [0.22, 0.5],
    from: { shape: 'line', from: [mouthX, PIPE_HEIGHT - 0.1 * pipeQuad], to: [mouthX, PIPE_HEIGHT + 0.1 * pipeQuad] },
    depthOffset: (p) => -PIPE_INSET + (p.r[3]! - 0.5) * 1.15 * scale * (0.12 + p.u),
    dir: 0,
    spread: 0.46,
    speed: [(calm ? 1.8 : 3.2) * scale, (calm ? 3.4 : 6.2) * scale],
    drag: 2.8,
    gravity: 2.2 * scale,
    size: [0.045 * scale, 0.082 * scale],
    aspect: [2.4, 4.4],
    sizeOver: fall(0.32),
    alphaOver: pix ? undefined : fade(0.05, 0.42),
    color: ['core', 'primary', 'accent'],
    glow: flat ? 0.25 : 1,
    close: shrinkOut,
  });

  // 5. Buoyant hot exhaust embers lifting off the jet plume (negative gravity) + quick vapour puffs.
  const emberSize = pix ? keys([0, 0.45], [0.18, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.2], [0.18, 1], [0.75, 0.8], [1, 0.15]);
  const emberAlpha = pix ? undefined : fade(0.12, 0.35);
  fx.sprites({
    name: 'embers',
    sprite: 'mote',
    rate: emberRate * 0.65 * fx.intensity,
    life: [0.3, 0.5],
    from: { shape: 'box', w: 0.55 * L, h: 0.25 * L, at: [mouthX + 0.45 * L, PIPE_HEIGHT] },
    depthOffset: (p) => -PIPE_INSET + (p.r[3]! - 0.5) * 0.9 * scale * (0.2 + p.u),
    dir: 0,
    spread: 0.55,
    speed: [1.1 * scale, 2.5 * scale],
    drag: 2.2,
    gravity: -1.6 * scale,
    wobble: calm ? undefined : { amp: 0.07 * scale, freq: 2.4 },
    size: [0.052 * scale, 0.095 * scale],
    sizeOver: emberSize,
    alphaOver: emberAlpha,
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0.22 : 0.95,
    close: shrinkOut,
  });

  fx.sprites({
    name: 'embers',
    sprite: 'puff',
    rate: emberRate * 0.35 * fx.intensity,
    life: [0.32, 0.5],
    from: { shape: 'disc', r: 0.18 * L, at: [mouthX + 0.3 * L, PIPE_HEIGHT] },
    depthOffset: (p) => -PIPE_INSET + (p.r[3]! - 0.5) * 0.7 * scale * (0.2 + p.u),
    dir: 0,
    spread: 0.5,
    speed: [1.0 * scale, 2.2 * scale],
    drag: 2.6,
    gravity: -1.1 * scale,
    size: [0.12 * scale, 0.22 * scale],
    sizeOver: pix ? keys([0, 0.4], [0.25, 1], [0.8, 0.85], [1, 0]) : bump(0.32),
    alphaOver: pix ? undefined : fade(0.1, 0.45),
    color: ['secondary', 'primary'],
    glow: flat ? 0.08 : 0.3,
    close: shrinkOut,
  });

  // 6. Pulsing exhaust mouth light synced to the limiter stutter cadence.
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [mouthX + 0.2 * L, PIPE_HEIGHT],
    color: 'primary',
    intensity: (u) => 0.55 + 0.55 * (0.5 + 0.5 * Math.cos(u * bursts * TAU)),
    radius: L * 2.5,
    close: { alpha: keys([0, 1], [0.2, 0.85], [0.82, 0]) },
  });

  // ---- Closing (when: 'stop'): one crisp throttle-lift overrun pop of sparks from the tailpipe mouth.
  if (sparkRate > 0) {
    fx.sprites({
      name: 'sparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.min(14, Math.max(5, sparkRate * 0.45)) * k,
      emit: 0.04,
      life: [0.18, 0.32],
      from: { shape: 'point', at: [mouthX, PIPE_HEIGHT] },
      depthOffset: (p) => -PIPE_INSET + (p.r[3]! - 0.5) * 1.0 * scale * p.u,
      dir: 0,
      spread: 0.7,
      speed: [2.2 * scale, 4.5 * scale],
      drag: 3.4,
      gravity: 2.2 * scale,
      size: [0.045 * scale, 0.08 * scale],
      aspect: [2.2, 3.8],
      sizeOver: keys([0, 1], [0.65, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.04, 0.35),
      color: ['core', 'accent'],
      glow: flat ? 0.25 : 1,
    });
  }

  // ---- Sound & camera feel
  fx.sound('shoot', { volume: 0.5, pitch: 0.85 });
  fx.sound('portal', { loop: true, volume: 0.3, pitch: 0.55 });
  fx.sound('pop', { when: 'stop', volume: 0.6, pitch: 0.9 });
  if (!calm) {
    fx.feel({ shake: 0.08, zoom: 0.015 });
    fx.feel({ when: 'stop', shake: 0.06 });
  }
}

export default defineEffect({
  id: 'vehicle.rev-limiter-bounce',
  title: 'Rev Limiter Bounce',
  category: 'vehicle',
  kind: 'flame',
  objects: ['exhaustPipe'],
  use: 'Blue-white supersonic flame spits from a short steel exhaust pipe in a stuttering rev-limiter train, each burst shorter and paler than the last, with Mach diamonds, pressure rings and hot sparks.',
  find: {
    en: ['rev limiter', 'exhaust flame', 'backfire', 'tailpipe stutter', 'afterburner pop', 'anti-lag', 'race exhaust'],
    zh: ['限转回火', '排气管喷火', '赛车尾焰', '回火放炮', '引擎断油火焰'],
  },
  events: ['buff.speed', 'fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.0,
  center: [0, PIPE_HEIGHT],
  // At flameLength 2.3 and pipeSize 1.6 the pipe, flame quad and sparks stay within 3.9 units.
  extentMax: 3.9,
  elemental: true,
  source: 'rev-limiter-bounce/limiter-flame-stutter-pipe',
  params: {
    flameLength: { default: 1.55, min: 0.9, max: 2.3, about: 'Reach of the exhaust flame jet spitting out along +x in units.' },
    burstCount: { default: 3, min: 2, max: 5, about: 'Number of progressively shorter stuttering flame bursts per 2 s limiter cycle; rounded to a whole number.' },
    stutterRate: { default: 1.0, min: 0.65, max: 1.5, about: 'Tightness and sharpness of the fuel-cut stutter cadence across each burst train.' },
    flameWidth: { default: 1.0, min: 0.5, max: 1.8, about: 'Thickness of the spitting exhaust flame cone and Mach shock diamonds.' },
    pipeSize: { default: 1.0, min: 0.6, max: 1.6, about: 'Scale of the short bevel-cut steel exhaust pipe and heat-blued tip collar.' },
    shockRings: { default: 1.0, min: 0.25, max: 1.8, about: 'Size and strength of the oval pressure rings popping out of the tailpipe on each cut.' },
    sparks: { default: 18, min: 0, max: 42, about: 'Hot metallic sparks shooting out of the exhaust pipe per second; 0 for none.' },
    embers: { default: 12, min: 0, max: 30, about: 'Buoyant glowing embers and exhaust puffs lifting off the hot plume per second; 0 for none.' },
  },
  variants: {
    titaniumBlue: {
      about: 'Searing blue-white titanium race exhaust with crisp shock diamonds and tight four-cut limiter stutter.',
      colors: ['#48cae4', '#3a0ca3', '#ff70a6'],
      params: { burstCount: 4, stutterRate: 1.35, flameLength: 1.85, sparks: 28 },
    },
    rallyAntilag: {
      about: 'Aggressive orange-gold rally anti-lag bangs with thick five-cut stutter bursts, heavy sparks and dense embers.',
      colors: ['#ff9f1c', '#9d0208', '#ffec5c'],
      params: { burstCount: 5, flameWidth: 1.55, sparks: 38, embers: 26 },
      shake: 1.6,
    },
    nitroPurge: {
      about: 'Violet-cyan nitrous purge jet firing long twin bursts with huge oval pressure shock rings.',
      colors: ['#72efdd', '#5e60ce', '#ff4d9e'],
      params: { burstCount: 2, flameLength: 2.2, shockRings: 1.65, sparks: 22 },
    },
    streetPop: {
      about: 'Compact street-tuner muffler giving short mild two-cut pops with no shock rings and calmer sound.',
      params: { flameLength: 0.95, pipeSize: 0.78, burstCount: 2, sparks: 10, embers: 6 },
      parts: { shockRings: { off: true } },
      volume: 0.65,
      shake: 0.4,
    },
    dragLaunch: {
      about: 'High-speed staging-lane two-step launch control spitting rapid thick flames and crisp sparks.',
      speed: 1.3,
      params: { flameLength: 1.9, flameWidth: 1.45, stutterRate: 1.45, sparks: 32 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
