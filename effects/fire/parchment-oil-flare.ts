import { defineEffect } from '../../core/index.ts';
import { oilFlare } from '../../shapes/parchment-oil-flare.ts';

export default defineEffect({
  id: 'fire.parchment-oil-flare', category: 'fire', title: 'Oil flaring across parchment',
  use: 'Centre on a letter or map when a spill catches fire and races from left to right across the page.',
  find: {
    en: ['oil flaring across parchment', 'burning oil slick on paper', 'flame front racing over a letter', 'scorched manuscript'],
    zh: ['羊皮纸上的油迹燃烧', '纸面油火蔓延', '火舌掠过信纸', '烧焦的卷轴'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.6, extent: 2.25, extentMax: 2.8,
  kind: 'flame', objects: ['parchment'], elemental: true,
  params: {
    radius: { default: 2.1, min: 1.5, max: 2.6, about: 'Half span of the sheet and the fire running along it.' },
    sheet: { default: 0.48, min: 0.38, max: 0.65, about: 'Half height of the parchment in sheet radii.' },
    depth: { default: 0.135, min: 0.08, max: 0.19, about: 'Half width of the glossy spill and the burn it leaves.' },
    bend: { default: 0.105, min: 0.025, max: 0.16, about: 'How far the oil path wanders across the writing.' },
    height: { default: 0.65, min: 0.36, max: 0.85, about: 'Height of the tongues above the spill in sheet radii.' },
    trail: { default: 0.76, min: 0.47, max: 1.04, about: 'Length of the burning bank behind the ignition edge.' },
    crossing: { default: 0.75, min: 0.53, max: 0.88, about: 'Seconds for the flame to reach the far end of the spill.' },
    count: { default: 32, min: 12, max: 64, about: 'Number of flying embers across the entire pass.' },
  },
  variants: {
    fuse: { about: 'A thin, crooked line of fuel burns low and slowly.', params: { depth: 0.08, bend: 0.16, height: 0.39, trail: 0.47, crossing: 0.88, count: 14 } },
    flashover: { about: 'A heavy spill erupts in a wide sheet of tall flame.', params: { depth: 0.19, trail: 1.04, height: 0.85, crossing: 0.54, count: 60 }, speed: 1.18 },
    ghostLetter: { about: 'A spectral blue fire devours a tall letter without sparks.', colors: ['#65bcff', '#492775', '#afeaff'], parts: { embers: { off: true } }, params: { sheet: 0.65, bend: 0.045, trail: 0.9 }, speed: 0.83 },
  },
  build(fx) {
    const { radius, sheet, depth, bend, height, trail, crossing, count } = fx.p as Record<'radius' | 'sheet' | 'depth' | 'bend' | 'height' | 'trail' | 'crossing' | 'count', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.range(0, 6.28);
    const calm = fx.reduced;
    const span = calm ? 0.88 : crossing;
    const front = (u: number) => -0.86 + (1.6*u - 0.08) * 1.72 / span;
    const size = (u: number) => r * Math.min(1, 0.76 + u*4, Math.max(0,(0.96-u)/0.23));
    const p = { seed, front, sheet, depth, bend, height: height * (calm ? 0.66 : 1),
      trail, curl: calm ? 0.025 : 0.18, time: (u: number) => u * (calm ? 2 : 13) };
    fx.shape(oilFlare, { name: 'parchment', dur: 1.6, size, color: 'accent', color2: fx.recoloured('parchment') ? 'primary' : 'gold', color3: 'secondary', p: { ...p, layer: 0 } });
    fx.shape(oilFlare, { name: 'oil', dur: 1.6, size, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 1 } });
    fx.shape(oilFlare, { name: 'flames', dur: 1.6, size, color: 'core', color2: 'primary', color3: 'secondary', glow: 0.23, p: { ...p, layer: 2 } });
    for (let i = 0; i < 8; ++i) {
      const x = (i - 3.5) * 0.19;
      const y = bend * (0.66*Math.sin(5.8*x+seed) + 0.34*Math.sin(11*x+2.3)) - 0.155 + 0.055*x;
      fx.sprites({ name: 'embers', at: 0.08 + (x+0.95)*span/1.72, emit: 0.09,
        from: { shape: 'disc', at: [(x-0.065*y)*r,y*r], r: r*depth*0.55 },
        sprite: 'spark', count: count * fx.intensity / 8, life: [0.23,0.43],
        dir: 1.79, spread: 1.36, gravity: -1.9*r, speed: [0.32*r,1.48*r], drag: 2.8,
        size: [0.019*r,0.039*r], sizeOver: u => 1-u*u, aspect: [1.1,2.3],
        color: ['core','accent','primary','secondary'], glow: 0.65 });
    }
    fx.sound('hit', { at: 0.09, volume: 0.24, pitch: 1.32 });
  },
});
