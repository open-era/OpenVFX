import { defineEffect, ease, keys } from '../../core/index.ts';
import { lunarPrism } from '../../shapes/lunar-prism.ts';

export default defineEffect({
  id: 'light.prism-rainbow-to-moonlight',
  title: 'Prism rainbow to moonlight',
  category: 'light',
  use: 'Place at a crystal shrine when night falls and the prism trades its rainbow for a single shaft of moonlight.',
  find: {
    en: ['moonlight replaces prism rainbow', 'prism spectrum turns into moonlight', 'rainbow fades into a silver moonbeam', 'crescent moon through glass', 'day to night refraction'],
    zh: ['月光取代棱镜彩虹', '棱镜光谱化作月光', '彩虹变成银色月光束', '新月照过三棱镜'],
  },
  events: ['spell.cast', 'charge.release'],
  timing: 'once', duration: 2.5, extent: 2.6, extentMax: 3.3,
  kind: 'lightcast', objects: ['prism'],
  params: {
    radius: { default: 2.6, min: 1.65, max: 3.3, about: 'Half the field of light in world units.' },
    glass: { default: 0.34, min: 0.22, max: 0.44, about: 'Size of the triangular prism relative to the field.' },
    spread: { default: 0.46, min: 0.3, max: 0.67, about: 'How far the spectral bands diverge at the far end.' },
    beam: { default: 0.21, min: 0.11, max: 0.32, about: 'Half the width of the final shaft of moonlight relative to the field.' },
    moon: { default: 0.16, min: 0.1, max: 0.21, about: 'Radius of the crescent relative to the field.' },
    change: { default: 0.46, min: 0.32, max: 0.61, about: 'Fraction of the shot when moonlight reaches the middle of the rainbow.' },
    slope: { default: 0.2, min: -0.12, max: 0.37, about: 'Downward tilt of the light leaving the prism.' },
    stars: { default: 6, min: 3, max: 8, about: 'Number of stars revealed by the passing moonbeam.' },
  },
  variants: {
    solstice: { about: 'A broad rainbow lingers until a late, narrow beam cuts through it.', speed: 0.8, params: { spread: 0.66, change: 0.61, beam: 0.12, slope: 0.32 } },
    moonrise: { about: 'A large crescent quickly floods a small prism with rising light.', params: { glass: 0.23, moon: 0.21, beam: 0.32, slope: -0.12, change: 0.33, stars: 8 } },
    bloodMoon: { about: 'A heavy crystal casts a ruby shaft under a copper moon.', parts: { moonlight: { colors: ['#db394c', '#731b4b', '#ffcb91'] }, moon: { colors: ['#ff7541', '#ffe693'] } }, params: { glass: 0.44, stars: 3, spread: 0.31, slope: 0.06 } },
    firelightMoon: { about: 'A flickering amber firelight fans out of the prism and cools into a broad, steady silver moonlight wash.', glow: 1.15, parts: { incidentRay: { colors: ['#cfe0f2', '#f7fbff'] }, prism: { colors: ['#e6edf7', '#a8b8d0', '#ffffff'] }, spectrum: { colors: ['#ff7a12', '#c91f07', '#ffd447'] }, moonlight: { colors: ['#dbe6f5', '#f3f8ff', '#ffffff'] }, moon: { colors: ['#e3ebf6', '#ffffff'] }, stars: { colors: ['#cfe0f5', '#ffffff'] } }, params: { spread: 0.64, beam: 0.31, change: 0.52, moon: 0.19, stars: 7, slope: 0.18 } },
  },
  build(fx) {
    const { radius, glass, spread, beam, moon, change, slope, stars } = fx.p as Record<'radius' | 'glass' | 'spread' | 'beam' | 'moon' | 'change' | 'slope' | 'stars', number>;
    const phase = fx.rand.angle();
    const size = radius * Math.sqrt(fx.intensity);
    // Split the collapse between the quad and the artwork so the shrinking tips retain a soft margin.
    const envelope = keys([0, 0], [0.12, 1], [0.82, 1], [0.97, 0]);
    const reach = (u: number) => Math.sqrt(ease.smooth(envelope(u)));
    const p = { glass, spread, widthMoon: beam, moon, change, slope, stars: Math.round(stars), phase, calm: fx.reduced ? 1 : 0,
      inset: (u: number) => 0.92 * reach(u) };
    const body = { dur: fx.duration, size: (u: number) => size * reach(u) };
    fx.shape(lunarPrism, { ...body, name: 'prism', pos: [0, 0, 0], facing: 'upright', color: 'secondary', color2: 'primary', color3: 'core', p: { ...p, pass: 1 } });
    const lunarHue = fx.look.solid > 0 ? 'accent' : 'primary';
    const moonCore = fx.look.solid > 0 && fx.look.backdrop === 'light' ? 'accent' : 'core';
    fx.shape(lunarPrism, { ...body, name: 'incidentRay', pos: [0, 0, 0.04], facing: 'upright', color: moonCore, color2: lunarHue, glow: 0.38, p });
    fx.shape(lunarPrism, { ...body, name: 'spectrum', pos: [0, 0, 0.02], facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.26,
      p: { ...p, pass: 2, painted: fx.recoloured('spectrum') ? 1 : 0 } });
    fx.shape(lunarPrism, { ...body, name: 'moonlight', pos: [0, 0, 0.05], facing: 'upright', color: lunarHue, color2: fx.look.solid > 0 ? 'core' : 'secondary', color3: moonCore, glow: 0.35, p: { ...p, pass: 3 } });
    fx.shape(lunarPrism, { ...body, name: 'moon', pos: [0, 0, -0.06], facing: 'upright', color: 'accent', color2: moonCore, glow: 0.24, p: { ...p, pass: 4 } });
    fx.shape(lunarPrism, { ...body, name: 'stars', pos: [0, 0, -0.14], facing: 'upright', color: 'core', color2: 'accent', glow: 0.55, p: { ...p, pass: 5 } });
    fx.sound('sweep', { at: (change - 0.15) * fx.duration, volume: 0.26, pitch: 0.84 });
    fx.sound('sparkle', { at: (change + 0.05) * fx.duration, volume: 0.32, pitch: 1.12 });
  },
});
