import { defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import {
  propellerBlurDisc,
  propSpinner,
  shutterPropeller,
  shutterScanBeam,
} from '../../shapes/screen-rolling-shutter-skew.ts';

type Params =
  | 'radius'
  | 'bladeCount'
  | 'leanAngle'
  | 'spinRate'
  | 'bladeWidth'
  | 'scanBand'
  | 'propWash'
  | 'tipSparks';

// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel), so stepped themes loop cleanly.
const PERIOD = 2;
// Engine throttle-up opening before the sustained rolling-shutter loop hands over cleanly at OPEN.
const OPEN = 0.35;
// Engine cut & wind-down release after stop(): blades unwind their skew and shrink cleanly away.
const RELEASE = 0.68;
const GONE = 0.82;

/** Standing close curve: swells a touch as throttle cuts, then shrinks cleanly to 0 before GONE. */
function closeRotor(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.18) return 1 + 0.04 * ease.out(e / 0.18);
    const x = Math.min(1, (e - 0.18) / (GONE - 0.18));
    const v = 1.04 * (1 - ease.in(x));
    return v < (flat ? 0.18 : 0.025) ? 0 : v;
  };
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const blades = Math.round(fx.p.bladeCount);
  const lean = fx.p.leanAngle;
  // Whole revolutions per 2 s period so every looping frame joins seamlessly without any wrap jump.
  const spin = calm ? 0 : Math.round(fx.p.spinRate);
  const chord = fx.p.bladeWidth;
  const scanScale = fx.p.scanBand;
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Quad half-size sized so outer blade tips (r = 0.72) land on R units with safe halo headroom.
  const quad = R / 0.72;
  const spinnerQuad = R * 0.42;
  const breathe = pulse(1);

  const introAlpha = (u: number): number => (u < 1 ? (flat ? 1 : fade(0.14, 0)(u)) : 0);
  const introSize = (u: number): number => quad * (0.2 + 0.8 * ease.outBack(u));
  const shut = closeRotor(flat);

  // On stop(), the rolling-shutter skew unwinds smoothly toward straight blades as the engine cuts.
  const unwindLean = keys([0, 1], [0.45, 0.12], [0.82, 0]);
  const sealScanW = keys([0, 1], [0.2, 1.3], [0.54, 0]);
  const sealRibbon = keys([0, 1], [0.16, 1.15], [0.46, 0]);
  const sealRibbonAlpha = keys([0, 1], [0.46, 1], [0.48, 0]);
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };

  const scanW = Math.max(0.016 * scanScale * (flat ? 1.2 : 1), pix ? 0.042 / Math.max(R, 0.85) : 0);
  const sweeps = calm ? 0 : 2;

  // Intro phase offset arrives at exact loop phase at u = 1 with matching angular velocity.
  const introPhase = (u: number): number => phase + spin * (u - 1) * (OPEN / PERIOD);

  // ---- 1. Rotor wash blur disc & scanline bands (`rotorDisc`) ----
  fx.shape(propellerBlurDisc, {
    name: 'rotorDisc',
    loop: false,
    dur: OPEN,
    pos: [0, 0, -0.12 * R],
    facing: 'upright',
    size: introSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.42 : 0.1,
    alpha: introAlpha,
    p: { radius: 0.74, spin: 0, lean: ramp(0.15, lean, ease.outCubic), phase: introPhase },
  });
  fx.shape(propellerBlurDisc, {
    name: 'rotorDisc',
    at: OPEN,
    pos: [0, 0, -0.12 * R],
    facing: 'upright',
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.42 : 0.1,
    p: { radius: 0.74, spin, lean, phase },
    close: { size: shut, p: { lean: unwindLean } },
  });

  // ---- 2. Rolling-shutter skewed wooden propeller blades (`propBlades`) ----
  fx.shape(shutterPropeller, {
    name: 'propBlades',
    loop: false,
    dur: OPEN,
    pos: [0, 0, 0],
    facing: 'upright',
    size: introSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.36 : 0,
    alpha: introAlpha,
    p: {
      radius: 0.72,
      blades,
      lean: ramp(0.1, lean, ease.outCubic),
      spin: 0,
      width: chord,
      phase: introPhase,
    },
  });
  fx.shape(shutterPropeller, {
    name: 'propBlades',
    at: OPEN,
    pos: [0, 0, 0],
    facing: 'upright',
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.36 : 0,
    p: {
      radius: 0.72,
      blades,
      // Subtle engine-throttle surge makes the slanted wedges steepen and relax slightly each cycle.
      lean: (u) => lean * (0.9 + 0.18 * breathe(u)),
      spin,
      width: chord,
      phase,
    },
    close: { size: shut, p: { lean: unwindLean } },
  });

  // ---- 3. Central biplane nose spinner & bolt collar (`spinnerHub`) ----
  fx.shape(propSpinner, {
    name: 'spinnerHub',
    loop: false,
    dur: OPEN,
    pos: [0, 0, 0.18 * R],
    facing: 'upright',
    size: (u) => (u < 1 ? spinnerQuad * (0.2 + 0.8 * ease.outBack(u)) : 0),
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.55 : 0.1,
    p: { radius: 0.48, spin: 0, phase: introPhase },
  });
  fx.shape(propSpinner, {
    name: 'spinnerHub',
    at: OPEN,
    pos: [0, 0, 0.18 * R],
    facing: 'upright',
    size: spinnerQuad,
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.55 : 0.1,
    p: { radius: 0.48, spin, phase },
    close: { size: shut },
  });

  // ---- 4. Sweeping rolling-shutter readout scanline & camera gate brackets (`scanLines`) ----
  fx.shape(shutterScanBeam, {
    name: 'scanLines',
    loop: false,
    dur: OPEN,
    pos: [0, 0, 0.28 * R],
    facing: 'upright',
    size: introSize,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.85 : 0.2,
    alpha: introAlpha,
    p: { width: ramp(0.004, scanW, ease.outCubic), sweeps: 0, phase },
  });
  fx.shape(shutterScanBeam, {
    name: 'scanLines',
    at: OPEN,
    pos: [0, 0, 0.28 * R],
    facing: 'upright',
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.85 : 0.2,
    p: { width: scanW, sweeps, phase },
    close: { size: shut, p: { width: sealScanW } },
  });
  fx.light({
    name: 'scanLines',
    at: OPEN,
    color: 'accent',
    intensity: (u) => 0.65 + 0.35 * breathe(u),
    radius: R * 2.5,
    close: { alpha: keys([0, 1], [0.2, 1.3], [0.65, 0]) },
  });

  // ---- 5. Skewed aerodynamic blade-tip vortex wake arcs (`tipRibbons`) ----
  // Solve the exact row-by-row rolling-shutter tip angle so the luminous wake arcs hug the curved blade tips.
  const ribbonW = (0.042 + 0.02 * chord) * (0.72 + 0.28 * R) * (flat ? 1.08 : 1);
  const spinSign = spin < 0 ? -1 : 1;
  const skewedTipPos = (bladeIdx: number, s: number, t: number): Vec3 => {
    const liveLean = lean * (0.9 + 0.18 * breathe(t - Math.floor(t)));
    const baseAngle = TAU * (spin * t + phase) + (bladeIdx * TAU) / Math.max(2, blades);
    const trailArc = (1 - s) * (calm ? 0.55 : 0.88) * spinSign;
    const rawAng = baseAngle - trailArc;
    // Two fixed-point iterations match shutterPropeller's exact rowDelay(uv.y) at tip radius 0.70.
    let ang = rawAng;
    for (let it = 0; it < 2; it += 1) {
      const yUv = 0.7 * Math.sin(ang);
      ang = rawAng + liveLean * spinSign * (1.85 * yUv + 0.48 * yUv * Math.abs(yUv)) * 0.48;
    }
    const rTip = R * (0.86 + 0.11 * s);
    return [Math.cos(ang) * rTip, Math.sin(ang) * rTip, -R * 0.42 * (1 - s)];
  };
  const introReach = (u: number): number => 0.25 + 0.75 * ease.outCubic(u);

  for (let idx = 0; idx < 2; idx += 1) {
    const ribbonColor: readonly ('secondary' | 'primary' | 'accent' | 'core')[] =
      idx === 0 ? ['secondary', 'primary', 'core'] : ['primary', 'accent', 'core'];
    fx.ribbon({
      name: 'tipRibbons',
      loop: false,
      dur: OPEN,
      path: (s, u) => {
        const pt = skewedTipPos(idx, s, (u - 1) * (OPEN / PERIOD));
        const sc = introReach(u);
        return [pt[0] * sc, pt[1] * sc, pt[2] * sc];
      },
      width: (u) => (u < 1 ? ribbonW * ease.outCubic(u) : 0),
      taper: (s) => Math.sin(s * Math.PI * 0.9) ** 0.65,
      color: ribbonColor,
      alpha: 1,
      glow: soft ? 0.9 : 0.22,
      segments: 20,
    });
    fx.ribbon({
      name: 'tipRibbons',
      at: OPEN,
      path: (s, u) => skewedTipPos(idx, s, u),
      width: ribbonW,
      taper: (s) => Math.sin(s * Math.PI * 0.9) ** 0.65,
      color: ribbonColor,
      alpha: 1,
      glow: soft ? 0.9 : 0.22,
      segments: 22,
      close: { size: sealRibbon, alpha: sealRibbonAlpha },
    });
  }

  // ---- 6. Hangar propwash dust puffs & air motes (`propWash`) ----
  // Real downward gravity lets the game's gravity & wind steer how the propwash dust settles.
  const washRate = fx.p.propWash * fx.intensity;
  const washSizeOver = pix
    ? keys([0, 0.38], [0.16, 1], [0.74, 0.85], [1, 0])
    : keys([0, 0.28], [0.18, 1], [0.78, 0.8], [1, 0.12]);
  const washAlphaOver = pix ? undefined : fade(0.12, 0.34);

  const washDepth = (p: { readonly r: readonly number[]; readonly u: number }) =>
    -R * (0.12 + 0.65 * p.u) + (p.r[3]! - 0.5) * 0.48 * R;
  if (washRate > 0) {
    fx.sprites({
      name: 'propWash',
      loop: false,
      sprite: 'puff',
      count: Math.max(4, 0.4 * washRate),
      emit: 0.18,
      life: [0.45, 0.75],
      from: { shape: 'ring', r: R * 0.82 },
      depthOffset: washDepth,
      speed: [0.45, 1.1],
      gravity: 0.95,
      drag: 1.4,
      orbit: calm ? 0 : [spinSign * 1.4, spinSign * 2.6],
      size: [0.095 * (0.8 + 0.2 * R), 0.165 * (0.8 + 0.2 * R)],
      sizeOver: washSizeOver,
      alphaOver: washAlphaOver,
      color: ['primary', 'secondary', 'secondary'],
      glow: soft ? 0.3 : 0,
    });
    // Standing stream: max life 1.0 s divides PERIOD (2 s) cleanly.
    fx.sprites({
      name: 'propWash',
      sprite: 'puff',
      rate: washRate * 0.68,
      life: [0.6, 1.0],
      from: { shape: 'ring', r: R * 0.86 },
      depthOffset: washDepth,
      speed: [0.35, 0.95],
      gravity: 0.98,
      drag: 1.25,
      orbit: calm ? 0 : [spinSign * 1.2, spinSign * 2.2],
      size: [0.09 * (0.8 + 0.2 * R), 0.16 * (0.8 + 0.2 * R)],
      sizeOver: washSizeOver,
      alphaOver: washAlphaOver,
      color: ['primary', 'secondary', 'secondary'],
      glow: soft ? 0.28 : 0,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'propWash',
      sprite: 'mote',
      rate: washRate * 0.32,
      life: [0.5, 1.0],
      from: { shape: 'ring', r: R * 0.92 },
      depthOffset: washDepth,
      speed: [0.4, 1.0],
      gravity: 0.85,
      drag: 1.2,
      size: [0.052 * Math.sqrt(chunk), 0.085 * Math.sqrt(chunk)],
      sizeOver: washSizeOver,
      alphaOver: washAlphaOver,
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.6 : 0.15,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'propWash',
      when: 'stop',
      sprite: 'puff',
      count: Math.max(4, 0.42 * washRate),
      emit: 0.14,
      life: [0.22, 0.34],
      from: { shape: 'ring', r: R * 0.78 },
      depthOffset: washDepth,
      speed: [0.55, 1.25],
      gravity: 1.05,
      drag: 1.4,
      size: [0.085 * (0.8 + 0.2 * R), 0.15 * (0.8 + 0.2 * R)],
      sizeOver: keys([0, 0.8], [0.2, 1], [0.7, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0),
      color: ['primary', 'secondary'],
      glow: soft ? 0.3 : 0,
    });
  }

  // ---- 7. Blade-tip shutter glint streaks (`tipSparks`) ----
  // Buoyant negative gravity lifts metallic glint streaks softly off the leaning tips.
  const sparkRate = fx.p.tipSparks * fx.intensity;
  const sparkSizeOver = pix
    ? keys([0, 0.45], [0.18, 1], [0.75, 0.82], [1, 0])
    : keys([0, 0.35], [0.16, 1], [1, 0.12]);
  const sparkAlphaOver = pix ? undefined : fade(0.08, 0.32);
  const sparkDepth = (p: { readonly r: readonly number[]; readonly u: number }) =>
    -R * 0.36 * p.u + (p.r[3]! - 0.5) * 0.38 * R;

  if (sparkRate > 0) {
    fx.sprites({
      name: 'tipSparks',
      loop: false,
      sprite: 'spark',
      count: Math.max(4, 0.5 * sparkRate),
      emit: 0.16,
      life: [0.24, 0.42],
      from: { shape: 'ring', r: R * 0.9 },
      depthOffset: sparkDepth,
      speed: [0.75, 1.65],
      gravity: -1.35,
      drag: 2.0,
      size: [0.048 * Math.sqrt(chunk), 0.078 * Math.sqrt(chunk)],
      aspect: [2.4, 4.0],
      rot: 'velocity',
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
    // Standing stream: max life 0.5 s divides PERIOD (2 s) cleanly.
    fx.sprites({
      name: 'tipSparks',
      sprite: 'spark',
      rate: sparkRate,
      life: [0.3, 0.5],
      from: { shape: 'ring', r: R * 0.92 },
      depthOffset: sparkDepth,
      speed: [0.55, 1.3],
      gravity: -1.35,
      drag: 1.85,
      orbit: calm ? 0 : [spinSign * 1.8, spinSign * 3.0],
      size: [0.045 * Math.sqrt(chunk), 0.075 * Math.sqrt(chunk)],
      aspect: [2.4, 3.8],
      rot: 'velocity',
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'tipSparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(5, 0.65 * sparkRate),
      emit: 0.1,
      life: [0.18, 0.28],
      from: { shape: 'ring', r: R * 0.82 },
      depthOffset: sparkDepth,
      speed: [0.9, 1.9],
      gravity: -1.45,
      drag: 1.9,
      size: [0.048 * Math.sqrt(chunk), 0.08 * Math.sqrt(chunk)],
      aspect: [2.4, 4.0],
      rot: 'velocity',
      sizeOver: keys([0, 1], [0.7, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- Sound & camera feel ----
  fx.feel({ shake: 0.06, zoom: 0.01 });
  fx.sound('whoosh', { volume: 0.5 });
  fx.sound('charge', { loop: true, pitch: 0.85 + 0.12 * Math.abs(spin), volume: 0.36 });
  fx.sound('sweep', { when: 'stop', volume: 0.45 });
}

export default defineEffect({
  id: 'screen.rolling-shutter-skew',
  title: 'Rolling Shutter Skew',
  category: 'screen',
  kind: 'orbit',
  objects: ['propBlades', 'spinnerHub'],
  source: 'rolling-shutter-skew/biplane-propeller-lean',
  use: 'A spinning biplane propeller caught by a row-by-row rolling camera shutter: each blade leans into a slanted curved wedge bending back toward the spinner until the engine cuts on stop.',
  find: {
    en: [
      'rolling shutter skew',
      'biplane propeller',
      'propeller lean',
      'shutter distortion',
      'spinning blades',
      'camera scanline',
      'rotor smear',
      'aviation effect',
    ],
    zh: ['卷帘快门畸变', '螺旋桨歪斜', '双翼机螺旋桨', '快门扫描', '高速旋转畸变', '镜头拉斜', '扇叶弯曲'],
  },
  events: ['slide', 'ambient.dust', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.4,
  extentMax: 4.1,
  elemental: true,
  params: {
    radius: {
      default: 1.55,
      min: 0.85,
      max: 2.5,
      about: 'Outer radius of the spinning propeller and rolling-shutter readout frame in units.',
    },
    bladeCount: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of propeller blades caught by the rolling shutter; rounded to a whole number.',
    },
    leanAngle: {
      default: 1.05,
      min: 0.25,
      max: 1.85,
      about: 'Strength of the rolling-shutter skew bending each blade into a slanted wedge: 0.25 mild tilt, 1.85 deep curl.',
    },
    spinRate: {
      default: 2,
      min: -3,
      max: 3,
      about: 'Whole propeller revolutions per 2 s loop; negative turns the other way, 0 holds the blades for inspection.',
    },
    bladeWidth: {
      default: 1.0,
      min: 0.5,
      max: 1.7,
      about: 'Chord width of each slanted propeller blade wedge.',
    },
    scanBand: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Thickness and prominence of the sweeping horizontal rolling-shutter scanline and sensor brackets.',
    },
    propWash: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Hangar air-wash dust puffs and motes shed off the spinning blade tips per second; 0 for none.',
    },
    tipSparks: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Crisp shutter glint streaks peeling off the leaning blade tips per second; 0 for none.',
    },
  },
  variants: {
    biplaneWood: {
      about: 'Vintage wooden biplane prop: warm mahogany-and-brass twin blades leaning heavily at a steady hangar idle.',
      colors: ['#d98a42', '#5e2c14', '#ffe078'],
      params: { bladeCount: 2, leanAngle: 1.25, spinRate: 2, bladeWidth: 1.25, propWash: 18, tipSparks: 8 },
    },
    fullThrottle: {
      about: 'Max-RPM takeoff roar: four steep electric-cyan wedges bending sharply back with intense tip streaks.',
      colors: ['#45e8ff', '#1b3d8c', '#fff066'],
      speed: 1.35,
      params: { radius: 2.0, bladeCount: 4, leanAngle: 1.75, spinRate: 3, scanBand: 1.4, propWash: 24, tipSparks: 28 },
    },
    cinemaShutter: {
      about: 'Slow film-camera scan: warm monochrome-amber five-blade rotor with bold readout bars and no tip sparks.',
      colors: ['#e0d6c2', '#4a4640', '#ff9b42'],
      speed: 0.72,
      params: { bladeCount: 5, leanAngle: 0.85, spinRate: -1, scanBand: 1.65, propWash: 12, tipSparks: 0 },
    },
    miniDrone: {
      about: 'Compact quadcopter rotor smear: small, fast-spinning crimson-violet wedges with tight streaks and no dust wash.',
      colors: ['#ff4f8b', '#4d1a5e', '#78f0ff'],
      params: { radius: 0.95, bladeCount: 2, leanAngle: 1.45, spinRate: -3, bladeWidth: 0.75, scanBand: 0.45, propWash: 0, tipSparks: 20 },
    },
    contrailSlice: {
      about: 'Jet contrail chopped by a rolling shutter: two long ice-white vapour trails pulled into offset horizontal scan bands across cold sky blue.',
      colors: ['#f4f9ff', '#a3c4e4', '#57c4ff', '#ffffff'],
      params: { radius: 2.4, bladeCount: 2, leanAngle: 1.85, spinRate: 1, bladeWidth: 1.7, scanBand: 1.8, propWash: 34, tipSparks: 0 },
      parts: { spinnerHub: { off: true }, propBlades: { stretch: [1.45, 0.5] } },
    },
    centrifugeLid: {
      about: 'Spinning centrifuge lid: a large fast glassy disc with swirling distortion and a chunky central knob, blades hidden, clinical white and cyan with misty lab haze.',
      colors: ['#d8efff', '#5f8fb0', '#5cf0ff', '#ffffff'],
      params: { radius: 2.1, bladeCount: 4, leanAngle: 1.85, spinRate: 3, bladeWidth: 1.6, scanBand: 0.4, propWash: 34, tipSparks: 8 },
      parts: { propBlades: { off: true }, spinnerHub: { size: 1.3 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
