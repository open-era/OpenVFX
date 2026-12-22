import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { windScouredSole } from '../../shapes/wind-scoured-sole.ts';

function sweep(fx: Fx, calm: boolean) {
  const { stride, size, count, speed, spread, puff, delay, grit } = fx.p as Record<'stride' | 'size' | 'count' | 'speed' | 'spread' | 'puff' | 'delay' | 'grit', number>;
  const flat = fx.look.solid > 0;
  const cloud = puff * (flat ? 0.9 : 1.36);
  const drift = speed * (calm ? 0.32 : 1);
  const wind = fx.rand.range(0.04, 0.16);
  const weight = Math.sqrt(fx.intensity);
  for (const side of [-1, 1]) {
    const x = side * 0.48 * stride;
    const y = side * 0.58 * stride;
    const at = delay + (side > 0 ? 0.18 : 0);
    const turn = -side * 0.14 + fx.rand.range(-0.055, 0.055);
    fx.shape(windScouredSole, {
      name: 'prints', space: 'ground', dur: at + 0.82, pos: () => [x, y], rot: turn,
      size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { side, grain: grit, front: u => -0.89 + 1.78 * Math.max(0, (u*(at+0.82)-at)/0.82) },
    });
    // A short rake of air reaches each print before its grains leave the ground.
    for (const lane of [-1, 1]) {
      const line = y + lane * size * 0.42;
      const reach = drift * fx.rand.range(0.49, 0.61);
      fx.ribbon({
        name: 'gust', space: 'ground', at: at - 0.12 + (lane > 0 ? 0.092 : 0), dur: 0.74,
        path: s => [x + (s-0.34)*reach, line + spread * (wind*s + 0.095*Math.sin(6*s+lane))],
        head: ramp(0, 1, ease.out), tail: u => Math.max(0, (u-0.34)/0.66),
        width: keys([0,0],[0.2,0.078*weight],[0.55,0.055*weight],[1,0]),
        taper: s => Math.sin(Math.PI*s), color: ['accent','core','primary'], glow: 0,
      });
    }
    for (const lane of [-1, 1]) {
      const start = at + (lane > 0 ? 0.075 : 0);
      const from = { shape: 'box' as const, w: size*0.42, h: size*0.55, at: [x-lane*size*Math.sin(turn)*0.42,y+lane*size*0.42] as [number, number] };
      fx.sprites({
        name: 'powder', space: 'ground', sprite: 'puff', from, at: start, emit: 0.36,
        count: count*0.38*fx.intensity, life: [0.46,0.84], dir: wind, spread: spread*0.6,
        speed: [0.43*drift,0.9*drift], gravity: -0.52*spread, drag: 1.65,
        size: [0.1*cloud,0.215*cloud], aspect: [1.25,2.1], rot: [-0.13,0.21],
        sizeOver: keys([0,0.22],[0.32,1],[0.67,0.86],[1,0]), alpha: flat ? 0.55 : 0.8,
        alphaOver: fade(0.12,0.52), color: ['accent','primary','secondary'], glow: 0,
      });
      fx.sprites({
        name: 'grains', space: 'ground', sprite: 'mote', from, at: start+0.016, emit: 0.42,
        count: count*fx.intensity, life: [0.36,0.81], dir: wind, spread: spread*0.81,
        speed: [0.61*drift,1.24*drift], gravity: 0.89*spread, drag: 1.95,
        size: [0.036*grit,0.076*grit], aspect: [1,1.75], rot: [-0.3,0.3],
        sizeOver: keys([0,0.52],[0.18,1],[0.63,0.77],[1,0]), alphaOver: fade(0.08,0.59),
        color: ['accent','primary','secondary'], glow: 0.08,
      });
    }
  }
  fx.sound('whoosh', { at: delay-0.11, pitch: 0.81, volume: 0.34 });
}

export default defineEffect({
  id: 'wind.footprint-dust',
  title: 'Windblown footprints',
  category: 'wind',
  use: 'Place between two dusty tracks to let a crosswind sweep loose grains out of the prints toward +x.',
  find: {
    en: ['wind blowing dust footprints', 'wind erasing footprints', 'sand blowing out of tracks', 'dust swept from bare footprints'],
    zh: ['风吹脚印扬尘', '风抹去足迹', '脚印里的沙尘被吹散', '风吹沙地脚印'],
  },
  events: ['footstep'],
  timing: 'once', duration: 2.06, extent: 2.06, extentMax: 3.25, center: [0.72,0],
  kind: 'grains', objects: [],
  params: {
    stride: { default: 1, min: 0.82, max: 1.34, about: 'Spacing of the staggered left and right prints.' },
    size: { default: 0.86, min: 0.68, max: 1.04, about: 'Half length of a footprint and its dust source.' },
    count: { default: 16, min: 7, max: 30, about: 'Loose grains swept from each half of a print.' },
    speed: { default: 4.2, min: 2.4, max: 5.6, about: 'Crosswind speed carrying dust along the ground.' },
    spread: { default: 1, min: 0.42, max: 1.55, about: 'How far the gust fans out on either side of the tracks.' },
    puff: { default: 1, min: 0.6, max: 1.52, about: 'Size of the soft clumps of airborne powder.' },
    delay: { default: 0.32, min: 0.16, max: 0.52, about: 'Seconds the tracks lie undisturbed before the wind arrives.' },
    grit: { default: 1, min: 0.65, max: 1.42, about: 'Coarseness of loose grains and crumbling print edges.' },
  },
  variants: {
    powder: {
      about: 'A soft wind lifts pale powder from fresh tracks in the snow.',
      colors: ['#c1e5f6','#6286ae','#f4ffff'], params: { puff: 1.5, grit: 0.67, spread: 1.28, speed: 3.5, count: 21 },
    },
    dune: {
      about: 'A dry desert gust strips ochre sand from tracks in a tight, fast stream.',
      colors: ['#e5a34c','#92512a','#ffe39b'], params: { speed: 5.5, spread: 0.55, delay: 0.18, puff: 0.7, grit: 1.26 },
    },
    cinder: {
      about: 'A lazy breeze scatters large flecks of ash from widely spaced tracks.',
      colors: ['#af8984','#594454','#ff784a'], params: { stride: 1.3, count: 10, speed: 2.65, grit: 1.4, delay: 0.48 },
      parts: { gust: { off: true } },
    },
    snowdrift: {
      about: 'A strong gust strips thick fresh snow off the ground, uncovering dark bare tracks beneath.',
      colors: { core: '#ffffff', primary: '#a9cde8', secondary: '#7fa6c8', accent: '#f5fcff' },
      params: { stride: 1.02, size: 0.96, count: 24, speed: 4.9, spread: 1.25, puff: 1.42, delay: 0.24, grit: 0.82 },
      intensity: 1.1,
      parts: {
        prints: { colors: { primary: '#33261d', secondary: '#5a4632', accent: '#9c8262' } },
        gust: { colors: { accent: '#ffffff', core: '#e2f2fc', primary: '#95bddc' } },
        powder: { colors: { accent: '#f7fdff', primary: '#bcdaf0', secondary: '#7fa6c6' } },
        grains: { colors: { accent: '#eef8ff', primary: '#a9cde6', secondary: '#6f97b8' } },
      },
    },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});
