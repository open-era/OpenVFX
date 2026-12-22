import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { thrusterDiamonds, thrusterNozzle, thrusterPlume, thrusterShimmer } from '../../shapes/thruster.ts';

type Params = 'nozzleWidth' | 'maxLength' | 'diamonds' | 'throttle' | 'diamondSize' | 'flow' | 'sparks' | 'shimmer';

// 1 second: 15 frames at 15 fps (toon) and 12 frames at 12 fps (pixel), so stepped themes loop seamlessly.
const PERIOD = 1;
// Crisp solid ignition shoot-out from the nozzle (no alpha fade-in ghost in flat themes).
const OPEN = 1 / 6;
// Seconds the plume takes to retract cleanly back into the nozzle on stop().
const RELEASE = 0.4;

const smoothStep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
};

function make(fx: Fx<Params>, calm: boolean): void {
  const {
    nozzleWidth: W, maxLength: L, diamonds: dRaw, throttle,
    diamondSize, flow: flowRaw, sparks: sparksP, shimmer: shimmerAmt,
  } = fx.p as Record<Params, number>;
  const diamondCount = Math.round(dRaw);
  const flow = calm ? 0 : Math.round(flowRaw);
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0 ? 1 : 0;
  // Seeded phase offset keeps the 1-second loop seamless while varying the diamond pulse across plays.
  const wavePhase = fx.rand.next();

  // Live 'thrust' input from 0..1; falls back to the standing throttle parameter when not driven by handle.set().
  const thrust = (): number => clamp01(fx.input('thrust', throttle));

  // Shared quad framing for plume and shock diamonds: nozzle x = 0 sits at uv.x = -0.82, max tip x = L at uv.x = +0.82.
  const quadHalfX = L / 1.64;
  const quadCenterX = quadHalfX * 0.82;
  const quadHalfY = Math.max(W * 1.16, 0.45);
  const baseWUv = (W * 0.5) / quadHalfY;

  // Crossed orthogonal planes along +x give the axisymmetric plume, diamonds and throat depth from every angle.
  const planes = ['upright', [0, 1, 0]] as const;
  const plumePos = [quadCenterX, 0, 0] as const;
  const nozzlePos = [W * 0.04, 0, 0] as const;
  const plumeAlpha = soft ? 0.66 : 1;
  const diamondAlpha = soft ? 0.68 : 1;
  const nozzleAlpha = soft ? 0.68 : 1;

  // Seamless phase hand-off from the opening ignition shoot-out (ending at wavePhase) into the standing loop.
  const introPhase = (u: number): number => wavePhase + (u - 1) * flow * (OPEN / PERIOD);
  const introRetract = ramp(0.18, 1, ease.outCubic);

  // Retracts the plume, diamonds and shimmer cleanly back into the nozzle at x = 0 before the last stepped frame.
  const retractShimmer = keys([0, 1], [0.62, 0], [1, 0]);
  const retractPlume = keys([0, 1], [0.68, 0], [1, 0]);
  const quadShut = keys([0, 1], [0.69, 1], [0.75, 0], [1, 0]);
  const retractNozzle = keys([0, 1], [0.12, 1], [0.74, 0], [1, 0]);
  const shrinkParticles = { size: keys([0, 1], [0.35, 0]) };

  // ---- Opening ignition: solid shoot-out from the nozzle, handing off cleanly to the standing loop at OPEN.
  for (const facing of planes) {
    fx.shape(thrusterPlume, {
      name: 'plume',
      loop: false,
      dur: OPEN,
      pos: plumePos,
      facing,
      size: [quadHalfX, quadHalfY],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: plumeAlpha,
      glow: soft ? 0.64 : 0.7,
      p: { thrust, retract: introRetract, baseW: baseWUv, diamonds: Math.max(1, diamondCount), flow: 0, phase: introPhase, solid },
    });
    if (diamondCount >= 1) {
      fx.shape(thrusterDiamonds, {
        name: 'diamonds',
        loop: false,
        dur: OPEN,
        pos: plumePos,
        facing,
        size: [quadHalfX, quadHalfY],
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        alpha: diamondAlpha,
        glow: soft ? 0.78 : 0.7,
        p: { thrust, retract: introRetract, baseW: baseWUv, diamonds: diamondCount, diamondSize, flow: 0, phase: introPhase, solid },
      });
    }
    fx.shape(thrusterNozzle, {
      name: 'nozzle',
      loop: false,
      dur: OPEN,
      pos: nozzlePos,
      facing,
      size: [W * 0.54 * k, W * 0.56 * k],
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      alpha: nozzleAlpha,
      glow: soft ? 0.72 : 0.7,
      p: { thrust, retract: ramp(0.35, 1, ease.outCubic), flow: 0, phase: introPhase, solid },
    });
  }

  // ---- 1. Directional heat-shimmer warp behind the tip at high thrust (shares part 'plume').
  if (shimmerAmt > 0.01) {
    fx.post(thrusterShimmer, {
      name: 'plume',
      at: OPEN,
      anchored: true,
      fallback: 'none',
      p: {
        reach: () => L * (0.32 + 0.88 * thrust()),
        halfLen: () => L * (0.28 + 0.26 * thrust()),
        halfW: () => W * (0.75 + 0.45 * thrust()),
        amount: () => 0.036 * shimmerAmt * smoothStep(0.3, 0.85, thrust()) * k,
        flow: Math.max(1, flow),
        retract: 1,
      },
      close: { alpha: retractShimmer, p: { retract: retractShimmer } },
    });
  }

  // ---- 2. Standing outer tapered exhaust plume pointing along +x.
  for (const facing of planes) {
    fx.shape(thrusterPlume, {
      name: 'plume',
      at: OPEN,
      pos: plumePos,
      facing,
      size: [quadHalfX, quadHalfY],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: plumeAlpha,
      glow: soft ? 0.64 : 0.7,
      p: { thrust, retract: 1, baseW: baseWUv, diamonds: Math.max(1, diamondCount), flow, phase: wavePhase, solid },
      close: { size: quadShut, p: { retract: retractPlume } },
    });
  }

  // ---- 3. Standing row of glowing Mach shock diamonds flowing down the plume axis.
  if (diamondCount >= 1) {
    for (const facing of planes) {
      fx.shape(thrusterDiamonds, {
        name: 'diamonds',
        at: OPEN,
        pos: plumePos,
        facing,
        size: [quadHalfX, quadHalfY],
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        alpha: diamondAlpha,
        glow: soft ? 0.78 : 0.7,
        p: { thrust, retract: 1, baseW: baseWUv, diamonds: diamondCount, diamondSize, flow, phase: wavePhase, solid },
        close: { size: quadShut, p: { retract: retractPlume } },
      });
    }
  }

  // ---- 4. Standing flush nozzle throat glow at (0, 0): stays softly lit as a pilot glow even at thrust = 0.
  for (const facing of planes) {
    fx.shape(thrusterNozzle, {
      name: 'nozzle',
      at: OPEN,
      pos: nozzlePos,
      facing,
      size: [W * 0.54 * k, W * 0.56 * k],
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      alpha: nozzleAlpha,
      glow: soft ? 0.72 : 0.7,
      p: { thrust, retract: 1, flow, phase: wavePhase, solid },
      close: { size: retractNozzle, p: { retract: retractNozzle } },
    });
  }

  // ---- 5. Hot sparks shedding from the plume tip along +x at high thrust (max life 0.5 divides PERIOD = 1).
  const sparkRate = sparksP * fx.intensity * (calm ? 0.35 : 1);
  if (sparkRate >= 1) {
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: OPEN * 0.5,
      rate: sparkRate,
      life: [0.22, 0.5],
      from: { shape: 'line', from: [L * 0.55, 0], to: [L * 0.92, 0] },
      depthOffset: (p) => (p.r[3] - 0.5) * W * 1.45 * p.u,
      dir: 0,
      spread: calm ? 0.22 : 0.42,
      speed: [1.8, 3.6],
      gravity: 1.8,
      drag: 2.2,
      size: [0.052, 0.088],
      aspect: [2.4, 4.4],
      rot: 'velocity',
      sizeOver: keys([0, 0.5], [0.15, 1], [0.7, 0.75], [1, 0]),
      alphaOver: soft ? fade(0.06, 0.32) : 1,
      color: ['core', 'accent', 'primary'],
      glow: soft ? 1 : 0.7,
      close: shrinkParticles,
      each(p) {
        const gain = smoothStep(0.32, 0.72, thrust());
        p.size *= gain;
        if (gain < 0.01) p.alpha = 0;
      },
    });
  }

  // ---- 6. Trailing exhaust heat wisps behind the tip (max life 0.5 divides PERIOD = 1).
  const wakeRate = shimmerAmt * 12 * fx.intensity * (calm ? 0.35 : 1);
  if (wakeRate >= 1) {
    fx.sprites({
      name: 'wake',
      sprite: 'mote',
      at: OPEN * 0.5,
      rate: wakeRate,
      life: [0.24, 0.5],
      from: { shape: 'box', w: L * 0.45, h: W * 0.36, at: [L * 0.78, 0] },
      depthOffset: (p) => (p.r[3] - 0.5) * (W * 1.1 + L * 0.35 * p.u),
      dir: 0,
      spread: calm ? 0.25 : 0.55,
      speed: [1.2, 2.5],
      gravity: -0.9,
      drag: 2.0,
      wobble: calm ? undefined : { amp: 0.14, freq: 6 },
      size: [0.06, 0.11],
      sizeOver: keys([0, 0.3], [0.22, 1], [0.75, 0.65], [1, 0]),
      alpha: soft ? 0.65 : 1,
      alphaOver: soft ? fade(0.1, 0.4) : 1,
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.8 : 0.6,
      close: shrinkParticles,
      each(p) {
        const gain = smoothStep(0.28, 0.7, thrust());
        p.size *= gain;
        if (gain < 0.01) p.alpha = 0;
      },
    });
  }

  // ---- 7. Dynamic thruster light, subtle ignition feel, and looping engine sound.
  fx.light({
    name: 'light',
    pos: [L * 0.25, 0],
    color: 'primary',
    intensity: (u) => {
      const th = thrust();
      const pulse = flow > 0 ? 0.08 * Math.cos(u * TAU * flow) : 0;
      return (0.25 + (1.35 + pulse) * th) * k;
    },
    radius: L * 1.4 + W * 1.5,
    close: { alpha: keys([0, 1], [0.85, 0]) },
  });

  fx.feel({ at: 0, shake: 0.06 });
  fx.sound('charge', { loop: false, at: 0, volume: 0.45, pitch: 1.15 });
  fx.sound('whoosh', { loop: true, volume: 0.6, pitch: 0.85 });
  fx.sound('whoosh', { when: 'stop', volume: 0.35, pitch: 0.6 });
}

export default defineEffect({
  id: 'vehicle.thruster',
  title: 'Engine thruster',
  category: 'vehicle',
  objects: ['nozzle'],
  use: 'A rocket, jet engine or jetpack flame: place at the nozzle pointing along +x, drive the live "thrust" input (0..1) and call stop() to retract it.',
  find: {
    en: ['thruster', 'rocket flame', 'jet engine', 'afterburner', 'shock diamonds', 'jetpack', 'exhaust plume', 'ion drive'],
    zh: ['推进器', '引擎尾焰', '喷气火焰', '火箭尾焰', '马赫环', '喷射背包', '离子推进'],
  },
  events: ['buff.speed'],
  timing: 'reactive',
  kind: 'flame',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.05,
  center: [1.55, 0],
  // At max maxLength (4.5), nozzleWidth (1.35) and sparks (46), sparks reach ~5.9 along +x (4.35 from center [1.55, 0]).
  extentMax: 4.5,
  elemental: true,
  needs: ['scene-image'],
  source: 'vehicles/shock-diamonds-in-the-plume',
  params: {
    nozzleWidth: { default: 0.84, min: 0.35, max: 1.35, about: 'Width of the engine nozzle and plume base in units.' },
    maxLength: { default: 2.8, min: 1.3, max: 4.5, about: 'Maximum length of the exhaust plume along +x at full thrust, in units.' },
    diamonds: { default: 4, min: 0, max: 8, about: 'Number of bright shock diamonds repeating down the plume; 0 for none.' },
    throttle: { default: 0.85, min: 0, max: 1.0, about: 'Standing thrust level (0..1) when the live thrust input is not set; 0 leaves only the nozzle glow with no plume, diamonds, sparks or wake.' },
    diamondSize: { default: 1.0, min: 0.5, max: 1.7, about: 'Size of each shock diamond inside the plume.' },
    flow: { default: 2, min: 1, max: 5, about: 'Brightness waves passing down the shock diamonds per second; rounded to a whole number so the loop stays seamless.' },
    sparks: { default: 18, min: 0, max: 46, about: 'Hot sparks shedding from the tip per second at high thrust; 0 for none.' },
    shimmer: { default: 1.0, min: 0, max: 2.0, about: 'Strength of the trailing heat shimmer and exhaust wisps behind the tip; 0 for none.' },
  },
  variants: {
    afterburner: {
      about: 'A roaring orange-gold jet afterburner: long wide plume, six fast shock diamonds, heavy tip sparks and strong heat shimmer.',
      colors: ['#ff8c1a', '#c92200', '#ffe066', '#ffffff'],
      params: { nozzleWidth: 0.98, maxLength: 4.0, diamonds: 6, throttle: 1.0, flow: 4, sparks: 42, shimmer: 1.6 },
    },
    ion: {
      about: 'A sleek cyan-blue spacecraft ion drive: narrow long laminar plume with five luminous diamonds and no sparks.',
      colors: ['#26d9ff', '#0c44b8', '#a8f0ff', '#ffffff'],
      params: { nozzleWidth: 0.48, maxLength: 3.6, diamonds: 5, diamondSize: 1.25, flow: 2, sparks: 0, shimmer: 0.6 },
      parts: { sparks: { off: true } },
    },
    jetpack: {
      about: 'A compact golden-orange personal jetpack flame: short lively cone with two large diamonds and crisp sparks.',
      colors: ['#ffaa2b', '#d9480f', '#ffea70'],
      params: { nozzleWidth: 0.55, maxLength: 1.6, diamonds: 2, diamondSize: 1.4, flow: 3, sparks: 24 },
    },
    plasma: {
      about: 'A vivid magenta-violet alien plasma engine: broad thruster with oversized cyan-edged diamonds and rich trailing wisps.',
      colors: ['#d946ef', '#5b14a6', '#38f2ff', '#ffffff'],
      params: { nozzleWidth: 1.18, maxLength: 3.2, diamonds: 4, diamondSize: 1.5, flow: 3, shimmer: 1.8 },
    },
    idle: {
      about: 'A quiet low-throttle pilot flame: short gentle plume with subtle pulsing diamonds and no tip sparks.',
      params: { throttle: 0.25, diamonds: 2, flow: 1, sparks: 0, shimmer: 0.3 },
      parts: { sparks: { off: true } },
    },
    afterglow: {
      about: 'A cooling engine afterglow: a short dark-edged ember plume with no shock diamonds or sparks, and a hot orange nozzle glow that lingers and dims to black after shutdown.',
      colors: ['#ff7a1e', '#2a0c05', '#5a1400', '#ffe2b0'],
      params: { nozzleWidth: 0.84, maxLength: 2.0, diamonds: 0, throttle: 0.6, flow: 1, sparks: 0, shimmer: 0.9 },
      parts: {
        diamonds: { off: true },
        sparks: { off: true },
        nozzle: { size: 1.65, glow: 2, colors: { primary: '#ff8a24', accent: '#3a0b00', core: '#fff0cc' } },
        plume: { opacity: 0.82, colors: { primary: '#ea5410', secondary: '#120401', accent: '#240701' } },
        wake: { size: 1.35, glow: 1.2, colors: { accent: '#ff9a3a', primary: '#7a2410', secondary: '#160604' } },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
