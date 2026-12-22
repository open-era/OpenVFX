import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle, Role } from '../../core/index.ts';
import { smokeBandStrata } from '../../shapes/smoke-drift-bands.ts';

type Params =
  | 'bands'
  | 'thickness'
  | 'density'
  | 'drift'
  | 'wave'
  | 'span'
  | 'height'
  | 'wisps';

// Six seconds is an exact whole number of drawings at both 15 fps (90) and 12 fps (72),
// so stepped themes never stutter across the loop seam.
const PERIOD = 6;
// Clean dissipation window on stop(): bands thin and part away with zero ghosts in flat themes.
const RELEASE = 1.2;

/**
 * Shared builder for full and reduced-motion plays. `calm` holds the smoke bands suspended in place
 * with gentler undulation and no drifting puff stream while keeping the layered bands and quiet wind bed.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const halfW = fx.p.span * 0.5;
  const halfH = fx.p.height * 0.5;
  const bands = Math.max(2, Math.min(5, Math.round(fx.p.bands)));
  const thickness = fx.p.thickness;
  const density = fx.p.density * Math.min(1.35, 0.68 + 0.32 * Math.sqrt(fx.intensity));
  const drift = calm ? 0 : Math.round(fx.p.drift);
  const wave = fx.p.wave * (calm ? 0.42 : 1);

  const flat = fx.look.solid > 0;
  const flatFlag = flat ? 1 : 0;
  const soft = fx.look.edge > 0.2;
  const lightBg = fx.look.backdrop === 'light';

  // Protect single-part recolours so a one-colour override on a part never washes out to core white/black.
  const hot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : 'core');

  const pBack = fx.rand.next();
  const pMain = fx.rand.next();
  const pRib = fx.rand.next() * TAU;

  const dir = drift === 0 ? 0 : Math.sign(drift);
  const mag = Math.abs(drift);
  const scrollBack = drift;
  const scrollMain = dir * (mag === 0 ? 0 : Math.min(4, mag + 1));

  // On stop(): soft themes fade & thin gently; flat themes collapse size & thin to 0 cleanly so no checker/ghost lingers.
  const bandClose = flat
    ? { size: keys([0, 1], [0.36, 0.52], [0.58, 0]), p: { thin: keys([0, 1], [0.52, 0]) } }
    : { alpha: keys([0, 1], [0.84, 0]), p: { thin: keys([0, 1], [0.84, 0]) } };

  // ---- 1. Far drifting smoke strata: slower deeper bands interleaved vertically behind the hero bands.
  // Shader maps c2 = lower shadow, c0 = main smoke body, c1 = sunlit crest.
  fx.shape(smokeBandStrata, {
    name: 'backBands',
    pos: [0, 0],
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft && !lightBg ? 0.16 : 0,
    alpha: flat ? 1 : Math.min(0.86, 0.54 + 0.22 * density),
    p: {
      bands: Math.max(2, bands - 1),
      thickness: thickness * 1.12,
      density: density * (flat ? 1.02 : 0.86),
      scroll: scrollBack,
      wave: wave * 0.85,
      scale: 0.86,
      offset: 0.13,
      phase: pBack,
      seed: 0.23,
      thin: 1,
      flat: flatFlag,
    },
    close: bandClose,
  });

  // ---- 2. Main foreground drifting smoke strata: bolder hero bands showcasing primary smoke with bright accent sheen.
  fx.shape(smokeBandStrata, {
    name: 'mainBands',
    pos: [0, 0],
    size: [halfW * 0.97, halfH * 0.95],
    color: 'primary',
    color2: hot('mainBands'),
    color3: 'accent',
    glow: soft && !lightBg ? 0.24 : 0,
    alpha: flat ? 1 : Math.min(0.92, 0.68 + 0.2 * density),
    p: {
      bands,
      thickness: thickness * 1.05,
      density: density * (flat ? 1.18 : 1.08),
      scroll: scrollMain,
      wave,
      scale: 1.12,
      offset: -0.07,
      phase: pMain,
      seed: 0.71,
      thin: 1,
      flat: flatFlag,
    },
    close: bandClose,
  });

  // ---- 3. Staggered silky smoke ribbon filaments gliding along the strata for crisp flow and depth.
  // Periodic travelling waves over u in 0..1 guarantee an exact seamless loop at U = 0 and U = 1.
  const ribCycle = dir === 0 ? 1 : scrollMain;
  const ribW = (flat ? 0.22 + 0.08 * thickness : 0.22 + 0.12 * thickness) * Math.min(1.25, 0.75 + 0.25 * density);
  const ribClose = flat
    ? { size: keys([0, 1], [0.3, 0]), alpha: keys([0, 1], [0.28, 1], [0.32, 0]) }
    : { alpha: keys([0, 1], [0.68, 0]), size: keys([0, 1], [0.74, 0]) };

  const makeStreamer = (
    xMin: number,
    xMax: number,
    yFrac: number,
    widthScale: number,
    freq: number,
    phaseOff: number,
    colors: readonly Role[],
  ): void => {
    const baseY = halfH * yFrac;
    const amp = halfH * 0.072 * wave;
    fx.ribbon({
      name: 'streamers',
      dur: PERIOD,
      segments: calm ? 18 : 28,
      path: (s, u) => {
        const x = (xMin + (xMax - xMin) * s) * halfW;
        const travel = dir === 0 ? Math.sin(u * TAU + phaseOff) * 0.42 : -ribCycle * u * TAU;
        const y =
          baseY +
          Math.sin(s * Math.PI * freq + travel + pRib + phaseOff) * amp +
          Math.cos(s * Math.PI * (freq * 0.55) + travel * 0.5 + phaseOff) * amp * 0.32;
        return [x, y];
      },
      head: 1,
      tail: 0,
      width: (u) => ribW * widthScale * (0.86 + 0.14 * Math.sin(u * TAU + phaseOff)),
      taper: (s) => Math.sin(s * Math.PI),
      color: colors,
      alpha: flat ? 1 : Math.min(0.54, 0.26 + 0.16 * density),
      glow: soft && !lightBg ? 0.28 : 0,
      close: ribClose,
    });
  };

  makeStreamer(-0.84, 0.64, 0.34, 1.0, 2.2, 0, ['primary', 'accent', hot('streamers')]);
  makeStreamer(-0.62, 0.86, -0.26, 0.92, 2.5, 2.4, ['secondary', 'accent', 'primary']);

  // ---- 4. Buoyant drifting smoke wisps peeling gently off the bands under real negative gravity.
  // Longest life of 2 s divides the 6 s period evenly (6 / 2 = 3), keeping loops seamless.
  if (!calm && fx.p.wisps > 0.01) {
    const wispRate = fx.p.wisps * fx.intensity * (fx.p.span / 8.6) * (flat ? 0.58 : 1.05);
    const driftSpeed = mag === 0 ? 0.28 : 0.44 * mag;
    const travel = driftSpeed * 2;
    const spawnW = Math.max(2.0, fx.p.span * 0.68 - travel * 0.35);
    const spawnH = Math.max(1.2, fx.p.height * 0.64);
    const clipX = halfW * 0.88;
    const clipY = halfH * 0.88;
    const clipWisp = (p: Particle): void => {
      const ex = Math.max(0, 1 - Math.max(0, Math.abs(p.x) - clipX * 0.58) / Math.max(clipX * 0.42, 0.2));
      const ey = Math.max(0, 1 - Math.max(0, Math.abs(p.y) - clipY * 0.54) / Math.max(clipY * 0.46, 0.2));
      const edge = ex * ey;
      if (flat) {
        p.size *= edge;
      } else {
        p.alpha *= edge;
      }
    };

    fx.sprites({
      name: 'wisps',
      sprite: 'puff',
      rate: Math.min(36, wispRate),
      life: [1.5, 2],
      from: {
        shape: 'box',
        w: spawnW,
        h: spawnH,
        at: [dir === 0 ? 0 : -dir * Math.min(halfW * 0.16, travel * 0.28), -halfH * 0.08],
      },
      dir: dir < 0 ? Math.PI : 0,
      spread: dir === 0 ? TAU : 0.22,
      speed: [driftSpeed * 0.65, driftSpeed * 1.25],
      gravity: -0.34,
      drag: 0.22,
      wobble: { amp: 0.08 * wave, freq: 0.5 },
      size: flat ? [0.13 * Math.sqrt(thickness), 0.21 * Math.sqrt(thickness)] : [0.34 * Math.sqrt(thickness), 0.56 * Math.sqrt(thickness)],
      aspect: flat ? [1.8, 2.8] : [1.9, 3.0],
      rot: 0,
      sizeOver: flat
        ? keys([0, 0.18], [0.24, 1], [0.7, 0.8], [1, 0])
        : keys([0, 0.5], [0.28, 1], [0.78, 1.15], [1, 0.72]),
      alpha: flat ? 1 : Math.min(0.5, 0.28 * density + 0.12),
      alphaOver: flat ? undefined : fade(0.22, 0.34),
      color: ['accent', 'primary', 'secondary'],
      glow: soft && !lightBg ? 0.16 : 0,
      each: clipWisp,
      close: flat ? { size: keys([0, 1], [0.28, 0]) } : { alpha: keys([0, 1], [0.56, 0]) },
    });
  }

  // ---- 5. Subtle ambient haze light attached to mainBands and calm looping air drift sound.
  fx.light({
    name: 'mainBands',
    pos: [0, 0],
    color: 'primary',
    intensity: (u) => (0.36 + 0.08 * Math.sin(u * TAU)) * Math.min(1.4, 0.65 + 0.35 * density),
    radius: halfW * 1.1,
    close: { alpha: ramp(1, 0, ease.out) },
  });

  fx.sound('whoosh', { loop: true, volume: Math.min(0.5, 0.18 + 0.12 * fx.p.density) });
}

export default defineEffect({
  id: 'smoke.drift-bands',
  title: 'Drifting Smoke Bands',
  category: 'smoke',
  use: 'Stratified horizontal smoke bands drift steadily across mid-air with curling ribbon filaments and buoyant wisps. Place over a scene or chamber and stop it when the smoke clears.',
  find: {
    en: [
      'drifting smoke bands',
      'blueish smoke bands drifting',
      'smoke bands',
      'smoke layers',
      'stratified smoke',
      'drifting smoke',
      'haze bands',
      'smoke ribbons',
      'mist bands',
      'ambient smoke',
    ],
    zh: ['漂浮烟带', '蓝色烟雾带', '分层烟雾', '飘动烟带', '烟雾层', '薄烟带', '漂移烟丝'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  // Start fully present so flat themes never open on a translucent fade-in ghost frame.
  attack: 0,
  extent: 4.6,
  center: [0, 0],
  // At span 14 (halfW 7.0) and height 7.4 (halfH 3.7) with wave 2 and thickness 1.8, bands reach ~7.0 horizontally.
  extentMax: 7.4,
  elemental: true,
  kind: 'fog',
  objects: [],
  params: {
    bands: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of horizontal smoke strata stacked per depth layer: 2 sparse ribbons, 5 tightly layered bands.',
    },
    thickness: {
      default: 1,
      min: 0.45,
      max: 1.8,
      about: 'Vertical thickness of each smoke band: 0.45 slender smoky threads, 1.8 lush wide strata.',
    },
    density: {
      default: 1,
      min: 0.4,
      max: 1.9,
      about: 'Opacity and fullness of the drifting smoke layers: 0.4 delicate haze, 1.9 heavy smoke.',
    },
    drift: {
      default: 1,
      min: -3,
      max: 3,
      about: 'Horizontal drift cycles per 6 s loop; negative drifts left, 0 billows gently in place. Rounded to a whole number so the loop has no seam.',
    },
    wave: {
      default: 1,
      min: 0.25,
      max: 2.0,
      about: 'Undulation and curl amplitude along the bands: 0.25 calm flat strata, 2.0 rolling turbulent waves.',
    },
    span: {
      default: 8.6,
      min: 5.5,
      max: 14,
      about: 'Horizontal width of the drifting smoke bands in units.',
    },
    height: {
      default: 4.8,
      min: 2.6,
      max: 7.4,
      about: 'Vertical spread from the lowest smoke band to the highest in units.',
    },
    wisps: {
      default: 9,
      min: 0,
      max: 24,
      about: 'Buoyant smoke wisps peeling off the drifting bands per second; 0 for none.',
    },
  },
  variants: {
    cerulean: {
      about: 'Cool bluish twilight smoke bands drifting steadily across the air in crisp cerulean and slate layers.',
      colors: ['#6aaee8', '#2c4f7c', '#c6e8ff'],
      params: { bands: 4, thickness: 1.05, density: 1.2, wave: 1.15, drift: 1, wisps: 10 },
    },
    incense: {
      about: 'Slender lavender-silver incense smoke threads curling lazily in tall, graceful waves.',
      colors: ['#b59cf2', '#524082', '#ebe4ff'],
      params: { bands: 5, thickness: 0.55, density: 0.85, wave: 1.85, drift: 1, height: 6.2, wisps: 6 },
    },
    campfire: {
      about: 'Warm ember-lit timber smoke hanging in thick amber-grey strata with buoyant rising puffs.',
      colors: ['#d98b54', '#5c3c2e', '#ffd4a3'],
      params: { bands: 3, thickness: 1.5, density: 1.55, wave: 1.35, drift: 2, wisps: 18 },
    },
    toxic: {
      about: 'Dense alchemical miasma bands rolling backward in heavy chartreuse-green sheets.',
      colors: ['#74e058', '#255c2e', '#d6ff8a'],
      params: { bands: 4, thickness: 1.45, density: 1.7, drift: -2, wave: 1.4, wisps: 15 },
    },
    still: {
      about: 'Faint pale mist bands suspended motionless in quiet air with no trailing wisps.',
      colors: ['#a8c8dc', '#4b687d', '#e4f2fa'],
      params: { bands: 2, thickness: 0.7, density: 0.55, drift: 0, wave: 0.4, wisps: 0 },
    },
    snowFog: {
      about: 'Thick frosty white-blue fog bank drifting steadily across snowy slopes with dense rolling strata and blowing mist.',
      colors: ['#edf6fc', '#a8c3d9', '#ffffff'],
      glow: 0.75,
      params: { bands: 4, thickness: 1.75, density: 1.85, drift: 2, wave: 0.75, span: 8.6, height: 3.9, wisps: 14 },
    },
    grillSmoke: {
      about: 'Thin ash-gray wisps curl up from a backyard grill and drift sideways in the breeze.',
      colors: ['#b6b6b2', '#696c70', '#eee7da'],
      speed: 0.72,
      glow: 0,
      parts: { streamers: { off: true }, mainBands: { off: true }, backBands: { size: 0.55, colors: ['#777a7c'] }, wisps: { size: 1.85 } },
      params: { bands: 3, thickness: 1.3, density: 0.68, drift: 1, wave: 1.85, span: 6.2, height: 2.9, wisps: 21 },
    },
    underIceSilt: {
      about: 'Brown bands of silt drift slowly beneath pale blue streaks of ice.',
      colors: ['#90562e', '#719ba7', '#bce1e7'],
      speed: 0.34,
      glow: 0,
      parts: {
        backBands: { size: 1.1 },
        mainBands: { colors: ['#90562e'] },
        streamers: { colors: ['#c3e7ed'] },
      },
      params: { bands: 3, thickness: 1.25, density: 1.35, drift: 1, wave: 0.38, span: 9.2, height: 3.6, wisps: 0 },
    },
    hoodMist: {
      about: 'Soft silver fog drifts past the crown and collar of a hood, leaving the face clear.',
      colors: ['#acbec7', '#758793', '#dce6e8'],
      speed: 0.38,
      glow: 0,
      parts: { streamers: { off: true }, mainBands: { size: 0.94, colors: ['#8499a5'] } },
      params: { bands: 2, thickness: 1.16, density: 0.46, drift: 1, wave: 1.42, span: 6.4, height: 5.6, wisps: 0 },
    },
    meadowDust: {
      about: 'A low veil of straw-colored dust drifts sideways across the meadow in a light breeze.',
      colors: ['#d2b678', '#888955', '#f4dc9a'],
      speed: 0.55,
      glow: 0,
      parts: { streamers: { off: true }, mainBands: { off: true }, backBands: { colors: ['#c5a967'] }, wisps: { size: 0.44 } },
      params: { bands: 5, thickness: 1.72, density: 0.5, drift: 1, wave: 1.32, span: 9.8, height: 2.8, wisps: 24 },
    },
    powderHaze: {
      about: 'Soft floating chalk-white powder haze billowing gently in place with dense drifting dust puffs.',
      colors: ['#f8f8f6', '#d2d4d8', '#ffffff'],
      speed: 0.55,
      glow: 0.85,
      parts: { streamers: { off: true } },
      params: { bands: 5, thickness: 1.55, density: 0.52, drift: 0, wave: 0.9, span: 6.4, height: 3.4, wisps: 24 },
    },
    sootRibbons: {
      about: 'Dark matte ribbons of soot windblown across the air, shedding dense dark granular flecks that trail off each band.',
      colors: ['#4a4845', '#232221', '#8c8881'],
      speed: 1.35,
      glow: 0,
      parts: {
        mainBands: { size: 0.9, colors: ['#393734'] },
        streamers: { colors: ['#322f2c', '#7a736a', '#272625'] },
        wisps: { size: 0.9, colors: ['#1e1d1c', '#2d2c2a', '#454340'] },
      },
      params: { bands: 4, thickness: 0.85, density: 1.65, drift: 2, wave: 1.65, span: 10.4, height: 4.2, wisps: 24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
