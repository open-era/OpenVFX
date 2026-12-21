import { clamp01, defineEffect, ease, fade, fall, keys, pulse, TAU } from '../../core/index.ts';
import type { Closing, Fx, Particle } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { godRays } from '../../shapes/god-rays.ts';

type Params = 'beams' | 'angle' | 'strength' | 'width' | 'fan' | 'reach' | 'area' | 'dust';

// Six seconds per cycle (brief: "Loops every 6 s"), a whole number of drawings in both
// toon (15 fps -> 90 frames) and pixel (12 fps -> 72 frames).
const PERIOD = 6;
const RELEASE = 0.75;

/** Both normal and reduced-motion versions share one builder. */
function make(fx: Fx<Params>, calm: boolean): void {
  const beams = Math.round(fx.p.beams);
  const angle = fx.p.angle;
  const strength = fx.p.strength;
  const width = fx.p.width;
  const fan = fx.p.fan;
  const reach = fx.p.reach;
  const area = fx.p.area;
  const dustRate = fx.p.dust;
  const k = fx.intensity;
  const halfW = area * 0.56;
  const halfH = area * 0.5;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  // Soft themes fade the shafts smoothly while retracting slightly; flat and pixel themes narrow the shafts to zero
  // width cleanly without alpha fading, then drop alpha to zero once hidden so they never leave a ghost or pop.
  const raysClose: Closing = flat
    ? {
        p: { width: keys([0, 1], [0.62, 0]), reach: keys([0, 1], [0.62, 0.12]) },
        alpha: keys([0, 1], [0.63, 1], [0.66, 0]),
      }
    : { alpha: fall(0, ease.out), p: { reach: keys([0, 1], [0.9, 0.2]) } };
  const dustClose = { size: keys([0, 1], [0.34, 0]) };

  // ---- 1. Subtle high source bloom at the top opening (soft themes only).
  if (soft) {
    const topX = -angle * halfH * 0.42;
    const breathe = pulse(1);
    fx.shape(glow, {
      name: 'canopyGlow',
      pos: [topX, halfH * 0.66],
      size: [halfW * 0.86, halfH * 0.34],
      color: 'primary', color2: 'core', glow: 0.85,
      alpha: (u) => (calm ? 0.14 : 0.11 + 0.06 * breathe(u)) * Math.min(1.2, strength),
      p: { power: 2.3 },
      close: { alpha: keys([0, 1], [0.6, 0]) },
    });
  }

  // ---- 2. The slanted light shafts fanning down from the top and fading out before the floor.
  fx.shape(godRays, {
    name: 'rays',
    pos: [0, 0],
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.92 : 0.2,
    alpha: flat ? 1 : Math.min(1, 0.88 + 0.12 * Math.min(1, strength)),
    p: {
      beams,
      angle,
      strength: strength * Math.sqrt(k),
      width,
      fan,
      reach,
      calm: calm ? 1 : 0,
      flat: flat ? 1 : 0,
    },
    close: raysClose,
  });

  // ---- 3. Fine dust specks drifting through the beams and catching the light.
  // Longest life (3 s) divides the 6 s period evenly so the loop closes seamlessly.
  const catchLight = (p: Particle): void => {
    const down = clamp01((halfH * 0.86 - p.y) / (halfH * 1.72));
    const floorFade = 1 - clamp01((down - reach * 0.62) / Math.max(0.15, reach * 0.36));
    const sideFade = 1 - clamp01((Math.abs(p.x) - halfW * 0.68) / Math.max(0.2, halfW * 0.26));
    // Project onto the slanted ray coordinate so specks brighten as they cross individual shafts.
    const cross = (p.x + angle * halfH * 0.44 - angle * down * halfH * 1.24) / Math.max(0.4, halfW * 0.85);
    const inBeam = 0.5 + 0.5 * Math.cos(cross * beams * Math.PI);
    const twinkle = 0.5 + 0.5 * Math.sin(p.u * TAU * 2 + p.r[0] * TAU);
    const lit = 0.35 + 0.65 * inBeam * (0.65 + 0.35 * twinkle);
    if (flat) {
      const mask = floorFade * sideFade;
      p.size *= mask < 0.25 ? 0 : (0.55 + 0.65 * lit) * mask;
    } else {
      p.alpha *= lit * floorFade * sideFade;
      p.size *= 0.82 + 0.28 * inBeam;
    }
  };

  if (dustRate > 0) {
    const scaleArea = area / 5.0;
    fx.sprites({
      name: 'dust', sprite: 'mote',
      rate: dustRate * (calm ? 0.55 : 1) * k,
      life: [1.8, 3.0],
      from: { shape: 'box', w: halfW * 1.45, h: halfH * 1.32, at: [0, halfH * 0.12] },
      dir: Math.atan2(-0.22, angle >= 0 ? 1 : -1), spread: 1.6,
      speed: calm ? [0.06, 0.14] : [0.12, 0.32],
      drag: 0.5, gravity: -0.14,
      wobble: calm ? { amp: 0.05, freq: 0.25 } : { amp: 0.16, freq: 0.45 },
      size: [0.046 * Math.sqrt(scaleArea), 0.084 * Math.sqrt(scaleArea)],
      sizeOver: flat ? keys([0, 0], [0.18, 1], [0.82, 0.9], [1, 0]) : keys([0, 0.2], [0.2, 1], [0.8, 0.9], [1, 0]),
      alphaOver: flat ? 1 : fade(0.2, 0.28),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.95 : 0.2,
      each: catchLight,
      close: dustClose,
    });

    // ---- 4. Occasional sunlit dust glints catching the brighter upper shafts.
    // Longest life (2 s) divides the 6 s period evenly (6 / 2 = 3).
    fx.sprites({
      name: 'glints', sprite: 'flare',
      rate: dustRate * 0.25 * (calm ? 0.45 : 1) * k,
      life: [1.2, 2.0],
      from: { shape: 'box', w: halfW * 1.2, h: halfH * 0.95, at: [-angle * halfH * 0.15, halfH * 0.26] },
      dir: Math.PI / 2, spread: TAU,
      speed: calm ? [0.03, 0.08] : [0.08, 0.2],
      drag: 0.6, gravity: -0.1,
      size: [0.07 * Math.sqrt(scaleArea), 0.115 * Math.sqrt(scaleArea)],
      sizeOver: keys([0, 0], [0.45, 1], [1, 0]),
      alphaOver: flat ? 1 : fade(0.3, 0.35),
      spin: calm ? 0 : [-0.45, 0.45],
      color: ['core', 'primary'],
      glow: soft ? 1 : 0.25,
      each: catchLight,
      close: dustClose,
    });
  }

  // ---- 5. Warm ambient light pool gently breathing over the 6 s cycle.
  const lightPulse = pulse(1);
  fx.light({
    name: 'light',
    pos: [-angle * halfH * 0.15, halfH * 0.2],
    color: 'primary',
    intensity: (u) => (calm ? 0.72 : 0.6 + 0.25 * lightPulse(u)) * Math.min(1.4, strength),
    radius: area * 1.4,
    close: { alpha: fall(0, ease.out) },
  });

  // Gentle sunlit shimmer on start and soft airy fade on stop.
  fx.sound('sparkle', { pitch: 0.78, volume: 0.26 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.82, volume: 0.18 });
}

export default defineEffect({
  id: 'light.god-rays',
  title: 'Light rays',
  category: 'light',
  kind: 'lightcast',
  objects: [],
  use: 'Shafts of sunlight slant through a window, canopy or clouds with fine dust specks drifting through them. Play it centred on the lit area and stop it when the light fades.',
  find: {
    en: ['god rays', 'light rays', 'sunbeams', 'sun shafts', 'crepuscular rays', 'window light', 'canopy light', 'beams of light', 'dust beams'],
    zh: ['圣光', '光束', '阳光', '丁达尔效应', '光柱', '窗光', '林间阳光'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.9,
  extentMax: 5.0,
  params: {
    beams: { default: 5, min: 4, max: 7, about: 'Number of soft slanted light shafts; rounded to a whole number.' },
    angle: { default: 0.42, min: -0.75, max: 0.75, about: 'Slant of the shafts (horizontal shift per unit of drop); negative slants left, 0 shines straight down.' },
    strength: { default: 1.0, min: 0.4, max: 1.8, about: 'Brightness and density of the light shafts.' },
    width: { default: 0.13, min: 0.06, max: 0.26, about: 'Average width of each shaft relative to the area; each shaft varies around this.' },
    fan: { default: 0.28, min: 0, max: 0.55, about: 'How widely the shafts fan apart as they descend; 0 makes parallel beams.' },
    reach: { default: 0.88, min: 0.45, max: 0.98, about: 'How far down toward the floor the shafts reach before fading out.' },
    area: { default: 5.0, min: 2.4, max: 8.4, about: 'Size of the sunlit area in units.' },
    dust: { default: 8, min: 0, max: 20, about: 'Fine dust specks drifting through the beams per second; 0 leaves the shafts clear.' },
  },
  variants: {
    moonbeam: {
      about: 'Cool silver-blue moonlight streaming steeply through a high window with sparse drifting dust.',
      colors: ['#9fd4ff', '#3a66b8', '#eef8ff'],
      params: { beams: 4, angle: -0.45, width: 0.11, strength: 0.9, dust: 3 },
    },
    cathedral: {
      about: 'Tall golden sanctuary shafts fanning wide through sunlit air with rich twinkling dust.',
      colors: ['#ffd966', '#ff9e2c', '#fff7d6'],
      params: { beams: 7, angle: 0.55, fan: 0.45, width: 0.17, strength: 1.4, dust: 14 },
    },
    canopy: {
      about: 'Warm dappled emerald-gold rays filtering almost straight down through forest leaves with drifting pollen.',
      colors: ['#d4ff6e', '#4ab848', '#f5ffd9'],
      params: { beams: 6, angle: 0.12, fan: 0.15, width: 0.1, reach: 0.92, dust: 12 },
    },
    sunset: {
      about: 'Low amber-crimson evening rays slanting sharply across the scene with warm heavy dust.',
      colors: ['#ff8844', '#c92a49', '#ffe299'],
      params: { beams: 5, angle: 0.72, strength: 1.25, width: 0.19, dust: 10 },
    },
    clean: {
      about: 'Pure, quiet shafts of light with no dust specks or glints, for crisp interiors.',
      params: { beams: 4, angle: 0.3, strength: 0.85, dust: 0 },
      parts: { dust: { off: true }, glints: { off: true } },
    },
    moonwash: {
      about: 'Cool silver-blue moonlight washing gently across a quiet scene, its soft wide beams revealing sleeping forms.',
      colors: ['#b4e2ff', '#3f6fa4', '#eefaff'],
      params: { beams: 5, angle: 0.16, strength: 0.85, width: 0.17, fan: 0.16, reach: 0.9, area: 5.4, dust: 5 },
      parts: { glints: { off: true } },
    },
    mudNest: {
      about: 'Soft honeyed sunlight glowing gently inside a small earthen hollow, with wide muted beams and only a few drifting dust motes.',
      colors: ['#ffd68a', '#b86e2c', '#fff6dc'],
      params: { beams: 4, angle: 0.18, strength: 0.95, width: 0.24, fan: 0.12, reach: 0.82, area: 3.6, dust: 5 },
      parts: { glints: { off: true } },
      intensity: 0.7,
      edge: 0.8,
    },
    seedHusk: {
      about: 'Warm golden sunbeams with matte brown seed-husk shells falling steadily through the shafts.',
      colors: ['#ffd06a', '#d98c34', '#fff0c2'],
      params: { beams: 5, angle: 0.2, strength: 1.25, width: 0.17, fan: 0.18, reach: 0.96, area: 5.0, dust: 20 },
      gravity: -4,
      density: 1.35,
      parts: {
        dust: { sprite: 'petal', size: 4.4, colors: ['#e8c88e', '#b17a3d', '#6f4420'], glow: 0.35, brightness: 0.95, speed: 1.25 },
        glints: { off: true },
      },
    },
    amberFlare: {
      about: 'Amber light blazing through a dusty glass pane, with wide parallel shafts and bright glowing flare motes.',
      colors: ['#ffbf00', '#c9761a', '#fff4c8'],
      glow: 1.3,
      light: 1.45,
      particleSize: 2.0,
      params: { beams: 5, angle: 0.24, strength: 1.28, width: 0.18, fan: 0.1, reach: 0.9, area: 5.2, dust: 14 },
      parts: {
        glints: { size: 3.6, density: 1.6, colors: ['#fff3c0', '#ffb300'], brightness: 1.25, glow: 2.0 },
        dust: { size: 0.95, density: 1.2, colors: ['#ffe7a8', '#ffbf00', '#fff2cc'], brightness: 1.1, glow: 1.4 },
        canopyGlow: { size: 1.8, brightness: 1.3, glow: 1.8 },
        rays: { glow: 1.25 },
      },
    },
    foamPores: {
      about: 'Broad creamy rays filtering through translucent foam, scattered by dense tiny bright pore specks and glints.',
      colors: ['#ffefd2', '#bfd3c4', '#fffdf6'],
      glow: 1.25,
      light: 1.15,
      density: 1.35,
      params: { beams: 4, angle: 0.14, strength: 1.22, width: 0.23, fan: 0.42, reach: 0.92, area: 5.4, dust: 20 },
      parts: {
        dust: { sprite: 'disc', size: 1.0, density: 1.7, colors: ['#fff8dc', '#ffe6ab', '#ffffff'], brightness: 1.5, glow: 1.8, speed: 0.55 },
        glints: { sprite: 'disc', size: 0.9, density: 2.0, colors: ['#ffffff', '#fff0c0'], brightness: 1.35, glow: 1.9 },
        rays: { glow: 1.1, brightness: 1.0 },
        canopyGlow: { size: 1.5, brightness: 1.25, glow: 1.6 },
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
