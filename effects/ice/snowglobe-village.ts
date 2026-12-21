import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { gabledHouse } from '../../shapes/gabled-house.ts';
import { globeGroundSnow, roofSnow, snowGlobeGlass, snowGlobeSheen } from '../../shapes/snow-globe.ts';

type Controls = 'globeSize' | 'flakes' | 'flakeSize' | 'swirl' | 'fall' | 'settle' | 'shake';

const SNOW_LINE = -0.30 - 0.10 * Math.cos((0.28 / 0.5) * Math.PI * 0.5); // same curve as globeGround in the shape

function paint(fx: Fx<Controls>, calm: boolean): void {
  const { globeSize, flakes, flakeSize, swirl, fall, settle, shake } = fx.p as Record<Controls, number>;
  const G = globeSize;
  const push = calm ? 0.14 : 1;
  const alpha = keys([0, 0], [0.07, 1], [0.84, 1], [0.97, 0]);
  const coverAt = (u: number): number => ease.smooth(clamp01((u - 0.14) / 0.66));
  const cover = (u: number): number => settle * (0.30 + 0.70 * coverAt(u));

  // ---- 1. Glass globe and pedestal backdrop.
  fx.shape(snowGlobeGlass, {
    name: 'globe', size: G, color: 'primary', color2: 'secondary', color3: 'core',
    alpha, glow: 0.22, p: {},
  });

  // ---- 2. The village: three gabled cottages standing on the snow line inside the globe.
  const cSize = 0.34 * G;
  const sSize = 0.26 * G;
  const cY = -0.40 * G + 0.622 * cSize;
  const sY = SNOW_LINE * G + 0.622 * sSize;
  fx.shape(gabledHouse, {
    name: 'village', pos: [0, cY], size: cSize, color: 'secondary', color2: 'primary', color3: 'accent',
    alpha, glow: 0.16, p: { heat: 0.48, side: 1 },
  });
  fx.shape(gabledHouse, {
    name: 'village', pos: [-0.28 * G, sY], size: sSize, color: 'secondary', color2: 'primary', color3: 'accent',
    alpha, glow: 0.16, p: { heat: 0.42, side: -1 },
  });
  fx.shape(gabledHouse, {
    name: 'village', pos: [0.28 * G, sY], size: sSize, color: 'secondary', color2: 'primary', color3: 'accent',
    alpha, glow: 0.16, p: { heat: 0.52, side: 1 },
  });

  // ---- 3. Snow blanket growing over the roofs and the ground as the flakes settle.
  fx.shape(roofSnow, {
    name: 'blanket', pos: [0, cY], size: cSize, color: 'core', color2: 'accent', color3: 'secondary',
    alpha, glow: 0.1, p: { cover, side: 1 },
  });
  fx.shape(roofSnow, {
    name: 'blanket', pos: [-0.28 * G, sY], size: sSize, color: 'core', color2: 'accent', color3: 'secondary',
    alpha, glow: 0.1, p: { cover, side: -1 },
  });
  fx.shape(roofSnow, {
    name: 'blanket', pos: [0.28 * G, sY], size: sSize, color: 'core', color2: 'accent', color3: 'secondary',
    alpha, glow: 0.1, p: { cover, side: 1 },
  });
  fx.shape(globeGroundSnow, {
    name: 'blanket', size: G, color: 'core', color2: 'accent', color3: 'secondary',
    alpha, glow: 0.1, p: { cover },
  });

  // ---- 4. Three-dimensional snow drifts piled at the foot of the village.
  const grow = (u: number): number => ease.outCubic(clamp01(u / 0.12)) * (1 - ease.in(clamp01((u - 0.86) / 0.11)));
  const drift = (u: number): number => 0.19 * G * (0.55 + 0.45 * settle) * (0.45 + 0.55 * coverAt(u)) * grow(u);
  fx.mesh({
    name: 'blanket', geometry: 'dome', count: 3, size: drift,
    pos: [0, 0.04 * G, -0.555 * G], radius: (u) => 0.15 * G * (0.5 + 0.5 * coverAt(u)),
    variation: 0.35, color: 'core', color2: 'accent', color3: 'primary',
    alpha: 1, rim: 0.45, emissive: 0.12,
    fallback: {
      shape: disc, spec: {
        size: (u) => 0.21 * G * (0.55 + 0.45 * settle) * (0.45 + 0.55 * coverAt(u)) * grow(u),
        pos: [0, -0.40 * G], color: 'core', color2: 'accent', alpha: 1, p: { radius: 0.85 },
      },
    },
  });

  // ---- 5. Flakes released by the shake: a 3D cloud whirling and drifting down inside the glass.
  fx.field({
    name: 'flakes', sprite: 'mote',
    count: Math.max(2, Math.round(flakes * fx.intensity)),
    emit: calm ? 0.7 : 0.45,
    life: [1.6, 2.4],
    from: { shape: 'disc', r: 0.33 * G, at: [0, 0.16 * G] },
    from3d: { shape: 'sphere', at: [0, 0.16 * G, 0], r: 0.33 * G },
    speed: [0.12 * shake * push, 0.35 * shake * push],
    drag: 3.0, dragZ: 2.2,
    gravity: 0.55 * fall, gravityZ: 0.18 * fall,
    orbit: [0.6 * swirl * push, 1.6 * swirl * push],
    flow: { strength: 0.012 * swirl * push, scale: 0.5, scroll: 2.6 * swirl * push, z: 0.08 * swirl * push },
    size: [flakeSize * 0.7, flakeSize * 1.3],
    sizeOver: keys([0, 0.55], [0.12, 1], [0.75, 0.95], [1, 0.5]),
    alphaOver: keys([0, 0], [0.05, 1], [0.72, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.32,
    rot: [0, Math.PI * 2],
    spin: calm ? [0, 0.2] : [-1.8, 1.8],
  });

  // ---- 6. Twinkling ice glints catching the light inside the glass.
  const glintCount = Math.max(2, Math.round(flakes * 0.012 * fx.intensity));
  fx.sprites({
    name: 'flakes', sprite: 'flare', count: glintCount, at: 0.06, emit: 1.8,
    life: [0.4, 0.85],
    from: { shape: 'disc', r: 0.54 * G, at: [0, 0.16 * G] },
    speed: [0, 0],
    size: [flakeSize * 1.0, flakeSize * 1.9],
    sizeOver: keys([0, 0], [0.25, 1], [0.65, 0.75], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.55, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
    rot: [0, Math.PI * 2],
    spin: calm ? [0, 0] : [-1.2, 1.2],
  });

  // ---- 7. Front sheen of the glass over everything inside.
  fx.shape(snowGlobeSheen, {
    name: 'globe', size: G, color: 'core', color2: 'accent', color3: 'primary',
    alpha, glow: 0.5, p: {},
  });

  fx.feel({ at: 0.02, shake: calm ? 0 : 0.18 + 0.32 * shake });
  fx.sound('whoosh', { at: 0.04, volume: 0.42, pitch: 1.05 });
  fx.sound('shimmer', { at: 0.45, volume: 0.34 });
  fx.sound('sparkle', { at: 1.7, volume: 0.28, pitch: 1.15 });
}

export default defineEffect({
  id: 'ice.snowglobe-village',
  title: 'Snowglobe village',
  category: 'ice',
  use: 'Shake a glass globe on a mantel or shelf so its snow swirls down and blankets a little gabled village.',
  find: {
    en: ['shaken snowglobe flakes blanket village', 'snow globe', 'snowglobe shake', 'snow globe village', 'flakes settle on roofs', 'snowing miniature village'],
    zh: ['摇晃水晶球', '雪花球', '雪景球村庄', '雪球里飘雪', '积雪覆盖屋顶'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 3.6,
  center: [0, -0.08],
  extent: 1.72,
  extentMax: 1.95,
  elemental: true,
  kind: 'motes',
  objects: ['globe', 'village'],
  params: {
    globeSize: { default: 1.6, min: 1.35, max: 1.85, about: 'Scale of the glass globe, pedestal and village inside it.' },
    flakes: { default: 900, min: 250, max: 2200, about: 'How many snowflakes swirl inside the globe.' },
    flakeSize: { default: 0.032, min: 0.02, max: 0.055, about: 'Half-size of each snowflake and glint.' },
    swirl: { default: 0.9, min: 0.25, max: 1.7, about: 'Strength of the whirling eddy that carries flakes around.' },
    fall: { default: 1, min: 0.4, max: 1.7, about: 'How quickly shaken flakes drift down onto the roofs.' },
    settle: { default: 0.75, min: 0.35, max: 1, about: 'How thickly the snow blankets the roofs and ground.' },
    shake: { default: 0.65, min: 0.2, max: 1, about: 'How hard the globe is shaken at the start.' },
  },
  variants: {
    blizzard: {
      about: 'A hard shake whips a thick white-out of fast, fine flakes across the globe.',
      colors: ['#eaf6ff', '#6aa7dd', '#ffffff'], speed: 1.15,
      params: { flakes: 2200, flakeSize: 0.026, swirl: 1.65, fall: 0.75, settle: 0.8, shake: 1, globeSize: 1.6 },
    },
    quietDrift: {
      about: 'A gentle shake lets a few large flakes drift slowly down onto deep snow.',
      colors: ['#f2fbff', '#8fc6e8', '#ffffff'], speed: 0.8,
      params: { flakes: 400, flakeSize: 0.048, swirl: 0.3, fall: 0.55, settle: 1, shake: 0.22, globeSize: 1.6 },
    },
    mini: {
      about: 'A tiny pocket globe for an inventory slot or an icon-sized prop.',
      scale: 0.68,
      params: { globeSize: 1.36, flakes: 600, flakeSize: 0.04, swirl: 0.8, fall: 1, settle: 0.7, shake: 0.5 },
    },
    festival: {
      about: 'Warm amber and violet light turns the village into a festive evening scene.',
      colors: ['#ffb84a', '#7a3fc4', '#ffe9b0'],
      params: { flakes: 1500, flakeSize: 0.034, swirl: 1.1, fall: 0.8, settle: 1, shake: 0.7, globeSize: 1.6 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
