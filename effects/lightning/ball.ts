import { bump, clamp01, defineEffect, ease, fade, fall, keys, materialPaint, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { ballCore, ballShell, ballTendril } from '../../shapes/ball-lightning.ts';

type Params = 'size' | 'reach' | 'tendrils' | 'jag' | 'crackle' | 'jitter' | 'orbit' | 'burst';

// 1 s loop: exact whole number of frames in every stepped theme (15 at 15 fps toon, 12 at 12 fps pixel) and divides
// cleanly into 3 tendrils per second (every 0.33 s).
const PERIOD = 1;
const RELEASE = 0.45;
// Ball radius inside its own quad, leaving room for outer electric halo without clipping the quad edge.
const CORE_R = 0.58;
// Tendril tip radius inside its quad, leaving generous margin for outer glow and sideways kinks.
const REACH_R = 0.84;

/** Windowed 0..1 progress inside a layer cycle, returning -1 outside [start, end]. */
function windowProgress(u: number, start: number, end: number): number {
  if (u <= start || u >= end) return -1;
  return (u - start) / (end - start);
}

/** Shared builder for normal and reduced-motion (`calm`) plays so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const reach = Math.max(fx.p.reach, S * 1.45);
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;

  const coreQuad = S / CORE_R;
  const tendrilQuad = reach / REACH_R;
  const coreInTendril = Math.min(0.45, (S * 0.78) / tendrilQuad);
  const jit = calm ? 0 : fx.p.jitter;
  const jPh1 = fx.rand.angle();
  const jPh2 = fx.rand.angle();
  const ballPos = (u: number): readonly [number, number] => [
    jit * (0.65 * Math.sin(u * TAU * 5 + jPh1) + 0.35 * Math.cos(u * TAU * 9 + jPh2)),
    jit * (0.65 * Math.cos(u * TAU * 6 + jPh2) + 0.35 * Math.sin(u * TAU * 10 + jPh1)),
  ];

  const closeBall = keys([0, 1], [0.16, 1.24], [0.46, 0]);
  const closeShell = keys([0, 1], [0.14, 1.28], [0.4, 0]);
  const closeTendril = flat
    ? { size: keys([0, 1], [0.2, 1], [0.26, 0]), p: { width: keys([0, 1], [0.18, 0]) } }
    : { alpha: keys([0, 1], [0.22, 0]) };
  const closeSparks = { size: keys([0, 1], [0.28, 0]) };

  // ---- 1. Bright jittering plasma core at the origin.
  fx.shape(ballCore, {
    name: 'core',
    pos: ballPos,
    size: coreQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.92 : 0,
    alpha: 1,
    p: {
      radius: CORE_R,
      jag: calm ? fx.p.jag * 0.45 : fx.p.jag,
      pulseAmt: calm ? 0.03 : 0.08,
      solidMode: flat ? 1 : 0,
      bloom: soft ? 1 : 0,
    },
    close: { size: closeBall },
  });

  // ---- 2. Shell of tiny jagged arcs crawling continuously over the ball surface.
  if (fx.p.crackle > 0.01) {
    const shellWidth = (flat ? 0.062 * Math.sqrt(chunk) : 0.058) * (0.55 + 0.45 * fx.p.crackle);
    fx.shape(ballShell, {
      name: 'shell',
      pos: ballPos,
      size: coreQuad * 1.32,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      glow: soft ? 0.96 : 0,
      alpha: flat ? 1 : clamp01(0.8 + 0.2 * fx.p.crackle),
      p: {
        radius: CORE_R * 1.04,
        width: shellWidth,
        jag: calm ? fx.p.jag * 0.5 : fx.p.jag,
        stepRate: calm ? 0 : 12,
        solidMode: flat ? 1 : 0,
        bloom: soft ? 0.98 : 0,
      },
      close: { size: closeShell },
    });
  }

  // ---- 3. Restless longer tendrils lashing out to `reach` units away and dying (3 per second by default = every 0.33 s).
  const lashCount = calm ? 1 : Math.round(fx.p.tendrils);
  const slotLen = 0.92 / lashCount;
  const lashDur = Math.min(0.32, Math.max(0.18, slotLen * 0.86));
  const tenBaseW = (flat ? 0.072 * Math.sqrt(chunk) : 0.058) * (0.85 + 0.15 * (S / 0.45));
  const flatTenW = keys([0, 0], [0.15, 1], [0.6, 0.86], [0.88, 0]);
  const softTenA = keys([0, 0], [0.15, 1], [0.6, 0.82], [1, 0]);
  const baseAngle = fx.rand.angle();

  for (let i = 0; i < lashCount; i += 1) {
    const start = 0.03 + i * slotLen;
    const end = Math.min(0.97, start + lashDur);
    // Spread angles around the circle with golden-angle stepping plus per-play jitter so lashes never stack.
    const ang = baseAngle + i * 2.39996 + fx.rand.range(-0.35, 0.35);
    const seedOff = fx.rand.range(0.5, 4.5) + i * 1.7;
    const tilt = ((i % 3) - 1) * 0.52;

    fx.shape(ballTendril, {
      name: 'tendrils',
      pos: ballPos,
      facing: [tilt, (i % 2 === 0 ? 0.3 : -0.3), Math.sqrt(Math.max(0.15, 1 - tilt * tilt - 0.09))],
      size: tendrilQuad,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.95 : 0,
      alpha: flat
        ? 1
        : (u) => {
            const w = windowProgress(u, start, end);
            return w < 0 ? 0 : (calm ? 0.78 : 1) * softTenA(w);
          },
      p: {
        coreR: coreInTendril,
        reach: REACH_R,
        width: (u) => {
          const w = windowProgress(u, start, end);
          if (w < 0) return 0;
          return flat ? tenBaseW * flatTenW(w) : tenBaseW * (0.55 + 0.45 * Math.sin(w * Math.PI));
        },
        jag: calm ? fx.p.jag * 0.65 : fx.p.jag,
        angle: ang,
        extend: (u) => {
          const w = windowProgress(u, start, end);
          if (w < 0) return 0;
          return ease.outCubic(Math.min(1, w * 2.8));
        },
        seedOff,
        solidMode: flat ? 1 : 0,
        bloom: soft ? 1 : 0,
      },
      close: closeTendril,
    });
  }

  // ---- 4. Small sparks orbiting tightly around the crackling ball.
  const orbitRate = fx.p.orbit * (calm ? 0.5 : 1) * fx.intensity;
  if (orbitRate > 0) {
    const orbSizeOver = pix ? keys([0, 0.5], [0.18, 1], [0.75, 0.85], [1, 0]) : bump(0.35);
    const orbAlphaOver = pix ? undefined : fade(0.1, 0.3);

    fx.sprites({
      name: 'orbit',
      sprite: 'spark',
      rate: orbitRate,
      life: [0.35, 0.5],
      from: { shape: 'ring', r: S * 1.85 },
      speed: 0,
      orbit: calm ? [2.0, 3.0] : [5.2, 8.4],
      rot: 'velocity',
      size: [0.065, 0.11],
      aspect: [1.9, 3.1],
      sizeOver: orbSizeOver,
      alphaOver: orbAlphaOver,
      color: materialPaint('lightning'),
      glow: soft ? 0.95 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * S * 2.4 * Math.sin(p.u * Math.PI + p.r[1] * TAU),
      close: closeSparks,
    });
  }

  // ---- 5. Periodic crackling sparks snapping off the ball under real gravity and wind (responds to game forces/floor).
  const snapCount = fx.p.burst * 0.45 * (calm ? 0.5 : 1) * k;
  if (snapCount > 0) {
    fx.sprites({
      name: 'sparks',
      at: 0.04,
      sprite: 'spark',
      count: snapCount,
      emit: 0.55,
      life: [0.18, 0.34],
      from: { shape: 'ring', r: S * 1.05 },
      spread: 0.5,
      speed: calm ? [0.9, 1.7] : [1.6, 3.2],
      gravity: 5.5,
      drag: 2.5,
      size: [0.05, 0.085],
      aspect: [1.8, 3.0],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.8], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.06, 0.35),
      color: materialPaint('lightning'),
      glow: soft ? 0.95 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * S * 2.6 * (0.3 + 0.7 * p.u),
      close: closeSparks,
    });
  }

  // ---- 6. Pulsing electric light.
  fx.light({
    name: 'light',
    color: 'primary',
    intensity: (u) => 0.95 + (calm ? 0.15 : 0.45) * Math.abs(Math.sin(u * TAU * 1.5)),
    radius: reach * 2.2 + 1.0,
    close: { alpha: keys([0, 1], [0.78, 0]) },
  });

  // ---- 7. On stop: bursts in a flash of unclipped radial arcs, star flash, and flying sparks.
  const burstDur = RELEASE * 0.82;
  const burstQuad = Math.max(tendrilQuad, (S * 2.6) / REACH_R);
  const burstAng = fx.rand.angle();
  const burstArcs = calm ? 3 : 5;

  for (let b = 0; b < burstArcs; b += 1) {
    const a = burstAng + (b * TAU) / burstArcs + fx.rand.range(-0.24, 0.24);
    const lenMul = 0.78 + 0.22 * fx.rand.next();
    const bSeed = 7.3 + b * 3.1;
    fx.shape(ballTendril, {
      name: 'tendrils',
      when: 'stop',
      dur: burstDur,
      facing: [((b % 3) - 1) * 0.48, (b % 2 === 0 ? 0.25 : -0.25), 0.82],
      size: burstQuad,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 1 : 0,
      alpha: flat ? 1 : (u) => (calm ? 0.78 : 1) * keys([0, 0.95], [0.18, 1], [0.58, 0.76], [1, 0])(u),
      p: {
        coreR: 0.06,
        reach: REACH_R * lenMul,
        width: flat ? (u) => tenBaseW * 1.15 * flatTenW(u) : ramp(tenBaseW * 1.2, tenBaseW * 0.3),
        jag: calm ? fx.p.jag * 0.65 : fx.p.jag * 1.1,
        angle: a,
        extend: ramp(0.2, 1, ease.outExpo),
        seedOff: bSeed,
        solidMode: flat ? 1 : 0,
        bloom: soft ? 1 : 0,
      },
    });
  }

  const flashDur = RELEASE * 0.46;
  if (flat) {
    fx.shape(burst, {
      name: 'flash',
      when: 'stop',
      dur: flashDur,
      size: (u) => S * 2.2 * keys([0, 0.3], [0.22, 1], [0.55, 0.75], [1, 0])(u),
      rot: burstAng,
      color: 'accent',
      color2: 'core',
      glow: 0,
      alpha: 1,
      p: { radius: 0.9, spikes: 8, sharp: 2.0, inner: 0.32, jitter: 0.45 },
    });
  } else {
    fx.shape(glow, {
      name: 'flash',
      when: 'stop',
      dur: flashDur,
      size: ramp(S * 1.1, S * 2.5, ease.outCubic),
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => (calm ? 0.45 : 0.92) * keys([0, 0.85], [0.22, 1], [1, 0])(u),
      p: { radius: 1, power: 1.5 },
    });
  }

  const stopSparks = fx.p.burst * (calm ? 0.5 : 1) * k;
  if (stopSparks > 0) {
    fx.sprites({
      name: 'sparks',
      when: 'stop',
      sprite: 'spark',
      count: stopSparks,
      emit: 0.04,
      life: [0.16, RELEASE * 0.68],
      from: { shape: 'ring', r: S * 0.8 },
      spread: 0.35,
      speed: calm ? [1.6, 3.0] : [2.6, 5.2],
      gravity: 6.5,
      drag: 3.2,
      size: [0.06, 0.105],
      aspect: [2.0, 3.4],
      sizeOver: keys([0, 0.5], [0.15, 1], [0.68, 0.8], [0.95, 0]),
      alphaOver: pix ? undefined : fall(0.35),
      color: materialPaint('lightning'),
      glow: soft ? 1 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * reach * 1.6 * ease.out(p.u),
    });
  }

  fx.light({
    name: 'light',
    when: 'stop',
    dur: burstDur,
    color: 'primary',
    intensity: (u) => (calm ? 1.0 : 2.1) * keys([0, 1], [0.2, 0.9], [1, 0])(u),
    radius: reach * 2.8 + 1.2,
  });

  // ---- 8. Sound and camera feel.
  fx.sound('zap', { volume: 0.45, pitch: 1.25 });
  fx.sound('portal', { loop: true, volume: 0.32, pitch: 1.6 });
  fx.sound('zap', { when: 'stop', volume: 0.72, pitch: 0.9 });
  fx.sound('pop', { when: 'stop', volume: 0.52, pitch: 1.15 });
  if (!calm) {
    fx.feel({ shake: 0.04 });
    fx.feel({ when: 'stop', shake: 0.14, zoom: 0.025 });
  }
}

export default defineEffect({
  id: 'lightning.ball',
  title: 'Ball lightning',
  category: 'lightning',
  kind: 'branch',
  objects: [],
  use: 'A drifting or flying sphere of crackling lightning with restless lashing tendrils; move it with the projectile or hazard and stop it to burst in a flash of arcs.',
  find: {
    en: ['ball lightning', 'lightning orb', 'electric sphere', 'plasma ball', 'spark orb', 'shock orb', 'spark coil ball', 'thunder orb'],
    zh: ['球状闪电', '雷球', '电球', '闪电球', '雷电球', '等离子球'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.9,
  // At reach 2.8 and size 0.9, the tendril quad (2.8 / REACH_R = 3.33) and burst sparks stay inside 3.7 units.
  extentMax: 3.7,
  elemental: true,
  params: {
    size: { default: 0.45, min: 0.25, max: 0.9, about: 'Radius of the crackling lightning ball in units; 0.45 is a fist-sized orb.' },
    reach: { default: 1.5, min: 0.7, max: 2.8, about: 'How far the lashing lightning tendrils reach outward from the centre, in units.' },
    tendrils: { default: 3, min: 1, max: 6, about: 'Tendril lashes fired per second: 3 is one every 0.33 s, 6 fires rapid overlapping arcs. Rounded to a whole number.' },
    jag: { default: 0.32, min: 0.1, max: 0.65, about: 'How sharply the crawling arcs and lashing tendrils kink sideways; 0.1 is smooth, 0.65 wild.' },
    crackle: { default: 1, min: 0, max: 2, about: 'Strength and thickness of the tiny arcs crawling over the ball surface; 0 for none.' },
    jitter: { default: 0.05, min: 0, max: 0.14, about: 'How far the lightning ball jitters around its centre in units; 0 holds it steady.' },
    orbit: { default: 10, min: 0, max: 28, about: 'Small sparks orbiting around the ball per second; 0 for none.' },
    burst: { default: 16, min: 0, max: 36, about: 'Crackling sparks snapped off the ball and thrown outward on the stop burst; 0 for none.' },
  },
  variants: {
    plasma: {
      about: 'A volatile violet plasma sphere: oversized core with wild jagged tendrils and heavy crawling surface arcs.',
      colors: ['#b54dff', '#4c1499', '#ff59c7'],
      params: { size: 0.72, reach: 2.0, jag: 0.58, crackle: 1.8, tendrils: 5 },
    },
    arcStorm: {
      about: 'A furious tempest orb: long-reaching cyan bolts lashing six times a second with dense orbiting sparks.',
      colors: ['#38e8ff', '#0b4fa8', '#fff066'],
      params: { reach: 2.5, tendrils: 6, orbit: 24, burst: 30 },
      shake: 1.6,
    },
    solar: {
      about: 'A searing golden sun-spark: blazing amber core with smooth short corona flares and warm ember sparks.',
      colors: ['#ffae2b', '#b83200', '#fff28a'],
      params: { size: 0.6, reach: 1.0, jag: 0.14, crackle: 1.4 },
    },
    wisp: {
      about: 'A small restless electric wisp: tiny jittering spark with delicate rare tendrils and no orbiting sparks.',
      params: { size: 0.28, reach: 0.9, tendrils: 2, orbit: 0, burst: 8 },
      volume: 0.65,
    },
    unstable: {
      about: 'A violently jittering crimson overload: rapid erratic shaking, thick snapping tendrils and a fierce stop burst.',
      colors: ['#ff3b30', '#7a0a1e', '#ffcf40'],
      params: { jitter: 0.13, jag: 0.6, tendrils: 5, burst: 34 },
      speed: 1.35,
      shake: 1.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
