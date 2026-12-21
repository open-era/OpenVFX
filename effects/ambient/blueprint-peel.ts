import { defineEffect, clamp01 } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { planSheet } from '../../shapes/blueprint-peel.ts';

type Param = 'width' | 'gap' | 'curl' | 'angle' | 'grid' | 'stagger' | 'strata';

function peel(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const width = p.width * Math.sqrt(fx.intensity);
  const tilt = fx.rand.range(-0.08, 0.08);
  for (let i = 0; i < 3; i++) {
    const start = 0.13 + (2 - i) * p.stagger;
    const dur = start + 0.85;
    fx.shape(planSheet, {
      name: ['baseSheet', 'middleSheet', 'topSheet'][i],
      pos: [0, (i - 1) * width * p.gap], rot: tilt,
      dur, size: u => width * (1 - Math.pow(clamp01((u - 0.84) / 0.16), 2)),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        peel: u => clamp01((u * dur - start) / 0.85),
        curl: p.curl * (calm ? 0.35 : 1), angle: calm ? 0 : p.angle,
        level: i, grid: p.grid, strata: p.strata,
      },
    });
    fx.sound('sweep', { at: start, volume: 0.35 });
  }
}

export default defineEffect({
  id: 'ambient.blueprint-peel',
  title: 'Blueprints peeling away in layers',
  category: 'ambient',
  use: 'Place over a building site to peel back its floor plans as construction finishes.',
  find: {
    en: ['blueprints peeling away in layers', 'floor plans curling up', 'drafting paper stack'],
    zh: ['蓝图逐层剥离', '建筑平面图', '图纸卷起'],
  },
  events: ['ui.confirm', 'achievement'],
  timing: 'once', duration: 1.82, extent: 1.86, extentMax: 2.65,
  kind: 'peel', objects: ['baseSheet', 'middleSheet', 'topSheet'],
  params: {
    width: { default: 1.65, min: 1.1, max: 2.15, about: 'Scale the stack around its centre.' },
    gap: { default: 0.16, min: 0.06, max: 0.3, about: 'Space between the sheets.' },
    curl: { default: 0.13, min: 0.06, max: 0.2, about: 'Radius of the rolled lip.' },
    angle: { default: 0.38, min: -0.48, max: 0.6, about: 'Slope of the advancing fold.' },
    grid: { default: 6, min: 3, max: 10, about: 'Density of grid lines or sediment bands.' },
    stagger: { default: 0.31, min: 0.13, max: 0.38, about: 'Seconds between successive peels.' },
    strata: { default: 0, min: 0, max: 1, about: 'Blend the drawing into uneven strata, with 0 for clean plans.' },
  },
  variants: {
    redSediment: {
      about: 'Red sediment layers curl away to expose an excavation.',
      colors: ['#ed5437', '#761b20', '#ffbd7e'], params: { strata: 1, grid: 4, gap: 0.25, curl: 0.08 },
    },
    cyanotype: {
      about: 'Deep blue plans with pale ruling turn slowly for an archive reveal.',
      colors: ['#137cdc', '#092882', '#cefbff'], params: { gap: 0.09, angle: -0.42 }, speed: 0.8,
    },
    quickStudy: {
      about: 'Small closely timed plans roll away in a menu confirmation.',
      params: { width: 1.24, stagger: 0.14, curl: 0.18, grid: 3 }, speed: 1.42,
    },
    amberRock: {
      about: 'Amber rock strata panels unroll in layered slabs.',
      colors: ['#e8941a', '#73350c', '#ffd875'], params: { strata: 1, grid: 4, gap: 0.22, curl: 0.15, angle: 0.24 },
    },
    blueToMint: {
      about: 'Blue layers peel back through turquoise to reveal a mint sheet.',
      colors: ['#2696fa', '#144fd4', '#a3dfff'],
      parts: { baseSheet: { hue: -49, saturation: 0.91, brightness: 1.3 }, middleSheet: { hue: -25 } },
      params: { gap: 0.26, curl: 0.1, angle: 0.22, grid: 3, stagger: 0.36, strata: 1 },
    },
    glowingOre: {
      about: 'Three sheets of ore with luminous green and blue veins curl away in succession.',
      colors: ['#0aff91', '#032339', '#ecff96'],
      parts: { middleSheet: { hue: 31 }, baseSheet: { hue: 63, brightness: 1.14 } },
      params: { strata: 1, grid: 5, gap: 0.29, curl: 0.15, angle: 0.48, stagger: 0.24 },
      speed: 0.88,
    },
    paperSky: {
      about: 'Pale sky-blue paper sheets peel back in broad curls for a scene transition.',
      colors: ['#68b8f8', '#3478c6', '#f8fbff'],
      params: { width: 2.15, gap: 0.08, curl: 0.18, angle: 0.34, grid: 3, stagger: 0.24, strata: 1 },
      scale: 1.35, speed: 0.9,
    },
    wireframePlan: {
      about: 'A glowing cyan wireframe floorplan unrolls across a dark sheet, its room outlines and partitions appearing in sequence.',
      colors: ['#07131f', '#030b13', '#7ef3ff'],
      parts: { middleSheet: { off: true }, topSheet: { off: true } },
      params: { width: 2.15, gap: 0.06, curl: 0.06, angle: 0, grid: 3, stagger: 0.38, strata: 0 },
      reverse: true, speed: 0.95,
    },
  },
  build(fx) { peel(fx, false); },
  reduced(fx) { peel(fx, true); },
});
