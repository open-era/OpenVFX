import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { pondLight, pondShade, pondSurface, pondSwallow } from '../../shapes/pond-branches.ts';

function build(fx: Fx) {
  const { radius, count, height, breadth, bend, reeds, span, travel, chop, gleam } = fx.p as Record<
    'radius' | 'count' | 'height' | 'breadth' | 'bend' | 'reeds' | 'span' | 'travel' | 'chop' | 'gleam', number>;
  const motion = fx.reduced ? 0.18 : 1;
  const seed = fx.rand.range(0, 2 * Math.PI);
  const phase = (u: number) => seed + 2 * Math.PI * u;
  const water = { phase, chop: chop * motion };
  const plane = {
    space: 'ground' as const, size: radius * Math.sqrt(fx.intensity), glow: 0,
    close: { size: (u: number) => Math.max(0, 1 - 1.24 * u) ** 1.7 },
  };
  fx.shape(pondSurface, {
    ...plane, name: 'pool', color: 'primary', color2: 'secondary', color3: 'accent', p: water,
  });
  fx.shape(pondShade, {
    ...plane, name: 'branches', color: 'secondary', color2: 'primary',
    p: { ...water, seed, height, breadth, count: Math.round(count), bend: bend * motion, reeds },
  });
  fx.shape(pondSwallow, {
    ...plane, name: 'bird', color: 'secondary',
    p: { ...water, span, travel: travel * motion, flap: 0.27 * motion },
  });
  fx.shape(pondLight, {
    ...plane, name: 'ripples', color: 'core', color2: 'accent',
    p: { ...water, seed, width: gleam, drift: motion },
  });
  fx.sound('water', { loop: true, volume: 0.18 });
}

export default defineEffect({
  id: 'shadow.pond-branches',
  title: 'Swaying bush and bird shadows on water',
  category: 'shadow',
  use: 'Place at the centre of a pond to cast moving leaf and swallow shadows across the ripples.',
  find: {
    en: ['swaying bush bird water shadow', 'bird shadow on pond', 'bush reflection in water', 'rippling leaf shadows', 'swallow over water'],
    zh: ['水面摇曳的灌木和鸟影', '池塘树影', '水面鸟影', '水波中的灌木倒影'],
  },
  events: ['level.start'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2.8, extentMax: 4,
  kind: 'shadow', objects: ['pool'],
  params: {
    radius: { default: 2.7, min: 1.6, max: 3.9, about: 'Half-width of the water patch in ground units.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of branches or reed stems along the bank.' },
    height: { default: 1, min: 0.72, max: 1.15, about: 'Length of the plant shadows across the pond.' },
    breadth: { default: 1, min: 0.62, max: 1.35, about: 'Width of each leaf or reed head.' },
    bend: { default: 0.13, min: 0.03, max: 0.23, about: 'Sideways swing at the ends of the stems.' },
    reeds: { default: 0, min: 0, max: 1, about: 'Use a leafy bush at 0 or a stand of reeds above 0.5.' },
    span: { default: 0.92, min: 0.62, max: 1.18, about: 'Wingspan of the passing swallow.' },
    travel: { default: 0.16, min: 0.05, max: 0.24, about: 'How far the bird banks over the pool each cycle.' },
    chop: { default: 0.85, min: 0.15, max: 1.65, about: 'How strongly the water breaks up the shadows.' },
    gleam: { default: 1, min: 0.6, max: 1.55, about: 'Thickness of the bright wave crests.' },
  },
  variants: {
    reedShadows: {
      about: 'Tall reed shadows sway across open water without the bird.',
      params: { reeds: 1, count: 7, height: 1.12, bend: 0.19, chop: 0.36, breadth: 1.2 }, parts: { bird: { off: true } },
    },
    stillCove: {
      about: 'A slow glide over glassy water with a sparse overhanging bush.',
      speed: 0.62, params: { count: 3, chop: 0.19, bend: 0.04, span: 1.14, gleam: 0.68 },
    },
    gust: {
      about: 'A brisk gust stirs dense leaves and breaks the shadows into short ripples.',
      speed: 1.32, params: { count: 8, bend: 0.22, chop: 1.55, height: 0.83, gleam: 1.48, span: 0.76 },
    },
    giantKelpShadow: {
      about: 'One giant swallow silhouette glides across tall swaying kelp fronds in deep green water.',
      scale: 1.1,
      speed: 0.84,
      colors: ['#0f3d3a', '#219a6b', '#a8f2c9'],
      params: { reeds: 1, count: 7, height: 1.15, breadth: 1.35, bend: 0.22, span: 1.18, travel: 0.24, chop: 0.42, gleam: 0.9, radius: 3.2 },
      parts: { bird: { size: 1.28, colors: '#062420', offset: [-0.4, -0.17] } },
    },
  },
  build, reduced: build,
});
