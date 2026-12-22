import { defineEffect, keys } from '../../core/index.ts';
import { damper } from '../../shapes/damper-stripes.ts';

export default defineEffect({
  id: 'liquid.damper-stripes',
  title: 'Glowing stripes in damper fluid',
  category: 'liquid',
  use: 'Centre on a shock absorber to show the oil bands squeezing together on compression and drifting apart on rebound.',
  find: {
    en: ['glowing stripes in damper fluid', 'luminous bands in hydraulic oil', 'shock absorber fluid', 'suspension piston compression', 'striped liquid damper'],
    zh: ['阻尼液中的发光条纹', '减震器油液光带', '液压活塞压缩', '悬挂减振器回弹'],
  },
  events: ['world.quake'],
  timing: 'loop', duration: 2, release: 0.48,
  extent: 1.78, extentMax: 2.45,
  kind: 'sweep', objects: ['barrel', 'piston', 'glass'], elemental: true,
  params: {
    length: { default: 1.5, min: 1, max: 2, about: 'Half-length of the extended damper in effect units.' },
    bore: { default: 0.32, min: 0.23, max: 0.42, about: 'Oil chamber radius relative to the half-length.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of luminous stripes in a full column of oil.' },
    thickness: { default: 0.33, min: 0.17, max: 0.52, about: 'Share of each stripe spacing occupied by bright dye.' },
    stroke: { default: 0.25, min: 0.08, max: 0.31, about: 'Travel of the piston face relative to the half-length.' },
    shear: { default: 0.58, min: 0.12, max: 1, about: 'How much the bands bow and curl against the walls.' },
    rebound: { default: 0.3, min: 0.16, max: 0.58, about: 'Fraction of each cycle spent compressing before the return stroke.' },
    tilt: { default: -0.32, min: -0.8, max: 0.8, about: 'Angle of the strut from upright in radians.' },
  },
  variants: {
    heavyOil: { about: 'Thick amber bands bow slowly in a wide industrial cylinder.', colors: ['#ff9229', '#532042', '#ffe35c'], speed: 0.68, params: { count: 3, thickness: 0.48, shear: 0.96, bore: 0.41 } },
    racing: { about: 'A slim, quick suspension stroke packs fine stripes tightly together.', speed: 1.45, params: { stroke: 0.31, bore: 0.24, count: 7, thickness: 0.23, tilt: -0.58 } },
    oilOnly: { about: 'Upright luminous oil for a game with its own cutaway housing.', objects: false, params: { tilt: 0, shear: 0.8, bore: 0.38 } },
  },
  build(fx) {
    const { length, bore, count, thickness, stroke, shear, rebound, tilt } = fx.p as Record<'length' | 'bore' | 'count' | 'thickness' | 'stroke' | 'shear' | 'rebound' | 'tilt', number>;
    const phase = fx.rand.next();
    const calm = fx.reduced ? 0.13 : 1;
    const compression = (u: number) => {
      const t = u < rebound ? u / rebound : (1 - u) / (1 - rebound);
      return t * t * (3 - 2 * t);
    };
    const p = {
      bore, bands: Math.round(count), thick: thickness, shear, phase, calm,
      travel: (u: number) => stroke * (0.35 + calm * (compression(u) - 0.35)),
      flow: (u: number) => calm * Math.sin(Math.PI * 2 * u),
    };
    const unit = length * Math.sqrt(fx.intensity);
    const body = { size: [unit * 0.56, unit * 1.07] as const, rot: tilt, facing: 'upright' as const, close: { size: keys([0, 1], [0.24, 0.91], [0.72, 0]) } };
    for (let i = 6; i >= 0; i--) {
      const rear = i > 0 ? { color: 'secondary' as const, color2: 'secondary' as const, color3: 'primary' as const } : { color: 'secondary' as const, color2: 'primary' as const, color3: 'core' as const };
      fx.shape(damper, { ...body, ...rear, name: 'barrel', pos: [0, 0, (-0.015 - i * 0.028) * unit], p: { ...p, layer: 0 } });
    }
    fx.shape(damper, { ...body, name: 'oil', color: 'secondary', color2: 'secondary', color3: 'primary', pos: [0, 0, -0.006 * unit], p: { ...p, layer: 1 } });
    fx.shape(damper, { ...body, name: 'oil', color: 'secondary', color2: 'primary', color3: 'accent', pos: [0, 0, 0.006 * unit], p: { ...p, layer: 1 } });
    fx.shape(damper, { ...body, name: 'stripes', color: 'primary', color2: 'accent', color3: 'core', glow: 0.65, pos: [0, 0, 0.01 * unit], p: { ...p, layer: 2 } });
    fx.shape(damper, { ...body, name: 'bubbles', color: 'accent', color2: 'core', color3: 'primary', pos: [0, 0, 0.014 * unit], p: { ...p, layer: 3 } });
    for (let i = 3; i >= 0; i--) {
      const rear = i > 0 ? { color: 'secondary' as const, color2: 'secondary' as const, color3: 'primary' as const } : { color: 'accent' as const, color2: 'secondary' as const, color3: 'core' as const };
      fx.shape(damper, { ...body, ...rear, name: 'piston', pos: [0, 0, (0.024 - i * 0.016) * unit], p: { ...p, layer: 4 } });
    }
    fx.shape(damper, { ...body, name: 'glass', color: 'primary', color2: 'core', color3: 'accent', pos: [0, 0, 0.028 * unit], p: { ...p, layer: 5 } });
    fx.sound('hit', { at: fx.duration * rebound, volume: 0.19, pitch: 0.62 });
  },
});
