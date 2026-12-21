import { defineEffect, type Fx } from '../../core/index.ts';
import { girderSky, girderSteel, girderWalkers } from '../../shapes/girder-crossing.ts';

type Controls = 'span' | 'crew' | 'height' | 'stride' | 'depth' | 'bays' | 'sun' | 'horizon';

function build(fx: Fx<Controls>) {
  const { span, crew, height, stride, depth, bays, sun, horizon } = fx.p as Record<Controls, number>;
  const size = span * Math.sqrt(fx.intensity);
  const close = fx.reduced
    ? { p: { aperture: (u: number) => Math.max(0, 1 - u / 0.88) } }
    : { size: (u: number) => Math.max(0, 1 - u / 0.82) ** 2 };
  const offset = fx.rand.range(0.12, 0.88);
  const phase = fx.rand.next();
  const calm = fx.reduced;
  fx.shape(girderSky, {
    name: 'backlight', size, close, glow: 0, color: 'primary', color2: 'accent', color3: 'core',
    p: { aperture: 1, exposure: calm ? 0.52 : 1, sun, horizon, height, drift: calm ? 0 : u => Math.sin((u + phase) * Math.PI * 2) * 0.075 },
  });
  fx.shape(girderSteel, {
    name: 'girders', size, close, glow: 0, color: 'secondary', color2: 'accent', color3: 'primary',
    p: { aperture: 1, depth, bays: Math.round(bays), shade: fx.recoloured('girders') ? 0.8 : 0.32 },
  });
  fx.shape(girderWalkers, {
    name: 'workers', size, close, glow: 0, color: 'secondary', color2: 'primary', color3: 'core',
    p: {
      aperture: 1, crew: Math.round(crew), height, stride, phase, shade: fx.recoloured('workers') ? 0.72 : 0.095,
      travel: calm ? offset : u => offset + u,
    },
  });
  fx.sound('hit', { volume: 0.14, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.girder-crossing', title: 'Workers crossing girders', category: 'ambient',
  use: 'Place at the middle of a high steel span to show a shift of ironworkers walking across it in silhouette.',
  find: {
    en: ['silhouetted workers crossing girders', 'ironworkers walking on steel beams', 'construction crew in hard hats', 'high rise steelwork silhouettes'],
    zh: ['工人走过钢梁的剪影', '高空钢架施工', '戴安全帽的建筑工人', '钢梁上行走的工人'],
  },
  events: ['footstep'], timing: 'loop', duration: 5, release: 0.55, extent: 3.6, extentMax: 5,
  kind: 'figure', objects: ['girders', 'workers'],
  params: {
    span: { default: 3.6, min: 2.4, max: 5, about: 'Half the width of the steelwork in scene units.' },
    crew: { default: 3, min: 2, max: 4, about: 'Number of workers spaced along the crossing.' },
    height: { default: 0.56, min: 0.42, max: 0.66, about: 'Worker height as a fraction of the half span.' },
    stride: { default: 0.78, min: 0.56, max: 0.95, about: 'Distance covered per pair of steps in body lengths.' },
    depth: { default: 0.38, min: 0.25, max: 0.56, about: 'Depth of the braced truss beneath the walkway.' },
    bays: { default: 5, min: 3, max: 7, about: 'Number of triangular openings in the steel frame.' },
    sun: { default: 0.54, min: 0.35, max: 0.7, about: 'Radius of the sun behind the crossing.' },
    horizon: { default: 0.15, min: -0.24, max: 0.24, about: 'Horizontal position of the sun along the span.' },
  },
  variants: {
    earlyShift: { about: 'Two tall figures take long strides past a low amber sun.', colors: ['#ff922e', '#342044', '#ffc450'], params: { crew: 2, height: 0.65, stride: 0.93, sun: 0.68, horizon: -0.2 } },
    nightCrew: { about: 'A full shift crosses a deep blue truss in moonlight.', colors: ['#64bcff', '#171535', '#9fdcfb'], params: { crew: 4, depth: 0.54, height: 0.48, sun: 0.37 } },
    catwalk: { about: 'A short unlit span for placing the crew over an existing sky.', parts: { backlight: { off: true } }, params: { span: 2.6, bays: 3, depth: 0.26, crew: 2 } },
  },
  build, reduced: build,
});
