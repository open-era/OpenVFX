import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { streetLampCone, streetLampHalos, streetLampPole, streetLampPools } from '../../shapes/light-city-street-lamps.ts';

type Params =
  | 'lampCount'
  | 'spacing'
  | 'height'
  | 'coneSpread'
  | 'dimDepth'
  | 'warmth'
  | 'pulseRate'
  | 'phaseLag'
  | 'motes';

const UP = Math.PI / 2;
/** Three-second loop: exact whole frames in toon (45 at 15 fps) and pixel (36 at 12 fps). */
const PERIOD = 3;
/** Seconds the street lamps take to shut down cleanly after stop(). */
const RELEASE = 0.6;
/** Fixed pole quad aspect ratio (halfW / halfH) matching streetLampPole GLSL metric coordinates. */
const POLE_ASPECT = 0.62;

/**
 * Smooth shrink-to-zero close curves over the release so flat themes leave zero ghost or checkerboard
 * and every shape reaches size 0 well before the last frame of the release.
 */
const closeLight = (e: number): number => (e >= 0.48 ? 0 : 1 - ease.inCubic(e / 0.48));
const closeLightBox = keys([0, 1], [0.46, 1], [0.54, 0], [1, 0]);
const closePole = (e: number): number => (e <= 0.14 ? 1 : e >= 0.72 ? 0 : 1 - ease.inCubic((e - 0.14) / 0.58));
const closePoleBox = keys([0, 1], [0.7, 1], [0.78, 0], [1, 0]);
const closeFade = keys([0, 1], [0.5, 0], [1, 0]);
const closePoleFade = keys([0, 1], [0.72, 0], [1, 0]);
const closeFast = keys([0, 1], [0.35, 0], [1, 0]);

/**
 * Periodic brightness level curve for one street lamp over u in 0..1.
 * Completes `pulses` whole cycles per PERIOD so u = 0 and u = 1 match seamlessly.
 */
function lampLevel(
  u: number,
  pulses: number,
  phaseOffset: number,
  dimDepth: number,
  calm: boolean,
): number {
  const theta = TAU * (u * pulses - phaseOffset);
  // Smooth cosine breath: 1 at full warm-bright peak, 0 in the deep dimmed warm trough.
  const raw = 0.5 + 0.5 * Math.cos(theta);
  const shaped = Math.pow(raw, 1.2);
  if (calm) {
    // Reduced motion: gentle, steady breathing glow with no stark pulsing.
    return 0.64 + 0.14 * shaped;
  }
  const minLevel = Math.max(0.14, 1 - dimDepth);
  return minLevel + (1 - minLevel) * shaped;
}

/**
 * Periodic warming shift curve 0..1: rises strongly as the lamp dims into a cozy warm dusk glow
 * and eases gently back as it brightens.
 */
function lampWarm(
  u: number,
  pulses: number,
  phaseOffset: number,
  warmth: number,
  calm: boolean,
): number {
  const theta = TAU * (u * pulses - phaseOffset);
  const raw = 0.5 + 0.5 * Math.cos(theta);
  const shaped = Math.pow(raw, 1.2);
  if (calm) {
    return clamp01(warmth * (0.55 + 0.15 * (1 - shaped)));
  }
  return clamp01(warmth * (0.28 + 0.72 * (1 - shaped)));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(2, Math.min(5, Math.round(fx.p.lampCount)));
  const spacing = fx.p.spacing;
  const H = fx.p.height;
  const spread = fx.p.coneSpread;
  const dimDepth = fx.p.dimDepth;
  const warmth = fx.p.warmth;
  const pulses = calm ? 1 : Math.max(1, Math.min(2, Math.round(fx.p.pulseRate)));
  const phaseLag = fx.p.phaseLag;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  // Per-play starting phase and direction so each seed feels distinct while remaining 100% periodic.
  const seedPhase = fx.rand.next();
  const dir = fx.rand.sign();
  const signedLag = dir > 0 ? phaseLag : -phaseLag;
  const phase0 = (dir > 0 ? 0 : (count - 1) * phaseLag) - seedPhase;

  const lampX = (i: number): number => (i - (count - 1) / 2) * spacing;
  const phaseOf = (i: number): number => phase0 + i * signedLag;

  const poleHalfH = H * 0.59;
  const poleHalfW = poleHalfH * POLE_ASPECT;
  const poleCenterY = H * 0.53;
  const headOffsetX = 0.255 * poleHalfH;
  const headY = poleCenterY + 0.765 * poleHalfH;
  const halfSpan = ((count - 1) * spacing) * 0.5;

  // When halos are recoloured alone, route their inner highlight through accent so one colour always shows.
  const haloCoreRole: Role = fx.recoloured('halos', true) ? 'accent' : 'core';

  // ---- 1. Unified row of sidewalk light pools (space: 'ground'), contracting and warming as each lamp dims.
  const poolHalfW = 0.92 * spread;
  const poolHalfH = 0.42 * spread;
  const poolsQuadW = halfSpan + poolHalfW;
  fx.shape(streetLampPools, {
    name: 'pools',
    space: 'ground',
    pos: [headOffsetX, 0],
    size: [poolsQuadW, poolHalfH],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: flat ? 0 : 0.78,
    p: {
      count,
      step: spacing / poolsQuadW,
      invRx: poolsQuadW / poolHalfW,
      pulses,
      lag: signedLag,
      phase0,
      dim: dimDepth,
      warmth,
      calm: calm ? 1 : 0,
      scale: 1,
    },
    close: flat
      ? { size: closeLightBox, p: { scale: closeLight } }
      : { size: closeLightBox, p: { scale: closeLight }, alpha: closeFade },
  });

  // ---- 2. Wide downward volumetric streetlight cones spilling from each cobra-head luminaire onto the sidewalk.
  const coneHalfW = 0.94 * spread;
  const coneDrop = headY + 0.04;
  const coneHalfH = coneDrop / 1.68;
  const coneCenterY = (headY - 0.04) * 0.5;
  for (let i = 0; i < count; i += 1) {
    const headX = lampX(i) + headOffsetX;
    const phase = phaseOf(i);

    fx.shape(streetLampCone, {
      name: 'cones',
      pos: [headX, coneCenterY],
      size: [coneHalfW, coneHalfH],
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      glow: flat ? 0 : 0.85,
      p: {
        level: (u) => lampLevel(u, pulses, phase, dimDepth, calm),
        warm: (u) => lampWarm(u, pulses, phase, warmth, calm),
        reach: 1,
      },
      close: flat
        ? { size: closeLightBox, p: { reach: closeLight } }
        : { size: closeLightBox, p: { reach: closeLight }, alpha: closeFade },
    });
  }

  // ---- 3. Unified row of under-hood luminaire halos (drawn behind poles so the cobra-head cap frames the glow).
  const haloR = (0.44 + 0.22 * spread) * (0.86 + 0.22 * warmth) * Math.min(1.2, k);
  const halosQuadW = halfSpan + haloR;
  fx.shape(streetLampHalos, {
    name: 'halos',
    pos: [headOffsetX, headY - 0.03],
    size: [halosQuadW, haloR],
    color: 'primary',
    color2: 'accent',
    color3: haloCoreRole,
    glow: flat ? 0 : 0.95,
    p: {
      count,
      step: spacing / halosQuadW,
      invRx: halosQuadW / haloR,
      pulses,
      lag: signedLag,
      phase0,
      dim: dimDepth,
      warmth,
      calm: calm ? 1 : 0,
      scale: 1,
    },
    close: flat
      ? { size: closeLightBox, p: { scale: closeLight } }
      : { size: closeLightBox, p: { scale: closeLight }, alpha: closeFade },
  });

  // ---- 4. Urban gooseneck street lamp posts and cobra-head hoods drawn cleanly in foreground (objects: ['poles']).
  for (let i = 0; i < count; i += 1) {
    const phase = phaseOf(i);

    fx.shape(streetLampPole, {
      name: 'poles',
      pos: [lampX(i), poleCenterY],
      size: [poleHalfW, poleHalfH],
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      glow: flat ? 0 : 0.35,
      p: {
        level: (u) => lampLevel(u, pulses, phase, dimDepth, calm),
        warm: (u) => lampWarm(u, pulses, phase, warmth, calm),
        stand: 1,
      },
      close: flat
        ? { size: closePoleBox, p: { stand: closePole } }
        : { size: closePoleBox, p: { stand: closePole }, alpha: closePoleFade },
    });
  }

  // ---- 5. Warm evening dust motes drifting lazily upward inside the streetlight cones.
  // Longest life (1.5 s) divides PERIOD (3 s) cleanly so the stream loops seamlessly.
  // Negative buoyant gravity responds to Styling.gravity, wind and floor.
  const moteRate = fx.p.motes * fx.intensity * (calm ? 0.45 : 1);
  if (moteRate > 0) {
    const rowSpan = (count - 1) * spacing + 1.2 * spread;
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: moteRate,
      life: [0.75, 1.5],
      from: { shape: 'box', w: rowSpan, h: H * 0.68, at: [headOffsetX, H * 0.48] },
      dir: UP,
      spread: 1.9,
      speed: calm ? [0.03, 0.08] : [0.07, 0.2],
      gravity: -0.28,
      drag: 1.75,
      size: [0.055, 0.095],
      sizeOver: pix
        ? keys([0, 0.45], [0.18, 1], [0.8, 0.85], [1, 0])
        : keys([0, 0.15], [0.18, 1], [0.82, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.18, 0.34),
      wobble: { amp: calm ? 0.03 : 0.09, freq: 0.75 },
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.88,
      close: { size: closeFast },
    });
  }

  // ---- 6. Dynamic scene light breathing with the average illumination across the street lamps.
  const avgLevel = (u: number): number => {
    let sum = 0;
    for (let i = 0; i < count; i += 1) {
      sum += lampLevel(u, pulses, phaseOf(i), dimDepth, calm);
    }
    return sum / count;
  };
  fx.light({
    name: 'light',
    pos: [headOffsetX, H * 0.5],
    color: 'primary',
    radius: Math.max(2.4, (count - 1) * spacing * 0.68 + 1.8 * spread),
    intensity: (u) => (0.28 + 1.15 * avgLevel(u)) * k,
    close: { alpha: closeFade },
  });

  // ---- 7. Ambient streetlight ballast hum, gentle warm swell chime, and clean relay pop on shutoff.
  fx.sound('charge', { loop: true, volume: 0.14, pitch: 0.46 });
  fx.sound('sparkle', { at: PERIOD * 0.5, volume: calm ? 0.12 : 0.2, pitch: 0.74 });
  fx.sound('pop', { when: 'stop', volume: 0.32, pitch: 0.68 });
}

export default defineEffect({
  id: 'light.city-street-lamps',
  title: 'City Street Lamps Dimming',
  category: 'light',
  use: 'A row of city street lamps dimming into a warm evening glow and swelling back up along a sidewalk; place at the middle of the curb on the ground and stop it when the scene ends.',
  find: {
    en: [
      'city street lamps dimming warming',
      'city street lamps',
      'street lamps dimming',
      'street lamps warming',
      'two street lamps pulsing',
      'pulsing street lamps',
      'urban streetlights',
      'sidewalk lamps',
      'evening streetlights',
      'warm street lamps',
    ],
    zh: [
      '城市路灯变暗变暖',
      '城市路灯',
      '路灯变暗',
      '路灯变暖',
      '双路灯脉冲',
      '路灯闪烁',
      '街灯氛围',
      '暖色路灯',
    ],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  elemental: true,
  extent: 2.95,
  center: [0.25, 1.35],
  // At 5 lamps spaced 2.2 apart (x in [-4.4, 4.4]), height 3.0 (poleHalfW ~1.1, headX +0.45), coneSpread 1.5 (cone/pool ~1.42):
  // x spans [-5.5, +6.27] (half 6.02 around center.x=0.25), y spans [-0.65, 3.8] (half 2.45 around center.y=1.35).
  extentMax: 6.25,
  kind: 'lamprow',
  objects: ['poles'],
  params: {
    lampCount: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of city street lamps standing along the curb; rounded to a whole number.',
    },
    spacing: {
      default: 1.75,
      min: 1.1,
      max: 2.2,
      about: 'Distance between adjacent street lamp poles along the street, in units.',
    },
    height: {
      default: 2.3,
      min: 1.6,
      max: 3.0,
      about: 'Height of the street lamp posts from sidewalk to luminaire, in units.',
    },
    coneSpread: {
      default: 1.0,
      min: 0.55,
      max: 1.5,
      about: 'Width of each lamp light cone, glowing halo and sidewalk light pool.',
    },
    dimDepth: {
      default: 0.78,
      min: 0.3,
      max: 0.95,
      about: 'How deeply the street lamps dim in each cycle (0.3 gentle breath, 0.95 deep pulsing dim).',
    },
    warmth: {
      default: 0.78,
      min: 0.15,
      max: 1.0,
      about: 'How strongly the dimming phase shifts into warm accent light and expands the luminaire halo.',
    },
    pulseRate: {
      default: 1,
      min: 1,
      max: 2,
      about: 'Full dim-and-warm or pulse cycles per 3-second loop; rounded to 1 or 2.',
    },
    phaseLag: {
      default: 0.16,
      min: 0,
      max: 0.5,
      about: 'Cycle phase offset between neighbouring street lamps (0 synced, 0.16 rippling wave, 0.5 alternating pulse).',
    },
    motes: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Warm evening dust motes drifting upward inside the streetlight cones per second; 0 for none.',
    },
  },
  variants: {
    twoPulsing: {
      about: 'Two city street lamps standing side by side, pulsing in alternating warm-and-bright beats with wide glowing halos.',
      colors: ['#ffd26e', '#7c4a1d', '#ff8b3d'],
      speed: 1.25,
      params: {
        lampCount: 2,
        spacing: 2.0,
        height: 2.35,
        coneSpread: 1.25,
        dimDepth: 0.92,
        warmth: 0.9,
        pulseRate: 1,
        phaseLag: 0.5,
        motes: 14,
      },
    },
    sodiumDusk: {
      about: 'A long five-lamp boulevard settling into deep orange sodium dusk with heavy overlapping pools.',
      colors: ['#ff9f38', '#7a330e', '#ffd966'],
      params: {
        lampCount: 5,
        spacing: 1.55,
        height: 2.1,
        coneSpread: 1.35,
        dimDepth: 0.85,
        warmth: 1.0,
        pulseRate: 1,
        phaseLag: 0.12,
        motes: 18,
      },
    },
    coolFog: {
      about: 'Three tall misty blue-white LED streetlights breathing softly through night fog with wide halos and no motes.',
      colors: ['#7fd8ff', '#27578a', '#c9f0ff'],
      params: {
        lampCount: 3,
        spacing: 1.9,
        height: 2.85,
        coneSpread: 1.4,
        dimDepth: 0.45,
        warmth: 0.25,
        pulseRate: 1,
        phaseLag: 0.22,
        motes: 0,
      },
      opacity: 0.9,
    },
    fogBloomPulse: {
      about: 'Three fog-wrapped streetlights whose wide hazy bloom pulses deeply and together, swelling bright then settling into a warm misty glow.',
      colors: ['#cfeaff', '#3c5a7d', '#fff2d0'],
      intensity: 1.2,
      params: {
        lampCount: 3,
        spacing: 1.85,
        height: 2.7,
        coneSpread: 1.5,
        dimDepth: 0.88,
        warmth: 0.85,
        pulseRate: 1,
        phaseLag: 0,
        motes: 0,
      },
      opacity: 0.95,
    },
    alleyPair: {
      about: 'A compact pair of low rose-and-violet alley lamps dimming together with narrow beams and slow rhythm.',
      colors: ['#ff5ca8', '#52227a', '#ffb86c'],
      params: {
        lampCount: 2,
        spacing: 1.35,
        height: 1.7,
        coneSpread: 0.65,
        dimDepth: 0.88,
        warmth: 0.72,
        pulseRate: 1,
        phaseLag: 0,
        motes: 6,
      },
      speed: 0.75,
    },
    neonRain: {
      about: 'Four emerald-and-cyan avenue lamps pulsing briskly down the street in a cascading wave.',
      colors: ['#4df7c4', '#165e6b', '#a8ff78'],
      params: {
        lampCount: 4,
        spacing: 1.7,
        height: 2.5,
        coneSpread: 0.95,
        dimDepth: 0.76,
        warmth: 0.55,
        pulseRate: 2,
        phaseLag: 0.25,
        motes: 20,
      },
    },
    factoryBay: {
      about: 'Four overhead factory bay lights dimming deeply down into a warm hushed glow over floor pools and drifting industrial dust.',
      colors: ['#ffe7a8', '#6b4d2b', '#ff9d42'],
      speed: 0.65,
      parts: {
        poles: { off: true },
      },
      params: {
        lampCount: 4,
        spacing: 1.5,
        height: 2.65,
        coneSpread: 1.2,
        dimDepth: 0.95,
        warmth: 0.85,
        pulseRate: 1,
        phaseLag: 0.06,
        motes: 14,
      },
    },
    sequentialPulse: {
      about: 'Five blue lights pulse in sequence as a bright crest travels along the row.',
      colors: ['#40dfff', '#224187', '#2820ae'],
      intensity: 1.25,
      parts: {
        poles: { off: true },
        cones: { off: true },
        pools: { off: true },
        light: { off: true },
      },
      params: {
        lampCount: 5,
        spacing: 1.15,
        height: 1.6,
        coneSpread: 1.25,
        dimDepth: 0.95,
        warmth: 0.85,
        pulseRate: 2,
        phaseLag: 0.2,
        motes: 0,
      },
    },
    overheadPulse: {
      about: 'Three warm white overhead lights pulse in unison, casting soft cones onto the floor.',
      colors: ['#fff1d6', '#d5a878', '#ffdbab'],
      parts: { poles: { off: true } },
      params: {
        lampCount: 3,
        spacing: 1.9,
        height: 2.8,
        coneSpread: 1.2,
        dimDepth: 0.8,
        warmth: 0.35,
        pulseRate: 2,
        phaseLag: 0,
        motes: 0,
      },
    },
    violetGrow: {
      about: 'Four low overhead violet grow lights fade slowly together into a deep, lingering purple glow over a plant shelf.',
      colors: ['#ad5cff', '#35105e', '#c25fff', '#e6c4ff'],
      intensity: 0.68,
      speed: 0.4,
      parts: { poles: { off: true } },
      params: {
        lampCount: 4,
        spacing: 1.55,
        height: 1.85,
        coneSpread: 1.3,
        dimDepth: 0.95,
        warmth: 0.55,
        pulseRate: 1,
        phaseLag: 0,
        motes: 0,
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
