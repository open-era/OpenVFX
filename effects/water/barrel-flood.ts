import { defineEffect, ease } from '../../core/index.ts';
import { floodPool, floodWake, wetCask } from '../../shapes/barrel-flood.ts';

const duration = 3.6;
const smooth = (u: number) => ease.smooth(Math.min(1, Math.max(0, u)));

export default defineEffect({
  id: 'water.barrel-flood', category: 'water', title: 'Water rising around barrels',
  use: 'Place at the starting waterline in a flooding cellar to see two casks disappear into their rippling reflections.',
  find: {
    en: ['water rising around reflected barrels', 'flooded cellar', 'casks submerging', 'rising tide barrel reflections', 'waterline climbing wooden barrels'],
    zh: ['水位上涨淹没木桶', '水面上的木桶倒影', '酒窖进水', '水涨倒影晃动'],
  },
  events: ['water.splash'], timing: 'once', duration, kind: 'reflect', objects: ['barrels'], elemental: true,
  extent: 2.62, extentMax: 3.25, center: [0, 0.24],
  params: {
    radius: { default: 0.58, min: 0.46, max: 0.7, about: 'Belly radius of the larger barrel in units.' },
    spacing: { default: 2.32, min: 2.06, max: 2.85, about: 'Centre spacing of the pair in barrel radii.' },
    rise: { default: 0.81, min: 0.39, max: 0.94, about: 'Fraction of the taller cask climbed by the incoming water.' },
    fillTime: { default: 0.72, min: 0.44, max: 0.82, about: 'Share of the play spent filling the cellar.' },
    chop: { default: 0.11, min: 0.025, max: 0.21, about: 'Sideways travel of ripples across the mirrored staves.' },
    bands: { default: 0.105, min: 0.055, max: 0.17, about: 'Half thickness of the two metal hoops in barrel radii.' },
    count: { default: 8, min: 3, max: 16, about: 'Droplets kicked up each time a hoop goes under.' },
  },
  variants: {
    stillCellar: { about: 'A slow shallow flood leaves long, nearly still reflections.', speed: 0.75, params: { chop: 0.025, rise: 0.43, spacing: 2.75, count: 3 } },
    surge: { about: 'A quick turbulent surge overtakes the shorter cask.', speed: 1.32, params: { rise: 0.94, fillTime: 0.46, chop: 0.2, count: 16 } },
    cooperage: { about: 'Heavy oak casks with broad hoops stand in blue water.', colors: ['#44c7df', '#244877', '#ed994c', '#ffedbc'], params: { radius: 0.68, bands: 0.16, spacing: 2.13 } },
  },
  build(fx) {
    const { radius, spacing, rise, fillTime, chop, bands, count } = fx.p as Record<
      'radius' | 'spacing' | 'rise' | 'fillTime' | 'chop' | 'bands' | 'count', number>;
    const seed = fx.rand.angle();
    const calm = fx.reduced;
    const wave = chop * (calm ? 0.23 : 1);
    const phase = (u: number) => seed + u * (calm ? 2.6 : 14.5);
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * smooth(u / 0.075) * smooth((0.99-u) / 0.155);
    const height = 2.62;
    const water = (u: number) => rise * height * smooth((u - 0.045) / fillTime);
    // Move the common water plane upwards. Subtract exactly its travel from
    // the dry profile so that the lids stay fixed as the cut crosses each hoop.
    fx.motion(age => [0, size(age / duration) * water(age / duration)]);
    const reach = 3.12 + spacing * 0.5;
    const pool = {
      space: 'ground' as const, dur: duration, color3: 'core' as const,
      pos: (u: number) => [0, -size(u)*(1.12 - 0.26*water(u))] as const,
      size: [(u: number) => size(u)*reach, (u: number) => size(u)*(2.49 - 0.21*water(u))] as const,
    };
    fx.shape(floodPool, { ...pool, name: 'water', color: 'primary', color2: 'secondary', p: { phase, chop: wave } });
    fx.shape(floodPool, { ...pool, name: 'deepWater', color: 'secondary', color2: 'primary', p: { phase, chop: wave, deep: 1 } });
    for (const side of [1, -1]) {
      const scale = side === 1 ? 0.84 : 1;
      const x = side * (spacing * 0.5 + fx.rand.range(-0.035, 0.035));
      const away = side * 0.145;
      const grain = fx.rand.next();
      const cut = (u: number) => (0.14 + water(u)) / scale;
      const base = (u: number) => size(u)*scale;
      const p = { cut, height, phase, grain, chop: wave, bands };
      fx.shape(wetCask, {
        name: 'reflection', space: 'ground', dur: duration, color: 'accent', color2: 'secondary', color3: 'primary',
        pos: u => [x*size(u), away*size(u)-1.45*base(u)], size: [u => 1.6*base(u), u => 1.92*base(u)],
        p: { ...p, mirror: 1 },
      });
      fx.shape(wetCask, {
        name: 'barrels', dur: duration, color: 'accent', color2: 'secondary', color3: 'core',
        pos: u => [x*size(u), away*size(u)+1.45*base(u)], size: [u => 1.6*base(u), u => 1.92*base(u)], p,
      });
      fx.shape(floodWake, {
        name: 'ripples', space: 'ground', dur: duration, color: 'primary', color2: 'core',
        pos: u => [x*size(u), away*size(u)], size: [u => 1.95*base(u), u => 0.525*base(u)],
        p: { phase, chop: wave, radius: u => 1 - 0.18 * (2*cut(u)/height - 1)**2 },
      });
      const crossed = [0.21, 0.79].filter(hoop => hoop*height*scale <= rise*height + 0.14);
      for (const hoop of crossed) {
        const target = (hoop*height*scale - 0.14) / (rise*height);
        const u = 0.045 + fillTime * (0.5 - Math.sin(Math.asin(1 - 2*target)/3));
        const r = size(u);
        fx.field({
          name: 'spray', at: u*duration, sprite: 'mote', count: Math.round(count * fx.intensity), emit: 0.055,
          from3d: { shape: 'box', at: [r*(x+side*scale*0.92), r*away, 0], w: r*0.22, h: r*0.1, d: r*scale },
          life: [0.16,0.32], dir: Math.PI/2 - 0.63*side, spread: 1.18, speed: [1.45*r,3.4*r], gravity: 6.8*r,
          size: [0.055*r,0.11*r], sizeOver: t => 1-t*t, color: ['core','primary','secondary'], glow: 0.17,
        });
      }
    }
    fx.sound('rain', { at: 0.14, volume: 0.32, pitch: 0.78 });
  },
});
