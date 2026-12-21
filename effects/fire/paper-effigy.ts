import { defineEffect, fade, keys, ramp } from '../../core/index.ts';
import { paperEffigy } from '../../shapes/paper-effigy.ts';

export default defineEffect({
  id: 'fire.paper-effigy',
  title: 'Burning paper effigy',
  category: 'fire',
  use: 'Place at the centre of a paper offering or decoy as its folded body burns away into rising embers.',
  find: {
    en: ['paper effigy shedding rising embers', 'burning paper doll', 'paper offering', 'scorched paper cutout', 'talisman turning to ash'],
    zh: ['纸人焚化', '燃烧的纸偶', '纸人边缘飘出火星', '祭品化灰', '替身符燃尽'],
  },
  events: ['spell.cast', 'death.enemy'],
  timing: 'once', duration: 2.4, elemental: true,
  extent: 2.18, extentMax: 2.95, center: [0, 0.52],
  kind: 'creep', objects: ['paper'],
  params: {
    radius: { default: 1.5, min: 1.05, max: 1.8, about: 'Half-size of the sheet the figure is cut from.' },
    span: { default: 1, min: 0.76, max: 1.14, about: 'Width of the folded figure across its sleeves.' },
    burn: { default: 1.62, min: 1.18, max: 1.76, about: 'Seconds for the fire to consume the paper.' },
    rim: { default: 0.085, min: 0.044, max: 0.15, about: 'Width of the glowing seam as a fraction of the sheet radius.' },
    count: { default: 78, min: 36, max: 144, about: 'Number of glowing flecks torn from the edges.' },
    flake: { default: 0.066, min: 0.041, max: 0.1, about: 'Typical half-width of a flying paper flake.' },
    buoyancy: { default: 7.4, min: 3.2, max: 10.2, about: 'Upward acceleration of the embers in units per second squared.' },
    spread: { default: 1.14, min: 0.45, max: 1.95, about: 'Speed at which embers peel away to either side.' },
  },
  variants: {
    joss: { about: 'A broad vermilion offering with a thick golden edge and large flying scraps.',
      colors: ['#f9ac33', '#a42924', '#ffe599', '#fff5dc'], params: { span: 1.14, flake: 0.094, rim: 0.134, count: 52 } },
    ghost: { about: 'A slender spirit doll crumbles slowly into a tight column of blue sparks.',
      colors: ['#52b9ff', '#5332ae', '#90ffe0', '#f2fcff'], speed: 0.8, params: { span: 0.78, spread: 0.5, count: 110, flake: 0.045 } },
    flashPaper: { about: 'A quick decoy burns up in a wide scatter of fine hot flecks.',
      params: { burn: 1.2, radius: 1.24, spread: 1.88, count: 140, flake: 0.051, buoyancy: 9.6 }, speed: 1.22 },
  },
  build(fx) {
    const { radius, span, burn, rim, count, flake, buoyancy, spread } = fx.p as Record<
      'radius' | 'span' | 'burn' | 'rim' | 'count' | 'flake' | 'buoyancy' | 'spread', number>;
    const k = Math.sqrt(fx.intensity);
    const size = radius * k;
    const phase = fx.rand.range(0, 16);
    const drift = fx.reduced ? 0.48 : 1;
    const p = { phase, span, rim, front: ramp(-1.27, 1.09) };
    fx.shape(paperEffigy, { name: 'paper', size, dur: burn, p,
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0 });
    fx.shape(paperEffigy, { name: 'fireline', size, dur: burn, p: { ...p, fire: 1 },
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.88 });

    // Invert the shader's burn coordinate at the feet, hems, cuffs, collar and crown.
    // Each short emission starts when the seam reaches that piece of the folded paper.
    const sites = [[0.33, -0.81], [0.24, -0.56], [0.19, -0.31], [0.77, 0.01], [0.73, 0.28],
      [0.45, 0.19], [0.14, 0.02], [0.23, 0.29], [0.15, 0.51], [0.105, 0.745]] as const;
    for (const [x, y] of sites) {
      for (const side of [-1, 1]) {
        const offset = fx.rand.range(-0.058, 0.058);
        const at = burn * ((y + offset - 0.82 * x + 1.27) / 2.36 - 0.028);
        const pos = [side * x * span * size, (y + offset) * size] as const;
        const chip = fx.rand.range(0.75, 1.24) * flake * k / Math.sqrt(fx.look.chunk);
        const angle = fx.rand.range(0.12, 0.58);
        const dir = side > 0 ? angle : Math.PI - angle;
        const life = y > 0.45 ? 0.66 : 0.79;
        fx.sprites({ name: 'embers', at, emit: burn * 0.064, count: fx.intensity * count / (2 * sites.length),
          sprite: 'spark', from: { shape: 'disc', at: pos, r: size * 0.052 }, life: [0.51, life],
          dir, spread: 1.36, speed: [0.24 * spread * drift, spread * drift], gravity: -buoyancy * drift, drag: 1.2,
          wobble: { amp: 0.084 * drift, freq: 2.1 }, size: [chip * 0.9, chip * 1.42], aspect: [1.05, 1.82],
          sizeOver: keys([0, 0.37], [0.13, 1], [0.72, 0.89], [1, 0]),
          color: ['core', 'accent', 'primary', 'secondary'], glow: 0.94, alphaOver: fade(0.04, 0.22) });
        fx.sprites({ name: 'cinders', at: at + 0.045, emit: 0.075, count: fx.intensity * count / (6 * sites.length),
          sprite: 'shard', from: { shape: 'point', at: pos }, life: [0.41, 0.69], dir, spread: 1.1,
          speed: [0.52 * spread * drift, 1.25 * spread * drift], gravity: -buoyancy * 0.64 * drift, drag: 1.1,
          rot: [-1, 1], spin: [-8 * drift, 8 * drift], size: [chip, chip * 1.65], aspect: [1, 1.36],
          sizeOver: keys([0, 0.4], [0.16, 1], [0.55, 0.86], [1, 0]),
          color: ['accent', 'primary', 'secondary'], glow: 0.22, alphaOver: fade(0.06, 0.32) });
      }
    }
    fx.sound('hit', { at: burn * 0.09, volume: 0.24, pitch: 1.42 });
  },
});
