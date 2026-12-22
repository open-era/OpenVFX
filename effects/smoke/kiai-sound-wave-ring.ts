import { bump, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  dojoBreathRow,
  dojoCentralHaze,
  dojoPlankFloor,
  kiaiShoutRing,
} from '../../shapes/smoke-kiai-sound-wave-ring.ts';

type Params =
  | 'breathCount'
  | 'hazeDensity'
  | 'warmTint'
  | 'dojoRadius'
  | 'driftSpeed'
  | 'shoutReach'
  | 'plankCount'
  | 'vapourPuffs';

// Two-second seamless period: whole number of drawings in 15 fps toon (30) and 12 fps pixel (24).
const PERIOD = 2;
const RELEASE = 0.55;
const DOJO_UV = 0.68;
const SHOUT_UV = 0.72;

function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.dojoRadius;
  const shoutR = fx.p.shoutReach;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const breaths = Math.max(2, Math.min(7, Math.round(fx.p.breathCount)));
  const cycles = Math.max(1, Math.min(3, Math.round(fx.p.driftSpeed)));
  const planks = Math.max(3, Math.min(10, Math.round(fx.p.plankCount)));
  const dojoQuad = (R * k) / DOJO_UV;
  const shoutQuad = (shoutR * k) / SHOUT_UV;

  // Clean closing curves when stop() fires: the shout breaks the hanging mist open from the centre outward!
  const closeFloor = {
    size: keys([0, 1], [0.16, 1], [0.56, 0]),
    ...(flat ? {} : { alpha: keys([0, 1], [0.58, 0]) }),
  };
  const closeBreak = {
    size: keys([0, 1], [0.22, 1.12], [0.6, 0]),
    ...(flat ? {} : { alpha: keys([0, 1], [0.58, 0]) }),
    p: {
      split: ramp(0, 1.35, ease.outCubic),
    },
  };

  // ---- 1. Grounded wooden dojo floor patch with parallel plank seams and border rim.
  fx.shape(dojoPlankFloor, {
    name: 'dojoFloor',
    space: 'ground',
    dur: PERIOD,
    size: dojoQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0.2,
    close: closeFloor,
    p: {
      radius: DOJO_UV,
      planks,
      warm: fx.p.warmTint,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Quiet breath-focus ring on the floor while sustained; explodes into the kiai shockwave ring on stop().
  fx.shape(kiaiShoutRing, {
    name: 'kiaiRing',
    space: 'ground',
    dur: PERIOD,
    size: dojoQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.65,
    close: { size: keys([0, 1], [0.25, 0]), ...(flat ? {} : { alpha: keys([0, 1], [0.25, 0]) }) },
    p: {
      radius: (u) => DOJO_UV * (0.44 + (calm ? 0 : 0.08 * (0.5 - 0.5 * Math.cos(u * cycles * TAU)))),
      width: 0.024 * chunk,
      strength: (u) => (flat ? 1 : 0.45 + 0.35 * (0.5 - 0.5 * Math.cos(u * cycles * TAU))),
      harmonic: 0,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Thickening central warm breath haze hanging over the middle of the floor until the shout breaks it apart.
  fx.shape(dojoCentralHaze, {
    name: 'breathHaze',
    dur: PERIOD,
    size: dojoQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.5,
    close: closeBreak,
    p: {
      radius: DOJO_UV * 0.62,
      density: fx.p.hazeDensity,
      warm: fx.p.warmTint,
      cycles,
      split: 0,
      calm: calm ? 1 : 0,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Row of standing students' warm breath clouds drawn clearly along the lower dojo edge drifting upward into the haze.
  fx.shape(dojoBreathRow, {
    name: 'breathRow',
    dur: PERIOD,
    size: dojoQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.55,
    close: closeBreak,
    p: {
      radius: DOJO_UV,
      count: breaths,
      density: fx.p.hazeDensity,
      warm: fx.p.warmTint,
      cycles,
      split: 0,
      calm: calm ? 1 : 0,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Drifting warm breath puffs rising gently in the cold dojo air under real buoyant (negative) gravity.
  // Longest life 1.0 s divides PERIOD (2 s) cleanly for seamless loops.
  if (fx.p.vapourPuffs >= 1) {
    fx.sprites({
      name: 'breathPuffs',
      sprite: 'puff',
      rate: fx.p.vapourPuffs * fx.intensity,
      life: [0.5, 1.0],
      from: { shape: 'arc', r: R * 0.62, a0: -Math.PI * 0.85, a1: -Math.PI * 0.15 },
      dir: Math.PI * 0.5,
      spread: 1.2,
      speed: [0.22, 0.55],
      pull: { to: [0, 0.08], over: (u) => ease.inOut(u) * 0.72 },
      drag: 1.8,
      gravity: -2.8,
      size: [0.095 * (pixel ? 0.8 : 1), 0.175 * (pixel ? 0.86 : 1)],
      sizeOver: bump(0.35),
      ...(flat ? {} : { alphaOver: fall(0.32) }),
      color: ['core', 'primary', 'accent'],
      glow: 0.5,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- 6. On stop(): KIAI SHOUT! Acoustic sound-wave ring bursts outward and scatters the breath clouds apart!
  fx.shape(kiaiShoutRing, {
    name: 'kiaiRing',
    when: 'stop',
    space: 'ground',
    dur: RELEASE * 0.78,
    size: shoutQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.95,
    p: {
      radius: ramp(SHOUT_UV * 0.18, SHOUT_UV, ease.outCubic),
      width: (u) => {
        const w0 = 0.068 * chunk;
        return flat ? w0 * Math.max(0, 1 - ease.in(u)) : w0 * (0.25 + 0.75 * (1 - u));
      },
      strength: keys([0, 0.95], [0.15, 1], [0.92, 0]),
      harmonic: 1,
      solid: flat ? 1 : 0,
    },
  });

  if (fx.p.vapourPuffs >= 1) {
    fx.sprites({
      name: 'breathPuffs',
      when: 'stop',
      sprite: 'puff',
      count: Math.max(5, Math.round(fx.p.vapourPuffs * 0.7 * k)),
      emit: 0.05,
      life: [0.2, 0.4],
      from: { shape: 'ring', r: R * 0.25 },
      speed: [2.2, 4.4],
      drag: 3.6,
      gravity: -2.6,
      size: [0.095 * (pixel ? 0.82 : 1), 0.17 * (pixel ? 0.88 : 1)],
      sizeOver: fall(0.25),
      ...(flat ? {} : { alphaOver: fall(0.35) }),
      color: ['core', 'accent', 'primary'],
      glow: 0.75,
    });
  }

  // ---- 7. Light, kiai shout camera feel, and dojo audio cues.
  fx.light({
    name: 'breathHaze',
    dur: PERIOD,
    color: 'accent',
    intensity: (u) => (0.65 + 0.3 * Math.cos(u * cycles * TAU)) * fx.p.warmTint,
    radius: R * 2.1,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });
  fx.light({
    name: 'kiaiRing',
    when: 'stop',
    dur: RELEASE * 0.7,
    color: 'core',
    intensity: ramp(1.8, 0, ease.outCubic),
    radius: shoutR * 2.4,
  });

  fx.sound('sweep', { at: 0.04, pitch: 0.85, volume: 0.35 });
  fx.sound('heavy', { when: 'stop', pitch: 1.15, volume: 0.85 });
  fx.sound('whoosh', { when: 'stop', at: 0.04, pitch: 1.25, volume: 0.65 });
  if (!calm) {
    fx.feel({ when: 'stop', shake: 0.12, zoom: 0.025 });
  }
}

export default defineEffect({
  id: 'smoke.kiai-sound-wave-ring',
  title: 'Kiai Sound Wave Ring',
  category: 'smoke',
  kind: 'vapour',
  objects: ['dojoFloor', 'breathRow'],
  use: 'Warm breath clouds gather from a row of still figures in a cold wooden dojo and drift toward the centre of the floor, hanging in a thickening haze until a kiai shout ring breaks them apart on stop.',
  find: {
    en: [
      'kiai shout',
      'dojo breath',
      'breath haze',
      'sound wave ring',
      'martial arts focus',
      'gathering mist',
      'sonic burst',
      'cold air breath',
    ],
    zh: ['气合声波', '道场呼吸雾', '聚气白雾', '声波冲击环', '吐息寒雾', '蓄力呐喊'],
  },
  events: ['charge.gather', 'weather.fog', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.03,
  extent: 2.5,
  extentMax: 3.45,
  elemental: true,
  params: {
    breathCount: {
      default: 5,
      min: 2,
      max: 7,
      about: 'Number of standing students whose warm breath clouds gather along the dojo floor row.',
    },
    hazeDensity: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Thickness and billow size of the gathering breath clouds and central hanging mist.',
    },
    warmTint: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'Warmth and inner glow strength of the breath clouds against the cold wooden dojo air.',
    },
    dojoRadius: {
      default: 1.65,
      min: 1.0,
      max: 2.2,
      about: 'Radius of the wooden dojo floor circle and standing breath row in effect units.',
    },
    driftSpeed: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Breath gathering cycles per 2 s period (rounded to a whole number): 1 is calm and steady, 3 brisk.',
    },
    shoutReach: {
      default: 1.85,
      min: 1.1,
      max: 2.45,
      about: 'Outer radius reached by the kiai sound wave ring when the shout breaks the haze apart on stop.',
    },
    plankCount: {
      default: 6,
      min: 3,
      max: 10,
      about: 'Number of wooden dojo floorboard planks visible beneath the gathering breath haze.',
    },
    vapourPuffs: {
      default: 12,
      min: 0,
      max: 24,
      about: 'Soft warm breath puffs drifting inward and rising in cold air per second; 0 for none.',
    },
  },
  variants: {
    winterDawn: {
      about: 'A freezing winter morning dojo with seven standing students, dense frosty-cyan breath clouds and a wide kiai shockwave.',
      colors: ['#9be7ff', '#284566', '#ffd27d', '#ffffff'],
      params: { breathCount: 7, hazeDensity: 1.6, warmTint: 1.5, shoutReach: 2.3 },
    },
    lanternDojo: {
      about: 'A warm cedar evening hall in amber and vermilion with heavy golden hanging haze over fine timber floorboards.',
      colors: ['#ffaa4c', '#5e2c14', '#ff5733', '#fff4d6'],
      params: { warmTint: 1.75, hazeDensity: 1.45, plankCount: 8, driftSpeed: 1 },
    },
    quietSpar: {
      about: 'A compact two-student face-off with lighter mist, smaller floor footprint and a restrained release.',
      scale: 0.78,
      params: { breathCount: 2, dojoRadius: 1.15, hazeDensity: 0.65, vapourPuffs: 6 },
      volume: 0.6,
      shake: 0.4,
    },
    stormKiai: {
      about: 'An intense rapid-breathing muster in electric indigo and cyan that breaks open with a wide, forceful sonic shockwave.',
      colors: ['#8c6eff', '#261754', '#5ef2ff', '#ffffff'],
      params: { driftSpeed: 3, shoutReach: 2.4, vapourPuffs: 22, hazeDensity: 1.3 },
    },
    stillAir: {
      about: 'Clean gathering breath clouds over the wooden dojo floor without loose drifting vapour puffs.',
      params: { vapourPuffs: 0, breathCount: 4, warmTint: 1.2 },
      parts: { breathPuffs: { off: true } },
    },
    warmAirWaves: {
      about: 'Clean pulsing and widening warm golden air wave rings with the dojo floor, haze and bright flash removed.',
      colors: ['#e87a3d', '#7a3b1c', '#ffb84d', '#ffe2a8'],
      speed: 0.8,
      glow: 0.25,
      volume: 0.5,
      shake: 0,
      params: { dojoRadius: 2.0, shoutReach: 2.2, driftSpeed: 2, vapourPuffs: 0 },
      parts: {
        dojoFloor: { off: true },
        breathRow: { off: true },
        breathHaze: { off: true },
        breathPuffs: { off: true },
        kiaiRing: { off: false },
      },
    },
    amberEveningMist: {
      about: 'Thickening warm amber evening mist bank that swells gently in dusk tones with no dojo floor or sound ring.',
      colors: ['#d98218', '#4a2106', '#8f3b0c', '#ffbf00'],
      speed: 0.7,
      glow: 0.2,
      volume: 0.4,
      shake: 0,
      params: { hazeDensity: 1.75, warmTint: 0.75, dojoRadius: 2.0, driftSpeed: 1, vapourPuffs: 0 },
      parts: {
        dojoFloor: { off: true },
        breathRow: { off: true },
        kiaiRing: { off: true },
        breathPuffs: { off: true },
        breathHaze: { off: false, stretch: [1.3, 0.78] },
      },
    },
    faintSoundRing: {
      about: 'A faint, pale silver-white outward sound wave ring with all dojo floor and breath mist layers removed.',
      colors: ['#b8cdd9', '#5a7385', '#dceaf2', '#f2f7fa'],
      opacity: 0.42,
      scale: 0.88,
      speed: 1.05,
      glow: 0.08,
      volume: 0.25,
      shake: 0,
      params: { dojoRadius: 1.05, shoutReach: 2.25, driftSpeed: 1, vapourPuffs: 0 },
      parts: {
        dojoFloor: { off: true },
        breathRow: { off: true },
        breathHaze: { off: true },
        breathPuffs: { off: true },
        kiaiRing: { off: false },
      },
    },
    soundDistortionRing: {
      about: 'A crisp, translucent cyan-indigo expanding sound distortion ring that ripples swiftly outward with no dojo or breath elements.',
      colors: ['#5078c8', '#15223d', '#88e6ff', '#ffffff'],
      opacity: 0.78,
      scale: 0.96,
      speed: 1.3,
      glow: 0.35,
      volume: 0.55,
      shake: 0,
      params: { dojoRadius: 1.48, shoutReach: 2.32, driftSpeed: 3, vapourPuffs: 0 },
      parts: {
        dojoFloor: { off: true },
        breathRow: { off: true },
        breathHaze: { off: true },
        breathPuffs: { off: true },
        kiaiRing: { off: false },
      },
    },
    bellTollFog: {
      about: 'A cool silver-grey fog bank hanging over bare ground that a wide ringing bell shockwave sweeps clear from the centre on stop.',
      colors: ['#a9bccd', '#1c2a38', '#6d8399', '#dce8f3'],
      saturation: 0.8,
      speed: 0.85,
      glow: 0.3,
      volume: 0.55,
      pitch: 0.82,
      shake: 0.35,
      sounds: { sweep: 'hum', heavy: 'chime', whoosh: 'chime' },
      params: { dojoRadius: 2.0, hazeDensity: 1.55, warmTint: 0.28, driftSpeed: 1, shoutReach: 2.4, vapourPuffs: 0 },
      parts: {
        dojoFloor: { off: true },
        breathRow: { off: true },
        breathPuffs: { off: true },
        breathHaze: { off: false, stretch: [1.3, 0.78] },
        kiaiRing: { off: false },
      },
    },
  },
  source: 'kiai-sound-wave-ring/dojo-breath-gathering-haze',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
