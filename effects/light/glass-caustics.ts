import { bump, defineEffect, keys, pulse, TAU } from '../../core/index.ts';
import type { Closing, Fx, Vec2 } from '../../core/index.ts';
import {
  glassCausticField,
  glassPrismRim,
  glassVesselShell,
} from '../../shapes/light-glass-caustics.ts';

type Params =
  | 'radius'
  | 'arcSpan'
  | 'arcWidth'
  | 'causticBands'
  | 'dispersion'
  | 'sweepSpeed'
  | 'glassThickness'
  | 'glints';

/** Three seconds: 45 frames in toon (15 fps) and 36 in pixel (12 fps) so stepped loops never stutter. */
const PERIOD = 3;
/** Seconds the clean contraction takes after stop(). */
const RELEASE = 0.55;

/**
 * Shared builder for full and reduced-motion (`calm`) playback.
 * Refracted caustic light envelopes, chromatic rim dispersion, and bright sweeping light arcs dance
 * inside a curved glass body; `calm` holds the sweep angle steady while keeping all refracted detail readable.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const arcSpan = fx.p.arcSpan;
  const arcWidth = fx.p.arcWidth;
  const bands = Math.round(fx.p.causticBands);
  const disp = fx.p.dispersion;
  const cycles = calm ? 0 : Math.round(fx.p.sweepSpeed);
  const thickness = fx.p.glassThickness;
  const glintsRate = fx.p.glints;

  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const breathe = pulse(1);

  // Per-play orientation seed so different seeds angle the glass light uniquely.
  const baseAngle = fx.rand.next() * TAU;

  // Quad half-size framing the curved glass body cleanly inside extent / extentMax.
  const quad = R * 1.12;
  const glassUvR = 0.84;
  const causticUvR = 0.78;
  const prismUvR = 0.77;

  // Clean geometric shrink-out curves for stop() so flat & pixel themes leave zero grey/checker ghosts.
  const closeShape: Closing = {
    p: { open: keys([0, 1], [0.12, 1.04], [0.62, 0]) },
    size: keys([0, 1], [0.60, 1], [0.72, 0]),
    alpha: keys([0, 1], [0.58, 1], [0.70, 0]),
  };
  const closeRibbon: Closing = {
    size: keys([0, 1], [0.46, 0]),
    alpha: keys([0, 1], [0.44, 1], [0.56, 0]),
  };

  // Single-part recolour guards so a one-colour override on a part shows vividly instead of washing to white core.
  const causticCoreRole = fx.recoloured('causticCore', true) ? 'primary' : 'core';
  const arcHotRole = fx.recoloured('lightArcs', true) ? 'primary' : 'core';

  // ---- 1. Curved thick glass shell (`glassBody` — declared in `objects` so games can switch it off)
  fx.shape(glassVesselShell, {
    name: 'glassBody',
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.12 : 0.45,
    alpha: flat ? 1 : 0.92,
    p: {
      radius: glassUvR,
      thickness: (pixel ? 0.115 : flat ? 0.105 : 0.095) * thickness,
      cycles,
      open: 1,
    },
    close: closeShape,
  });

  // ---- 2. Folded internal optical caustic network & focal cusps (`causticCore`)
  const causticW = (pixel ? 0.135 : flat ? 0.125 : 0.105) * (0.65 + 0.35 * arcWidth);
  fx.shape(glassCausticField, {
    name: 'causticCore',
    size: quad,
    color: causticCoreRole,
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0.18 : 0.92,
    alpha: flat ? 1 : (u) => 0.86 + 0.14 * breathe(u),
    p: {
      radius: causticUvR,
      bands,
      width: causticW,
      cycles,
      shimmer: calm ? 0.45 : 1,
      open: 1,
    },
    close: closeShape,
  });

  // ---- 3. Chromatic dispersion prism crescent hugging the curved glass wall (`prismRim`)
  fx.shape(glassPrismRim, {
    name: 'prismRim',
    size: quad,
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    glow: flat ? 0.16 : 0.85,
    alpha: flat ? 1 : (u) => 0.84 + 0.16 * breathe(u),
    p: {
      radius: prismUvR,
      dispersion: (pixel ? 0.105 : flat ? 0.095 : 0.088) * disp,
      span: 1.05 + 0.85 * arcSpan,
      cycles,
      open: 1,
    },
    close: closeShape,
  });

  // ---- 4. Sweeping bright light arcs gliding across the curved glass contour (`lightArcs`)
  // Three graceful curved crescent light arcs hugging the glass contours and focal curve on closed periodic paths.
  const arcBaseW = (pixel ? 0.135 : flat ? 0.14 : 0.155) * arcWidth * Math.sqrt(R / 1.6);
  const sweepStep = cycles * TAU;

  const makeArcPath = (
    orbitR: number,
    phaseAngle: number,
    spanScale: number,
    sweepDir: number,
    ecc: number,
  ) => (s: number, u: number): Vec2 => {
    const sway = calm
      ? 0
      : sweepDir * (u * sweepStep + 0.24 * Math.sin(u * sweepStep + phaseAngle));
    const totalSpan = (0.76 + 1.34 * arcSpan) * spanScale;
    const a = baseAngle + phaseAngle + sway + (s - 0.5) * totalSpan;
    const rMod = orbitR * (1 - ecc * Math.sin(s * Math.PI));
    return [Math.cos(a) * rMod, Math.sin(a) * rMod];
  };

  // Primary bright outer sweeping light arc gliding along the curved glass shoulder
  fx.ribbon({
    name: 'lightArcs',
    path: makeArcPath(R * 0.87, 0.55, 1.0, 1, 0.05),
    head: 1,
    tail: 0,
    width: (u) => arcBaseW * (0.82 + 0.26 * Math.cos(u * sweepStep)),
    taper: (s) => Math.pow(Math.sin(s * Math.PI), 0.72),
    color: ['accent', arcHotRole, 'primary'],
    alpha: flat ? 1 : 0.95,
    glow: flat ? 0.2 : 1,
    segments: 20,
    close: closeRibbon,
  });

  // Secondary counter-sweeping inner refracted light arc along the inner glass curve
  fx.ribbon({
    name: 'lightArcs',
    path: makeArcPath(R * 0.68, 3.65, 0.92, -1, 0.08),
    head: 1,
    tail: 0,
    width: (u) => arcBaseW * 0.82 * (0.76 + 0.28 * Math.sin(u * sweepStep + 0.8)),
    taper: (s) => Math.pow(Math.sin(s * Math.PI), 0.80),
    color: ['secondary', 'accent', arcHotRole],
    alpha: flat ? 1 : 0.90,
    glow: flat ? 0.18 : 0.96,
    segments: 18,
    close: closeRibbon,
  });

  // Third sweeping curved caustic highlight arc tracing an interior curved refraction chord
  fx.ribbon({
    name: 'lightArcs',
    path: (s: number, u: number): Vec2 => {
      const sunA = baseAngle + (calm ? 0 : 0.38 * Math.sin(u * sweepStep));
      const sweepA = sunA + (calm ? 0 : 0.45 * Math.cos(u * sweepStep));
      const span = 0.70 + 0.88 * arcSpan;
      const a = sweepA + (s - 0.5) * span;
      const rArc = R * (0.48 + 0.18 * Math.cos((s - 0.5) * Math.PI));
      return [Math.cos(a) * rArc, Math.sin(a) * rArc];
    },
    head: 1,
    tail: 0,
    width: (u) => arcBaseW * 0.68 * (0.74 + 0.30 * Math.cos(u * sweepStep - 0.9)),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['primary', arcHotRole, 'secondary'],
    alpha: flat ? 1 : 0.85,
    glow: flat ? 0.16 : 0.92,
    segments: 16,
    close: closeRibbon,
  });

  // ---- 5. Internal twinkling focal caustic glints (`glints`, life divides PERIOD 3 s)
  if (glintsRate > 0) {
    const gScale = Math.sqrt(R / 1.6);
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: glintsRate * fx.intensity,
      life: [0.75, 1.5],
      from: { shape: 'disc', r: R * 0.62 },
      speed: [0.05, 0.18],
      gravity: -0.55,
      drag: 2.4,
      size: [0.075 * gScale, 0.145 * gScale],
      sizeOver: bump(0.42),
      alphaOver: flat ? keys([0, 1], [0.82, 1], [1, 0]) : bump(0.42),
      spin: calm ? 0 : [-1.4, 1.4],
      color: [fx.recoloured('glints', true) ? 'primary' : 'core', 'accent', 'primary'],
      glow: flat ? 0.2 : 1,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // ---- 6. Ambient refracted glass light (`glassLight`)
  fx.light({
    name: 'glassLight',
    pos: [0, 0],
    color: 'primary',
    radius: R * 2.1 + 0.8,
    intensity: (u) => (0.62 + 0.24 * breathe(u)) * k,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ---- Subtle crystalline shimmer & soft glass harmonic hum
  fx.sound('shield', { loop: true, volume: 0.15, pitch: 1.55 });
  fx.sound('sparkle', { at: 0.18, volume: 0.24, pitch: 1.35 });
}

export default defineEffect({
  id: 'light.glass-caustics',
  title: 'Glass caustics',
  category: 'light',
  kind: 'lightcast',
  objects: ['glassBody'],
  use: 'Refracted caustic light ribbons, chromatic prism edges and bright sweeping light arcs shimmer inside a curved glass body; place over glass art or pass objects: false.',
  find: {
    en: [
      'caustic light inside glass',
      'glass caustics',
      'bright light arcs on glass',
      'refracted light in glass',
      'crystal caustics',
      'glass light arcs',
      'prism glass shimmer',
      'lens caustics',
    ],
    zh: [
      '玻璃内部焦散光',
      '玻璃焦散',
      '玻璃亮光弧',
      '玻璃折射光弧',
      '水晶焦散光影',
      '棱镜折射光',
    ],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.24,
  release: RELEASE,
  extent: 2.0,
  extentMax: 3.45,
  elemental: true,
  params: {
    radius: {
      default: 1.6,
      min: 0.85,
      max: 2.8,
      about: 'Radius of the curved glass body and its internal caustic light field, in units.',
    },
    arcSpan: {
      default: 0.65,
      min: 0.25,
      max: 1.15,
      about: 'Angular reach of the sweeping bright light arcs and prism rim along the glass curve.',
    },
    arcWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.9,
      about: 'Thickness of the bright sweeping light arcs and internal caustic ribbons.',
    },
    causticBands: {
      default: 4,
      min: 2,
      max: 7,
      about: 'Number of folded optical caustic lobes refracting inside the glass.',
    },
    dispersion: {
      default: 1.0,
      min: 0.25,
      max: 2.0,
      about: 'Width and spread of the chromatic prism dispersion fringe along the glass wall.',
    },
    sweepSpeed: {
      default: 1,
      min: 0,
      max: 3,
      about: 'Full caustic sweep cycles per 3 s loop; 0 holds the pattern still and 3 sweeps briskly.',
    },
    glassThickness: {
      default: 1.0,
      min: 0.35,
      max: 1.9,
      about: 'Thickness of the beveled curved glass shell rim and wall edge.',
    },
    glints: {
      default: 8,
      min: 0,
      max: 22,
      about: 'Sparkling focal caustic glints twinkling inside the glass per second, 0 for none.',
    },
  },
  variants: {
    lightArcs: {
      about: 'Bright curved light arcs reflecting and sweeping briskly across clear glass with crisp specular gleam.',
      colors: ['#e0f7ff', '#38bdf8', '#fde68a'],
      params: {
        arcSpan: 1.08,
        arcWidth: 1.65,
        sweepSpeed: 2,
        causticBands: 3,
        glassThickness: 0.72,
        glints: 12,
      },
      parts: {
        causticCore: { opacity: 0.48 },
        lightArcs: { size: 1.06, brightness: 1.15 },
      },
    },
    sunlitAmber: {
      about: 'Warm honey-gold sunlight focusing through thick amber glass into rich glowing internal caustics.',
      colors: ['#fbbf24', '#d97706', '#fef08a'],
      params: {
        radius: 1.85,
        causticBands: 5,
        dispersion: 1.45,
        glassThickness: 1.5,
        glints: 14,
      },
    },
    prismCrystal: {
      about: 'High-dispersion cut crystal glass splitting tight prismatic caustic arcs with lively shimmer.',
      colors: ['#38f2e6', '#8b5cf6', '#ff4d9e'],
      params: {
        causticBands: 6,
        dispersion: 1.9,
        arcSpan: 0.9,
        sweepSpeed: 2,
        glints: 18,
      },
    },
    frostedLens: {
      about: 'Calm diffuse caustics glowing steadily inside a compact thick-walled frosted lens with no glints.',
      colors: ['#93c5fd', '#3b82f6', '#c4b5fd'],
      params: {
        radius: 1.25,
        causticBands: 3,
        arcWidth: 1.35,
        sweepSpeed: 0,
        glassThickness: 1.7,
        glints: 0,
      },
      parts: { glints: { off: true } },
      volume: 0.5,
    },
    crystalFlares: {
      about: 'Bright specks flaring and twinkling densely inside a clear pale crystal with quiet faceted refraction.',
      colors: ['#e0f5ff', '#7cc4fa', '#fff3b0'],
      glow: 1.45,
      density: 1.75,
      speed: 1.15,
      params: {
        radius: 1.6,
        arcSpan: 0.65,
        arcWidth: 0.5,
        causticBands: 5,
        dispersion: 1.3,
        sweepSpeed: 1,
        glassThickness: 1.55,
        glints: 22,
      },
      parts: {
        causticCore: { opacity: 0.3 },
        prismRim: { opacity: 0.72 },
        lightArcs: { off: true },
        glints: { size: 1.65, brightness: 1.55 },
      },
    },
    fireflyJar: {
      about: 'Warm golden-green firefly specks drifting and shimmering softly inside a tall curved glass jar.',
      colors: ['#c8ff3d', '#5a8fa6', '#fde047'],
      stretch: [0.84, 1.18],
      glow: 1.45,
      density: 1.55,
      speed: 0.85,
      params: {
        radius: 1.5,
        arcSpan: 0.4,
        arcWidth: 0.6,
        causticBands: 2,
        dispersion: 0.35,
        sweepSpeed: 1,
        glassThickness: 1.15,
        glints: 22,
      },
      parts: {
        glassBody: { opacity: 0.92 },
        causticCore: { off: true },
        prismRim: { opacity: 0.28 },
        lightArcs: { off: true },
        glints: {
          sprite: 'glow',
          size: 2.25,
          brightness: 1.25,
          speed: 0.72,
          colors: ['#c8ff2e', '#facc15', '#84cc16'],
        },
      },
      volume: 0.55,
    },
    valveFlicker: {
      about: 'Pale ghostly light flickering briskly inside a tall narrow glass vacuum valve.',
      colors: ['#dceeff', '#6b84a3', '#f4f0dc'],
      stretch: [0.74, 1.24],
      glow: 1.25,
      saturation: 0.58,
      speed: 1.85,
      params: {
        radius: 1.4,
        arcSpan: 0.55,
        arcWidth: 1.55,
        causticBands: 6,
        dispersion: 0.25,
        sweepSpeed: 3,
        glassThickness: 1.35,
        glints: 18,
      },
      parts: {
        causticCore: { opacity: 0.48, brightness: 1.05, size: 0.88 },
        prismRim: { opacity: 0.26 },
        lightArcs: { opacity: 0.82, size: 0.82, speed: 1.45 },
        glints: { size: 1.4, opacity: 0.92, speed: 1.65 },
      },
      volume: 0.6,
    },
    amberRimFade: {
      about: 'An amber highlight sweeps around clear glass and fades away along the rim.',
      colors: ['#ff9e0d', '#a73d04', '#ffca58'],
      glow: 0.85,
      speed: 0.65,
      params: {
        arcSpan: 0.88,
        dispersion: 0.82,
        glassThickness: 0.72,
        glints: 0,
      },
      parts: {
        glassBody: { colors: ['#a8c8dc', '#57778e', '#ebf7ff'], opacity: 0.68 },
        causticCore: { off: true },
        prismRim: { size: 1.05, brightness: 1.18 },
        lightArcs: { off: true },
        glassLight: { off: true },
      },
    },
    amberJarBand: {
      about: 'Warm glowing amber light band hugging the inside wall of a tall curved glass jar.',
      colors: ['#ffbf00', '#c25e00', '#f59e0b'],
      stretch: [0.82, 1.2],
      glow: 1.12,
      saturation: 1.15,
      speed: 0.75,
      params: {
        radius: 1.55,
        arcSpan: 1.12,
        arcWidth: 1.85,
        causticBands: 2,
        dispersion: 1.95,
        sweepSpeed: 1,
        glassThickness: 1.45,
        glints: 0,
      },
      parts: {
        glassBody: {
          opacity: 0.96,
          colors: ['#cfe0f0', '#7a92ab', '#d97706'],
        },
        causticCore: { off: true },
        prismRim: {
          size: 0.93,
          opacity: 1,
          brightness: 1.1,
          colors: ['#ffbf00', '#b45309', '#f59e0b'],
        },
        lightArcs: {
          size: 0.88,
          opacity: 0.92,
          brightness: 1.05,
          colors: ['#ffbf00', '#c25e00', '#fbbf24'],
        },
        glints: { off: true },
      },
      volume: 0.55,
    },
    honeyJarBeam: {
      about: 'A bright golden shaft of sunlight beams down through glowing honey inside a tall glass jar.',
      colors: ['#ffa800', '#9a4a00', '#ffd24a'],
      stretch: [0.8, 1.28],
      glow: 1.1,
      saturation: 1.15,
      speed: 0.7,
      params: {
        radius: 1.85,
        arcSpan: 0.75,
        arcWidth: 1.45,
        causticBands: 3,
        dispersion: 0.35,
        sweepSpeed: 1,
        glassThickness: 1.5,
        glints: 5,
      },
      parts: {
        glassBody: {
          opacity: 0.84,
          colors: ['#f2c877', '#c07a22', '#fff1c0'],
        },
        causticCore: {
          size: 1.08,
          brightness: 1.15,
          colors: ['#ffe27a', '#ffb000', '#d97706'],
        },
        prismRim: {
          opacity: 0.45,
          colors: ['#ffe08a', '#e08a00', '#ffc233'],
        },
        lightArcs: {
          size: 0.9,
          opacity: 0.6,
          colors: ['#ffe58f', '#ffb400', '#fff6c8'],
        },
        glints: {
          sprite: 'glow',
          size: 1.15,
          opacity: 0.85,
          colors: ['#fff3b0', '#ffb400', '#ffd166'],
        },
      },
      volume: 0.45,
    },
    translucentWax: {
      about: 'Soft diffuse sunlight glows warmly through a sheet of translucent wax with no sharp refraction or sparkle.',
      colors: ['#ffe9c4', '#f2b96b', '#fff6e0'],
      glow: 1.45,
      saturation: 0.82,
      speed: 0.4,
      stretch: [1.18, 0.9],
      params: {
        radius: 1.8,
        arcSpan: 0.3,
        arcWidth: 1.9,
        causticBands: 2,
        dispersion: 0.25,
        sweepSpeed: 0,
        glassThickness: 1.8,
        glints: 0,
      },
      parts: {
        glassBody: {
          opacity: 0.36,
          brightness: 0.82,
          size: 1.03,
          colors: ['#ffe6bc', '#edc284', '#fff2d2'],
        },
        causticCore: {
          size: 1.08,
          opacity: 0.6,
          brightness: 1.14,
          colors: ['#ffedbe', '#f4c987', '#fff7e4'],
        },
        prismRim: { off: true },
        lightArcs: { off: true },
        glints: { off: true },
      },
      volume: 0.38,
    },
    cobbleCaustics: {
      about: 'Green refracted caustic bands spread wide and low as if green glass cast sunlight across cobblestones.',
      colors: { primary: '#22dd55', secondary: '#15803d', accent: '#86efac', core: '#d9f99d' },
      stretch: [1.6, 0.56],
      glow: 1.05,
      saturation: 1.1,
      params: {
        radius: 1.75,
        arcSpan: 0.8,
        arcWidth: 1.1,
        causticBands: 5,
        dispersion: 0.45,
        sweepSpeed: 1,
        glassThickness: 0.65,
        glints: 5,
      },
      parts: {
        glassBody: { off: true },
        prismRim: { opacity: 0.45, size: 0.92 },
        causticCore: { size: 1.08, brightness: 1.12 },
        lightArcs: { opacity: 0.32, size: 0.7 },
        glints: { size: 0.85, opacity: 0.75 },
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
