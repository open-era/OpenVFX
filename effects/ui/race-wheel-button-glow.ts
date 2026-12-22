import { defineEffect, ease, fade, fall, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { thumbKey, wheelSpoke } from '../../shapes/ui-race-wheel-button-glow.ts';

type Param =
  | 'pressDepth'
  | 'glowPeak'
  | 'fadeTail'
  | 'keySize'
  | 'ringWidth'
  | 'pulseBeats'
  | 'sparkRate'
  | 'emberMotes';

// 2 s period = 30 drawings at 15 fps (toon) and 24 drawings at 12 fps (pixel): seamless in stepped themes.
const PERIOD = 2;
const OPEN = 0.28;
const RELEASE = 0.52;

/** Clean solid close curve parameterized by `fadeTail` (0.4..1.8 -> closes between 42% and 78% of RELEASE). */
function makeShut(fadeTail: number, flat: boolean): (e: number) => number {
  const stopFrac = Math.min(0.78, Math.max(0.40, 0.34 + 0.24 * fadeTail));
  return (e) => {
    const v = 1 - ease.in(Math.min(1, e / stopFrac));
    return flat && v < 0.28 ? 0 : v;
  };
}

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const pressDepth = fx.p.pressDepth;
  const glowPeak = fx.p.glowPeak * (0.88 + 0.12 * k);
  const fadeTail = fx.p.fadeTail;
  const keySize = fx.p.keySize * (0.9 + 0.1 * k);
  const ringW = fx.p.ringWidth;
  const beats = calm ? 1 : Math.max(1, Math.round(fx.p.pulseBeats));
  const sparkRate = fx.p.sparkRate;
  const moteRate = fx.p.emberMotes;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Live reactive input: a game calls handle.set('press', 0..1) while held to modulate press depth and glow live.
  const livePress = (): number => Math.max(0.25, Math.min(1.5, fx.input('press', 1)));
  const breathe = calm ? () => 0.5 : pulse(beats);
  const shut = makeShut(fadeTail, flat);
  const shrinkOut = { size: keys([0, 1], [Math.min(0.44, 0.16 + 0.14 * fadeTail), 0]) };

  const spokeSize = 1.32 * keySize;
  const capSize = 0.72 * keySize;
  const capZ = (dep: number): number => (0.28 - 0.08 * Math.min(1.6, dep)) * keySize;
  const closeSlice = flat ? { size: shut } : { size: shut, alpha: keys([0, 1], [0.22, 0.35], [0.5, 0]) };

  // ---- 1. Spoke: contoured left steering-wheel spoke & recessed button socket holding the round key.
  const spokeColors = {
    color: own('spoke') ? ('primary' as Role) : ('secondary' as Role),
    color2: 'primary' as Role,
    color3: own('spoke') ? ('secondary' as Role) : ('accent' as Role),
  };
  // Layered backing slices give the steering-wheel rim and spoke solid 3D thickness behind the lit front plate.
  for (const [dz, back] of [[-0.28, 1], [-0.19, 0.67], [-0.09, 0.33]] as const) {
    fx.shape(wheelSpoke, {
      name: 'spoke',
      loop: false,
      dur: OPEN,
      pos: [0, 0, dz * keySize],
      facing: 'upright',
      size: spokeSize,
      ...spokeColors,
      alpha: flat ? 1 : ramp(0.4, 1, ease.out),
      glow: 0,
      p: { scale: ramp(0.75, 1, ease.outBack), glowLip: 0, back },
    });
  }
  fx.shape(wheelSpoke, {
    name: 'spoke',
    loop: false,
    dur: OPEN,
    pos: [0, 0, 0],
    facing: 'upright',
    size: spokeSize,
    ...spokeColors,
    alpha: flat ? 1 : ramp(0.4, 1, ease.out),
    glow: soft ? 0.28 : 0,
    p: { scale: ramp(0.75, 1, ease.outBack), glowLip: ramp(1.4 * glowPeak, 0.7 * glowPeak, ease.out), back: 0 },
  });
  for (const [dz, back] of [[-0.28, 1], [-0.21, 0.75], [-0.14, 0.5], [-0.07, 0.25]] as const) {
    fx.shape(wheelSpoke, {
      name: 'spoke',
      at: OPEN,
      pos: [0, 0, dz * keySize],
      facing: 'upright',
      size: spokeSize,
      ...spokeColors,
      glow: 0,
      p: { scale: 1, glowLip: 0, back },
      close: closeSlice,
    });
  }
  fx.shape(wheelSpoke, {
    name: 'spoke',
    at: OPEN,
    pos: [0, 0, 0],
    facing: 'upright',
    size: spokeSize,
    ...spokeColors,
    glow: soft ? 0.28 : 0,
    p: { scale: 1, glowLip: (u) => (0.55 + 0.35 * breathe(u)) * glowPeak * livePress(), back: 0 },
    close: { size: shut },
  });

  // ---- 2. Key cap: the round backlit button depressing under the thumb, flaring white then settling into a warm hold glow.
  const keyColors = {
    color: 'primary' as Role,
    color2: hot('keyCap'),
    color3: own('keyCap') ? ('secondary' as Role) : ('accent' as Role),
  };
  const rwNorm = Math.min(0.22, 0.11 * ringW);
  const openDep = (u: number): number => pressDepth * ease.outCubic(Math.min(1, u / 0.45)) * livePress();
  const holdDep = (): number => pressDepth * livePress();
  for (const [frac, back] of [[0.33, 0.85], [0.67, 0.45]] as const) {
    fx.shape(thumbKey, {
      name: 'keyCap',
      loop: false,
      dur: OPEN,
      pos: (u) => [0, 0, frac * capZ(openDep(u))],
      facing: 'upright',
      size: capSize,
      ...keyColors,
      alpha: flat ? 1 : ramp(0.5, 1, ease.out),
      glow: 0,
      p: { scale: keys([0, 0.88], [0.28, 1.06], [1, 1]), depress: openDep, flare: 0, ringW: rwNorm, breath: 0, back },
    });
  }
  fx.shape(thumbKey, {
    name: 'keyCap',
    loop: false,
    dur: OPEN,
    pos: (u) => [0, 0, capZ(openDep(u))],
    facing: 'upright',
    size: capSize,
    ...keyColors,
    alpha: flat ? 1 : ramp(0.5, 1, ease.out),
    glow: soft ? 0.85 : 0,
    p: {
      scale: keys([0, 0.88], [0.28, 1.06], [1, 1]),
      depress: openDep,
      // Flares bright white-hot on thumb press, then settles smoothly into the dimmer standing hold glow!
      flare: keys([0, 1.4], [0.24, 1.5], [1, 0]),
      ringW: rwNorm,
      breath: 0,
      back: 0,
    },
  });
  for (const [frac, back] of [[0.25, 0.9], [0.52, 0.58], [0.78, 0.3]] as const) {
    fx.shape(thumbKey, {
      name: 'keyCap',
      at: OPEN,
      pos: () => [0, 0, frac * capZ(holdDep())],
      facing: 'upright',
      size: capSize,
      ...keyColors,
      glow: 0,
      p: { scale: 1, depress: holdDep, flare: 0, ringW: rwNorm, breath: 0, back },
      close: closeSlice,
    });
  }
  fx.shape(thumbKey, {
    name: 'keyCap',
    at: OPEN,
    pos: () => [0, 0, capZ(holdDep())],
    facing: 'upright',
    size: capSize,
    ...keyColors,
    glow: soft ? 0.58 : 0,
    p: {
      scale: 1,
      depress: holdDep,
      flare: 0,
      ringW: rwNorm,
      breath: (u) => breathe(u) * livePress(),
      back: 0,
    },
    close: { size: shut, p: { depress: keys([0, 1], [0.4, 0]) } },
  });

  // ---- 3. Press flare: the crisp white-hot expanding ring on initial thumb press + subtle lift-off ring on stop.
  const flareSize = (0.92 + 0.38 * glowPeak) * keySize;
  const flareColor: Role = own('pressFlare') ? 'primary' : 'accent';
  if (flat) {
    fx.shape(solidRing, {
      name: 'pressFlare',
      loop: false,
      dur: 0.28,
      pos: [0, 0, 0.10 * keySize],
      facing: 'upright',
      size: flareSize,
      color: flareColor,
      color2: hot('pressFlare'),
      glow: 0,
      p: {
        radius: ramp(0.32, 0.86, ease.outCubic),
        width: keys([0, 0.18 * Math.min(1.5, ringW)], [0.35, 0.13 * Math.min(1.5, ringW)], [0.76, 0.08], [0.84, 0]),
      },
    });
    // Crisp lift-off click ring when thumb lifts off the key.
    fx.shape(solidRing, {
      name: 'pressFlare',
      when: 'stop',
      dur: Math.min(RELEASE * 0.72, 0.28 * (0.65 + 0.35 * fadeTail)),
      pos: [0, 0, 0.12 * keySize],
      facing: 'upright',
      size: 0.85 * keySize,
      color: flareColor,
      color2: hot('pressFlare'),
      glow: 0,
      p: { radius: ramp(0.68, 0.24, ease.inOut), width: keys([0, 0.12], [0.55, 0.085], [0.78, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'pressFlare',
      loop: false,
      dur: 0.32,
      pos: [0, 0, 0.10 * keySize],
      facing: 'upright',
      size: flareSize * 1.15,
      color: flareColor,
      color2: hot('pressFlare'),
      alpha: fall(0.18, ease.out),
      glow: 1,
      p: {
        radius: ramp(0.26, 0.70, ease.outCubic),
        width: ramp(0.14 * Math.min(1.5, ringW), 0.025, ease.out),
        bloom: 0.85,
      },
    });
    fx.shape(glow, {
      name: 'pressFlare',
      loop: false,
      dur: 0.24,
      pos: [0, 0, 0.08 * keySize],
      facing: 'upright',
      size: flareSize * 0.92,
      color: 'primary',
      color2: hot('pressFlare'),
      alpha: keys([0, 0.35], [0.18, Math.min(0.95, 0.78 * glowPeak)], [1, 0]),
      glow: 1,
      p: { power: 1.75 },
    });
    // Soft lift-off settling ring when the thumb lifts.
    fx.shape(ring, {
      name: 'pressFlare',
      when: 'stop',
      dur: Math.min(RELEASE * 0.8, 0.30 * (0.65 + 0.35 * fadeTail)),
      pos: [0, 0, 0.12 * keySize],
      facing: 'upright',
      size: 0.92 * keySize,
      color: flareColor,
      color2: hot('pressFlare'),
      alpha: keys([0, 0.65], [0.4, 0.4], [1, 0]),
      glow: 0.85,
      p: { radius: ramp(0.62, 0.25, ease.inOut), width: ramp(0.1, 0.02, ease.out), bloom: 0.6 },
    });
  }

  // ---- 4. Hold ring: steady backlit halo ring hugging the pressed key bezel while held.
  const holdSize = (0.76 + 0.16 * glowPeak) * keySize;
  const holdColor: Role = own('holdRing') ? 'primary' : 'accent';
  if (flat) {
    fx.shape(solidRing, {
      name: 'holdRing',
      at: OPEN,
      pos: [0, 0, 0.05 * keySize],
      facing: 'upright',
      size: holdSize,
      color: holdColor,
      color2: hot('holdRing'),
      glow: 0,
      p: {
        radius: (u) => 0.72 + 0.07 * breathe(u) * livePress(),
        width: (u) => (0.09 + 0.03 * breathe(u)) * Math.min(1.6, ringW),
      },
      close: { size: shut },
    });
  } else {
    fx.shape(ring, {
      name: 'holdRing',
      at: OPEN,
      pos: [0, 0, 0.05 * keySize],
      facing: 'upright',
      size: holdSize * 1.15,
      color: holdColor,
      color2: hot('holdRing'),
      alpha: (u) => Math.min(0.75, (0.38 + 0.24 * breathe(u)) * Math.min(1.4, glowPeak) * livePress()),
      glow: 0.78,
      p: {
        radius: (u) => 0.58 + 0.05 * breathe(u) * livePress(),
        width: (u) => (0.075 + 0.025 * breathe(u)) * Math.min(1.6, ringW),
        bloom: 0.68,
      },
      close: { size: shut, alpha: keys([0, 1], [Math.min(0.8, 0.36 + 0.22 * fadeTail), 0]) },
    });
    fx.shape(glow, {
      name: 'holdRing',
      at: OPEN,
      pos: [0, 0, 0.06 * keySize],
      facing: 'upright',
      size: holdSize * 1.08,
      color: 'primary',
      color2: hot('holdRing'),
      alpha: (u) => Math.min(0.36, (0.14 + 0.12 * breathe(u)) * glowPeak * livePress()),
      glow: 1,
      p: { power: 2.0 },
      close: { size: shut, alpha: keys([0, 1], [Math.min(0.8, 0.36 + 0.22 * fadeTail), 0]) },
    });
  }

  fx.light({
    name: 'holdRing',
    color: 'primary',
    intensity: (u) => (0.85 + 0.4 * breathe(u)) * glowPeak * livePress(),
    radius: Math.max(2.2, 2.2 * keySize),
    close: { alpha: keys([0, 1], [Math.min(0.82, 0.36 + 0.24 * fadeTail), 0]) },
  });

  // ---- 5. Sparks: crisp telemetry press sparks + subtle bezel rim ticks while held (life divides PERIOD = 2).
  if (sparkRate > 0) {
    fx.sprites({
      name: 'sparks',
      loop: false,
      sprite: 'spark',
      count: Math.max(2, Math.round((4 + sparkRate * 0.45) * fx.intensity)),
      life: [0.20, 0.36],
      from: { shape: 'ring', r: 0.42 * keySize },
      depthOffset: (p) => 0.12 * keySize + (p.r[3] - 0.5) * 0.42 * keySize * p.u,
      speed: calm ? [0.8, 1.8] : [1.8 * glowPeak, 3.8 * glowPeak],
      drag: 4.5,
      gravity: calm ? 0.9 : 1.8,
      size: [0.05, 0.085],
      aspect: pix ? [1.25, 1.8] : [2.4, 4.2],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.74, 0.8], [1, 0]) : fall(0.32),
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      rot: 'velocity',
      color: own('sparks') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
      glow: 1,
    });

    fx.sprites({
      name: 'sparks',
      sprite: 'flare',
      at: OPEN,
      rate: sparkRate * fx.intensity,
      // Longest life (1.0 s) divides PERIOD (2.0 s) cleanly.
      life: [0.45, 1.0],
      from: { shape: 'ring', r: 0.48 * keySize },
      depthOffset: (p) => 0.16 * keySize + (p.r[3] - 0.35) * 0.38 * keySize * p.u,
      speed: calm ? [0.15, 0.38] : [0.35, 0.82],
      drag: 2.2,
      gravity: calm ? -0.35 : -0.75,
      size: [0.055, 0.10],
      sizeOver: keys([0, 0.3], [0.24, 1], [0.7, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.14, 0.32),
      color: own('sparks') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
      glow: 0.95,
      close: shrinkOut,
    });
  }

  // ---- 6. Motes: warm backlit embers lifting gently off the held key bezel under real negative gravity.
  if (moteRate > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: moteRate * fx.intensity,
      // Longest life (1.0 s) divides PERIOD (2.0 s) cleanly.
      life: [0.55, 1.0],
      from: { shape: 'ring', r: 0.45 * keySize },
      depthOffset: (p) => 0.14 * keySize + p.r[3] * 0.46 * keySize * p.u,
      dir: Math.PI / 2,
      spread: 1.5,
      speed: calm ? [0.2, 0.45] : [0.35, 0.85],
      drag: 1.6,
      gravity: calm ? -0.55 : -1.15,
      wobble: { amp: calm ? 0.03 : 0.1, freq: 1.8 },
      size: [0.055, 0.10],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.3], [0.2, 1], [0.74, 0.8], [1, 0.12]),
      alphaOver: pix ? undefined : fade(0.12, 0.32),
      color: own('motes') ? ['primary', 'secondary'] : ['core', 'primary', 'secondary'],
      glow: 0.95,
      close: shrinkOut,
    });
  }

  // Tactile press click, quiet hold hum, and thumb lift-off click.
  fx.feel(calm ? { hitstop: 15 } : { shake: 0.08 * Math.min(1.5, pressDepth), zoom: 0.015 });
  fx.sound('pop', { at: 0, volume: 0.72, pitch: 1.35 });
  fx.sound('charge', { loop: true, volume: 0.28, pitch: 0.95 });
  fx.sound('pop', { when: 'stop', volume: 0.48, pitch: 1.05 });
}

export default defineEffect({
  id: 'ui.race-wheel-button-glow',
  title: 'Race Wheel Button Glow',
  category: 'ui',
  use: 'A driver presses a round backlit key on a steering wheel spoke: it flares bright white, then holds a steady reactive glow until released. Place it on the key and call stop() when the thumb lifts.',
  find: {
    en: [
      'race wheel', 'steering wheel', 'button glow', 'thumb key', 'cockpit button', 'pit limiter',
      'overtake button', 'motorsport ui', 'backlit key', 'press flare', 'reactive button',
    ],
    zh: ['方向盘', '按钮发光', '赛车按钮', '按键反馈', '发光按键', '长按特效', '驾驶舱'],
  },
  events: ['ui.target', 'charge.gather', 'buff.speed'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 1.7,
  // At keySize 1.65, glowPeak 2 and ringWidth 2, the spoke, flare ring and sparks stay inside 3.3 units.
  extentMax: 3.4,
  elemental: true,
  source: 'race-wheel-button-glow/rim-button-thumb-press',
  params: {
    pressDepth: { default: 1, min: 0.3, max: 2, about: 'How deeply the round key depresses into the wheel spoke and intensifies the bezel glow.' },
    glowPeak: { default: 1, min: 0.4, max: 2, about: 'Brightness and reach of the initial white-hot press flare ring and bezel halo.' },
    fadeTail: { default: 1, min: 0.4, max: 1.8, about: 'How slowly the release glow settles out once the thumb lifts from the key.' },
    keySize: { default: 1, min: 0.6, max: 1.65, about: 'Radius of the round wheel key and surrounding spoke bezel, in units.' },
    ringWidth: { default: 1, min: 0.45, max: 2, about: 'Thickness of the backlit LED ring around the key cap.' },
    pulseBeats: { default: 1, min: 1, max: 3, about: 'Subtle breathing cycles of the held glow per 2 s loop; rounded to a whole number.' },
    sparkRate: { default: 8, min: 0, max: 24, about: 'Telemetry glint sparks ticking off the lit key rim per second; 0 for none.' },
    emberMotes: { default: 10, min: 0, max: 28, about: 'Warm rising glow motes drifting off the held key bezel per second; 0 for none.' },
  },
  variants: {
    pitLimiter: {
      about: 'Pit-lane speed limiter key: blazing amber-gold hold glow with a bold ring and brisk triple pulse.',
      colors: ['#ffaa1d', '#333945', '#fff070', '#ffffff'],
      params: { glowPeak: 1.45, ringWidth: 1.5, pulseBeats: 3, sparkRate: 14 },
    },
    overtakeBoost: {
      about: 'Push-to-pass overtake button: electric crimson-red press flare, deep thumb travel and rich rising embers.',
      colors: ['#ff3344', '#2a222b', '#ff9944', '#fff5e6'],
      params: { pressDepth: 1.8, glowPeak: 1.8, keySize: 1.25, emberMotes: 24, sparkRate: 18 },
    },
    radioComms: {
      about: 'Team radio thumb key: crisp cyan-teal hold glow on a compact bezel with steady single breath and no sparks.',
      colors: ['#2be4ff', '#1e2c3d', '#8cffb8', '#f0ffff'],
      params: { keySize: 0.78, glowPeak: 0.8, pulseBeats: 1, sparkRate: 0, emberMotes: 8 },
    },
    drsToggle: {
      about: 'Drag-reduction wing toggle: sharp emerald-lime LED collar snapping briskly on and off with a tight fade tail.',
      colors: ['#36eb6b', '#22332c', '#b8ff4d', '#f5ffe8'],
      speed: 1.25,
      params: { fadeTail: 0.45, ringWidth: 1.75, sparkRate: 16, emberMotes: 6 },
    },
    enduranceNight: {
      about: 'Dim night-stint cockpit key: deep amber-violet backlit bezel with a long gentle fade tail and quiet particles.',
      colors: ['#d9822b', '#1c1e2e', '#9966ff', '#ffeed6'],
      speed: 0.8,
      params: { glowPeak: 0.6, fadeTail: 1.75, emberMotes: 4, sparkRate: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
