import { defineEffect, ease, ramp } from '../../core/index.ts';
import { barkBath, pitCoping, soakedHide } from '../../shapes/tanning-pit.ts';

export default defineEffect({
  id: 'ambient.tanning-pit',
  title: 'Hides in a tanning pit',
  category: 'ambient',
  use: 'Place at the centre of an active tanning objective to show wet hides flexing in a rippling bark bath until the leather is ready.',
  find: {
    en: ['amber hides layered in pit', 'leather tanning vat', 'soaking stacked animal skins', 'tannery bath', 'wet pelts in dye'],
    zh: ['鞣皮池', '琥珀色皮革层叠浸泡', '皮革染缸', '浸泡兽皮'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: 4,
  release: 0.6,
  extent: 1.9,
  extentMax: 2.4,
  kind: 'liquid',
  objects: ['rim', 'hides'],
  params: {
    radius: { default: 1.8, min: 1.2, max: 2.3, about: 'Half the width of the stone pit.' },
    depth: { default: 0.72, min: 0.5, max: 0.86, about: 'How far back the mouth of the pit extends.' },
    blocks: { default: 16, min: 9, max: 24, about: 'Number of individual coping stones around the pit.' },
    lip: { default: 0.15, min: 0.09, max: 0.19, about: 'Width of the fitted stone lip relative to the pit radius.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of overlapping hides in the liquor.' },
    span: { default: 0.57, min: 0.4, max: 0.63, about: 'Width of each splayed hide relative to the pit.' },
    spread: { default: 0.52, min: 0.34, max: 0.64, about: 'Distance between the front and back skins as a fraction of the radius.' },
    curl: { default: 0.046, min: 0.015, max: 0.085, about: 'Height of the travelling curl along the wet leather.' },
    swell: { default: 0.034, min: 0.012, max: 0.064, about: 'How far ripples bend the reflected light in the bath.' },
  },
  variants: {
    oakBark: { about: 'A full stack of russet hides cures slowly in dark oak liquor.', colors: ['#d87c30', '#652d1a', '#ffc573'], params: { count: 6, spread: 0.63, curl: 0.022 }, speed: 0.7 },
    indigo: { about: 'A pair of blue skins rocks in a wide swirling dye bath.', colors: ['#5899ee', '#263172', '#7de9df'], params: { count: 2, swell: 0.064, lip: 0.1, depth: 0.84 }, speed: 1.4 },
    rawhide: { about: 'Pale skins sit close together in a small, quiet soak.', colors: ['#eac59a', '#896852', '#ffeacc'], scale: 0.78, params: { count: 3, spread: 0.36, span: 0.49, swell: 0.013, blocks: 10 } },
  },
  build(fx) {
    const p = fx.p;
    const size = p.radius * Math.sqrt(fx.intensity);
    const shrink = ramp(1, 0, ease.outCubic);
    const close = { size: (u: number) => shrink(Math.min(1, u / 0.83)) };
    const phase = (u: number) => u * 2 * Math.PI;
    const dye = (part: string) => fx.recoloured(part) ? 1 : 0;
    // Place the pit flat on the ground with stacked coping stones and hides layered up inside the bath.
    for (const z of [0.02, 0.075, 0.13, 0.185]) {
      fx.shape(pitCoping, {
        name: 'rim', space: 'ground', dur: 4, pos: [0, 0, z], size, close, glow: 0,
        color: 'accent', color2: 'secondary', color3: 'gold',
        p: { depth: p.depth, lip: p.lip, blocks: Math.round(p.blocks), dye: dye('rim') },
      });
    }
    fx.shape(barkBath, {
      name: 'bath', space: 'ground', dur: 4, pos: [0, 0, 0.04], size, close, glow: 0,
      color: 'secondary', color2: 'accent', color3: 'gold',
      p: { depth: p.depth, radius: 0.925 - p.lip, phase, swell: p.swell, dye: dye('bath') },
    });
    const n = Math.round(p.count);
    for (let i = 0; i < n; i++) {
      const level = i / (n - 1);
      fx.shape(soakedHide, {
        name: 'hides', space: 'ground', dur: 4, pos: [0, 0, 0.065 + level * 0.09], size, close, glow: 0,
        color: i % 2 === 0 ? 'secondary' : 'primary', color2: 'accent', color3: 'gold',
        p: { depth: p.depth, level, span: p.span, curl: p.curl, phase, offset: (level - 0.5) * p.spread, dye: dye('hides') },
      });
    }
    fx.sound('pop', { at: 0.32, volume: 0.16, pitch: 0.75 });
  },
});
