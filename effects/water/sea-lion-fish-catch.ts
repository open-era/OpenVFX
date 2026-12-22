import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { seaLionCatch, seaLionHead, seaLionFlipper, leapingFish } from '../../shapes/sea-lion-catch.ts';
import { splashCrown, splashPlops, splashRipple } from '../../shapes/splash.ts';
import { burst } from '../../shapes/basic.ts';

type Params = 'lunge' | 'leap' | 'gap' | 'spray' | 'drops' | 'surge' | 'crown' | 'ripple' | 'foam';

const DUR = 2.0;
const T_SNAP = 0.62;
const T_DIVE = 1.0;

function build(fx: Fx<Params>) {
  const { lunge, leap, gap, spray, drops, surge, crown, ripple, foam } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const m = lunge * k;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.range(0, TAU);
  const tilt = fx.rand.range(-0.06, 0.06);
  const drift = fx.rand.range(-0.07, 0.07);
  const surgeK = surge * (calm ? 0.78 : 1);

  // ---- Layout in effect units (right, up, toward viewer); the water surface is y = 0.
  const breachX = -0.18 * m + drift * m;

  const bodyHalf: [number, number] = [0.78 * m, 1.0 * m];
  const bodyX = breachX - 0.02 * m;
  const bodyZ = -0.10 * m;
  const bodyY0 = 1.0 * m;

  const headHalf: [number, number] = [0.56 * m, 0.52 * m];
  const headX0 = breachX + 0.52 * m;
  const headZ = 0.16 * m;
  const headY0 = 1.56 * m;

  const flipHalf: [number, number] = [0.52 * m, 0.62 * m];
  const flipX = breachX - 0.74 * m;
  const flipZ = 0.34 * m;
  const flipY0 = 0.68 * m;

  const fishHalf: [number, number] = [0.62 * m, 0.40 * m];

  // ---- Motion curves over effect seconds t (0..DUR). Each body part slides out of the waterline and back under.
  const track = (t: number, y0: number, halfH: number, r0: number, rSpan: number, d0: number, dSpan: number): number => {
    const hidden = -(halfH + 0.06 * m);
    const r = ease.outCubic(clamp01((t - r0) / rSpan));
    const d = ease.inCubic(clamp01((t - d0) / dSpan));
    return hidden + (y0 - hidden) * (r - d);
  };
  const live = (t: number, r0 = 0.12, d0 = T_DIVE, dSpan = 0.36): number =>
    ease.outCubic(clamp01((t - r0) / 0.2)) * (1 - ease.inCubic(clamp01((t - d0) / dSpan)));
  const bobAt = (t: number, amp: number): number =>
    amp * m * Math.sin(TAU * 1.12 * t + phase) * ease.outCubic(clamp01((t - 0.12) / 0.22)) * (1 - ease.inCubic(clamp01((t - T_DIVE) / 0.36)));
  const bell = (t: number, at: number, w: number): number => {
    const x = (t - at) / w;
    return Math.exp(-x * x);
  };

  const bodyYAt = (t: number): number => track(t, bodyY0, bodyHalf[1], 0.0, 0.27, T_DIVE + 0.02, 0.42) + bobAt(t, 0.035);
  const bodyXAt = (t: number): number => bodyX + 0.11 * m * bell(t, T_SNAP, 0.10);
  const bodyRotAt = (t: number): number => tilt * 0.7 + 0.05 * bell(t, T_SNAP - 0.06, 0.15) - 0.03 * ease.inCubic(clamp01((t - T_DIVE) / 0.4));
  const bodyBendAt = (t: number): number =>
    live(t) * (0.42 * Math.sin(TAU * 1.15 * t + phase) + 0.55 * bell(t, T_SNAP, 0.11));

  const headYAt = (t: number): number => track(t, headY0, headHalf[1], 0.03, 0.27, T_DIVE, 0.40) + bobAt(t, 0.05);
  const headXAt = (t: number): number =>
    headX0 + 0.13 * m * bell(t, T_SNAP, 0.10) + 0.05 * m * Math.sin(TAU * 0.92 * t + phase) * live(t);
  const headRotAt = (t: number): number =>
    tilt + (0.06 + 0.07 * Math.sin(TAU * 0.9 * t + phase)) * live(t) + 0.11 * bell(t, T_SNAP - 0.05, 0.14) - 0.05 * ease.inCubic(clamp01((t - T_DIVE) / 0.36));
  const openAt = (t: number): number => {
    const up = ease.outCubic(clamp01((t - 0.08) / 0.22));
    const shut = ease.outCubic(clamp01((t - (T_SNAP - 0.045)) / 0.09));
    return 1.06 * up * (1 - shut);
  };

  const flipYAt = (t: number): number => track(t, flipY0, flipHalf[1], 0.10, 0.27, T_DIVE + 0.06, 0.36) + bobAt(t, 0.04);
  const flipRotAt = (t: number): number => tilt * 0.5 + 0.07 * Math.sin(TAU * 1.1 * t + phase) * live(t, 0.12, T_DIVE + 0.06, 0.36);
  const flipFlapAt = (t: number): number =>
    live(t, 0.12, T_DIVE + 0.06, 0.36) * (-0.05 + 0.16 * Math.sin(TAU * 1.55 * t + phase) + 0.22 * bell(t, T_SNAP + 0.03, 0.16));

  // The fish arcs from the water on the right into the open jaws, then rides the mouth down.
  const mouthXAt = (t: number): number => headXAt(t) + 0.60 * headHalf[0];
  const mouthYAt = (t: number): number => headYAt(t) + 0.10 * headHalf[1];
  const mouthZ = headZ + 0.02 * m;

  const fishT0 = 0.03;
  const E: [number, number, number] = [mouthXAt(T_SNAP) + 0.02 * m, mouthYAt(T_SNAP) + 0.09 * m, mouthZ - 0.04 * m];
  const S: [number, number, number] = [E[0] + gap * 0.74 * m + drift * 0.3 * m, -0.52 * m, 0.56 * m];
  const bow = leap * m;
  const flightPoint = (tau: number): [number, number, number] => [
    S[0] + (E[0] - S[0]) * tau,
    S[1] + (E[1] - S[1]) * tau + 4 * bow * tau * (1 - tau),
    S[2] + (E[2] - S[2]) * tau - 0.16 * m * Math.sin(Math.PI * tau),
  ];
  const rotEnd = Math.atan2(-((E[1] - S[1]) - 4 * bow), -(E[0] - S[0]));

  const fishPosAt = (t: number): [number, number, number] => {
    if (t <= fishT0) return [S[0], S[1], S[2]];
    if (t < T_SNAP) return flightPoint((t - fishT0) / (T_SNAP - fishT0));
    const shake = Math.exp(-(t - T_SNAP) * 6);
    const wob = 0.03 * m * Math.sin(TAU * 6 * (t - T_SNAP)) * shake;
    return [
      mouthXAt(t) - 0.06 * m + wob,
      mouthYAt(t) + 0.06 * m + 0.02 * m * Math.cos(TAU * 5 * (t - T_SNAP)) * shake,
      mouthZ - 0.04 * m,
    ];
  };
  const fishRotAt = (t: number): number => {
    if (t < T_SNAP) {
      const tau = Math.max(0, Math.min(1, (t - fishT0) / (T_SNAP - fishT0)));
      const dx = E[0] - S[0];
      const dy = (E[1] - S[1]) + 4 * bow * (1 - 2 * tau);
      return Math.atan2(-dy, -dx);
    }
    const settle = Math.exp(-(t - T_SNAP) / 0.07);
    const wig = Math.exp(-(t - T_SNAP) * 4.5) * Math.sin(TAU * 6.5 * (t - T_SNAP));
    return rotEnd * settle + 0.22 * wig;
  };
  const fishBendAt = (t: number): number => {
    if (t < T_SNAP) return 0.42 * Math.sin(TAU * 4.2 * t + phase);
    return 0.34 * Math.sin(TAU * 6.5 * t + 1.2) * Math.exp(-(t - T_SNAP) * 3.2);
  };

  // ---- 1. The sea lion, built as upright profiles standing at different depths in the scene.
  fx.shape(seaLionCatch, {
    name: 'seaLion', dur: DUR, facing: 'upright',
    pos: (u: number): [number, number, number] => [bodyXAt(u * DUR), bodyYAt(u * DUR), bodyZ],
    rot: (u: number) => bodyRotAt(u * DUR),
    size: [bodyHalf[0], bodyHalf[1]],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: {
      clip: (u: number) => -bodyYAt(u * DUR) / bodyHalf[1],
      bend: (u: number) => bodyBendAt(u * DUR),
    },
  });
  fx.shape(seaLionHead, {
    name: 'seaLion', dur: DUR, facing: 'upright',
    pos: (u: number): [number, number, number] => [headXAt(u * DUR), headYAt(u * DUR), headZ],
    rot: (u: number) => headRotAt(u * DUR),
    size: [headHalf[0], headHalf[1]],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: {
      clip: (u: number) => -headYAt(u * DUR) / headHalf[1],
      open: (u: number) => openAt(u * DUR),
    },
  });
  fx.shape(seaLionFlipper, {
    name: 'seaLion', dur: DUR, facing: 'upright',
    pos: (u: number): [number, number, number] => [flipX, flipYAt(u * DUR), flipZ],
    rot: (u: number) => flipRotAt(u * DUR),
    size: [flipHalf[0], flipHalf[1]],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.05,
    p: {
      clip: (u: number) => -flipYAt(u * DUR) / flipHalf[1],
      flap: (u: number) => flipFlapAt(u * DUR),
    },
  });

  // ---- 2. The leaping fish, in front of the head so the jaws close around it.
  fx.shape(leapingFish, {
    name: 'fish', dur: DUR,
    pos: (u: number): [number, number, number] => fishPosAt(u * DUR),
    rot: (u: number) => fishRotAt(u * DUR),
    size: [fishHalf[0], fishHalf[1]],
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.1,
    p: {
      clip: (u: number) => -fishPosAt(u * DUR)[1] / fishHalf[1],
      bend: (u: number) => fishBendAt(u * DUR),
    },
  });
  // A thin 3D water streak follows the fish's arc through the spray.
  fx.ribbon({
    name: 'spray', at: fishT0, dur: T_SNAP - fishT0, segments: 26,
    path: (s: number) => flightPoint(s),
    head: (u: number) => Math.max(0.14, u), tail: (u: number) => Math.max(0.14, u - 0.44),
    width: (u: number) => 0.105 * m * keys([0, 0], [0.14, 0], [0.24, 1], [0.72, 0.8], [1, 0])(u),
    taper: (s: number) => Math.pow(s, 0.55),
    color: ['accent', 'primary', 'core'], glow: 0.55,
  });

  // ---- 3. A ring of water spikes flaring out of the surface as the sea lion breaches.
  const crownCount = Math.max(4, Math.round(crown * (calm ? 0.72 : 1)));
  fx.mesh({
    name: 'crown', geometry: 'spikes', at: 0.02, dur: 0.7, loop: false,
    count: crownCount, pos: [breachX, 0.0, 0.0],
    radius: (u: number) => (0.28 + 0.40 * ease.outCubic(Math.min(1, u * 2.2))) * m,
    size: (u: number) => 0.80 * m * surgeK * (0.28 + 0.72 * ease.outCubic(Math.min(1, u * 6)))
      * (1 - 0.88 * ease.inCubic(clamp01((u - 0.42) / 0.58))),
    speed: 1.0 * m * surgeK, lift: 2.5 * m * surgeK, gravity: 9, drag: 0.62,
    tilt: (u: number) => 0.42 + 0.22 * u, spin: 0,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.62, emissive: 0.3,
    fallback: {
      shape: splashCrown,
      spec: {
        at: 0.0, dur: 0.48, pos: [breachX, 0.58 * m * surgeK],
        size: [0.82 * m * surgeK, 0.68 * m * surgeK], rot: tilt,
        color: 'accent', color2: 'core', color3: 'primary', glow: 0.55,
        p: {
          height: keys([0, 0.16], [0.28, 0.9], [0.6, 0.8], [1, 0]),
          spread: keys([0, 0.55], [0.34, 0.92], [1, 0.72]),
          spikes: Math.min(11, Math.max(4, Math.round(crownCount))),
          tear: keys([0, 0], [0.3, 0.2], [0.7, 0.7], [1, 1]),
          bloom: soft ? 1 : 0,
        },
      },
    },
  });

  // ---- 4. 3D spray: a fountain cone on the breach and on the dive, and a radial burst off the bite.
  const dropK = drops * m;
  const sprayCount = (share: number): number => Math.max(8, Math.round(spray * share * fx.intensity * (calm ? 0.55 : 1)));
  const dropSize = (s: number): [number, number] => [0.05 * dropK * s, 0.115 * dropK * s];
  const fallSize = keys([0, 0.3], [0.15, 1], [0.74, 0.7], [1, 0]);
  const fallAlpha = keys([0, 0], [0.06, 1], [0.78, 0.88], [1, 0]);

  fx.field({
    name: 'spray', sprite: 'drop', at: 0.0, emit: 0.14,
    count: sprayCount(0.58), life: [0.42, 0.78],
    from: { shape: 'box', at: [breachX, 0.10 * m], w: 1.02 * m, h: 0.15 * m },
    from3d: { shape: 'cone', r: 0.10 * m, h: 0.28 * m, at: [breachX, 0.04 * m, 0] },
    dir: Math.PI / 2, spread: 0.50,
    speed: [2.6 * m * surgeK, 6.6 * m * surgeK],
    gravity: 8.5, drag: 0.55, dragZ: 0.7,
    size: dropSize(1), sizeOver: fallSize, alphaOver: fallAlpha,
    rot: 'velocity', aspect: [1.2, 2.3],
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.55,
  });
  fx.field({
    name: 'spray', sprite: 'drop', at: T_SNAP - 0.03, emit: 0.08,
    count: sprayCount(0.16), life: [0.22, 0.46],
    from: { shape: 'disc', r: 0.16 * m, at: [E[0], E[1]] },
    from3d: { shape: 'sphere', r: 0.17 * m, at: [E[0], E[1], E[2]] },
    speed: [1.2 * m, 3.0 * m], gravity: 9, drag: 0.9, dragZ: 0.9,
    size: dropSize(0.86), sizeOver: fallSize, alphaOver: fallAlpha,
    rot: 'velocity', aspect: [1.15, 2.1],
    color: ['core', 'accent', 'primary'], glow: 0.55,
  });
  fx.field({
    name: 'spray', sprite: 'drop', at: T_DIVE, emit: 0.12,
    count: sprayCount(0.42), life: [0.38, 0.74],
    from: { shape: 'box', at: [breachX, 0.10 * m], w: 1.0 * m, h: 0.13 * m },
    from3d: { shape: 'cone', r: 0.095 * m, h: 0.26 * m, at: [breachX, 0.04 * m, 0] },
    dir: Math.PI / 2, spread: 0.54,
    speed: [2.3 * m * surgeK, 5.8 * m * surgeK],
    gravity: 8.5, drag: 0.58, dragZ: 0.7,
    size: dropSize(0.96), sizeOver: fallSize, alphaOver: fallAlpha,
    rot: 'velocity', aspect: [1.2, 2.2],
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.55,
  });

  // ---- 5. Surface rings on the water plane (ground space).
  const rippleR = 1.72 * ripple * m;
  const rippleQuad = rippleR * 1.16;
  const rippleW = (soft ? 0.038 : 0.048) * (0.88 + 0.12 * fx.look.chunk);
  fx.shape(splashRipple, {
    name: 'ripples', space: 'ground', at: 0.01, dur: 1.26, pos: [breachX, 0],
    size: rippleQuad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.7,
    p: {
      radius: ramp(0.18, 0.84, ease.outCubic),
      width: keys([0, rippleW * 1.15], [0.16, rippleW], [0.74, rippleW * 0.48], [0.9, 0.013], [1, 0]),
      wobble: calm ? 0.004 : 0.01,
      bloom: soft ? 1 : 0,
    },
  });
  fx.shape(splashRipple, {
    name: 'ripples', space: 'ground', at: T_DIVE, dur: 0.94, pos: [breachX, 0],
    size: rippleQuad * 0.86, color: 'accent', color2: 'core', color3: 'primary', glow: 0.65,
    p: {
      radius: ramp(0.16, 0.82, ease.outCubic),
      width: keys([0, rippleW * 1.05], [0.18, rippleW * 0.88], [0.74, rippleW * 0.44], [0.9, 0.013], [1, 0]),
      wobble: calm ? 0.004 : 0.009,
      bloom: soft ? 1 : 0,
    },
  });
  fx.shape(splashPlops, {
    name: 'ripples', space: 'ground', at: 0.42, dur: 1.38, pos: [breachX, 0],
    size: rippleQuad * 1.04, color: 'accent', color2: 'core', color3: 'primary', glow: 0.72,
    p: {
      count: Math.min(8, Math.max(3, Math.round(3 + foam * 0.18))),
      ringRadius: 0.58,
      plopSize: 0.095,
      width: (soft ? 0.016 : 0.02) * (0.9 + 0.1 * fx.look.chunk),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 6. Foam puffs and flecks floating on the surface.
  const foamCount = Math.max(2, Math.round(foam * fx.intensity * (calm ? 0.6 : 1)));
  const puffCount = Math.max(1, Math.round(foamCount * 0.55));
  const fleckCount = Math.max(1, foamCount - puffCount);
  const foamSize = keys([0, 0.22], [0.14, 1], [0.74, 0.86], [1, 0]);
  const foamAlpha = soft ? fade(0.08, 0.28) : fade(0.05, 0.06);
  fx.sprites({
    name: 'foam', space: 'ground', sprite: 'puff', at: 0.05, emit: 0.18, count: puffCount,
    life: [0.8, 1.4], from: { shape: 'ring', r: 0.34 * m, at: [breachX, 0] },
    speed: [0.35 * m, 0.95 * m], drag: 3.4,
    size: [0.08 * m * drops, 0.155 * m * drops], sizeOver: foamSize, alphaOver: foamAlpha,
    color: ['core', 'primary', 'accent'], glow: 0.45,
  });
  fx.sprites({
    name: 'foam', space: 'ground', sprite: 'mote', at: 0.13, emit: 0.22, count: fleckCount,
    life: [0.74, 1.25], from: { shape: 'disc', r: 0.62 * m, at: [breachX, 0] },
    speed: [0.18 * m, 0.55 * m], drag: 3.1,
    size: [0.045 * m * drops, 0.085 * m * drops], sizeOver: foamSize, alphaOver: foamAlpha,
    color: ['core', 'accent', 'primary'], glow: 0.7,
  });

  // ---- 7. Snap glint at the bite.
  fx.shape(burst, {
    name: 'glint', at: T_SNAP - 0.02, dur: 0.22,
    pos: [E[0], E[1], E[2] + 0.2 * m],
    size: ramp(0.09 * m, 0.34 * m, ease.out),
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: fall(0.18, ease.outCubic), glow: 0.85,
    p: {
      radius: ramp(0.25, 0.92, ease.out),
      spikes: 8,
      sharp: 1.5,
      inner: 0.1,
      jitter: 0.4,
    },
  });

  // ---- Feel and sound.
  fx.feel({ at: 0.02, shake: 0.2, zoom: 0.015 });
  fx.feel({ at: T_SNAP - 0.02, shake: 0.13 });
  fx.feel({ at: T_DIVE, shake: 0.18, zoom: 0.01 });
  fx.sound('water', { at: 0.0, volume: 0.7, pitch: 0.84 });
  fx.sound('splash', { at: 0.02, volume: 0.52, pitch: 0.92 });
  fx.sound('pop', { at: T_SNAP - 0.02, volume: 0.6, pitch: 0.78 });
  fx.sound('water', { at: T_DIVE, volume: 0.56, pitch: 0.76 });
  fx.sound('splash', { at: T_DIVE + 0.02, volume: 0.38, pitch: 0.84 });
}

export default defineEffect({
  id: 'water.sea-lion-fish-catch',
  title: 'Sea lion catching fish',
  category: 'water',
  use: 'Play on the sea surface when a sea lion bursts out of a splash, snaps a leaping fish out of the air and dives back under.',
  find: {
    en: ['sea lion catching fish', 'sea lion splash', 'sea lion grabs fish', 'fish leap into jaws', 'seal catches a jumping fish', 'sea lion breach splash'],
    zh: ['海狮抓鱼', '海狮跃出水面捕鱼', '海狮溅起水花接住跳鱼', '鱼跃入海狮嘴里', '海狮扑鱼水花'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DUR,
  extent: 2.2,
  extentMax: 3.6,
  center: [0, 0.64],
  kind: 'spray',
  objects: ['seaLion', 'fish'],
  elemental: true,
  params: {
    lunge: { default: 1, min: 0.82, max: 1.28, about: 'Overall size of the sea lion, fish and their meeting point.' },
    leap: { default: 1.35, min: 0.65, max: 2, about: 'Extra bow in the fish\'s leap above the straight line to the jaws; higher arcs soar and drop in.' },
    gap: { default: 1, min: 0.72, max: 1.35, about: 'Horizontal distance from the jaws to where the fish leaves the water.' },
    spray: { default: 180, min: 60, max: 260, about: 'Droplets flung up at the breach, the bite and the dive.' },
    drops: { default: 1, min: 0.7, max: 1.35, about: 'Size of the splash droplets and foam against the sea lion.' },
    surge: { default: 1, min: 0.7, max: 1.3, about: 'Upward speed and reach of the splash spray and crown spikes.' },
    crown: { default: 9, min: 6, max: 16, about: 'Water spikes that flare up around the breach.' },
    ripple: { default: 1, min: 0.65, max: 1.25, about: 'Reach of the surface ripple rings on the water.' },
    foam: { default: 14, min: 4, max: 28, about: 'Foam puffs and flecks left floating on the surface.' },
  },
  variants: {
    pup: {
      about: 'A young small sea lion snatches a small fish in a tidy, low splash.',
      colors: ['#6fd0c8', '#1b5a6e', '#e4fff6'],
      params: { lunge: 0.84, leap: 0.72, gap: 0.82, spray: 72, crown: 7, ripple: 0.8, foam: 8 },
    },
    frenzy: {
      about: 'A huge, frantic catch with a tall crown, wide ripples and a hail of spray.',
      colors: ['#ff9b3d', '#a52a18', '#fff0b8'],
      params: { lunge: 1.12, leap: 1.8, gap: 1.2, spray: 220, drops: 1.22, surge: 1.25, crown: 16, ripple: 1.22, foam: 26 },
    },
    moonlit: {
      about: 'A pale moonlit catch in silver-blue with a thinner splash and no foam.',
      colors: ['#a9c2ff', '#263582', '#eef6ff'],
      params: { leap: 1.15, spray: 86, crown: 8, ripple: 1.15 },
      parts: { foam: { off: true } },
    },
    quickSnatch: {
      about: 'A fast, compact lunge that snaps the fish up in one low arc.',
      speed: 1.2,
      params: { leap: 0.7, gap: 0.76, spray: 96, crown: 8, ripple: 0.72, foam: 6 },
    },
  },
  build,
});
