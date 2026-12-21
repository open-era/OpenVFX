import { bump, clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { aircraftNosePod, fogLightCone, runwayLightPool } from '../../shapes/light-landing-light-fog-beams.ts';

type Params =
  | 'beamSpread'
  | 'hazeDensity'
  | 'lampGap'
  | 'beamLength'
  | 'glidePitch'
  | 'flareSize'
  | 'mistCount';

const PERIOD = 2;
const OPEN = 0.22;

/** Shared builder for normal and reduced-motion plays so both stay aligned. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { beamSpread, hazeDensity, lampGap, beamLength, glidePitch, flareSize, mistCount } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const k = Math.sqrt(fx.intensity);

  // Spatial layout around the origin: descending aircraft nose + wing roots at top, twin beams angling down to runway wash.
  const podY = 0.86;
  const halfGap = lampGap * 0.5;
  const podW = Math.max(0.76, halfGap + 0.54);
  const podH = 0.40;
  const podRot = glidePitch * 0.35;
  const lampLocalY = -podH * 0.18;
  // Exact world coordinates of left (-1) and right (+1) recessed lamp lenses after pod pitch rotation.
  const lampPos = (side: -1 | 1): readonly [number, number] => {
    const lx = side * halfGap;
    const ca = Math.cos(podRot);
    const sa = Math.sin(podRot);
    return [lx * ca - lampLocalY * sa, podY + lx * sa + lampLocalY * ca];
  };
  const lampY = podY + lampLocalY;

  // Glide-slope pitch offsets the far end of the cones cleanly along x and y.
  const dxPitch = Math.sin(glidePitch) * beamLength;
  const dyPitch = Math.cos(glidePitch) * beamLength;
  const washX = dxPitch;
  const washY = lampY - dyPitch * 0.92;

  // Periodic steepening breath over the 2 s cycle: both cones gently widen and soften as the approach steepens.
  const steepCurve = (u: number): number => (calm ? 0.5 : 0.25 + 0.75 * (0.5 - 0.5 * Math.cos(u * TAU)));

  // Clean close curves: flat themes shrink to 0 within half the release so zero ghost or dither lingers.
  const solidClose = { size: keys([0, 1], [0.12, 1.04], [0.48, 0]) };
  const softClose = { size: keys([0, 1], [0.68, 0.92]), alpha: keys([0, 1], [0.56, 0]) };

  // 1. Twin overlapping elliptical light pools washed across the damp runway surface at the bottom of the cones.
  const washW = (0.78 + 0.36 * beamSpread + halfGap * 0.85) * Math.min(1.15, Math.max(0.88, k));
  const washH = 0.38 * lerp(0.85, 1.25, clamp01((beamSpread - 0.45) / 1.25));
  const washSpec = {
    name: 'runwayWash',
    space: 'ground' as const,
    pos: [washX, washY] as const,
    color: 'primary' as Role,
    color2: (own('runwayWash') ? 'secondary' : 'accent') as Role,
    color3: (own('runwayWash') ? 'primary' : 'core') as Role,
    alpha: flat ? 1 : Math.min(1, 0.65 + 0.25 * hazeDensity),
    glow: soft ? Math.min(1, 0.55 + 0.28 * hazeDensity) : 0,
    p: {
      gap: lampGap * 1.15,
      spread: (u: number) => beamSpread * (0.86 + 0.26 * steepCurve(u)),
      haze: hazeDensity,
    },
  };
  if (flat) {
    fx.shape(runwayLightPool, {
      ...washSpec,
      loop: false,
      dur: OPEN,
      size: [(u) => washW * ease.outCubic(u), (u) => washH * ease.outCubic(u)],
      close: solidClose,
    });
    fx.shape(runwayLightPool, {
      ...washSpec,
      at: OPEN,
      dur: PERIOD,
      size: [washW, washH],
      close: solidClose,
    });
  } else {
    fx.shape(runwayLightPool, {
      ...washSpec,
      dur: PERIOD,
      size: [washW, washH],
      close: softClose,
    });
  }

  // 2. Twin volumetric landing-light cones slicing downward from the two nose lamps into the damp night air.
  const coneHalfW = (0.46 + 0.28 * beamSpread) * Math.min(1.14, Math.max(0.88, k));
  const coneHalfH = beamLength * 0.62;
  for (const side of [-1, 1] as const) {
    // Subtle outward splay between left and right landing beams, widening slightly as the approach steepens.
    const splay = side * 0.08 * beamSpread;
    const angle = glidePitch + splay;
    const [lx, ly] = lampPos(side);
    const cx = lx + Math.sin(angle) * (beamLength * 0.48);
    const cy = ly - Math.cos(angle) * (beamLength * 0.48);
    const beamSpec = {
      name: 'fogBeams',
      pos: [cx, cy] as const,
      rot: angle,
      color: 'primary' as Role,
      color2: (own('fogBeams') ? 'secondary' : 'accent') as Role,
      color3: (own('fogBeams') ? 'primary' : 'core') as Role,
      alpha: flat ? 1 : Math.min(0.95, 0.58 + 0.26 * hazeDensity),
      glow: soft ? Math.min(1, 0.60 + 0.28 * hazeDensity) : 0,
      p: {
        spread: beamSpread,
        haze: hazeDensity,
        steep: steepCurve,
      },
    };
    if (flat) {
      fx.shape(fogLightCone, {
        ...beamSpec,
        loop: false,
        dur: OPEN,
        pos: (u) => {
          const e = ease.outCubic(u);
          return [lerp(lx, cx, e), lerp(ly, cy, e)];
        },
        size: [(u) => coneHalfW * ease.outCubic(u), (u) => coneHalfH * ease.outCubic(u)],
        close: solidClose,
      });
      fx.shape(fogLightCone, {
        ...beamSpec,
        at: OPEN,
        dur: PERIOD,
        size: [coneHalfW, coneHalfH],
        close: solidClose,
      });
    } else {
      fx.shape(fogLightCone, {
        ...beamSpec,
        dur: PERIOD,
        size: [coneHalfW, coneHalfH],
        close: softClose,
      });
    }
  }

  // Approach light source paired with the twin fog beams.
  fx.light({
    name: 'fogBeams',
    dur: PERIOD,
    pos: [washX * 0.5, (lampY + washY) * 0.5],
    color: 'primary',
    intensity: (u) => (0.95 + 0.35 * steepCurve(u)) * Math.min(1.5, 0.7 + 0.5 * hazeDensity),
    radius: beamLength * 1.45,
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  // 3. The shadowed aircraft nose pod holding the two bright landing-lamp lenses.
  const podSpec = {
    name: 'nosePod',
    pos: [0, podY] as const,
    rot: podRot,
    color: (own('nosePod') ? 'primary' : 'secondary') as Role,
    color2: 'accent' as Role,
    color3: (own('nosePod') ? 'primary' : 'core') as Role,
    glow: soft ? 0.55 : 0,
    p: {
      gap: lampGap,
      haze: hazeDensity,
    },
  };
  if (flat) {
    fx.shape(aircraftNosePod, {
      ...podSpec,
      loop: false,
      dur: OPEN,
      size: [(u) => podW * ease.outBack(u), (u) => podH * ease.outBack(u)],
      close: solidClose,
    });
    fx.shape(aircraftNosePod, {
      ...podSpec,
      at: OPEN,
      dur: PERIOD,
      size: [podW, podH],
      close: solidClose,
    });
  } else {
    fx.shape(aircraftNosePod, {
      ...podSpec,
      dur: PERIOD,
      size: [podW, podH],
      close: softClose,
    });
  }

  // 4. Optical star flares gleaming on both nose lamp lenses in the damp air.
  const flSize = 0.13 * flareSize * (pixel ? 0.72 : 1);
  for (const side of [-1, 1] as const) {
    const [lx, ly] = lampPos(side);
    fx.sprites({
      name: 'lampFlares',
      sprite: 'flare',
      rate: 3 * fx.intensity,
      life: [0.5, 1],
      from: { shape: 'disc', r: 0.04, at: [lx, ly] },
      speed: calm ? [0.02, 0.06] : [0.05, 0.14],
      drag: 2.5,
      gravity: -0.45,
      size: [flSize * 0.75, flSize * 1.35],
      sizeOver: flat ? keys([0, 0.35], [0.35, 1], [0.72, 0.55], [0.74, 0]) : bump(0.45),
      rot: pixel ? 0 : [0, 1.5],
      spin: pixel || calm ? 0 : [-1.2, 1.2],
      color: own('lampFlares') ? ['primary', 'secondary'] : ['core', 'accent'],
      alphaOver: flat ? fade(0, 0) : bump(0.45),
      glow: soft ? 0.95 : 0,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // 5. Damp night mist droplets and lit dust settling slowly through the twin beams with real downward gravity.
  if (mistCount >= 1) {
    const moteSize = flat ? ([0.048, 0.078] as const) : ([0.052, 0.092] as const);
    const moteSizeOver = flat
      ? keys([0, 0.35], [0.25, 1], [0.70, 0.52], [0.72, 0])
      : keys([0, 0.25], [0.30, 1], [0.75, 0.75], [1, 0]);
    const moteAlphaOver = flat ? fade(0, 0) : fade(0.15, 0.38);

    fx.sprites({
      name: 'mistMotes',
      sprite: 'mote',
      rate: mistCount * fx.intensity,
      life: [0.5, 1],
      from: {
        shape: 'box',
        w: (0.9 + 0.55 * beamSpread + lampGap) * 0.95,
        h: beamLength * 0.75,
        at: [washX * 0.45, (lampY + washY) * 0.52],
      },
      dir: -Math.PI * 0.5 + glidePitch * 0.5,
      spread: 1.4,
      speed: calm ? [0.08, 0.22] : [0.18, 0.52],
      drag: 1.8,
      gravity: 1.85,
      wobble: calm ? undefined : { amp: 0.08, freq: 1.5 },
      size: moteSize,
      sizeOver: moteSizeOver,
      color: ['accent', 'primary', 'secondary'],
      alphaOver: moteAlphaOver,
      glow: soft ? 0.75 : 0,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    // Crisp dispersing damp mist puff when the landing lights switch off on stop().
    fx.sprites({
      name: 'mistMotes',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(4, mistCount * 0.4 * k),
      life: [0.14, 0.26],
      from: { shape: 'line', from: [-halfGap, lampY], to: [halfGap, lampY] },
      dir: -Math.PI * 0.5,
      spread: 1.8,
      speed: calm ? [0.15, 0.4] : [0.35, 0.95],
      drag: 2.4,
      gravity: 2.0,
      size: moteSize,
      sizeOver: flat ? keys([0, 0.4], [0.25, 1], [0.70, 0.52], [0.72, 0]) : keys([0, 0.3], [0.3, 1], [1, 0]),
      color: ['accent', 'primary'],
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.45),
      glow: soft ? 0.7 : 0,
    });
  }

  // Soft landing-approach air hum and switch-off click on stop().
  fx.sound('whoosh', { loop: true, pitch: 0.72, volume: 0.18 });
  fx.sound('pop', { when: 'stop', pitch: 0.92, volume: 0.32 });
}

export default defineEffect({
  id: 'light.landing-light-fog-beams',
  title: 'Landing Light Fog Beams',
  category: 'light',
  kind: 'lightcast',
  objects: ['nosePod'],
  use: 'Play on an approaching aircraft, night airfield or foggy vehicle descent as twin nose lamps cast widening cones through damp night mist.',
  find: {
    en: ['landing light fog beams', 'aircraft nose lamps', 'glide slope cones', 'fog headlights', 'mist beams', 'night approach lights'],
    zh: ['着陆灯雾光束', '机头着陆灯', '雾中光锥', '夜间进近灯光'],
  },
  events: ['weather.fog'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.24,
  release: 0.5,
  extent: 1.9,
  extentMax: 2.85,
  source: 'landing-light-fog-beams/glide-slope-lamp-pair',
  params: {
    beamSpread: { default: 1.0, min: 0.45, max: 1.7, about: 'How wide the twin landing-light cones flare out toward the runway as the approach steepens.' },
    hazeDensity: { default: 1.0, min: 0.25, max: 2.0, about: 'Thickness of the damp night mist softening the cone edges and catching scattered light.' },
    lampGap: { default: 0.56, min: 0.24, max: 1.1, about: 'Horizontal distance between the two nose landing lamps, in units.' },
    beamLength: { default: 1.75, min: 1.15, max: 2.45, about: 'How far downward from the aircraft nose the twin light cones reach toward the runway, in units.' },
    glidePitch: { default: 0.14, min: -0.25, max: 0.35, about: 'Approach tilt angle of the twin beams left or right along the glide slope, in radians.' },
    flareSize: { default: 1.0, min: 0.4, max: 1.8, about: 'Size of the optical star flares gleaming on the twin nose lamp lenses.' },
    mistCount: { default: 14, min: 0, max: 32, about: 'Rate of lit damp mist droplets drifting through the landing cones each second; 0 for none.' },
  },
  variants: {
    thickFog: {
      about: 'Heavy coastal fog catching wide pale-cyan scattering halos, bright lens flares and dense drifting mist droplets.',
      colors: ['#d8f4ff', '#3a4a63', '#8cd4ff', '#ffffff'],
      params: { beamSpread: 1.55, hazeDensity: 1.85, mistCount: 28, flareSize: 1.5 },
    },
    warmHalogen: {
      about: 'Vintage golden-white halogen landing lamps pitched along the glide slope with rich amber edge scatter.',
      colors: ['#ffe8a8', '#524438', '#ffb85c', '#ffffff'],
      params: { beamSpread: 1.25, lampGap: 0.85, glidePitch: 0.26, hazeDensity: 1.35 },
    },
    clearNight: {
      about: 'Crisp, narrow ice-white cones slicing cleanly through dry night air with tight edges and no mist droplets.',
      colors: ['#b8e2ff', '#2c3d59', '#6eb8ff'],
      params: { beamSpread: 0.55, hazeDensity: 0.35, mistCount: 0 },
      parts: { mistMotes: { off: true } },
    },
    wideWing: {
      about: 'Far-apart wing-root landing lamps throwing long wide beams onto the runway with no nose pod silhouette above.',
      colors: ['#c4f0ff', '#344c6e', '#99e0ff'],
      params: { lampGap: 1.05, beamLength: 2.2, beamSpread: 1.35, flareSize: 1.45 },
      parts: { nosePod: { off: true } },
    },
    lampHazeFibres: {
      about: 'Warm overhead lamp haze filled with delicate dust motes and tiny floating fibres drifting weightlessly through the cone.',
      colors: ['#ffe8b8', '#6b563c', '#ffd17a', '#fff7e2'],
      gravity: 0,
      wind: 0.18,
      speed: 0.6,
      params: { lampGap: 0.24, beamSpread: 1.65, hazeDensity: 1.85, beamLength: 1.85, glidePitch: 0, flareSize: 1.2, mistCount: 32 },
      parts: {
        nosePod: { off: true },
        runwayWash: { opacity: 0.35 },
        fogBeams: { opacity: 0.72, stretch: [0.8, 1] },
        lampFlares: { sprite: 'glow', stretch: [0.3, 0.7], size: 1.8, opacity: 0.85 },
        mistMotes: { size: 0.85, density: 2, glow: 1.35 },
      },
    },
    flashingFogSweep: {
      about: 'An icy searchlight sweeps through drifting fog with sharp white flashes at its source.',
      colors: ['#87ceff', '#304b72', '#caf5ff', '#ffffff'],
      spin: 3.6,
      gravity: 0,
      params: { lampGap: 0.24, beamSpread: 0.85, hazeDensity: 1.95, beamLength: 1.95, glidePitch: 0, flareSize: 1.8, mistCount: 32 },
      parts: {
        nosePod: { off: true },
        runwayWash: { off: true },
        fogBeams: { offset: [0, -0.78], stretch: [1.08, 1], opacity: 0.62 },
        lampFlares: { offset: [0, -0.87], size: 2.8, speed: 2.4, density: 0.25, sprite: 'glow', blend: 'add' },
        mistMotes: { offset: [0, -0.4], sprite: 'glow', size: 6, opacity: 0.19 },
      },
    },
    lighthouseSweep: {
      about: 'A rotating coastal lighthouse beam sweeping steadily around a bright lantern core through dense harbour haze.',
      colors: ['#fff2cc', '#3b5066', '#ffd27a', '#ffffff'],
      spin: 2.2,
      gravity: 0,
      params: { lampGap: 0.24, beamSpread: 1.05, hazeDensity: 1.95, beamLength: 1.55, glidePitch: 0, flareSize: 1.6, mistCount: 22 },
      parts: {
        nosePod: { off: true },
        runwayWash: { off: true },
        fogBeams: { offset: [0, -0.78], stretch: [0.62, 1.08] },
        lampFlares: { offset: [0, -0.78], stretch: [0.25, 0.8], size: 2.1, sprite: 'glow' },
        mistMotes: { offset: [0, -0.4], opacity: 0.8 },
      },
    },
    seaSprayBeacon: {
      about: 'A sweeping coastal lighthouse beacon whose pale seafoam beam catches dense sparkling sea-spray droplets fizzing through the night air.',
      colors: ['#dffff4', '#2f4a52', '#7fffe0', '#ffffff'],
      spin: 2.6,
      gravity: 0,
      wind: 0.8,
      speed: 0.85,
      params: { lampGap: 0.24, beamSpread: 1.1, hazeDensity: 1.95, beamLength: 1.7, glidePitch: 0, flareSize: 1.8, mistCount: 32 },
      parts: {
        nosePod: { off: true },
        runwayWash: { off: true },
        fogBeams: { offset: [0, -0.78], stretch: [0.58, 1.1], opacity: 0.9 },
        lampFlares: { offset: [0, -0.78], stretch: [0.3, 1], size: 3.2, sprite: 'glow' },
        mistMotes: { offset: [0, -0.55], colors: ['#ffffff', '#d8fff7', '#8ff5e0'], sprite: 'disc', size: 1.4, opacity: 1, glow: 1.3, density: 2 },
      },
    },
    redSnowSearchlight: {
      about: 'A crimson searchlight sweeps through falling snow, lighting windblown flakes pink across its hazy cone.',
      colors: ['#ff182e', '#94051c', '#ff443f', '#ffb7a8'],
      spin: 1.35,
      gravity: 0.72,
      wind: 0.32,
      params: { lampGap: 0.24, beamSpread: 1.05, hazeDensity: 1.9, beamLength: 1.8, glidePitch: 0, flareSize: 1.75, mistCount: 32 },
      parts: {
        nosePod: { off: true },
        runwayWash: { off: true },
        fogBeams: { offset: [0, -0.7], stretch: [1.28, 1.28], colors: ['#ff1325', '#ff2336'], opacity: 0.75 },
        lampFlares: { offset: [0, -0.78], sprite: 'glow', size: 2.35, density: 1.6, colors: ['#ff2437', '#ff7169'] },
        mistMotes: { offset: [0, -0.68], colors: ['#fffaff', '#ff7180', '#ffe1dd'], sprite: 'disc', size: 1.2, density: 3.5, glow: 0.5 },
      },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
