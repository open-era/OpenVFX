import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { fogCoils, lampPost } from '../../shapes/streetlamp-mist.ts';

type Param = 'radius' | 'pitch' | 'density' | 'billow' | 'drift' | 'height' | 'trunk';

function curl(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const reach = p.radius * Math.pow(fx.intensity, 0.22);
  const close = { size: keys([0, 1], [0.25, 0.86], [0.78, 0], [1, 0]) };
  function bank(front: boolean) {
    fx.shape(fogCoils, {
      name: front ? 'nearMist' : 'farMist',
      pos: [0, p.height], size: [reach, 1.86],
      color: front ? 'primary' : 'secondary', color2: front ? 'core' : 'primary', color3: 'accent',
      p: {
        face: front ? 1 : -1, billow: p.billow, pitch: p.pitch,
        drift: p.drift * (calm ? 0.12 : 1), density: p.density,
      },
      glow: 0.06, close,
    });
  }
  bank(false);
  fx.shape(lampPost, {
    name: 'post', pos: [0, 2], size: 2.1,
    color: 'secondary', color2: 'accent', color3: 'core',
    p: { tree: Math.round(p.trunk) }, close,
  });
  bank(true);
  fx.sound('whoosh', { loop: true, volume: 0.13, pitch: 0.56 });
}

export default defineEffect({
  id: 'ambient.streetlamp-mist',
  title: 'Mist curling around a streetlamp',
  category: 'ambient',
  use: 'Place at the foot of a streetlamp for a slow spiral of mist on a foggy night.',
  find: {
    en: ['mist curling around streetlamp', 'fog swirling around a lamp post', 'lantern in the mist'],
    zh: ['路灯周围的薄雾', '雾气缠绕灯柱', '雾中街灯'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: 6, release: 0.75,
  center: [0, 2], extent: 2.35, extentMax: 3.05,
  kind: 'fog', objects: ['post'],
  params: {
    radius: { default: 2.24, min: 1.45, max: 3, about: 'Half span of the swirling mist in units.' },
    pitch: { default: 0.64, min: 0.48, max: 0.88, about: 'Vertical spacing between turns of the fog.' },
    density: { default: 1, min: 0.58, max: 1.48, about: 'Thickness of the banks of fog.' },
    billow: { default: 0.9, min: 0.35, max: 1.45, about: 'How strongly the cloud edges roll and break up.' },
    drift: { default: 1, min: 0.3, max: 1.45, about: 'How far each eddy travels with the breeze.' },
    height: { default: 1.46, min: 1.13, max: 1.89, about: 'Height of the centre of the spiral above the ground.' },
    trunk: { default: 0, min: 0, max: 1, about: 'Use 0 for a streetlamp or 1 for a forked tree trunk.' },
  },
  variants: {
    treeTrunk: {
      about: 'A cool mist cloud curls around a bare tree trunk in the woods.',
      params: { trunk: 1, density: 1.26, pitch: 0.8 },
      colors: ['#91bfc2', '#416072', '#bcdbcd', '#e6ffff'],
      parts: { post: { colors: ['#534139', '#987057', '#c59d75'] } },
    },
    ankleMist: {
      about: 'Thick grey mist swirls in low coils around a character’s feet.',
      colors: ['#b6c9d5', '#61778b', '#d0e4ea', '#f0f8fa'],
      params: { height: 1.13, radius: 2.54, density: 1.46, pitch: 0.53, billow: 1.18, drift: 1.24 },
      scale: 0.4, stretch: [1, 0.53], speed: 1.16,
      parts: { post: { off: true } },
    },
    facadeMist: {
      about: 'Broad ribbons of coloured haze drift across a lit facade.',
      params: { height: 1.67, radius: 2.92, density: 1.17, pitch: 0.84, billow: 0.68 },
      speed: 0.68, glow: 1.5,
      parts: {
        post: { off: true },
        farMist: { colors: ['#593cff', '#15ccff', '#42ffc7'] },
        nearMist: { colors: ['#ff358b', '#ffcf45', '#ff7435'] },
      },
    },
    gaslight: {
      about: 'Thin amber veils gather low around an old gas lamp.',
      colors: ['#efbc7a', '#765275', '#fba551', '#fff6d2'],
      params: { density: 0.68, height: 1.2, pitch: 0.53 }, speed: 0.72,
    },
    frost: {
      about: 'High turbulent frost fog wraps tightly around the pole.',
      colors: ['#8cdaef', '#4050aa', '#938aff', '#edffff'],
      params: { radius: 1.66, height: 1.85, billow: 1.4 }, speed: 1.3,
    },
    collarMist: {
      about: 'A small lamplit spiral of mist curls close around a character’s collar.',
      colors: ['#ffe3b6', '#93595c', '#ffb65e', '#fff9ea'],
      params: { radius: 1.45, height: 1.5, density: 1.45, pitch: 0.6, billow: 0.72, drift: 1 },
      speed: 0.7, glow: 2,
      parts: {
        post: { off: true },
        farMist: { size: 0.63, stretch: [1, 0.52], offset: [0, 0.57] },
        nearMist: { size: 0.63, stretch: [1, 0.52], offset: [0, 0.57] },
      },
    },
  },
  build(fx) { curl(fx, false); },
  reduced(fx) { curl(fx, true); },
});
