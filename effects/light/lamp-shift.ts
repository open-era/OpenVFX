import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { buildLampDomeSolid, buildLampMountSolid, lampDome, lampMount, lampRays } from '../../shapes/lamp-shift.ts';

const duration = 2;

export default defineEffect({
  id: 'light.lamp-shift',
  title: 'Lamp colour change',
  category: 'light',
  use: 'Centre on an indicator as its blue lamp changes to amber to announce a new state.',
  find: {
    en: ['blue lamp shifting to amber', 'status lamp changes colour', 'indicator light transition', 'signal bulb'],
    zh: ['蓝灯变琥珀色', '指示灯变色', '信号灯切换'],
  },
  events: ['ui.ready', 'checkpoint'],
  timing: 'once',
  duration,
  extent: 1.55,
  extentMax: 2.4,
  kind: 'glow',
  objects: ['mount', 'glass'],
  params: {
    radius: { default: 0.85, min: 0.62, max: 1.06, about: 'Size of the lamp and its mounting.' },
    stem: { default: 0.36, min: 0.18, max: 1.16, about: 'Length of the stem below the socket.' },
    shift: { default: 0.48, min: 0.33, max: 0.64, about: 'Point in the play when the lamp changes colour.' },
    blendTime: { default: 0.32, min: 0.12, max: 0.46, about: 'Fraction of the play spent blending the two lights.' },
    rays: { default: 9, min: 5, max: 15, about: 'Number of short rays around the glass.' },
    reach: { default: 1.7, min: 1.35, max: 2.15, about: 'Outer reach of the light relative to the lamp.' },
  },
  variants: {
    whiteToAmber: {
      about: 'A white lamp warms to amber with a slow, broad glow.',
      colors: { primary: '#f7ffff', secondary: '#aabada', accent: '#f7ffff', gold: '#ffac16' },
      params: { blendTime: 0.45, rays: 6, reach: 2 },
    },
    probe: {
      about: 'A narrow probe tip changes from amber to blue on contact.',
      colors: { primary: '#ffae19', secondary: '#f68611', accent: '#ffae19', gold: '#197aff' },
      params: { stem: 1.12, radius: 0.68, blendTime: 0.18, rays: 12 },
    },
    alarm: {
      about: 'A squat warning light snaps from green to red.',
      colors: { primary: '#36ff99', secondary: '#1bad63', accent: '#36ff99', gold: '#ff3022' },
      params: { shift: 0.34, stem: 0.19, blendTime: 0.12, rays: 15 },
    },
    blackoutRed: {
      about: 'Warm white lighting drops into a dim red emergency lamp.',
      colors: { primary: '#fff6de', secondary: '#8f887d', accent: '#fff6de', gold: '#e82626' },
      glow: 0.72,
      params: { radius: 0.98, stem: 0.52, shift: 0.44, blendTime: 0.26, rays: 7, reach: 1.44 },
    },
    weightHalo: {
      about: 'A broad halo round the lamp shifts from mint green to red to show rising weight.',
      colors: { primary: '#58f2c8', secondary: '#6f8a9c', accent: '#58f2c8', gold: '#ff3346' },
      glow: 1.7,
      params: { radius: 0.98, stem: 0.28, shift: 0.46, blendTime: 0.42, rays: 15, reach: 2.15 },
    },
  },
  build(fx) {
    const { radius, stem, shift, blendTime, rays, reach } = fx.p;
    const scale = radius * Math.sqrt(fx.intensity);
    const envelope = keys([0, 0], [0.1, 1], [0.8, 1], [0.93, 0]);
    const size = (u: number) => scale * envelope(u);
    const change = (u: number) => {
      const t = clamp01((u - shift) / blendTime + 0.5);
      return t * t * (3 - 2 * t);
    };
    const pulse = (u: number) => Math.sin(Math.PI * change(u));
    const palette = (part: string) => ({
      color: fx.recoloured(part) || fx.look.solid === 0 ? 'primary' : 'accent',
      color2: fx.recoloured(part) ? 'secondary' : 'gold',
      color3: fx.recoloured(part) ? 'accent' : 'secondary',
    } as const);
    const glassPal = palette('glass');
    const domeSolid = buildLampDomeSolid();
    const mountSolid = buildLampMountSolid(stem);
    fx.shape(lampRays, {
      name: 'rays', dur: duration, facing: 'upright', size: u => size(u) * reach,
      ...palette('rays'), glow: 0.55,
      p: { count: Math.round(rays), phase: fx.rand.range(-0.18, 0.18), shift: change, pulse },
    });
    fx.mesh({
      name: 'mount', dur: duration, geometry: mountSolid, size, rot: 0, variation: 0,
      color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.65, emissive: 0, fallback: 'none',
    });
    fx.shape(lampMount, {
      name: 'mount', dur: duration, facing: 'upright', size: [size, u => size(u) * 2],
      color: 'secondary', color2: 'primary', color3: 'accent', p: { stem },
    });
    fx.mesh({
      name: 'glass', dur: duration, geometry: domeSolid, size, rot: 0, variation: 0,
      color: glassPal.color, color2: glassPal.color3, color3: glassPal.color,
      alpha: u => 1 - change(u), rim: 0.65, emissive: 0, fallback: 'none',
    });
    fx.mesh({
      name: 'glass', dur: duration, geometry: domeSolid, size, rot: 0, variation: 0,
      color: glassPal.color2, color2: glassPal.color3, color3: glassPal.color,
      alpha: change, rim: 0.65, emissive: 0, fallback: 'none',
    });
    fx.shape(lampDome, {
      name: 'glass', dur: duration, facing: 'upright', size, ...glassPal,
      p: { shift: change, pulse },
    });
    fx.sound('sparkle', { at: duration * shift, volume: 0.32, pitch: 1.35 });
  },
});
