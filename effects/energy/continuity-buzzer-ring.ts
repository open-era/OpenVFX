import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  continuityHaloRing,
  continuityPad,
  continuityProbes,
  continuityTipGlow,
} from '../../shapes/energy-continuity-buzzer-ring.ts';

type Params =
  | 'haloRadius'
  | 'tipGlow'
  | 'ringFade'
  | 'ringWidth'
  | 'echoRings'
  | 'traces'
  | 'sparks'
  | 'specks';

const DURATION = 0.54;
// Quad padding so the expanding continuity ring, acoustic dashes and soft glow never clip the quad edge.
const ROOM = 1.36;

/** Shared builder for full and reduced-motion versions (`calm` stills probe bounce and camera feel). */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.haloRadius;
  const tipGlow = fx.p.tipGlow;
  const ringFade = fx.p.ringFade;
  const ringWidth = fx.p.ringWidth;
  const echoRings = Math.max(1, Math.round(fx.p.echoRings));
  const traces = Math.max(0, Math.round(fx.p.traces));
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const solidFlag = flat ? 1 : 0;
  const phase = fx.rand.next();

  // ---- 1. PCB copper solder pad & radiating circuit traces lit by the continuity pulse
  const padDur = Math.min(0.47, Math.max(0.3, 0.41 * ringFade));
  const padQuad = Math.max(0.95, R * 0.9);
  const padScale = (u: number): number => {
    if (u < 0.12) return 0.35 + 0.65 * ease.outCubic(u / 0.12);
    if (u < 0.78) return 1;
    const s = 1 - ease.inCubic(Math.min(1, (u - 0.78) / 0.22));
    return flat && s < 0.24 ? 0 : s;
  };
  fx.shape(continuityPad, {
    name: 'pcbPad',
    at: 0,
    dur: padDur,
    facing: 'floor',
    size: (u) => padQuad * padScale(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.56 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.95], [0.76, 0.9], [1, 0]),
    p: {
      padR: 0.24,
      traces,
      pulse: ramp(0, 1, ease.outCubic),
      solid: solidFlag,
      phase,
    },
  });

  // ---- 2. Twin tapered steel probe tips touching down onto the copper pad
  const probeDur = Math.min(0.45, Math.max(0.28, 0.38 * ringFade));
  const probeQuad = Math.max(1.12, R * 1.12);
  const probeSize = (u: number): number => {
    if (u < 0.76) return probeQuad;
    const s = 1 - ease.inCubic(Math.min(1, (u - 0.76) / 0.24));
    return flat && s < 0.24 ? 0 : probeQuad * s;
  };
  const probeParams = {
    gap: (u: number): number => {
      if (calm) return 0.025;
      if (u < 0.14) return 0.22 * (1 - ease.outCubic(u / 0.14));
      if (u < 0.68) return 0.012;
      return 0.012 + 0.36 * ease.inCubic((u - 0.68) / 0.32);
    },
    len: 0.76,
    solid: solidFlag,
  };
  // The probes stand upright over the pad; a shaded rear slice gives each steel needle real thickness in depth
  // and hides behind the identical front face in 2D.
  fx.shape(continuityProbes, {
    name: 'probes',
    at: 0,
    dur: probeDur,
    pos: [0, 0, -0.12],
    facing: 'upright',
    size: probeSize,
    color: 'secondary',
    color2: 'secondary',
    color3: 'secondary',
    glow: 0,
    alpha: keys([0, 0], [0.12, 0], [0.14, 0.9], [0.78, 0.9], [0.8, 0]),
    p: probeParams,
  });
  fx.shape(continuityProbes, {
    name: 'probes',
    at: 0,
    dur: probeDur,
    pos: [0, 0, 0],
    facing: 'upright',
    size: probeSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.52 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 1], [0.78, 1], [1, 0]),
    p: probeParams,
  });

  // ---- 3. Contact tip flash & 4-point electrical glint right where the probes meet the copper pad
  const flashDur = Math.min(0.38, Math.max(0.18, 0.26 * ringFade));
  const flashQuad = (0.48 + 0.32 * tipGlow) * Math.min(1.25, 0.65 + 0.28 * R);
  fx.shape(continuityTipGlow, {
    name: 'tipFlash',
    at: 0.02,
    dur: flashDur,
    pos: [0, 0, 0.06],
    facing: 'upright',
    size: (u) => {
      const env = keys([0, 0.3], [0.14, 1], [0.55, 0.72], [0.95, 0], [1, 0])(u);
      return flat && env < 0.16 ? 0 : flashQuad * env;
    },
    rot: calm ? 0 : ramp(0, 0.35, ease.out),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 1 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 1], [0.5, 0.85], [1, 0]),
    p: {
      radius: 0.66,
      glowStr: tipGlow,
      solid: solidFlag,
    },
  });

  // ---- 4. Expanding continuity buzzer halo rings spreading over the solder mask
  // At default ringFade=1, the primary ring spreads and fades in ~0.34 s (a third of a second, matching the cue).
  const baseRingDur = Math.min(0.42, Math.max(0.2, 0.33 * ringFade));
  const ringStep = echoRings > 1 ? Math.min(0.06, (0.46 - baseRingDur) / (echoRings - 1)) : 0;
  const ringQuad = R * ROOM;
  const ringRoles = [
    ['primary', 'accent'],
    ['accent', 'secondary'],
    ['secondary', 'primary'],
  ] as const;

  for (let i = 0; i < echoRings; i += 1) {
    const at = 0.02 + i * Math.max(0.028, ringStep);
    const dur = Math.min(0.48 - at, baseRingDur * (1 - i * 0.07));
    if (dur >= 0.12) {
      const [mainRole, dashRole] = ringRoles[i % 3] ?? ringRoles[0];
      const baseW = Math.min(
        0.18,
        (0.084 * ringWidth * (1 - i * 0.1) * (flat ? Math.max(1.28, chunk * 0.85) : 1)) / (ROOM / 1.25),
      );
      fx.shape(continuityHaloRing, {
        name: 'haloRing',
        at,
        dur,
        facing: 'floor',
        size: ringQuad,
        color: mainRole,
        color2: 'core',
        color3: dashRole,
        glow: soft ? 0.95 : 0,
        alpha: flat ? 1 : keys([0, 0], [0.12, 1], [0.62, 0.82], [1, 0]),
        p: {
          radius: ramp(0.14 / ROOM, 0.88 / ROOM, ease.outCubic),
          width: (u) => {
            const env = keys([0, 0.45], [0.14, 1], [0.58, 0.78], [0.94, 0], [1, 0])(u);
            return baseW * env;
          },
          solid: solidFlag,
          phase: (phase + i * 0.21) % 1,
        },
      });
    }
  }

  // ---- 5. Crisp micro contact sparks popping off the copper pad
  // Positive downward gravity so sparks arc naturally and respond to gravity: 0 and wind.
  if (fx.p.sparks > 0) {
    const sparkCount = Math.max(1, Math.round(fx.p.sparks * fx.intensity));
    const sparkSizeOver = pix
      ? keys([0, 0.5], [0.18, 1], [0.72, 0.65], [1, 0])
      : keys([0, 0.45], [0.18, 1], [0.78, 0.65], [1, 0.15]);
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: 0.02,
      emit: 0.05,
      count: sparkCount,
      life: [0.14, 0.3],
      from: { shape: 'ring', r: 0.18 * R },
      depthOffset: 0.45,
      speed: [2.6 * Math.min(1.3, R * 0.8), 5.6 * Math.min(1.3, R * 0.8)],
      drag: 4.8,
      gravity: 3.8,
      size: [0.048, 0.082],
      aspect: [2.4, 4.2],
      sizeOver: sparkSizeOver,
      alphaOver: pix ? undefined : fade(0.06, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 6. Fine flux shimmer specks lifting softly off the heated contact pad
  // Buoyant negative gravity so specks rise gently and respond to gravity: 0 and wind.
  if (fx.p.specks > 0) {
    const speckCount = Math.max(1, Math.round(fx.p.specks * fx.intensity));
    const speckSizeOver = pix
      ? keys([0, 0.35], [0.2, 1], [0.74, 0.65], [1, 0])
      : keys([0, 0.3], [0.2, 1], [0.8, 0.7], [1, 0.15]);
    fx.sprites({
      name: 'specks',
      sprite: 'mote',
      at: 0.04,
      emit: 0.1,
      count: speckCount,
      life: [0.2, 0.36],
      from: { shape: 'disc', r: 0.32 * R },
      depthOffset: 0.45,
      speed: [0.55 * R, 1.25 * R],
      drag: 2.6,
      gravity: -2.6,
      size: [0.052, 0.095],
      sizeOver: speckSizeOver,
      alphaOver: pix ? undefined : fade(0.1, 0.4),
      color: ['core', 'primary', 'secondary'],
      glow: 1,
    });
  }

  // ---- 7. Contact light, tactile feel and continuity buzzer sounds
  fx.light({
    name: 'light',
    at: 0.01,
    dur: Math.min(0.48, Math.max(0.24, 0.36 * ringFade)),
    color: 'primary',
    intensity: keys([0, 0], [0.1, 1.35 * k * (0.7 + 0.3 * tipGlow)], [0.45, 0.75 * k], [1, 0]),
    radius: R * 2.8 + 0.6,
  });

  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.05, hitstop: 15, zoom: 0.015 });
  }

  fx.sound('zap', { at: 0, volume: 0.45, pitch: 1.85 });
  fx.sound('coin', { at: 0.02, volume: 0.56, pitch: 1.65 });
}

export default defineEffect({
  id: 'energy.continuity-buzzer-ring',
  title: 'Continuity Buzzer Ring',
  category: 'energy',
  source: 'continuity-buzzer-ring/probe-tip-copper-halo',
  use: 'Two steel probe tips touch a copper circuit pad and bloom a crisp continuity light ring across the board. Play it on electrical connections, circuit checks, puzzle locks or ping impacts.',
  find: {
    en: [
      'continuity buzzer',
      'probe tip',
      'copper pad',
      'circuit ping',
      'multimeter',
      'contact ring',
      'pcb pulse',
      'electric beep',
    ],
    zh: ['通断测试', '探针接触', '铜焊盘', '电路脉冲', '蜂鸣光环', '万用表'],
  },
  events: ['ui.confirm', 'ui.ready', 'hit.blocked'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  // At haloRadius 2.2 with ROOM 1.36, the expanding ring quad reaches 2.99 units; sparks stay inside 3.2.
  extentMax: 3.2,
  elemental: true,
  params: {
    haloRadius: {
      default: 1.35,
      min: 0.7,
      max: 2.2,
      about: 'Maximum radius in units that the continuity light ring spreads across the board.',
    },
    tipGlow: {
      default: 1,
      min: 0.25,
      max: 2,
      about: 'Size and brightness of the electrical glint blooming where the probe tips meet the pad.',
    },
    ringFade: {
      default: 1,
      min: 0.45,
      max: 1.65,
      about: 'How long the expanding light ring lingers before fading out: 0.45 snaps shut quickly, 1.65 lingers longer.',
    },
    ringWidth: {
      default: 1,
      min: 0.45,
      max: 1.9,
      about: 'Thickness of the continuity light ring: 0.45 a fine crisp halo, 1.9 a broad luminous wave.',
    },
    echoRings: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Number of staggered beep-wave rings blooming from the contact point; rounded to a whole number.',
    },
    traces: {
      default: 6,
      min: 0,
      max: 8,
      about: 'Number of circuit board traces radiating from the copper pad that light up on contact; 0 leaves a bare pad. Rounded to a whole number.',
    },
    sparks: {
      default: 10,
      min: 0,
      max: 28,
      about: 'Tiny contact sparks popping off the copper pad at touchdown; 0 for none.',
    },
    specks: {
      default: 8,
      min: 0,
      max: 22,
      about: 'Fine flux shimmer specks lifting off the contact point; 0 for none.',
    },
  },
  variants: {
    shortCircuit: {
      about: 'A hot dead-short alert: four wide crimson-amber alarm rings, heavy bright tip arc and a burst of flying sparks.',
      colors: ['#ff4d3d', '#8c1d18', '#ffd24a', '#fff7db'],
      params: { haloRadius: 1.95, tipGlow: 1.85, echoRings: 4, ringWidth: 1.6, sparks: 26, traces: 8 },
    },
    microTouch: {
      about: 'A delicate surface-mount tap: a single thin cyan ring on a bare pad with quick fade and no sparks.',
      colors: ['#5cf0ff', '#1b6e8c', '#b8fffa', '#ffffff'],
      speed: 1.3,
      params: { haloRadius: 0.82, ringFade: 0.55, ringWidth: 0.55, echoRings: 1, traces: 0, sparks: 0, specks: 4 },
    },
    copperBench: {
      about: 'A classic green-and-copper workbench check: emerald solder-mask halo with warm copper traces and lingering glow.',
      colors: ['#4dff9a', '#d98a36', '#a8ffd0', '#ffffff'],
      params: { haloRadius: 1.55, ringFade: 1.45, traces: 8, echoRings: 3, specks: 16 },
    },
    silentProbe: {
      about: 'A quiet visual-only logic check: crisp violet pulse rings with muted sound and no sparks or specks.',
      colors: ['#b47aff', '#48288a', '#63f0ff', '#f5ebff'],
      volume: 0,
      params: { echoRings: 2, ringWidth: 1.25, sparks: 0, specks: 0, traces: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
