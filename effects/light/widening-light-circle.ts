import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { darkEdge, wideningLight } from '../../shapes/widening-light-circle.ts';

type Controls = 'radius' | 'start' | 'widen' | 'edge' | 'darken' | 'falloff' | 'rim' | 'motes' | 'lift';

function draw(fx: Fx<Controls>, calm: boolean) {
  const { radius, start, widen, edge, darken, falloff, rim, motes, lift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const reach = radius * k;
  const dur = fx.duration;
  // A small seeded offset keeps two plays from drawing the same perfect circles.
  const off: [number, number] = [fx.rand.range(-0.07, 0.07), fx.rand.range(-0.07, 0.07)];
  const pace = calm ? Math.max(widen, 0.92) : widen;
  const begin = calm ? Math.max(start, 0.32) : start;
  const open = (u: number) => {
    const t = Math.min(1, Math.max(0, u / Math.max(pace, 0.05)));
    return begin + ((calm ? 0.9 : 1) - begin) * ease.smooth(t);
  };
  const span = (u: number) => reach * open(u);
  const reveal = keys([0, 0], [0.07, 1], [0.82, 1], [0.97, 0]);
  const drift = calm ? lift * 0.6 : lift;

  // The dark shadow ring on the floor hugs the widening rim.
  fx.shape(darkEdge, {
    name: 'shade', space: 'ground', dur, pos: off,
    size: u => span(u) / 0.74,
    color: 'secondary', glow: 0.1,
    alpha: reveal,
    p: { width: rim * 0.74, strength: darken },
  });

  // The widening pool of light: hot centre, broad body, dark rim.
  fx.shape(wideningLight, {
    name: 'light', space: 'ground', dur, pos: off,
    size: u => span(u) / 0.82,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.42,
    alpha: reveal,
    p: { edge, darken, falloff },
  });

  // Bright motes drifting up and outward off the floor inside the widening circle.
  const count = Math.round(motes * fx.intensity);
  if (count > 0) {
    const travel = reach * drift;
    fx.field({
      name: 'motes', space: 'ground', sprite: 'mote',
      count, emit: dur * Math.max(0.2, widen) * 0.5,
      life: [0.5, 1.1],
      from3d: { shape: 'sphere', r: 0.16, at: [off[0], off[1], 0.04] },
      speed: [0.42 * travel, 1.25 * travel],
      gravityZ: 0.38 * travel, drag: 0.9,
      size: [0.055, 0.115],
      sizeOver: u => 1 - 0.55 * u,
      alphaOver: fade(0.12, 0.52),
      color: ['core', 'primary', 'accent'],
      glow: 1,
      flow: { strength: 0.14 * travel, z: 0.18 * travel, scale: 0.75, scroll: 0.8 },
    });
  }

  fx.sound('shimmer', { volume: 0.46 });
}

export default defineEffect({
  id: 'light.widening-light-circle',
  title: 'Widening light circle, darkening edges',
  category: 'light',
  use: 'Play on the ground at a lamp, seal or spell focus as a circle of light spreads outward and its rim falls dark.',
  find: {
    en: ['widening light circle darkening edges', 'expanding circle of light with a dark rim', 'spreading pool of light with darkening edges', 'growing halo that darkens at the border'],
    zh: ['扩张的光圈边缘变暗', '向外扩大的亮圈', '边缘渐暗的光环', '逐渐变宽的光池'],
  },
  events: ['scene.change', 'spell.cast'],
  timing: 'once',
  duration: 2.6,
  extent: 3.6,
  extentMax: 5.4,
  kind: 'glow',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 2.8, min: 1.9, max: 3.9, about: 'Radius the widening circle reaches, in units.' },
    start: { default: 0.18, min: 0.05, max: 0.5, about: 'Starting radius as a share of the full radius.' },
    widen: { default: 0.86, min: 0.35, max: 0.95, about: 'Share of the play spent opening out to full radius.' },
    edge: { default: 0.36, min: 0.12, max: 0.65, about: 'Share of the radius taken up by the darkening band inside the edge.' },
    darken: { default: 0.9, min: 0.3, max: 1, about: 'How dark the rim falls at the edge, from a light shade to black.' },
    falloff: { default: 1.9, min: 0.7, max: 3.2, about: 'How tightly the bright core is gathered at the centre.' },
    rim: { default: 0.22, min: 0.06, max: 0.34, about: 'Width of the dark shadow ring hugging the rim, as a share of the radius.' },
    motes: { default: 90, min: 0, max: 220, about: 'Number of bright motes drifting out and up with the circle; 0 for none.' },
    lift: { default: 1, min: 0.4, max: 1.8, about: 'How briskly the motes spread outward and lift off the floor.' },
  },
  variants: {
    lantern: {
      about: 'A warm amber lamp: a small tight circle opens quickly with a thick dark edge and many drifting motes.',
      colors: ['#ffb347', '#8a3a1a', '#ffd98a', '#fff3d6'],
      params: { radius: 2.05, widen: 0.6, edge: 0.44, darken: 0.88, motes: 140, lift: 1.15, rim: 0.22 },
    },
    moonWell: {
      about: 'A cold moonlit well: a broad pale-blue circle opens slowly to a soft core with a deep thick shadow ring.',
      colors: ['#8fd0ff', '#29406f', '#c8ecff', '#f4fbff'],
      params: { radius: 3.55, widen: 0.9, edge: 0.5, darken: 0.92, falloff: 1.25, rim: 0.26, motes: 55, lift: 0.72 },
      speed: 0.86,
    },
    eclipse: {
      about: 'A dark eclipse ring: the light spreads out and its rim sinks almost to black with a few slow sparks.',
      colors: ['#a56bff', '#150d2e', '#d9b8ff', '#f6ecff'],
      params: { radius: 3.1, widen: 0.7, edge: 0.6, darken: 1, falloff: 2.6, rim: 0.3, motes: 46, lift: 0.65 },
    },
    dawn: {
      about: 'A pale gold sunrise pool: a wide gentle circle with a thin soft edge and a cloud of fine motes.',
      colors: ['#ffd97a', '#b06a3c', '#fff0b8', '#fffbe8'],
      params: { radius: 3.7, start: 0.3, widen: 0.92, edge: 0.18, darken: 0.45, falloff: 1.1, rim: 0.08, motes: 200, lift: 1.35 },
    },
  },
  build: fx => draw(fx, false),
  reduced: fx => draw(fx, true),
});
