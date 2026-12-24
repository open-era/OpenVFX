import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cloudCooling } from '../../shapes/cloud-cooling.ts';

type Control = 'radius' | 'depth' | 'width' | 'softness' | 'billow' | 'track' | 'crossing';

function draw(fx: Fx<Control>, calm = false) {
  const { radius, depth, width, softness, billow, track, crossing } = fx.p;
  const span = radius * Math.sqrt(fx.intensity);
  const size = (u: number) => span * ease.smooth(Math.min(1, u / 0.17))
    * ease.smooth(Math.min(1, Math.max(0, (0.97 - u) / 0.19)));
  const sweep = (u: number) => (u - 0.5) * (calm ? 0.42 : (2.4 + width) / crossing);
  const p = { width, softness, billow, track, sweep, phase: fx.rand.range(0, 6) };
  const common = { size: [size, (u: number) => depth * size(u)] as const,
    dur: fx.duration, glow: 0, space: 'ground' as const };
  const flat = fx.look.solid > 0;
  const warmSun = flat && !fx.recoloured('sunlight');
  const coolShade = flat && !fx.recoloured('shade');
  const coolRim = flat && !fx.recoloured('skyLight');
  fx.shape(cloudCooling, {
    ...common, name: 'sunlight', color: warmSun ? 'primary' : 'accent', color2: 'core',
    color3: 'secondary',
    p: { ...p, layer: 0 },
  });
  fx.shape(cloudCooling, {
    ...common, name: 'shade', color: coolShade ? 'accent' : 'secondary', color2: coolShade ? 'core' : 'primary',
    p: { ...p, layer: 1 },
  });
  fx.shape(cloudCooling, {
    ...common, name: 'skyLight', color: coolRim ? 'accent' : 'primary', color2: 'core',
    p: { ...p, layer: 2 },
  });
  fx.sound('whoosh', { at: 0.65, pitch: 0.52, volume: 0.19 });
}

export default defineEffect({
  id: 'shadow.cloud-cooling',
  title: 'Cool light under a cloud shadow',
  category: 'shadow',
  kind: 'shadow',
  objects: [],
  use: 'Place on sunlit ground to let a passing cloud cool the light in a patch before the sun returns.',
  find: {
    en: ['cloud shadow cool lighting', 'cloud passing over sunlight', 'moving shade on ground', 'sunlight turns cool'],
    zh: ['云影掠过', '地面阴影', '日光变冷', '浮云遮阳'],
  },
  events: ['weather.thunder'],
  timing: 'once',
  duration: 4,
  extent: 3,
  extentMax: 4.5,
  params: {
    radius: { default: 3, min: 1.5, max: 4.5, about: 'Half span of the pool of sunlight.' },
    depth: { default: 0.65, min: 0.37, max: 1, about: 'Ground depth relative to the span.' },
    width: { default: 0.66, min: 0.36, max: 1, about: 'Breadth of the travelling cloud bank.' },
    softness: { default: 0.15, min: 0.04, max: 0.32, about: 'Spread of scattered light along the shadow edge.' },
    billow: { default: 0.16, min: 0.05, max: 0.28, about: 'Size of the lobes along the cloud silhouette.' },
    track: { default: 0.14, min: -0.38, max: 0.38, about: 'Slant of the moving shadow across the patch.' },
    crossing: { default: 0.82, min: 0.56, max: 1.2, about: 'Fraction of the play taken by the cloud crossing.' },
  },
  variants: {
    pottery: {
      about: 'Cast warm sunlight and cool blue shade over a display of pottery.',
      colors: ['#93cbff', '#37458d', '#ffa760', '#fff0be'],
      params: { depth: 0.91, track: -0.32, softness: 0.28, billow: 0.09 },
      speed: 0.72, scale: 0.72,
    },
    squall: {
      about: 'A heavy storm bank covers the ground in deep blue shade.',
      colors: ['#568cb3', '#313670', '#abbac5', '#e7faff'],
      params: { width: 1, crossing: 1.12, depth: 0.84, billow: 0.25 },
    },
    sunset: {
      about: 'A narrow violet shadow cuts quickly across a long amber sunbeam.',
      colors: ['#b485ef', '#54368f', '#ff9448', '#ffe6a3'],
      params: { width: 0.42, crossing: 0.65, depth: 0.39, softness: 0.06 },
      speed: 1.35,
    },
    ashVeil: {
      about: 'A broad veil of charcoal ash slowly dims the amber sunlight.',
      colors: ['#807c7a', '#353438', '#ffab56', '#fff1bd'],
      params: { width: 0.92, crossing: 0.89, softness: 0.31, billow: 0.1, track: -0.18 },
      speed: 0.62,
    },
    blueWedge: {
      about: 'A wedge of dark blue shade spreads across sunlit ground and recedes.',
      colors: ['#3176d6', '#09245c', '#e4b878', '#fff1d6'],
      params: { depth: 0.54, width: 0.59, softness: 0.04, billow: 0.05, track: -0.38, crossing: 0.95 },
    },
    moonlitCloud: {
      about: 'A passing cloud casts an indigo shadow across a pool of silver moonlight.',
      colors: ['#6685c5', '#101735', '#bad9ff', '#effaff'],
      params: { depth: 0.69, width: 0.5, softness: 0.14, billow: 0.13, track: -0.33, crossing: 0.87 },
      speed: 0.68,
    },
    moonlitTulips: {
      about: 'A narrow violet cloud shadow drifts across a pool of pink and lavender moonlight.',
      colors: ['#9599ee', '#241a52', '#f2a6d6', '#fff3fb'],
      params: { depth: 0.6, width: 0.4, softness: 0.09, billow: 0.1, track: 0.27, crossing: 0.74 },
      speed: 0.86,
    },
    violetRoad: {
      about: 'A broad violet cloud shadow slides over sunlit asphalt and turns the road shadows purple.',
      colors: ['#f0e4d6', '#8800ff', '#ffc48a', '#fffaf0'],
      params: { width: 0.88, depth: 0.8, softness: 0.21, billow: 0.18, track: -0.06, crossing: 1.02 },
      speed: 0.78,
    },
  },
  build: fx => draw(fx),
  reduced: fx => draw(fx, true),
});
