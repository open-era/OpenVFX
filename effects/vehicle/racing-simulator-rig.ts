import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Closing, Fx, Role } from '../../core/index.ts';
import {
  actuatorWhineRings,
  simRigActuators,
  simRigBasePlatform,
  simRigCockpit,
} from '../../shapes/vehicle-racing-simulator-rig.ts';

type Param =
  | 'pitchDepth'
  | 'settleTime'
  | 'platformMass'
  | 'rigScale'
  | 'brakeLoad'
  | 'whineGlow'
  | 'servoSparks'
  | 'wheelTilt';

/** Exact 2.0 s loop period: whole frames at 12 fps (pixel), 15 fps (toon), 30 fps and 60 fps. */
const PERIOD = 2.0;
const ATTACK = 0.26;
const RELEASE = 0.96;
const UP = Math.PI / 2;

function buildRig(fx: Fx<Param>, calm: boolean): void {
  const { pitchDepth, settleTime, platformMass, rigScale, brakeLoad, whineGlow, servoSparks, wheelTilt } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hiRole = (part: string): Role => (own(part) ? 'primary' : 'accent');

  // Braking pitch angle in radians: positive pitches the front-right nose downward and lifts the rear bucket seat.
  const dipAngle = 0.24 * pitchDepth;
  const rigQ = rigScale * 1.18;
  const pivotY = -0.06 * rigQ;
  const baseFloorY = -0.58 * rigQ;

  // Damped harmonic wobble multiplier on brake release (e in [0, 1] over RELEASE = 0.96 s):
  // starts at +1.0 (seamless from braking dip), rocks back negative on rebound, wobbles cleanly and settles to 0 by e = 0.58.
  const wobbleCycles = calm ? 1.0 : 2.1 / Math.sqrt(platformMass);
  const wobbleDecay = 4.6 / Math.max(0.45, settleTime);
  const pitchWobble = (e: number): number => {
    const s = Math.min(1, e / 0.62);
    const fadeOut = 1 - ease.in(Math.max(0, (e - 0.48) / 0.18));
    return Math.exp(-wobbleDecay * s) * Math.cos(wobbleCycles * TAU * s) * fadeOut;
  };
  // Rig holds full size while rocking back and settling through the damped wobble (e in [0, 0.58]), then closes cleanly before 0.84.
  const rigCloseScale = (e: number): number => {
    if (e < 0.58) return 1;
    const u = Math.min(1, (e - 0.58) / 0.24);
    const s = 1 - ease.in(u);
    return s < (flat ? 0.28 : 0.05) ? 0 : s;
  };
  const rigCloseAlpha = (e: number): number => {
    if (flat) return 1;
    if (e < 0.58) return 1;
    return Math.max(0, 1 - ease.in(Math.min(1, (e - 0.58) / 0.24)));
  };
  const rigidClose: Closing = {
    size: rigCloseScale,
    ...(flat ? {} : { alpha: rigCloseAlpha }),
  };
  const pitchClose: Closing = {
    size: rigCloseScale,
    ...(flat ? {} : { alpha: rigCloseAlpha }),
    p: {
      pitch: pitchWobble,
      load: (e) => Math.max(0.15, 1 - ease.out(Math.min(1, e / 0.45))),
    },
  };
  const shrinkSprites: Closing = { size: keys([0, 1], [0.55, 0]) };

  // Subtle loaded hydraulic servo tremor during sustained braking (exact integer cycles per 2.0 s period).
  const loadShiver = (u: number): number => {
    if (calm) return dipAngle;
    const amp = (0.022 / Math.sqrt(platformMass)) * (0.65 + 0.35 * settleTime);
    return dipAngle + amp * Math.sin(u * TAU * 2);
  };
  const loadPulse = (u: number): number => brakeLoad * (0.86 + 0.14 * Math.sin(u * TAU * 2));

  // ---- 1) Heavy fixed steel motion platform floor base & brake-load LED telemetry bar
  fx.shape(simRigBasePlatform, {
    name: 'basePlate',
    loop: false,
    dur: ATTACK,
    pos: [0, 0],
    size: rigQ,
    color: 'secondary',
    color2: 'primary',
    color3: hiRole('basePlate'),
    glow: 0.48,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u * 1.4))) : 0),
    p: {
      scale: (u) => 0.30 + 0.70 * ease.outBack(u),
      mass: platformMass,
      load: (u) => brakeLoad * ease.out(u),
      px,
    },
  });
  fx.shape(simRigBasePlatform, {
    name: 'basePlate',
    at: ATTACK,
    pos: [0, 0],
    size: rigQ,
    color: 'secondary',
    color2: 'primary',
    color3: hiRole('basePlate'),
    glow: 0.48,
    alpha: 1,
    p: {
      scale: 1,
      mass: platformMass,
      load: loadPulse,
      px,
    },
    close: {
      ...rigidClose,
      p: { load: (e) => Math.max(0.15, 1 - ease.out(Math.min(1, e / 0.45))) },
    },
  });

  // ---- 2) Faint acoustic actuator whine waves humming beneath the loaded platform base
  if (whineGlow > 0) {
    const whineQ = rigQ * (0.58 + 0.24 * whineGlow);
    const whinePos: [number, number] = [0.22 * rigQ, baseFloorY + 0.04 * rigQ];
    fx.shape(actuatorWhineRings, {
      name: 'whineWaves',
      at: ATTACK,
      pos: whinePos,
      size: whineQ,
      color: hiRole('whineWaves'),
      color2: 'primary',
      color3: 'secondary',
      glow: 0.85,
      alpha: flat ? 1 : 0.86,
      p: {
        phase: (u) => (calm ? 0.25 : (u * 3) % 1),
        strength: Math.min(1, 0.38 + 0.36 * whineGlow),
        px,
      },
      close: {
        size: (e) => (e < 0.56 ? 1 - 0.35 * (e / 0.56) : 0),
        ...(flat ? {} : { alpha: (e) => Math.max(0, 1 - ease.out(Math.min(1, e / 0.56))) }),
        p: { strength: (e) => Math.max(0, 1 - Math.min(1, e / 0.56)) },
      },
    });
  }

  // ---- 3) Telescoping front, centre & rear hydraulic actuator struts compressing under braking pitch
  fx.shape(simRigActuators, {
    name: 'actuators',
    loop: false,
    dur: ATTACK,
    pos: [0, 0],
    size: rigQ,
    color: 'secondary',
    color2: hiRole('actuators'),
    color3: 'primary',
    glow: 0.52,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u * 1.4))) : 0),
    p: {
      scale: (u) => 0.30 + 0.70 * ease.outBack(u),
      pitch: (u) => dipAngle * ease.inOut(u),
      mass: platformMass,
      load: (u) => brakeLoad * ease.out(u),
      px,
    },
  });
  fx.shape(simRigActuators, {
    name: 'actuators',
    at: ATTACK,
    pos: [0, 0],
    size: rigQ,
    color: 'secondary',
    color2: hiRole('actuators'),
    color3: 'primary',
    glow: 0.52,
    alpha: 1,
    p: {
      scale: 1,
      pitch: loadShiver,
      mass: platformMass,
      load: loadPulse,
      px,
    },
    close: pitchClose,
  });

  // ---- 4) Kinetic braking pitch-dip arc sweeping cleanly around the dipping cockpit nose
  const arcR = 0.78 * rigQ;
  const arcW = (0.058 + 0.036 * brakeLoad) * (flat ? 1.15 : 1);
  const arcColor: Role | readonly Role[] = own('pitchArc')
    ? (soft ? ['secondary', 'primary'] : 'primary')
    : soft
      ? ['secondary', 'primary', 'accent']
      : 'accent';
  fx.ribbon({
    name: 'pitchArc',
    at: ATTACK,
    path: (s, u) => {
      const pAng = loadShiver(u);
      const a0 = 0.34;
      const a1 = -pAng - 0.16;
      const a = a0 + (a1 - a0) * s;
      return [Math.cos(a) * arcR, pivotY + Math.sin(a) * arcR];
    },
    width: arcW,
    taper: (s) => 0.15 + 0.85 * s,
    color: arcColor,
    alpha: flat ? 1 : 0.82,
    glow: 0.88,
    segments: 16,
    close: flat
      ? { size: keys([0, 1], [0.24, 0.5], [0.26, 0]), alpha: keys([0, 1], [0.24, 1], [0.26, 0]) }
      : { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.32, 0]) },
  });

  // ---- 5) Pitching side-profile racing simulator cockpit (bucket seat, wheel, dash screen & brake pedals)
  fx.shape(simRigCockpit, {
    name: 'seatFrame',
    loop: false,
    dur: ATTACK,
    pos: [0, 0],
    size: rigQ,
    color: 'primary',
    color2: 'secondary',
    color3: hiRole('seatFrame'),
    glow: 0.50,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u * 1.4))) : 0),
    p: {
      scale: (u) => 0.30 + 0.70 * ease.outBack(u),
      pitch: (u) => dipAngle * ease.inOut(u),
      load: (u) => brakeLoad * ease.out(u),
      wheel: wheelTilt,
      px,
    },
  });
  fx.shape(simRigCockpit, {
    name: 'seatFrame',
    at: ATTACK,
    pos: [0, 0],
    size: rigQ,
    color: 'primary',
    color2: 'secondary',
    color3: hiRole('seatFrame'),
    glow: 0.50,
    alpha: 1,
    p: {
      scale: 1,
      pitch: loadShiver,
      load: loadPulse,
      wheel: wheelTilt,
      px,
    },
    close: pitchClose,
  });

  // ---- 6) Fine servo/floor dust flecks kicked off the vibrating actuator base and falling under gravity
  const rate = servoSparks > 0 ? Math.max(2, servoSparks * fx.intensity) : 0;
  const fallG = 3.2 * (0.7 + 0.3 * platformMass);
  const sparkColor: Role | readonly Role[] = own('brakeSparks')
    ? ['primary', 'secondary']
    : [hiRole('brakeSparks'), 'primary', 'secondary'];
  const sparkSizeOver = flat ? keys([0, 0.45], [0.16, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.35], [0.16, 1], [0.8, 0.7], [1, 0.2]);
  const sparkAlphaOver = flat ? undefined : fade(0.08, 0.32);

  if (rate > 0) {
    // Opening compression puff when the brake pedal bites.
    fx.sprites({
      name: 'brakeSparks',
      loop: false,
      at: 0.08,
      emit: 0.14,
      sprite: 'mote',
      count: Math.max(4, Math.round(rate * 0.4)),
      life: [0.4, 0.8],
      from: { shape: 'box', w: 0.9 * rigQ, h: 0.14 * rigQ, at: [0.1 * rigQ, baseFloorY + 0.12 * rigQ] },
      dir: UP,
      spread: 2.2,
      speed: [0.75, 1.55],
      gravity: fallG,
      drag: 1.6,
      size: px > 0 ? [0.055, 0.085] : [0.05, 0.09],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: sparkColor,
      glow: 0.8,
    });
    // Sustained stream during braking load: max life (1.0 s) divides PERIOD (2.0 s) cleanly.
    fx.sprites({
      name: 'brakeSparks',
      at: ATTACK,
      sprite: 'mote',
      rate,
      life: [0.45, 1.0],
      from: { shape: 'box', w: 0.96 * rigQ, h: 0.14 * rigQ, at: [0.12 * rigQ, baseFloorY + 0.12 * rigQ] },
      dir: UP,
      spread: 2.3,
      speed: [0.7, 1.55],
      gravity: fallG,
      drag: 1.6,
      size: px > 0 ? [0.055, 0.088] : [0.05, 0.095],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: sparkColor,
      glow: 0.8,
      close: shrinkSprites,
    });
    // Rebound settle puff when the brake pedal releases and the actuators rock back.
    fx.sprites({
      name: 'brakeSparks',
      when: 'stop',
      emit: 0.12,
      sprite: 'mote',
      count: Math.max(4, Math.round(rate * 0.45)),
      life: [0.28, 0.46],
      from: { shape: 'box', w: 0.9 * rigQ, h: 0.14 * rigQ, at: [-0.08 * rigQ, baseFloorY + 0.12 * rigQ] },
      dir: UP,
      spread: 2.3,
      speed: [0.8, 1.6],
      gravity: fallG,
      drag: 1.6,
      size: px > 0 ? [0.055, 0.085] : [0.05, 0.088],
      sizeOver: keys([0, 1], [0.72, 0.85], [1, 0]),
      alphaOver: flat ? undefined : fade(0.06, 0.28),
      color: sparkColor,
      glow: 0.8,
    });
  }

  // ---- 7) Dark-room sim dash & actuator base telemetry glow light
  fx.light({
    name: 'light',
    at: ATTACK,
    pos: [0.2 * rigQ, 0.05 * rigQ],
    color: 'primary',
    radius: rigQ * 2.1,
    intensity: (u) => (0.5 + 0.35 * Math.min(1.4, brakeLoad)) * (0.9 + 0.1 * Math.sin(u * TAU * 2)),
    close: { alpha: (e) => Math.max(0, 1 - ease.in(Math.min(1, e / 0.85))) },
  });

  if (!calm) {
    fx.feel({ at: 0.08, shake: 0.06 * Math.min(1.5, pitchDepth), zoom: 0.015 });
    fx.feel({ when: 'stop', shake: 0.05 });
  }
  fx.sound('whoosh', { at: 0.03, pitch: 0.95, volume: 0.5 });
  fx.sound('charge', { loop: true, at: ATTACK, pitch: 1.1, volume: 0.38 });
  fx.sound('pop', { when: 'stop', pitch: 0.85, volume: 0.55 });
}

export default defineEffect({
  id: 'vehicle.racing-simulator-rig',
  title: 'Racing Simulator Rig',
  category: 'vehicle',
  kind: 'jolt',
  objects: ['basePlate', 'actuators', 'seatFrame'],
  use: 'Play on a racing simulator cockpit or hydraulic vehicle seat while braking: the frame dips forward over telescoping actuators with a servo whine, then rocks back in a damped wobble on release.',
  find: {
    en: ['racing simulator', 'sim rig', 'motion platform', 'brake pitch', 'hydraulic actuator', 'cockpit dip', 'damped wobble', 'bucket seat'],
    zh: ['赛车模拟器', '动感平台', '刹车俯仰', '液压作动器', '阻尼回弹', '驾驶舱'],
  },
  events: ['slide'],
  timing: 'reactive',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 2.45,
  center: [0, -0.18],
  // At rigScale 1.6, whineGlow 1.8, platformMass 1.8: rigQ = 1.89, whineWaves bottom reaches y ≈ -2.97 (2.79 below center) and dust reaches y ≈ -2.6.
  extentMax: 3.5,
  elemental: true,
  params: {
    pitchDepth: {
      default: 1, min: 0.35, max: 1.75,
      about: 'How steeply the seat frame dips forward under braking: 0.35 is a gentle nod, 1.75 a deep hard-braking nose dive.',
    },
    settleTime: {
      default: 1, min: 0.45, max: 1.75,
      about: 'How long the platform rocks back and wobbles after brake release before settling flat.',
    },
    platformMass: {
      default: 1, min: 0.5, max: 1.8,
      about: 'Heaviness of the motion platform base and actuators: low is nimble and quick, high is thick and slow to rebound.',
    },
    rigScale: {
      default: 1.32, min: 0.7, max: 1.6,
      about: 'Overall size of the simulator cockpit, seat frame and hydraulic platform, in units.',
    },
    brakeLoad: {
      default: 1, min: 0.25, max: 1.8,
      about: 'Strength of the brake-load telemetry bar, glowing brake pedal and forward pitch arc.',
    },
    whineGlow: {
      default: 1, min: 0, max: 1.8,
      about: 'Visibility and reach of the acoustic actuator whine arcs pulsing beneath the base: 0 for none.',
    },
    servoSparks: {
      default: 18, min: 0, max: 40,
      about: 'Fine dust and servo flecks shaken off the vibrating base per second to fall under gravity: 0 for none.',
    },
    wheelTilt: {
      default: 1, min: 0.4, max: 1.8,
      about: 'Height and prominence of the direct-drive steering wheel deck and glowing telemetry dash.',
    },
  },
  variants: {
    gtEndurance: {
      about: 'Crimson endurance-GT carbon cockpit with deep threshold braking pitch, heavy steel base and bright telemetry bar.',
      colors: ['#ff3b47', '#2b3242', '#ffd166'],
      params: { pitchDepth: 1.55, platformMass: 1.5, brakeLoad: 1.6, wheelTilt: 1.3 },
    },
    formulaOpen: {
      about: 'Electric-cyan open-wheel formula tub on a light, crisp platform with fast damped rebound and strong servo whine.',
      colors: ['#1ce8ff', '#1b2b52', '#e8fbff'],
      speed: 1.3,
      params: { platformMass: 0.55, settleTime: 0.6, pitchDepth: 1.25, whineGlow: 1.5 },
    },
    rallyGravel: {
      about: 'Dusty amber rally rig on long-travel actuators dipping hard under brakes and kicking up dense falling grit.',
      colors: ['#ff9c2a', '#4a3020', '#fff0a8'],
      speed: 0.9,
      params: { pitchDepth: 1.65, settleTime: 1.55, servoSparks: 36, rigScale: 1.35 },
      shake: 1.6,
    },
    quietPractice: {
      about: 'Muted emerald practice setup with gentle pitch, low load glow, zero servo sparks and whine waves switched off.',
      colors: ['#3ee6a8', '#1c403c', '#d4fff0'],
      params: { pitchDepth: 0.45, brakeLoad: 0.4, servoSparks: 0, whineGlow: 0 },
      parts: { pitchArc: { off: true } },
      volume: 0.5,
    },
    heavyHydraulic: {
      about: 'Oversized industrial hydraulic rig in violet-magenta with heavy base inertia, slow rebound wobble and tall wheel deck.',
      colors: ['#c24dff', '#351c63', '#ffe3ff'],
      speed: 0.85,
      params: { platformMass: 1.75, settleTime: 1.7, rigScale: 1.45, wheelTilt: 1.6, brakeLoad: 1.4 },
      pitch: 0.8,
    },
  },
  source: 'racing-simulator-rig/sim-rig-brake-pitch-dip',
  build(fx) {
    buildRig(fx, false);
  },
  reduced(fx) {
    buildRig(fx, true);
  },
});
