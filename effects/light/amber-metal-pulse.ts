import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  brushedMetalPlate,
  metalPulseCore,
  metalPulseWave,
  metalSpecularSheen,
} from '../../shapes/light-amber-metal-pulse.ts';

type Params =
  | 'plateWidth'
  | 'plateHeight'
  | 'pulseRadius'
  | 'coreSize'
  | 'pulseRate'
  | 'sheenSpread'
  | 'restGlow'
  | 'glintRate';

// Two seconds: exact whole frames at 15 fps (toon: 30) and 12 fps (pixel: 24) for a stutter-free loop.
const PERIOD = 2;
const RELEASE = 0.6;
const UP = Math.PI / 2;

/** Position inside the current pulse beat, 0..1, repeating `pulses` whole times per period (seamless at u=0 and u=1). */
function beatU(u: number, pulses: number): number {
  const x = u * pulses + 0.06;
  return x - Math.floor(x);
}

/** Smooth C1 pulse envelope: 0 at both beat boundaries (seamless loop), brisk rise to 1 at 0.20, clean settle by 0.80. */
function beatSwell(pu: number): number {
  if (pu <= 0 || pu >= 1) return 0;
  if (pu < 0.20) return ease.outCubic(pu / 0.20);
  if (pu > 0.80) return 0;
  return 0.5 + 0.5 * Math.cos(((pu - 0.20) / 0.60) * Math.PI);
}

/** Shared builder for full and reduced-motion versions so parts, colours and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const plateW = fx.p.plateWidth * (0.88 + 0.12 * k);
  const plateH = fx.p.plateHeight * (0.88 + 0.12 * k);
  const pulseR = fx.p.pulseRadius * (0.88 + 0.12 * k);
  const coreR = fx.p.coreSize * (0.88 + 0.12 * k);
  const pulses = calm ? 1 : Math.max(1, Math.min(3, Math.round(fx.p.pulseRate)));
  const sheen = fx.p.sheenSpread;
  const rest = fx.p.restGlow;
  const glintRate = fx.p.glintRate * fx.intensity * (calm ? 0.45 : 1);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const own = (part: string): boolean => fx.recoloured(part, true);

  // Per-play organic variation in metallic brushed grain, bezel orientation and sheen tilt.
  const grainSeed = fx.rand.next();
  const bezelPhase = fx.rand.range(-0.35, 0.35);
  const sheenTilt = calm ? 0 : fx.rand.range(-0.07, 0.07);

  // Rhythmic pulse curve over one 2 s cycle; reduced motion keeps a gentle, shallow breath.
  const swell = (u: number): number => {
    const raw = beatSwell(beatU(u, pulses));
    return calm ? 0.28 + 0.26 * raw : raw;
  };

  // Clean closing curves on stop(): flat themes shrink solid geometry to 0 well before release ends (no ghosts);
  // soft themes contract and fade cleanly to 0 before 0.76 of release.
  const shrinkShut = keys([0, 1], [0.08, 1.03], [0.58, 0], [1, 0]);
  const shrinkWave = keys([0, 1], [0.46, 0], [1, 0]);
  const shrinkFast = keys([0, 1], [0.32, 0], [1, 0]);
  const fadeDim = keys([0, 1], [0.74, 0], [1, 0]);

  const plateClose = flat ? { size: shrinkShut } : { size: ramp(1, 0.42, ease.in), alpha: fadeDim };
  const coreClose = flat ? { size: shrinkShut } : { size: ramp(1, 0.28, ease.in), alpha: fadeDim };

  // ---- 1. Brushed chamfered metal plate (`metalPlate`, declared in `objects` so games can swap in their own surface).
  const plateQuadW = (plateW * 0.5) / 0.84;
  const plateQuadH = (plateH * 0.5) / 0.74;
  // In world-aspect units inside the plate quad, y runs -1..1 for +-plateQuadH, so coreR * 1.15 maps to housingUv cleanly.
  const housingUv = clamp01((coreR * 1.12) / Math.max(plateQuadH, 0.35));
  fx.shape(brushedMetalPlate, {
    name: 'metalPlate',
    pos: [0, 0],
    size: [plateQuadW, plateQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.18,
    p: {
      pulse: swell,
      rest,
      halfW: 0.84,
      halfH: 0.74,
      chamfer: 0.14,
      housing: Math.max(0.16, Math.min(0.46, housingUv)),
      grainSeed,
    },
    close: plateClose,
  });

  // ---- 2. Expanding anisotropic light wave rippling across the metal surface on each pulse beat.
  const waveQuadW = pulseR * 1.24;
  const waveQuadH = pulseR * 0.96;
  const waveNorm = (u: number): number => {
    const pu = beatU(u, pulses);
    if (pu <= 0.05 || pu >= 0.90) return -1;
    return (pu - 0.05) / 0.85;
  };
  if (calm) {
    // Reduced motion: a calm, gently breathing reflected halo ring instead of a fast expanding wave.
    const steadyW = pix ? 0.13 : flat ? 0.105 : 0.085;
    fx.shape(metalPulseWave, {
      name: 'pulseRing',
      pos: [0, 0],
      size: [waveQuadW * 0.86, waveQuadH * 0.86],
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      glow: flat ? 0 : 0.78,
      alpha: flat ? 1 : (u) => 0.48 + 0.34 * swell(u),
      p: {
        radius: (u) => 0.54 + 0.10 * swell(u),
        width: (u) => steadyW * (0.85 + 0.25 * swell(u)),
        aniso: 1,
        bloom: flat ? 0 : 0.82,
      },
      close: flat ? { size: shrinkWave, p: { width: shrinkWave } } : { alpha: fadeDim },
    });
  } else {
    const peakWaveW = (flat ? 0.135 : 0.105) * Math.sqrt(Math.min(chunk, 1.5));
    fx.shape(metalPulseWave, {
      name: 'pulseRing',
      pos: [0, 0],
      size: [waveQuadW, waveQuadH],
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      glow: flat ? 0 : 0.86,
      alpha: flat
        ? 1
        : (u) => {
            const w = waveNorm(u);
            if (w < 0) return 0;
            if (w < 0.14) return ease.out(w / 0.14) * 0.92;
            return (1 - ease.out((w - 0.14) / 0.86)) * 0.92;
          },
      p: {
        radius: (u) => {
          const w = waveNorm(u);
          return w < 0 ? 0.16 : 0.18 + 0.64 * ease.outCubic(w);
        },
        width: (u) => {
          const w = waveNorm(u);
          if (w < 0) return 0;
          if (w < 0.14) return peakWaveW * (0.45 + 0.55 * ease.out(w / 0.14));
          const tail = 1 - ease.in((w - 0.14) / 0.86);
          return flat && tail < 0.22 ? 0 : peakWaveW * tail;
        },
        aniso: 1,
        bloom: flat ? 0 : 0.88,
      },
      close: flat ? { size: shrinkWave, p: { width: shrinkWave } } : { alpha: fadeDim },
    });
  }

  // ---- 3. Anisotropic brushed-metal specular sheen flare & twin bevel catch-streaks.
  const sheenFactor = clamp01((sheen - 0.45) / 1.2);
  const sheenQuadW = plateW * 0.55 * lerp(0.72, 1.24, sheenFactor);
  const sheenQuadH = Math.max(0.70, plateH * 0.58);
  const sheenSpine: Role = own('specularSheen') ? 'primary' : 'core';
  fx.shape(metalSpecularSheen, {
    name: 'specularSheen',
    pos: [0, 0],
    size: [sheenQuadW, sheenQuadH],
    color: 'accent',
    color2: 'primary',
    color3: sheenSpine,
    glow: flat ? 0 : 0.76,
    p: {
      pulse: swell,
      rest,
      reach: lerp(0.52, 0.90, sheenFactor),
      thick: lerp(0.085, 0.155, sheenFactor) * (pix ? 1.18 : 1),
      bevelY: 0.58,
      tilt: sheenTilt,
    },
    close: coreClose,
  });

  // ---- 4. Recessed central precision indicator lens & incandescent pulsing core.
  const coreQuad = coreR * 1.55;
  const coreHot: Role = own('pulseCore') ? 'primary' : 'core';
  fx.shape(metalPulseCore, {
    name: 'pulseCore',
    pos: [0, 0],
    size: coreQuad,
    color: 'primary',
    color2: coreHot,
    color3: 'accent',
    glow: flat ? 0 : 0.78,
    p: {
      pulse: swell,
      rest,
      radius: 0.58,
      bezel: 0.24,
      phase: bezelPhase,
    },
    close: coreClose,
  });

  // ---- 5. Specular glints and warm drifting air motes catching the pulse above the brushed metal.
  if (glintRate > 0) {
    const moteRate = glintRate * 0.65;
    const flareRate = glintRate * 0.35;
    const moteSizeOver = pix
      ? keys([0, 0.42], [0.18, 1], [0.72, 0.8], [1, 0])
      : flat
        ? keys([0, 0.35], [0.18, 1], [0.74, 0.72], [1, 0])
        : keys([0, 0.25], [0.18, 1], [0.76, 0.7], [1, 0.1]);

    // Warm buoyant air motes drifting up off the heated metal housing (real negative gravity for forces-kept).
    // Longest life 1.0 s divides PERIOD = 2.0 s for a 100% seamless loop.
    fx.sprites({
      name: 'glints',
      sprite: 'mote',
      rate: moteRate,
      life: [0.5, 1],
      from: { shape: 'box', w: plateW * 0.72, h: plateH * 0.42, at: [0, 0] },
      dir: UP,
      spread: 0.95,
      speed: [0.22, 0.46],
      gravity: -0.72,
      drag: 0.55,
      wobble: { amp: 0.06, freq: 1.2 },
      size: [0.075, 0.13],
      sizeOver: moteSizeOver,
      alphaOver: flat ? undefined : fade(0.14, 0.36),
      color: ['accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.85,
      close: { size: shrinkFast },
    });

    // Sharp metallic bevel glint flares winking off the brushed surface and rising gently.
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: flareRate,
      life: [0.35, 0.5],
      from: { shape: 'box', w: plateW * 0.78, h: plateH * 0.52, at: [0, 0] },
      dir: UP,
      spread: 1.1,
      speed: [0.08, 0.22],
      gravity: -0.45,
      drag: 1.2,
      size: [0.095, 0.165],
      sizeOver: keys([0, 0.2], [0.24, 1], [0.76, 0.7], [1, 0]),
      alphaOver: flat ? undefined : fade(0.12, 0.34),
      color: ['accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.9,
      close: { size: shrinkFast },
    });
  }

  // ---- 6. Dynamic light cast onto surrounding geometry in sync with the pulse.
  fx.light({
    name: 'light',
    pos: [0, 0],
    color: 'primary',
    intensity: (u) => 0.45 * rest + 1.35 * swell(u),
    radius: Math.max(2.6, pulseR * 2.1 + plateW * 0.45),
    close: { alpha: fall(0, ease.out) },
  });

  // ---- Audio & subtle feel.
  fx.sound('shield', { loop: true, volume: 0.22, pitch: 1.12 });
  for (let i = 0; i < pulses; i += 1) {
    fx.sound('sparkle', {
      at: (i / pulses) * PERIOD + 0.04,
      volume: calm ? 0.22 : 0.34,
      pitch: 0.88,
    });
  }
  fx.sound('whoosh', { when: 'stop', volume: 0.26, pitch: 0.8 });
  fx.feel(calm ? {} : { at: 0, zoom: 0.012 });
}

export default defineEffect({
  id: 'light.amber-metal-pulse',
  title: 'Amber metal pulse',
  category: 'light',
  use: 'A warm light pulse swells from a recessed indicator and reflects anisotropically across a brushed metal surface. Place it on a panel, bulkhead or status housing and stop it when the alert clears.',
  find: {
    en: [
      'amber light pulse on metal',
      'amber metal pulse',
      'metal light pulse',
      'brushed metal glow',
      'metallic reflection pulse',
      'amber warning light',
      'console indicator pulse',
      'anisotropic metal sheen',
      'machined panel light',
    ],
    zh: [
      '金属琥珀光脉冲',
      '金属表面脉冲光',
      '琥珀色金属反光',
      '拉丝金属光晕',
      '金属指示灯脉冲',
      '警示灯金属反光',
    ],
  },
  events: ['charge.gather', 'player.lowhealth'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.75,
  extentMax: 2.55,
  elemental: true,
  kind: 'glow',
  objects: ['metalPlate'],
  params: {
    plateWidth: {
      default: 2.5,
      min: 1.5,
      max: 3.6,
      about: 'Horizontal span of the brushed metal panel and its specular sweep, in units.',
    },
    plateHeight: {
      default: 1.5,
      min: 0.9,
      max: 2.3,
      about: 'Vertical height of the brushed metal panel, in units.',
    },
    pulseRadius: {
      default: 1.05,
      min: 0.55,
      max: 1.65,
      about: 'Radius of the expanding light pulse wave rippling across the metal surface, in units.',
    },
    coreSize: {
      default: 0.42,
      min: 0.22,
      max: 0.72,
      about: 'Radius of the recessed indicator lens and incandescent pulse core, in units.',
    },
    pulseRate: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Number of light pulses per 2 s loop; rounded to a whole number for a seamless cycle.',
    },
    sheenSpread: {
      default: 1,
      min: 0.45,
      max: 1.65,
      about: 'Horizontal reach and strength of the anisotropic brushed-metal specular sheen.',
    },
    restGlow: {
      default: 0.32,
      min: 0.12,
      max: 0.78,
      about: 'Standby illumination held on the metal panel and indicator between pulse peaks.',
    },
    glintRate: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Specular glint flares and warm drifting motes rising off the metal per second; 0 for none.',
    },
  },
  variants: {
    amberWarning: {
      about: 'Warm industrial amber hazard pulse beating twice per loop across dark brushed gunmetal steel.',
      colors: ['#ffae24', '#4a3d33', '#ffd866', '#fff7d6'],
      params: { pulseRate: 2, pulseRadius: 1.3, sheenSpread: 1.3, restGlow: 0.42 },
      glow: 1.15,
    },
    forgeEmber: {
      about: 'Slow heavy molten-copper pulse washing over a wide iron plate with abundant rising heat sparks.',
      colors: ['#ff6a1a', '#3d2822', '#ffc247', '#fff2cc'],
      params: { plateWidth: 3.1, plateHeight: 1.8, pulseRate: 1, coreSize: 0.56, glintRate: 24 },
      speed: 0.85,
    },
    crimsonAlarm: {
      about: 'Urgent triple-beat red bulkhead alarm flashing across a compact armoured steel housing.',
      colors: ['#ff2e3b', '#3b242c', '#ff9b42', '#ffeef0'],
      params: { pulseRate: 3, plateWidth: 2.0, pulseRadius: 1.45, sheenSpread: 1.4, restGlow: 0.2 },
      glow: 1.25,
    },
    titaniumStandby: {
      about: 'Cool cyan-silver diagnostic pulse gliding quietly over brushed titanium with high standby gleam.',
      colors: ['#4be8ff', '#314459', '#9ef5ff', '#f0fdff'],
      params: { pulseRate: 1, sheenSpread: 1.45, coreSize: 0.34, restGlow: 0.58, glintRate: 6 },
    },
    moltenTinGlint: {
      about: 'A narrow silver glint pulses in place over your molten tin surface.',
      colors: ['#b4bcc3', '#525c68', '#778695', '#fffdf5'],
      params: { plateWidth: 2.45, plateHeight: 1.1, sheenSpread: 1.45, restGlow: 0.23, glintRate: 5 },
      parts: {
        metalPlate: { off: true },
        pulseCore: { off: true },
        pulseRing: { off: true },
        light: { off: true },
        glints: { size: 0.55 },
      },
      glow: 0.72,
    },
    bareReflection: {
      about: 'Warm amber pulse, anisotropic sheen and reflection wave alone with the metal plate hidden for your own art.',
      colors: ['#ffbe33', '#995214', '#ffe680', '#fff9e0'],
      params: { pulseRadius: 1.25, sheenSpread: 1.35, glintRate: 10 },
      parts: { metalPlate: { off: true } },
    },
    frostBlue: {
      about: 'Cold blue pulse glowing through a frost-rimed steel panel under a dense drift of fine ice-crystal glints.',
      colors: ['#2f9dff', '#7196ae', '#e6f6ff', '#ffffff'],
      params: { plateHeight: 1.62, pulseRate: 1, pulseRadius: 1.28, sheenSpread: 1.6, restGlow: 0.68, glintRate: 28, coreSize: 0.36 },
      parts: { glints: { colors: '#eef8ff', size: 0.68 } },
      glow: 1.05,
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
