import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { mudKnot } from '../../shapes/mud-knot.ts';

export default defineEffect({
  id: 'liquid.mud-knot',
  title: 'Swelling mud knot and silt ring',
  category: 'liquid',
  use: 'Place at the surface of a bog where a buried creature heaves up wet clay and pushes a ring of silt outwards.',
  find: {
    en: ['swelling mud knot silt ring', 'bog mud bulge', 'mud lump settling', 'marsh sediment ripple', 'swamp clay bubble'],
    zh: ['泥团鼓起', '淤泥波纹', '沼泽冒泡', '泥浆隆起', '泥沙涟漪'],
  },
  events: ['hit.heavy', 'land'],
  timing: 'once',
  duration: 1.25,
  extent: 1.75,
  extentMax: 2.25,
  kind: 'deform',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1.48, min: 1.1, max: 1.94, about: 'Reach of the leading bank of silt.' },
    width: { default: 0.17, min: 0.09, max: 0.25, about: 'Thickness of the sediment in the ripple.' },
    height: { default: 0.93, min: 0.55, max: 1.32, about: 'Height of the mud knot at full swell.' },
    girth: { default: 0.88, min: 0.62, max: 1.12, about: 'Width of the folded mud and the pool under it.' },
    swell: { default: 0.43, min: 0.3, max: 0.55, about: 'Seconds before the swollen knot folds down.' },
    count: { default: 19, min: 8, max: 36, about: 'Number of wet clods shaken free on collapse.' },
    ridges: { default: 7, min: 4, max: 10, about: 'Number of broken ridges in the outer bank.' },
  },
  variants: {
    clay: { about: 'A slow heavy bulge in red clay with very little spatter.', colors: ['#bb6036', '#632e20', '#f8b965', '#ffebcb'], params: { height: 1.17, girth: 1.1, count: 9, swell: 0.54, width: 0.24 } },
    bog: { about: 'A squat peat mound displaces a wide ragged ripple in dark water.', colors: ['#8c793e', '#403124', '#b7ad63', '#fff4bc'], params: { height: 0.6, radius: 1.92, ridges: 10, width: 0.14 } },
    quicksand: { about: 'A sandy blister breaks quickly into a shower of fine ochre grains.', colors: ['#d59740', '#854720', '#ffdb88'], speed: 1.32, params: { girth: 0.67, count: 35, swell: 0.31, ridges: 5, width: 0.1 } },
    dirtMound: { about: 'A loose mound of dry brown dirt heaves up and crumbles into tumbling clods.', colors: ['#936b45', '#503724', '#cfa871', '#f6e6c2'], params: { height: 0.92, girth: 0.8, radius: 1.12, width: 0.14, swell: 0.5, count: 36, ridges: 6 } },
    redPaint: { about: 'A thick layer of bright red paint swells over a clay base and settles into slow glossy ripples.', colors: ['#ef2a20', '#8c563b', '#ff9a7a', '#ffe8d8'], params: { height: 1.24, girth: 1.09, radius: 1.38, width: 0.23, swell: 0.55, count: 8, ridges: 6 } },
  },
  build(fx) {
    const { radius, width, height, girth, swell, count, ridges } = fx.p as Record<'radius' | 'width' | 'height' | 'girth' | 'swell' | 'count' | 'ridges', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const life = swell + 0.41;
    const peak = swell / life;
    const lift = keys([0, 0.05], [peak * 0.64, 0.68], [peak, 1], [peak + 0.05, 0.98], [peak + 0.18, 0.34], [1, 0]);
    const spread = keys([0, 0.23], [peak * 0.56, 0.82], [peak, 1], [peak + 0.17, 1.13], [1, 0]);
    const pool = keys([0, 0.13], [0.28, 0.81], [swell + 0.15, 1], [0.83, 0.6], [1, 0]);
    fx.shape(disc, {
      name: 'pool', space: 'ground', dur: 1, size: [u => girth * k * 1.43 * pool(u), u => girth * k * 0.65 * pool(u)],
      color: 'secondary', color2: 'primary', p: { radius: 0.72, hole: -1, bloom: 0 }, glow: 0,
    });

    // Short banks part along the grain instead of moving as a perfect circle.
    const banks = Math.round(ridges);
    const step = 2 * Math.PI / banks;
    for (let i = 0; i < banks; i++) {
      const start = phase + step * i;
      const span = step * fx.rand.range(0.8, 1.01);
      const reach = radius * k * fx.rand.range(0.9, 1.03);
      const weight = width * k * fx.rand.range(0.78, 1.27);
      const delay = fx.rand.range(0, 0.06);
      const grit = start + span * fx.rand.range(0.25, 0.78);
      const drift = reach * fx.rand.range(1.02, 1.11);
      const grain = weight * fx.rand.range(0.32, 0.56);
      fx.shape(disc, {
        name: 'silt', space: 'ground', at: swell + delay, dur: 0.54 - delay,
        pos: u => {
          const r = drift * (0.6 + 0.4 * ease.outCubic(u));
          return [r * Math.cos(grit), 0.54 * r * Math.sin(grit)];
        },
        rot: grit + Math.PI / 2, size: [u => grain * 1.46 * Math.sin(Math.PI * u), u => grain * Math.sin(Math.PI * u)],
        color: 'secondary', color2: 'accent', p: { radius: 0.72, hole: -1, bloom: 0 }, glow: 0,
      });
    }
    // Pinch a continuous band down to zero between banks, leaving two draws for the entire wake.
    for (const inner of [false, true]) {
      const at = swell - (inner ? 0 : 0.12);
      fx.ribbon({
        name: inner ? 'wake' : 'silt', space: 'ground', at, dur: 1.15 - at,
        segments: banks * 14, head: 1, tail: 0,
        path(s, u) {
          const a = phase + 2 * Math.PI * s + (inner ? step * 0.43 : 0);
          const r = k * (0.32 + (radius - 0.32) * ease.outCubic(u)) * (inner ? 0.78 : 1)
            * (1 + 0.036 * Math.sin(5 * a + phase) + 0.02 * Math.sin(13 * a - phase));
          return [r * Math.cos(a), 0.54 * r * Math.sin(a)];
        },
        width: u => width * k * (inner ? 0.58 : 1) * Math.min(1, u * 8) * (1 - u ** 2) * fall(0.76)(u),
        taper: s => Math.max(0, Math.abs(Math.sin(banks * Math.PI * s)) - 0.12) ** 0.6
          * (1.04 + 0.22 * Math.sin(18 * Math.PI * s + phase)),
        color: inner ? ['secondary', 'primary', 'secondary'] : ['primary', 'accent', 'accent', 'primary', 'accent', 'accent', 'primary'], glow: 0,
      });
    }
    fx.shape(mudKnot, {
      name: 'knot', dur: life,
      pos: u => [0.055 * Math.sin(phase) * k * lift(u), 0.34 * height * k * lift(u)],
      size: [u => girth * k * spread(u), u => height * k * lift(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { phase, swell: lift, rough: 0.095 },
    });
    fx.sprites({
      name: 'clods', sprite: 'mote', count: Math.round(count * fx.intensity), at: swell + 0.03, emit: 0.1,
      from: { shape: 'ring', r: girth * 0.42 * k, at: [0, 0.22 * height * k] },
      dir: Math.PI / 2, spread: 2.9, speed: [1.3 * k, 3.3 * k], gravity: 9 * k, drag: 1.8,
      life: [0.26, 0.46], size: [0.046, 0.106], sizeOver: fall(0.34, ease.out),
      color: ['accent', 'primary', 'secondary'], glow: 0,
    });
    fx.sound('hit', { at: swell + 0.07, pitch: 0.63, volume: 0.36 });
    fx.feel({ at: swell + 0.07, shake: 0.055 });
  },
});
