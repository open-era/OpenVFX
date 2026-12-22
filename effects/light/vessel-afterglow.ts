import { defineEffect, keys } from '../../core/index.ts';
import { fadingPool, pailettes, vessel } from '../../shapes/vessel-afterglow.ts';

export default defineEffect({
  id: 'light.vessel-afterglow',
  title: 'Warm glow fading in a vessel',
  category: 'light',
  use: 'Centre on a glass flask when its last charge of light is spent and the reflections go out.',
  find: {
    en: ['warm glow fading in vessel', 'glass flask dimming', 'golden light in a bottle', 'potion jar losing light'],
    zh: ['容器内暖光渐暗', '玻璃瓶余晖', '瓶中金光消退', '药水瓶熄灭'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 1.8,
  extent: 1.65,
  extentMax: 2.1,
  kind: 'glow',
  objects: ['glass'],
  params: {
    size: { default: 1.65, min: 1.1, max: 2.1, about: 'Half-size of the vessel and its reflections in world units.' },
    breadth: { default: 1, min: 0.72, max: 1.18, about: 'Width of the glass belly relative to its height.' },
    neck: { default: 0.23, min: 0.13, max: 0.43, about: 'Half-width of the opening under the rolled lip.' },
    wall: { default: 0.042, min: 0.023, max: 0.085, about: 'Thickness of the bright glass edge.' },
    radius: { default: 0.57, min: 0.32, max: 0.63, about: 'Reach of the light inside the vessel.' },
    decay: { default: 1.18, min: 0.65, max: 2.3, about: 'Rate at which the stored light runs out.' },
    rows: { default: 4, min: 3, max: 9, about: 'Number of staggered rows of light-catching discs.' },
    spread: { default: 0.44, min: 0.3, max: 0.61, about: 'Radius of the patch of reflections.' },
    facet: { default: 0.17, min: 0.12, max: 0.43, about: 'Radius of each foil disc as a fraction of its spacing.' },
  },
  variants: {
    sequins: {
      about: 'Warm light fades across a patch of gold sequins without the surrounding glass.',
      parts: { glass: { off: true }, glow: { opacity: 0.53 }, spill: { opacity: 0.72 } },
      params: { rows: 7, facet: 0.43, spread: 0.61, breadth: 1.17, decay: 0.89 },
      colors: ['#ffc457', '#8c3920', '#ff902e', '#fff7ce'],
    },
    moonPhial: {
      about: 'A slim silver phial slowly loses its blue glow after a spell.',
      colors: ['#78caff', '#333f90', '#4d89da', '#e1ffff'], speed: 0.78,
      params: { breadth: 0.73, neck: 0.14, wall: 0.026, radius: 0.42, decay: 0.71 },
    },
    emberPot: {
      about: 'A broad thick-walled pot holds one last red ember that quickly goes dark.',
      colors: ['#ff7325', '#782339', '#ed4323', '#ffe88e'], speed: 1.22,
      params: { breadth: 1.16, neck: 0.41, wall: 0.075, radius: 0.37, decay: 1.9, rows: 3, spread: 0.31 },
    },
    lingeringCore: {
      about: 'A small steady amber core lingers inside the glass long after the glints have gone out.',
      colors: ['#ffc24a', '#8c3a10', '#ffa030', '#fff9df'], speed: 0.5, glow: 1.8,
      parts: { glints: { off: true }, sequins: { off: true }, spill: { opacity: 0.6 } },
      params: { radius: 0.63, decay: 0.65, wall: 0.058 },
    },
  },
  build(fx) {
    const { size, breadth, neck, wall, radius, decay, rows, spread, facet } = fx.p as
      Record<'size' | 'breadth' | 'neck' | 'wall' | 'radius' | 'decay' | 'rows' | 'spread' | 'facet', number>;
    const seed = fx.rand.range(0.1, 0.9);
    const offset = fx.rand.range(-0.045, 0.045);
    const flat = fx.look.solid > 0;
    const heat = (u: number) => Math.max(0, 1 - u / 0.84) ** decay;
    const close = keys([0, 1], [0.69, 1], [0.8, 0.8], [0.93, 0], [1, 0]);
    const body = { dur: 1.8, size: (u: number) => size * Math.sqrt(fx.intensity) * close(u) };
    const reflections = { breadth, rows: Math.round(rows), spread, facet, seed, heat };
    fx.shape(fadingPool, {
      ...body, name: 'spill', glow: flat ? 0 : 0.72,
      color: fx.recoloured('spill') ? 'secondary' : 'gold', color2: fx.recoloured('spill') ? 'primary' : 'gold',
      alpha: (u: number) => (flat ? 0.86 : 0.68) * heat(u),
      p: { breadth, radius: 0.82, heat, spill: 1 },
    });
    fx.shape(vessel, {
      ...body, name: 'glass', color: 'secondary', color2: fx.recoloured('glass') ? 'accent' : 'gold',
      color3: fx.recoloured('glass') ? 'primary' : 'core',
      alpha: flat ? 1 : close, p: { neck, wall, breadth, heat },
    });
    fx.shape(fadingPool, {
      ...body, name: 'glow', glow: flat ? 0 : 0.46,
      color: fx.recoloured('glow') ? 'accent' : 'gold', color2: fx.recoloured('glow') ? 'primary' : 'gold', color3: 'core',
      alpha: flat ? 1 : heat, p: { breadth, heat, offset, radius: (u: number) => radius * Math.sqrt(heat(u)) },
    });
    fx.shape(pailettes, {
      ...body, name: 'sequins', color: 'secondary', color2: fx.recoloured('sequins') ? 'accent' : 'gold', color3: 'core',
      p: reflections, alpha: flat ? 1 : (u: number) => Math.sqrt(heat(u)),
    });
    fx.shape(pailettes, {
      ...body, name: 'glints', color: fx.recoloured('glints') ? 'primary' : 'gold', color2: 'core',
      p: { ...reflections, shine: 1 }, glow: flat ? 0 : 0.58, alpha: flat ? 1 : heat,
    });
    fx.sound('chime', { volume: 0.19, pitch: 0.82 });
  },
});
