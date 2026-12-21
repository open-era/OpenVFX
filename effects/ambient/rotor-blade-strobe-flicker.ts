import { bump, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { barleyEveningGlow, barleyRotorSweep, barleyStalkRows } from '../../shapes/ambient-rotor-blade-strobe-flicker.ts';

type Params =
  | 'shadowDepth'
  | 'sweepRate'
  | 'bladeCount'
  | 'fieldWidth'
  | 'stalkHeight'
  | 'sunWarmth'
  | 'moteRate'
  | 'glintRate';

// 2 s is an exact whole number of frames at 12 fps (pixel) and 15 fps (toon), so looping themes stay seamless.
const PERIOD = 2;
const OPEN = 0.24;
const RELEASE = 0.48;

/** Shared builder for full and reduced-motion versions (`calm` stills stalk sway and omits camera feel). */
function make(fx: Fx<Params>, calm: boolean): void {
  const fw = fx.p.fieldWidth;
  const sh = fx.p.stalkHeight;
  const depth = fx.p.shadowDepth;
  const passes = Math.max(1, Math.round(fx.p.sweepRate));
  const blades = Math.max(2, Math.round(fx.p.bladeCount));
  const warmth = fx.p.sunWarmth;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Spatial composition: low evening sun at upper-left, turning rotor shadow disc across the field base,
  // and three lush staggered rows of nodding barley stalks rising from the field bed.
  const sunScale = (0.58 + 0.42 * warmth) * Math.sqrt(fw / 1.45);
  const sunPos: Vec2 = [-0.62 * fw, 0.56 * sh + 0.22];
  const sunSize: readonly [number, number] = [0.74 * sunScale, 0.74 * sunScale];

  const shadowPos: Vec2 = [0, -0.52 * sh];
  const shadowSize: readonly [number, number] = [1.04 * fw, 0.58 * sh];

  const fieldPos: Vec2 = [0, 0.02 * sh];
  const fieldSize: readonly [number, number] = [1.04 * fw, 0.96 * sh];

  // Clean shrink/thin close envelopes so flat/pixel themes leave zero ghosts and frame energy drops cleanly to 0.
  const closeOpen = keys([0, 1], [0.12, 1.02], [0.56, 0]);
  const closeShape = {
    size: keys([0, 1], [0.56, 1], [0.68, 0]),
    alpha: keys([0, 1], [0.56, 1], [0.68, 0]),
    p: { open: closeOpen },
  };
  const closeRibbon = {
    size: keys([0, 1], [0.48, 0]),
    alpha: keys([0, 1], [0.46, 1], [0.56, 0]),
  };
  const closeMotes = { size: keys([0, 1], [0.35, 0]) };

  // Synchronized rotor-pass strobe modulation (1 when sunlit, dimmed when a blade crosses the low sun).
  const strobeAt = (u: number): number => {
    const wave = 0.5 + 0.5 * Math.cos(TAU * (u * passes * blades + phase));
    return 1 - 0.48 * depth * wave;
  };

  // ---- 1. Low evening sun disc & golden horizon wash (`eveningSun`)
  const sunBase = {
    passes,
    blades,
    depth,
    phase,
    solid: flat ? 1 : 0,
  };
  fx.shape(barleyEveningGlow, {
    name: 'eveningSun',
    loop: false,
    dur: OPEN,
    pos: sunPos,
    size: sunSize,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0.15 : 0.9,
    p: { ...sunBase, open: ramp(0.08, 1, ease.outCubic) },
    close: closeShape,
  });
  fx.shape(barleyEveningGlow, {
    name: 'eveningSun',
    at: OPEN,
    pos: sunPos,
    size: sunSize,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0.15 : 0.9,
    p: { ...sunBase, open: 1 },
    close: closeShape,
  });
  fx.light({
    name: 'eveningSun',
    at: OPEN,
    pos: sunPos,
    color: 'accent',
    intensity: (u) => (0.5 + 0.4 * warmth) * strobeAt(u) * fx.intensity,
    radius: (fw + sh) * 1.15,
    close: { alpha: keys([0, 1], [0.58, 0]) },
  });

  // ---- 2. Turning multi-blade rotor shadow cast across the barley field bed (`rotorShadow`)
  const shadowBase = {
    passes,
    blades,
    depth,
    phase,
    solid: flat ? 1 : 0,
  };
  fx.shape(barleyRotorSweep, {
    name: 'rotorShadow',
    loop: false,
    dur: OPEN,
    space: 'ground',
    pos: shadowPos,
    size: shadowSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.1 : 0.45,
    p: { ...shadowBase, open: ramp(0.08, 1, ease.outCubic) },
    close: closeShape,
  });
  fx.shape(barleyRotorSweep, {
    name: 'rotorShadow',
    at: OPEN,
    space: 'ground',
    pos: shadowPos,
    size: shadowSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.1 : 0.45,
    p: { ...shadowBase, open: 1 },
    close: closeShape,
  });

  // ---- 3. Three staggered rows of nodding barley stalks dimming & lifting with each pass (`barleyField`)
  const fieldBase = {
    passes,
    blades,
    depth,
    height: Math.min(1.12, 0.72 + 0.28 * sh),
    phase,
    solid: flat ? 1 : 0,
    calm: calm ? 1 : 0,
  };
  fx.shape(barleyStalkRows, {
    name: 'barleyField',
    loop: false,
    dur: OPEN,
    pos: fieldPos,
    size: fieldSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0.12 : 0.62,
    p: { ...fieldBase, open: ramp(0.10, 1, ease.outCubic) },
    close: closeShape,
  });
  fx.shape(barleyStalkRows, {
    name: 'barleyField',
    at: OPEN,
    pos: fieldPos,
    size: fieldSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0.12 : 0.62,
    p: { ...fieldBase, open: 1 },
    close: closeShape,
  });

  // ---- 4. Slanting low evening sunbeam ribbons strobing softly above the barley ears (`sunRibbons`)
  const rayW = (flat ? 0.10 : 0.18) * (0.65 + 0.35 * warmth) * Math.sqrt(fw / 1.45);
  const raySpecs: readonly { a: Vec2; b: Vec2; shift: number; color: readonly Role[] }[] = [
    { a: [sunPos[0] + 0.08, sunPos[1] - 0.04], b: [0.58 * fw, -0.10 * sh], shift: 0.0, color: ['accent', 'core'] },
    { a: [sunPos[0] + 0.22, sunPos[1] + 0.08], b: [0.88 * fw, 0.12 * sh], shift: 0.35, color: ['primary', 'core'] },
  ];
  for (const ray of raySpecs) {
    const rayPath = (s: number): Vec2 => [
      ray.a[0] + (ray.b[0] - ray.a[0]) * s,
      ray.a[1] + (ray.b[1] - ray.a[1]) * s,
    ];
    fx.ribbon({
      name: 'sunRibbons',
      loop: false,
      dur: OPEN,
      path: rayPath,
      head: ramp(0, 1, ease.outCubic),
      tail: 0,
      width: rayW,
      taper: (s) => 0.30 + 0.70 * Math.sin(s * Math.PI),
      color: ray.color,
      alpha: flat ? 1 : 0.48,
      glow: flat ? 0.15 : 0.85,
      segments: 12,
      close: closeRibbon,
    });
    fx.ribbon({
      name: 'sunRibbons',
      at: OPEN,
      path: rayPath,
      head: 1,
      tail: 0,
      width: (u) => {
        const wMod = 0.5 + 0.5 * Math.cos(TAU * (u * passes * blades + phase + ray.shift));
        return rayW * (1 - 0.45 * depth * wMod);
      },
      taper: (s) => 0.30 + 0.70 * Math.sin(s * Math.PI),
      color: ray.color,
      alpha: flat ? 1 : 0.52,
      glow: flat ? 0.15 : 0.85,
      segments: 12,
      close: closeRibbon,
    });
  }

  // ---- 5. Evening golden chaff & buoyant pollen motes drifting across the barley (`chaffMotes`)
  if (fx.p.moteRate > 0) {
    const moteSizeOver = pix
      ? keys([0, 0.3], [0.18, 1], [0.76, 0.85], [1, 0])
      : keys([0, 0.3], [0.2, 1], [0.76, 0.85], [1, 0.15]);
    const moteAlphaOver = pix ? undefined : fade(0.15, 0.35);

    // Buoyant evening pollen lifting slowly in warm air (longest life 1 s divides PERIOD = 2 s).
    fx.sprites({
      name: 'chaffMotes',
      sprite: 'mote',
      rate: fx.p.moteRate * 0.55 * fx.intensity,
      life: [0.6, 1.0],
      from: { shape: 'box', w: fw * 1.4, h: sh * 0.65, at: [0, 0.05 * sh] },
      dir: 0.35,
      spread: 1.0,
      speed: [0.18, 0.48],
      gravity: -0.65,
      drag: 1.2,
      wobble: calm ? undefined : { amp: 0.06, freq: 1.3 },
      size: [0.04, 0.072],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      color: ['core', 'accent'],
      glow: flat ? 0.15 : 0.95,
      close: closeMotes,
    });

    // Heavier golden barley chaff flecks stirred by the rotor wash and settling downward with real gravity!
    fx.sprites({
      name: 'chaffMotes',
      sprite: 'shard',
      rate: fx.p.moteRate * 0.45 * fx.intensity,
      life: [0.5, 1.0],
      from: { shape: 'box', w: fw * 1.35, h: sh * 0.5, at: [0, 0.02 * sh] },
      dir: 0.15,
      spread: 1.1,
      speed: [0.22, 0.55],
      gravity: 1.45,
      drag: 1.8,
      rot: pix ? 0 : [0, TAU],
      spin: calm || pix ? 0 : [-4, 4],
      size: [0.042, 0.072],
      aspect: pix ? [1.0, 1.3] : [1.4, 2.2],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      color: ['primary', 'secondary'],
      glow: flat ? 0.1 : 0.55,
      close: closeMotes,
    });
  }

  // ---- 6. Sunlit catchlight glints winking on golden barley ears as each shadow lifts (`stalkGlints`)
  if (fx.p.glintRate > 0) {
    fx.sprites({
      name: 'stalkGlints',
      sprite: 'flare',
      rate: fx.p.glintRate * fx.intensity,
      life: [0.35, 0.5],
      from: { shape: 'box', w: fw * 1.4, h: sh * 0.45, at: [0, 0.06 * sh] },
      dir: Math.PI * 0.5,
      spread: 1.2,
      speed: [0.04, 0.14],
      gravity: -0.45,
      drag: 2.0,
      size: [0.075, 0.135],
      sizeOver: bump(0.38),
      alphaOver: pix ? undefined : bump(0.38),
      spin: calm ? 0 : [-1.8, 1.8],
      color: ['core', 'accent'],
      glow: flat ? 0.15 : 1,
      close: closeMotes,
    });
  }

  // ---- Gentle rhythmic rotor breeze audio & subtle air feel
  fx.sound('whoosh', { at: 0, pitch: 0.65 + 0.1 * passes, volume: 0.35, loop: true });
  fx.sound('sparkle', { at: 0.12, pitch: 1.15, volume: 0.25 });
  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.015 });
  }
}

export default defineEffect({
  id: 'ambient.rotor-blade-strobe-flicker',
  title: 'Rotor Blade Strobe Flicker',
  category: 'ambient',
  kind: 'shadow',
  objects: ['barleyField'],
  source: 'rotor-blade-strobe-flicker/barley-rows-blade-shadow',
  use: 'Low evening sun throws the shadow of a turning overhead rotor across rows of golden barley in regular passes; play for rural landings, low-flying craft, or warm rhythmic ambient scenes.',
  find: {
    en: [
      'rotor shadow',
      'blade strobe',
      'barley field',
      'evening sun',
      'helicopter shadow',
      'flicker passes',
      'golden grain',
      'turning rotor',
      'field shade',
    ],
    zh: ['旋翼阴影', '桨叶频闪', '大麦田', '夕阳', '旋转影带', '田野光影'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  attack: OPEN,
  release: RELEASE,
  extent: 1.85,
  extentMax: 2.75,
  elemental: true,
  params: {
    shadowDepth: {
      default: 0.72,
      min: 0.25,
      max: 1.0,
      about: 'How deeply each passing rotor blade shadow dims the sunlit barley stalks and ground.',
    },
    sweepRate: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Full rotor shadow sweep cycles across the barley field each 2 s loop; rounded to a whole number.',
    },
    bladeCount: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of rotor blades casting sweeping shadow bands across the field; rounded to a whole number.',
    },
    fieldWidth: {
      default: 1.45,
      min: 0.9,
      max: 2.0,
      about: 'Horizontal width of the sunlit barley field in units.',
    },
    stalkHeight: {
      default: 1.0,
      min: 0.6,
      max: 1.45,
      about: 'Height of the nodding golden barley stalks.',
    },
    sunWarmth: {
      default: 1.0,
      min: 0.35,
      max: 1.8,
      about: 'Size and brightness of the low evening sun and slanting golden light shafts.',
    },
    moteRate: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Golden chaff and evening pollen motes drifting over the barley each second; 0 for none.',
    },
    glintRate: {
      default: 6,
      min: 0,
      max: 16,
      about: 'Sunlit catchlight flares winking on the barley ears as each shadow lifts; 0 for none.',
    },
  },
  variants: {
    harvestGold: {
      about: 'Rich late-summer amber and honey gold with tall barley, deep shadow passes and drifting harvest chaff.',
      colors: ['#ffc94a', '#7a4b2a', '#ff8c38'],
      params: { shadowDepth: 0.92, stalkHeight: 1.32, sunWarmth: 1.45, moteRate: 20, bladeCount: 3 },
      glow: 1.15,
    },
    duskFourBlade: {
      about: 'A brisk four-blade rotor sweeping cool twilight-violet shadow bands over rosy sunset grain.',
      colors: ['#f5a462', '#4a3d7a', '#ff6b9d'],
      params: { bladeCount: 4, sweepRate: 2, shadowDepth: 0.95, fieldWidth: 1.75, sunWarmth: 1.2 },
      pitch: 1.15,
    },
    paleMorning: {
      about: 'Soft spring green-gold barley under a gentle two-blade shadow pass with bright dew glints.',
      colors: ['#b8e878', '#467a58', '#fff08c'],
      speed: 0.78,
      params: { bladeCount: 2, shadowDepth: 0.55, sunWarmth: 0.9, glintRate: 14, moteRate: 8 },
      pitch: 0.9,
    },
    quietMeadow: {
      about: 'A compact, calm patch of barley with a slow gentle shadow rhythm and no drifting chaff.',
      colors: ['#e8cf68', '#6b6340', '#ffd68a'],
      params: { fieldWidth: 1.0, stalkHeight: 0.75, shadowDepth: 0.5, moteRate: 0, glintRate: 3 },
      parts: { chaffMotes: { off: true } },
      volume: 0.55,
      shake: 0,
    },
    heavyHover: {
      about: 'A broad five-blade shadow sweep churning briskly over wide tall grain with heavy evening sun.',
      colors: ['#ffa834', '#523438', '#ffe066'],
      params: { bladeCount: 5, sweepRate: 3, fieldWidth: 1.9, stalkHeight: 1.35, shadowDepth: 1.0, sunWarmth: 1.65, moteRate: 24 },
      volume: 1.15,
      pitch: 0.8,
    },
    steelCatwalk: {
      about: 'A turning four-blade rotor throws dark shadow spokes across a bare steel deck under a low pale sun, with no crops in sight.',
      colors: ['#8492a1', '#0c1117', '#ffe6b8'],
      params: { bladeCount: 4, sweepRate: 2, fieldWidth: 1.75, shadowDepth: 1.0, sunWarmth: 0.55, moteRate: 0 },
      parts: {
        barleyField: { off: true },
        sunRibbons: { off: true },
        chaffMotes: { off: true },
        stalkGlints: { off: true },
        rotorShadow: { stretch: [1.3, 0.92] },
      },
      glow: 0.55,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
