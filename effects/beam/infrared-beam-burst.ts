import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { irEmitterDome, irPulseCone } from '../../shapes/beam-infrared-beam-burst.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param =
  | 'wakeGlow'
  | 'lensTint'
  | 'shimmerSpeed'
  | 'beamLength'
  | 'coneSpread'
  | 'pulseCount'
  | 'coneDust'
  | 'causticSparks';

const DURATION = 1.25;
// Lathe profile of the IR emitter LED along +z (tilted +90 deg onto +x): collar lip, recessed groove, barrel, hemisphere tip.
const LED_DOME_PROFILE: readonly Vec2[] = [
  [0, -0.5],
  [0.56, -0.5],
  [0.56, -0.36],
  [0.47, -0.34],
  [0.5, -0.3],
  [0.5, 0.18],
  [0.48, 0.31],
  [0.43, 0.43],
  [0.35, 0.53],
  [0.25, 0.61],
  [0.13, 0.66],
  [0, 0.68],
];
const LED_DOME_GEOMETRY = { kind: 'lathe' as const, profile: LED_DOME_PROFILE, segments: 16 };

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { wakeGlow, lensTint, shimmerSpeed, beamLength: beamLen, coneSpread: spread, pulseCount, coneDust, causticSparks } =
    fx.p as Record<Param, number>;
  const pulses = Math.round(pulseCount);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const sizeK = Math.min(1.2, 0.82 + 0.18 * k);
  const phase = fx.rand.next();

  // Key beat: circuit wakes on the dome (0..pulseAt), then the shimmer slides off the lens and launches the pulse cone.
  const pulseAt = Math.max(0.12, 0.24 / Math.pow(shimmerSpeed, 0.45));
  const domeHalf = (0.54 + 0.22 * wakeGlow) * sizeK;

  // ---- 1. Translucent infrared emitter glass dome waking with a sweeping shimmer (`emitterLens`)
  const domeDur = Math.min(DURATION - 0.16, 0.86);
  const domeSize = (u: number): number => {
    const pop = calm ? ease.outCubic(clamp01(u / 0.16)) : ease.outBack(clamp01(u / 0.14));
    const close = 1 - ease.in(clamp01((u - 0.74) / 0.26));
    const s = domeHalf * (0.55 + 0.45 * pop) * close;
    return flat && s < 0.1 ? 0 : s;
  };
  const domeAlpha = flat ? 1 : keys([0, 0.95], [0.72, 0.92], [1, 0]);
  fx.mesh({
    name: 'emitterLens', at: 0, dur: domeDur, pos: [0, 0, 0], tilt: Math.PI / 2, variation: 0,
    geometry: LED_DOME_GEOMETRY, size: (u) => domeSize(u) * 1.03,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.56], [0.72, 0.52], [1, 0]),
    rim: 0.9, emissive: 0.48 + 0.18 * clamp01(wakeGlow * 0.6),
    fallback: 'none',
  });
  fx.shape(irEmitterDome, {
    name: 'emitterLens', at: 0, dur: domeDur, facing: [0, 0, 1], pos: [0, 0, 0], size: domeSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.75, alpha: domeAlpha,
    p: {
      sweep: (u) => {
        // Shimmer lingers inside the glass, then slides forward off the dome tip as the pulse leaves.
        const cycle = (u * shimmerSpeed * 1.45) % 1.0;
        return lerp(-0.55, 0.72, ease.inOut(cycle));
      },
      tint: lensTint,
      wake: (u) => wakeGlow * (0.68 + 0.48 * Math.sin(clamp01(u / 0.45) * Math.PI)),
    },
  });

  // ---- 2. Optical wake pop ring sliding off the tip of the emitter lens (`wakeRing`)
  const ringPos: Vec2 = [domeHalf * 0.44, 0];
  const ringH = (0.56 + 0.28 * wakeGlow) * sizeK;
  fx.mesh({
    name: 'wakeRing', at: pulseAt - 0.03, dur: flat ? 0.26 : 0.28,
    pos: [ringPos[0], 0, 0], tilt: Math.PI / 2 - 0.28, variation: 0,
    geometry: 'ring3', size: (u) => ringH * lerp(0.24, 0.88, ease.outCubic(u)),
    color: 'accent', color2: 'core', color3: 'primary',
    alpha: flat ? 1 : (calm ? keys([0, 0], [0.22, 0.7], [1, 0]) : fall(0.2, ease.out)),
    erode: flat ? keys([0, 0], [0.7, 0], [1, 1]) : 0,
    rim: 0.9, emissive: flat ? 0.2 : 0.85,
    fallback: flat
      ? {
          shape: solidRing,
          spec: {
            at: pulseAt - 0.03, dur: 0.26, pos: ringPos,
            size: [ringH * 0.48, ringH], color: 'accent', color2: 'core', glow: 0,
            p: { radius: ramp(0.2, 0.9, ease.outCubic), width: ramp(0.18, 0) },
          },
        }
      : {
          shape: ring,
          spec: {
            at: pulseAt - 0.03, dur: 0.28, pos: ringPos,
            size: [ringH * 0.5, ringH * 1.05], color: 'accent', color2: 'core', glow: 0.9,
            alpha: calm ? keys([0, 0], [0.22, 0.6], [1, 0]) : fall(0.2, ease.out),
            p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.16, 0.03, ease.out) },
          },
        },
  });

  // ---- 3. Spreading cone of coded infrared pulse wavefronts (`pulseWave`)
  const coneDur = Math.max(0.45, DURATION - 0.1 - pulseAt);
  const apexX = domeHalf * 0.34;
  const coneHalfX = beamLen * 0.68;
  const coneHalfY = Math.max(0.95, beamLen * Math.sin(spread) * 1.05 + 0.32);
  const coneMarch = (u: number): number => ease.out(clamp01(u * (0.82 + 0.34 * shimmerSpeed))) * 1.48;
  const coneArcW = (u: number): number => {
    const rise = clamp01(u / 0.1);
    const drop = 1 - ease.in(clamp01((u - 0.68) / 0.32));
    const w = rise * drop * (0.88 + 0.15 * wakeGlow);
    return flat && w < 0.18 ? 0 : w;
  };
  fx.shape(irPulseCone, {
    name: 'pulseWave', at: pulseAt, dur: coneDur, facing: [0, 0, 1],
    pos: [apexX + coneHalfX * 0.74, 0, 0],
    size: [coneHalfX, coneHalfY],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.85,
    alpha: flat ? 1 : keys([0, 0.95], [0.7, 0.9], [1, 0]),
    p: {
      spread,
      pulses,
      march: coneMarch,
      tint: lensTint,
      arcWidth: coneArcW,
    },
  });
  // Horizontal XZ wavefront arcs cross the vertical fan so the pulse cone reads as a 3D shell from the side.
  const crossArcs = Math.min(3, pulses);
  const arcStepR = 1.16 / Math.max(2, pulses);
  const maxArcR = Math.min(beamLen * 0.9, coneHalfX * 1.4);
  for (let i = 0; i < crossArcs; i += 1) {
    const isLead = i === 0;
    const duty = isLead ? 0.08 : (i % 2 === 0 ? 0.062 : 0.048);
    const arcWorldR = (u: number): number => {
      const m = coneMarch(u);
      const headR = 0.14 + 1.26 * Math.min(1, m);
      return (headR - (i + 0.5) * arcStepR) * coneHalfX;
    };
    const arcVisible = (u: number): number => {
      const m = coneMarch(u);
      const headR = 0.14 + 1.26 * Math.min(1, m);
      const tailR = 0.08 + 1.32 * clamp01((m - 0.62) / 0.78);
      const rNorm = headR - (i + 0.5) * arcStepR;
      if (rNorm < Math.max(0.1, tailR) || rNorm > Math.min(1.4, headR)) return 0;
      return coneArcW(u);
    };
    fx.ribbon({
      name: 'pulseWave', at: pulseAt, dur: coneDur, segments: 21,
      path: (s, u): Vec3 => {
        const ang = lerp(-spread, spread, s);
        const rW = Math.min(maxArcR, Math.max(0.1 * coneHalfX, arcWorldR(u)));
        // Slight roll keeps the 2D projection from folding back onto itself at ang = 0.
        return [apexX + rW * Math.cos(ang), rW * Math.sin(ang) * 0.18, rW * Math.sin(ang) * 0.984];
      },
      head: 1, tail: 0,
      width: (u) => {
        const w = duty * (0.85 + 0.15 * wakeGlow) * arcVisible(u);
        return flat && w < 0.035 ? 0 : w;
      },
      taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI),
      color: isLead ? ['core', 'accent', 'primary'] : (i % 2 === 1 ? ['primary', 'secondary'] : ['accent', 'primary']),
      alpha: flat ? 1 : keys([0, 0.9], [0.7, 0.85], [1, 0]),
      glow: 0.85,
    });
  }

  // ---- 4. Crisp optical guide rays along the cone edges (vertical and horizontal) and carrier centreline (`beamRays`)
  const rayDur = Math.max(0.32, coneDur * 0.74);
  const rayLen = Math.min(beamLen * 0.92, coneHalfX * 1.42);
  const rayDefs: readonly { ang: number; horiz: boolean; center: boolean }[] = [
    { ang: -spread, horiz: false, center: false },
    { ang: 0, horiz: false, center: true },
    { ang: spread, horiz: false, center: false },
    { ang: -spread, horiz: true, center: false },
    { ang: spread, horiz: true, center: false },
  ];
  for (const ray of rayDefs) {
    const endX = apexX + rayLen * Math.cos(ray.ang);
    const endOff = rayLen * Math.sin(ray.ang);
    fx.ribbon({
      name: 'beamRays', at: pulseAt + (ray.center ? 0 : 0.02), dur: rayDur, segments: 16,
      path: (s, u): Vec3 => {
        // Outer guide edges stay laser-straight; centre carrier axis carries a subtle spatial shimmer.
        const env = ray.center && !calm ? Math.sin(s * Math.PI) : 0;
        const jY = env * 0.032 * Math.sin(s * 16 - u * 28 * shimmerSpeed + phase * TAU);
        const jZ = env * 0.028 * Math.cos(s * 16 - u * 28 * shimmerSpeed + phase * TAU);
        const off = lerp(0, endOff, s);
        return [lerp(apexX, endX, s), (ray.horiz ? 0 : off) + jY, (ray.horiz ? off : 0) + jZ];
      },
      head: (u) => ease.outCubic(clamp01(u / (0.42 / Math.sqrt(shimmerSpeed)))),
      tail: (u) => ease.in(clamp01((u - 0.34) / 0.66)),
      width: (u) => {
        const baseW = ray.center ? (flat ? 0.11 : 0.09) : ray.horiz ? (flat ? 0.048 : 0.036) : (flat ? 0.075 : 0.056);
        const w = baseW * (0.78 + 0.22 * wakeGlow) * (1 - ease.in(clamp01((u - 0.64) / 0.36)));
        return flat && w < 0.03 ? 0 : w;
      },
      taper: (s) => (ray.center ? 0.4 + 0.6 * Math.sin(s * Math.PI) : 0.35 + 0.65 * (1 - s * 0.4)),
      color: ray.center ? ['core', 'accent', 'primary'] : ray.horiz ? ['primary', 'secondary'] : ['core', 'primary', 'secondary'],
      alpha: flat ? (ray.horiz ? 0.85 : 1) : ray.horiz ? keys([0, 0.72], [0.7, 0.55], [1, 0]) : keys([0, 0.95], [0.7, 0.85], [1, 0]),
      glow: ray.horiz ? 0.45 : 0.9,
    });
  }

  // ---- 5. Drifting room dust lit up inside the infrared pulse cone (`coneDust`, real buoyancy gravity)
  if (coneDust >= 1) {
    const sinSpread = Math.sin(spread);
    fx.sprites({
      name: 'coneDust', sprite: 'mote', at: pulseAt + 0.02, count: coneDust * n, emit: 0.22,
      life: [0.3, 0.56],
      from: { shape: 'line', from: [apexX + 0.1, 0], to: [apexX + beamLen * 0.78, 0] },
      dir: 0, spread: spread * 1.8,
      speed: calm ? [0.4, 0.95] : [0.85 * shimmerSpeed, 2.0 * shimmerSpeed],
      drag: 2.4, gravity: -1.4,
      depthOffset: (p) => (p.r[3] - 0.5) * 2 * Math.max(0.16, (p.x - apexX) * sinSpread),
      size: [0.055 * (0.75 + 0.25 * wakeGlow), 0.1 * (0.75 + 0.25 * wakeGlow)],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.74, 0.6], [1, 0]) : bump(0.28),
      alphaOver: pix ? undefined : fade(0.12, 0.48),
      wobble: { amp: 0.06, freq: 2.2 },
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });
  }

  // ---- 6. Sharp optical caustic sparks flicking off the glass lens rim (`lensSparks`, real downward gravity)
  if (causticSparks >= 1) {
    fx.sprites({
      name: 'lensSparks', sprite: 'spark', at: pulseAt - 0.01, count: causticSparks * n, emit: 0.07,
      life: [0.22, 0.48],
      from: { shape: 'arc', r: domeHalf * 0.55, a0: -1.1, a1: 1.1 },
      dir: 0, spread: spread * 1.65,
      speed: calm ? [1.6, 3.2] : [3.2, 6.6],
      drag: 3.0, gravity: 4.8,
      depthOffset: (p) => (p.r[3] - 0.5) * (domeHalf * 0.9 + p.u * beamLen * 0.35),
      size: [0.05, 0.088], aspect: [2.4, 4.4],
      sizeOver: pix ? keys([0, 0.55], [0.2, 1], [0.76, 0.65], [1, 0]) : fall(0.32),
      alphaOver: pix ? undefined : fall(0.42),
      color: ['core', 'primary', 'secondary'], glow: 0.95,
    });
  }

  // ---- 7. Light, signal, subtle tactile click, and circuit-wake audio cues
  fx.light({
    name: 'light', dur: 0.58, pos: [0.3, 0], color: 'primary',
    intensity: keys([0, 0.5], [clamp01(pulseAt / 0.58), 1.6 * wakeGlow], [1, 0]),
    radius: 2.6 + beamLen * 0.6,
  });
  fx.signal('pulse', pulseAt);
  fx.feel(calm ? { at: pulseAt, hitstop: 15 } : { at: pulseAt, shake: 0.09, zoom: 0.02 });
  fx.sound('zap', { at: 0.01, volume: 0.45, pitch: 1.55 });
  fx.sound('shoot', { at: pulseAt, volume: 0.72, pitch: 1.45 });
  fx.sound('sparkle', { at: pulseAt + 0.14, volume: 0.52, pitch: 1.3 });
}

export default defineEffect({
  id: 'beam.infrared-beam-burst',
  title: 'Infrared Remote Beam Burst',
  category: 'beam',
  kind: 'lightcast',
  objects: ['emitterLens'],
  source: 'infrared-beam-burst/infrared-lens-violet-wake',
  use: 'A handheld remote or optical emitter wakes with a violet glass shimmer and fires a spreading cone of coded infrared pulses along +x; place at the emitter lens.',
  find: {
    en: ['infrared beam', 'remote pulse', 'ir emitter', 'lens shimmer', 'pulse cone', 'optical signal', 'sensor burst', 'remote control'],
    zh: ['红外光束', '遥控器脉冲', '红外发射', '透镜微光', '脉冲光锥', '光学信号'],
  },
  events: ['ui.confirm', 'attack.shoot', 'projectile.fire'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  center: [1.25, 0],
  // At beamLength 4.0, coneSpread 0.95 and wakeGlow 1.85 the spreading pulse cone and rays reach ~3.9 units from center.
  extentMax: 4.3,
  elemental: true,
  params: {
    wakeGlow: {
      default: 1, min: 0.45, max: 1.85,
      about: 'Brightness and size of the waking emitter glass dome, its caustic halo and tip wake ring.',
    },
    lensTint: {
      default: 0.5, min: 0, max: 1,
      about: 'Shifts the refracted tint balance across the glass dome and coded pulse arcs between main (0) and secondary/accent (1) tones.',
    },
    shimmerSpeed: {
      default: 1, min: 0.5, max: 2,
      about: 'Speed of the wake shimmer sliding across the glass dome and the coded wavefronts marching down the cone.',
    },
    beamLength: {
      default: 2.6, min: 1.4, max: 4,
      about: 'Reach of the spreading infrared pulse cone and carrier guide rays along +x, in units.',
    },
    coneSpread: {
      default: 0.55, min: 0.25, max: 0.95,
      about: 'Half-angle width of the pulse cone in radians: 0.25 is a tight pen beam, 0.95 a wide remote fan.',
    },
    pulseCount: {
      default: 4, min: 2, max: 6,
      about: 'Number of coded infrared wavefront arcs marching through the cone in each burst; rounded to a whole number.',
    },
    coneDust: {
      default: 16, min: 0, max: 36,
      about: 'Number of drifting air dust specks illuminated inside the infrared cone; 0 for none.',
    },
    causticSparks: {
      default: 10, min: 0, max: 26,
      about: 'Number of sharp optical caustic sparks flicking off the glass dome rim; 0 for none.',
    },
  },
  variants: {
    mirrorSignal: {
      about: 'A silver glint on the mirror face sends a tight fan of golden signal rays outward.',
      colors: ['#ffd376', '#819db7', '#f6fcff', '#fffef5'],
      speed: 1.75,
      glow: 1.55,
      params: { wakeGlow: 1.55, lensTint: 0.95, shimmerSpeed: 2, beamLength: 2.65, coneSpread: 0.26, coneDust: 0, causticSparks: 5 },
      parts: { pulseWave: { off: true }, emitterLens: { size: 0.72 }, wakeRing: { size: 0.58 }, beamRays: { size: 1.8 } },
    },
    cameraIr: {
      about: 'Camera-seen infrared violet: glowing lavender-indigo dome, five wide coded pink-white wavefronts and lit room dust.',
      colors: ['#c06bff', '#4a1fb8', '#ff80e5', '#fff0ff'],
      glow: 1.35,
      params: { wakeGlow: 1.3, coneSpread: 0.72, pulseCount: 5, coneDust: 24 },
    },
    laserPointer: {
      about: 'Focused crimson telemetry beam: tight narrow red-gold cone shooting far with six rapid coded pulses.',
      colors: ['#ff2e4c', '#8f0a24', '#ffd166', '#fff2f4'],
      params: { coneSpread: 0.28, beamLength: 3.5, shimmerSpeed: 1.65, pulseCount: 6, coneDust: 8 },
    },
    scannerSweep: {
      about: 'Wide slow emerald-cyan sensor ping: broad glowing dome and slow shimmering wavefronts with no caustic sparks.',
      colors: ['#26f0c4', '#0b7870', '#b8ff5c', '#f0fffc'],
      speed: 0.75,
      params: { shimmerSpeed: 0.65, coneSpread: 0.88, wakeGlow: 1.45, lensTint: 0.85, causticSparks: 0 },
      parts: { lensSparks: { off: true } },
    },
    quickClick: {
      about: 'Snappy amber remote button tap: compact short burst of three crisp pulses with no lingering air dust.',
      colors: ['#ff9f43', '#b84214', '#ffe680', '#fffaf0'],
      speed: 1.35,
      params: { beamLength: 1.8, pulseCount: 3, wakeGlow: 0.75, coneDust: 0, causticSparks: 6 },
      parts: { coneDust: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
