import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  mooringBuoy,
  mooringHalo,
  mooringLamp,
  mooringReflection,
  mooringRipples,
} from '../../shapes/light-mooring-light.ts';

type Params =
  | 'blinkRate'
  | 'blinkDuty'
  | 'buoyHeight'
  | 'bobAmp'
  | 'haloRadius'
  | 'reflectLength'
  | 'rippleRadius'
  | 'sprayRate';

// Two-second period: whole number of frames at both 15 fps (toon: 30) and 12 fps (pixel: 24) for a seamless loop.
const PERIOD = 2;
const RELEASE = 0.6;
const ROOM = 1.16;
const UP = Math.PI / 2;

/** Crisp nautical navigation blink envelope repeating `blinks` whole times per period, returning to 0 cleanly at beat edges. */
function blinkAt(u: number, blinks: number, duty: number): number {
  const x = u * blinks;
  const bu = x >= blinks ? 0 : x - Math.floor(x);
  // Small offset keeps t = 0 cleanly at 0 for seamless looping while rising rapidly into a bright navigation flash.
  const start = 0.04;
  const rise = 0.06;
  const hold = duty * 0.52;
  const decay = Math.min(0.86 - start - rise - hold, duty * 0.82);
  if (bu <= start) return 0;
  const t = bu - start;
  if (t < rise) return ease.outCubic(t / rise);
  if (t < rise + hold) return 1;
  if (t < rise + hold + decay) return 1 - ease.out((t - rise - hold) / Math.max(decay, 0.04));
  return 0;
}

/** Clean geometric shrink curve that snaps to 0 before tiny 1-pixel specks remain in flat/pixel themes. */
function flatClose(e: number, endAt: number): number {
  if (e >= endAt) return 0;
  const v = 1 - ease.in(e / endAt);
  return v < 0.24 ? 0 : v;
}

/** Shared builder for normal and reduced-motion versions so parts, colours, and sounds never drift apart. */
function buildMooring(fx: Fx<Params>, calm: boolean): void {
  const blinks = calm ? 1 : Math.max(1, Math.round(fx.p.blinkRate));
  const duty = fx.p.blinkDuty;
  const H = fx.p.buoyHeight;
  const bob = calm ? fx.p.bobAmp * 0.25 : fx.p.bobAmp;
  const haloR = fx.p.haloRadius;
  const refLen = fx.p.reflectLength;
  const ripR = fx.p.rippleRadius;
  const sprayRate = fx.p.sprayRate * fx.intensity * (calm ? 0.4 : 1);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;

  // Per-play random wave phase in [0, TAU) keeps every seed distinct while preserving exact loop continuity.
  const wavePhase = fx.rand.next() * TAU;
  const ripplePhase = fx.rand.next();
  const swellCycles = 1;

  // Blink brightness curve over one 2 s period; reduced motion holds a gentle steady breathing signal instead of sharp flashes.
  const blink = (u: number): number => {
    if (calm) return 0.42 + 0.34 * (0.5 - 0.5 * Math.cos(u * TAU));
    return blinkAt(u, blinks, duty);
  };

  // Gentle ocean swell bob and out-of-phase hull roll (exact periodic curves at u = 0 and u = 1).
  const bobY = (u: number): number => Math.sin(u * TAU * swellCycles + wavePhase) * bob;
  const tilt = (u: number): number => Math.cos(u * TAU * swellCycles + wavePhase) * bob * 0.95;

  // Buoy geometry: sits at waterline y = 0, rises to lantern center at height H.
  // In mooringBuoy UV space, waterline bottom is at uv.y = -0.76 and lamp center bay is at uv.y = +0.56.
  const buoyQuadH = H / 1.32;
  const buoyQuadW = Math.max(0.52, buoyQuadH * 0.94);
  const buoyCenterY = (u: number): number => bobY(u) + buoyQuadH * 0.72;

  // Lamp tracks the exact top of the bobbing, tilting buoy tower.
  const lampLocalY = buoyQuadH * 0.56;
  const lampPos = (u: number): [number, number] => {
    const ang = tilt(u);
    const cy = buoyCenterY(u);
    return [-Math.sin(ang) * lampLocalY, cy + Math.cos(ang) * lampLocalY];
  };
  const lampSwayNorm = (u: number): number => {
    const [lx] = lampPos(u);
    return clamp01((lx / Math.max(buoyQuadW * 1.4, 0.5)) * 0.5 + 0.5) * 2 - 1;
  };

  // Clean close curves on stop(): flat/pixel themes snap cleanly to 0 before tiny 1-2px specks remain.
  const shrinkShut = (e: number): number => flatClose(e, 0.56);
  const shrinkWater = (e: number): number => flatClose(e, 0.52);
  const fadeDim = keys([0, 1], [0.74, 0], [1, 0]);
  const shrinkFast = (e: number): number => (flat ? flatClose(e, 0.32) : Math.max(0, 1 - e / 0.34));

  // ---- 1. Shimmering wave-chopped light reflection column on the water below the buoy.
  const refW = Math.max(0.68, 0.50 + 0.45 * haloR);
  const refHalfH = refLen * 0.56;
  fx.shape(mooringReflection, {
    name: 'reflection',
    pos: [0, -0.04 - refHalfH],
    size: [refW, refHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: flat || lightBg ? 0 : 0.74,
    p: {
      blink,
      sway: lampSwayNorm,
      waves: calm ? 1 : 2,
      phase: wavePhase,
    },
    close: flat ? { size: shrinkWater } : { size: ramp(1, 0.42, ease.in), alpha: fadeDim },
  });

  // ---- 2. Staggered perspective-foreshortened waterline ripples expanding around the buoy base.
  fx.shape(mooringRipples, {
    name: 'ripples',
    pos: [0, -0.02],
    size: [ripR * ROOM, ripR * 0.36 * ROOM],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat || lightBg ? 0 : 0.64,
    p: {
      blink,
      waves: calm ? 1 : 2,
      width: Math.min(0.16, 0.088 * Math.sqrt(chunk)),
      phase: ripplePhase,
    },
    close: flat ? { size: shrinkWater } : { size: ramp(1, 0.5, ease.in), alpha: fadeDim },
  });

  // ---- 3. Floating mooring buoy hull & lattice beacon tower (declared in objects: ['buoy']).
  fx.shape(mooringBuoy, {
    name: 'buoy',
    pos: (u) => [0, buoyCenterY(u)],
    size: [buoyQuadW, buoyQuadH],
    rot: tilt,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat || lightBg ? 0 : 0.16,
    p: {
      blink,
      scale: 1,
    },
    close: flat ? { size: shrinkShut } : { size: ramp(1, 0.3, ease.in), alpha: fadeDim },
  });

  // ---- 4. Blinking radial signal halo & nautical anamorphic lens flare around the lamp.
  const haloQuad = haloR * ROOM;
  fx.shape(mooringHalo, {
    name: 'halo',
    pos: lampPos,
    size: haloQuad,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: flat || lightBg ? 0 : 0.94,
    p: {
      blink,
      reach: 0.88,
      phase: wavePhase,
    },
    close: flat ? { size: shrinkShut } : { size: ramp(1, 0.28, ease.in), alpha: fadeDim },
  });

  // Dynamic point light synced to the blinking signal lamp.
  fx.light({
    name: 'halo',
    pos: [0, H],
    color: 'primary',
    intensity: (u) => (0.35 + 1.15 * blink(u)) * fx.intensity,
    radius: 1.8 + 1.5 * haloR,
    close: { alpha: fall(0, ease.out) },
  });

  // ---- 5. Blinking Fresnel beacon lamp orb seated inside the lantern cage at the buoy's top.
  const lampQuad = Math.max(0.32, 0.24 + 0.18 * H) * ROOM;
  fx.shape(mooringLamp, {
    name: 'lamp',
    pos: lampPos,
    size: lampQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: flat || lightBg ? 0 : 0.92,
    p: {
      radius: 0.54,
      blink,
      phase: wavePhase,
    },
    close: flat ? { size: shrinkShut } : { size: ramp(1, 0.22, ease.in), alpha: fadeDim },
  });

  // ---- 6. Waterline sea-spray droplets (falling with positive gravity) & buoyant harbor mist motes (negative gravity).
  if (sprayRate > 0) {
    const dropSize = 0.068 * (flat ? 1.05 : 1.15);
    // Waterline droplets kicked upward by the bobbing collar and falling back onto the water (max life 0.5 divides PERIOD = 2).
    fx.sprites({
      name: 'spray',
      sprite: 'mote',
      rate: sprayRate * 0.6,
      life: [0.3, 0.5],
      from: { shape: 'box', w: buoyQuadW * 1.45, h: 0.12, at: [0, -0.02] },
      dir: UP,
      spread: 1.05,
      speed: calm ? [0.4, 0.75] : [0.75, 1.35],
      gravity: 2.2,
      drag: 0.35,
      size: [dropSize * 0.85, dropSize * 1.45],
      sizeOver: pix
        ? keys([0, 0.45], [0.22, 1], [0.74, 0.76], [1, 0])
        : keys([0, 0.35], [0.2, 1], [0.78, 0.65], [1, 0.1]),
      alphaOver: flat ? undefined : fade(0.1, 0.35),
      color: ['accent', 'primary', 'secondary'],
      glow: flat || lightBg ? 0 : 0.75,
      close: { size: shrinkFast },
    });

    // Buoyant night-mist glints drifting up around the blinking lamp (max life 1.0 divides PERIOD = 2).
    fx.sprites({
      name: 'spray',
      sprite: 'spark',
      rate: sprayRate * 0.4,
      life: [0.55, 1.0],
      from: { shape: 'ring', r: Math.max(0.32, haloR * 0.42), at: [0, H] },
      dir: UP,
      spread: 1.25,
      speed: calm ? [0.16, 0.36] : [0.28, 0.65],
      gravity: -0.85,
      drag: 0.55,
      wobble: { amp: 0.08, freq: 1.1 },
      size: [dropSize * 0.8, dropSize * 1.3],
      sizeOver: pix
        ? keys([0, 0.4], [0.18, 1], [0.72, 0.8], [1, 0])
        : keys([0, 0.25], [0.18, 1], [0.76, 0.72], [1, 0.12]),
      alphaOver: flat ? undefined : fade(0.14, 0.38),
      color: ['core', 'accent', 'primary'],
      glow: flat || lightBg ? 0 : 0.9,
      close: { size: shrinkFast },
    });
  }

  // ---- Audio: soft continuous water ambience, subtle navigation beacon ping, and clean douse on stop.
  fx.sound('rain', { loop: true, volume: 0.14, pitch: 0.72 });
  fx.sound('sparkle', { at: 0.08, volume: 0.28, pitch: 1.18 });
  fx.sound('whoosh', { when: 'stop', volume: 0.26, pitch: 0.82 });
}

export default defineEffect({
  id: 'light.mooring-light',
  title: 'Mooring light',
  category: 'light',
  kind: 'reflect',
  objects: ['buoy', 'lamp'],
  use: 'A blinking navigation light atop a bobbing mooring buoy casting a shimmering reflection column and concentric ripples across water. Place it on the water surface where a harbour buoy, dock post or channel marker sits.',
  find: {
    en: [
      'blinking mooring light on water',
      'mooring light',
      'buoy light',
      'blinking buoy',
      'harbor buoy',
      'channel marker',
      'navigation beacon',
      'water reflection light',
      'dock light',
      'marine strobe',
    ],
    zh: ['水上系泊灯', '浮标闪烁灯', '航标灯', '港口浮标', '水面警示灯', '码头信号灯'],
  },
  events: ['objective', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  extent: 2.15,
  center: [0, 0.05],
  extentMax: 4.15,
  elemental: true,
  params: {
    blinkRate: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of navigation blinks per 2 s loop; rounded to a whole number so the blink rhythm loops seamlessly.',
    },
    blinkDuty: {
      default: 0.36,
      min: 0.18,
      max: 0.65,
      about: 'Share of each blink beat the mooring lamp stays brightly lit before dimming back to its pilot lens.',
    },
    buoyHeight: {
      default: 0.95,
      min: 0.55,
      max: 1.55,
      about: 'Height of the floating mooring buoy and its top navigation lamp above the waterline, in units.',
    },
    bobAmp: {
      default: 0.14,
      min: 0.02,
      max: 0.34,
      about: 'How strongly the mooring buoy bobs and rolls with the ocean swell, in units.',
    },
    haloRadius: {
      default: 1.05,
      min: 0.55,
      max: 1.75,
      about: 'Reach of the blinking signal halo and anamorphic Fresnel flare around the lamp, in units.',
    },
    reflectLength: {
      default: 1.35,
      min: 0.65,
      max: 2.1,
      about: 'Vertical length of the shimmering reflected light column stretching down across the water, in units.',
    },
    rippleRadius: {
      default: 1.4,
      min: 0.75,
      max: 2.25,
      about: 'Outer radius of the concentric waterline ripples expanding around the buoy base, in units.',
    },
    sprayRate: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Sea-spray droplets and harbour mist motes drifting around the waterline and lamp per second; 0 for none.',
    },
  },
  variants: {
    portRed: {
      about: 'A crimson port-side channel buoy blinking once per loop over deep navy harbour water.',
      colors: ['#ff3b30', '#203b5c', '#ffad5c'],
      params: { blinkRate: 1, blinkDuty: 0.26, haloRadius: 1.28, reflectLength: 1.55 },
    },
    starboardGreen: {
      about: 'A bright emerald starboard marker blinking briskly twice per loop with broad water ripples.',
      colors: ['#2ee88a', '#164652', '#a8ffcf'],
      params: { blinkRate: 2, rippleRadius: 1.85, reflectLength: 1.65, haloRadius: 1.15 },
    },
    stormHazard: {
      about: 'An urgent amber shoal strobe flashing three times per loop in heavy choppy swell with lively sea spray.',
      colors: ['#ffb020', '#2c485e', '#fff08a'],
      params: { blinkRate: 3, blinkDuty: 0.22, bobAmp: 0.3, sprayRate: 24, haloRadius: 1.45 },
    },
    calmHarbor: {
      about: 'A tall, slow-blinking harbour mooring lamp in glassy water with long reflections and no sea spray.',
      colors: ['#ffd97d', '#334d6e', '#9be7ff'],
      params: { blinkRate: 1, blinkDuty: 0.58, buoyHeight: 1.35, bobAmp: 0.04, reflectLength: 1.85 },
      parts: { spray: { off: true } },
    },
    lightOnly: {
      about: 'Only the blinking navigation lamp, halo, ripples and water reflection, with the buoy hidden to sit on your own piling.',
      colors: ['#5ce1ff', '#1b4f72', '#d4f7ff'],
      params: { haloRadius: 1.3, reflectLength: 1.6 },
      parts: { buoy: { off: true } },
    },
    submergedPulse: {
      about: 'A buoy whose pulsing beacon glows beneath the waterline, sending wide aqua sonar rings across the surface.',
      colors: ['#42f0ff', '#17637d', '#d8fdff'],
      params: { blinkRate: 1, blinkDuty: 0.56, bobAmp: 0.05, haloRadius: 1.2, reflectLength: 2.05, rippleRadius: 2.25 },
      parts: {
        lamp: { offset: [0, -1.9] },
        halo: { offset: [0, -1.9] },
        spray: { off: true },
      },
    },
  },
  build(fx) {
    buildMooring(fx, false);
  },
  reduced(fx) {
    buildMooring(fx, true);
  },
});
