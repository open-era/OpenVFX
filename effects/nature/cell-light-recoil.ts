import { defineEffect, ease } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { recoilCell } from '../../shapes/recoil-cell.ts';

const step = (u: number, a: number, b: number) => ease.smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));

export default defineEffect({
  id: 'nature.cell-light-recoil',
  title: 'Cell recoils from bright light',
  category: 'nature',
  use: 'Place at a single cell when a light switches on to its left and it flinches away to the right.',
  find: {
    en: ['cell recoils from bright light', 'microbe flees light', 'negative phototaxis', 'amoeba flinch', 'cell membrane contracts under light'],
    zh: ['细胞遇强光回缩', '微生物避光', '负趋光性', '变形虫躲避光照', '细胞膜收缩'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.4, extent: 2.52, extentMax: 3.24,
  kind: 'deform', objects: ['membrane', 'nucleus'], elemental: true,
  params: {
    radius: { default: 1.04, min: 0.72, max: 1.24, about: 'Scale of the cell and its internal structures.' },
    retreat: { default: 1.38, min: 0.7, max: 1.86, about: 'Distance the startled cell swims away in units.' },
    response: { default: 0.22, min: 0.14, max: 0.31, about: 'Fraction of the play before the cell pulls back.' },
    pinch: { default: 0.8, min: 0.25, max: 1, about: 'Depth of the indentation in the illuminated membrane.' },
    rays: { default: 5, min: 3, max: 9, about: 'Number of shafts in the fan of incoming light.' },
    flare: { default: 0.68, min: 0.4, max: 0.89, about: 'Radius of the light source at full strength.' },
    grain: { default: 1, min: 0.6, max: 1.45, about: 'Relative diameter of the vesicles in the cytoplasm.' },
    nucleus: { default: 0.3, min: 0.21, max: 0.38, about: 'Nucleus size relative to the cell.' },
  },
  variants: {
    dart: { about: 'A small cell makes a long, fast escape from a sharp pinpoint of light.', speed: 1.28, params: { radius: 0.76, retreat: 1.86, response: 0.15, rays: 3, flare: 0.44 } },
    sluggish: { about: 'A large, grainy amoeba slowly folds in on itself and barely backs away.', speed: 0.78, params: { radius: 1.21, grain: 1.42, retreat: 0.74, pinch: 1, response: 0.31 } },
    ultraviolet: { about: 'A broad ultraviolet flare startles a teal cell with a violet nucleus.', colors: ['#46edce', '#195d88', '#b382ff', '#fffaff'], params: { rays: 9, flare: 0.87, nucleus: 0.37 }, parts: { source: { colors: ['#b681ff', '#664ce0', '#fffaff'] } } },
  },
  build(fx) {
    const { radius, retreat, response, pinch, rays, flare, grain, nucleus } = fx.p as Record<'radius' | 'retreat' | 'response' | 'pinch' | 'rays' | 'flare' | 'grain' | 'nucleus', number>;
    const calm = !!fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const bend = Math.sin(phase) * 0.18;
    const lamp = -1.53 * k;
    const beam = (u: number) => step(u, 0.055, response) * (1 - step(u, response + 0.09, response + 0.48));
    const move = (u: number) => step(u, response, response + (calm ? 0.39 : 0.25));
    const tuck = (u: number) => pinch * (calm ? 0.46 : 1) * step(u, response - 0.09, response + 0.025) * (1 - step(u, response + 0.04, response + 0.21));
    const stretch = (u: number) => (calm ? 0 : 1) * step(u, response + 0.06, response + 0.16) * (1 - step(u, response + 0.16, response + 0.31));
    const x = (u: number) => k * retreat * (calm ? 0.52 : 1) * (move(u) - (calm ? 0 : 0.12) * step(u, response + 0.25, response + 0.44));
    const y = (u: number) => k * bend * move(u);
    const cell = (u: number) => k * radius * (0.68 + 0.32 * step(u, 0, 0.1)) * (1 - step(u, 0.73, 0.97));
    const wide = (u: number) => cell(u) * (1 - 0.23 * tuck(u) + 0.21 * stretch(u));
    const tall = (u: number) => cell(u) * (1 + 0.16 * tuck(u) - 0.15 * stretch(u));
    // The cell is an organic subject, so it keeps its drawing: the membrane body, the vesicles and glint inside it,
    // the nucleus and its highlight stand upright in space on separate layers at increasing depths. As it recoils
    // from the light it also swims back into the scene, so its parts part ways in depth as the camera turns.
    const zCell = (u: number) => -0.26 * x(u);
    const zInner = (u: number) => zCell(u) + wide(u) * 0.14;
    const zNucleus = (u: number) => zCell(u) + wide(u) * 0.28;
    const zCore = (u: number) => zCell(u) + wide(u) * 0.40;
    const cellP = { pinch: tuck, phase: (u: number) => phase + (calm ? 0.3 : 1.2) * u + 0.6 * stretch(u), shine: beam, grain };

    // The light stays put. Each ray opens from the same point, then retracts as the cell escapes.
    const light = (u: number) => k * flare * beam(u) * (calm ? 0.7 : 1);
    if (fx.look.edge > 0.2) {
      fx.shape(glow, { name: 'source', pos: [lamp, 0], size: u => light(u) * 1.42, color: 'accent', color2: 'core', glow: 0.85 });
    }
    const count = Math.round(rays);
    const pulseEnd = response + 0.48;
    for (let i = 0; i < count; i++) {
      const slope = i / (count - 1) - 0.5;
      const length = (1.6 - 0.65 * Math.abs(slope)) * k;
      const spread = 0.55 * Math.sin(2.6 * i + 0.9);
      fx.ribbon({ name: 'rays', dur: pulseEnd * fx.duration, color: ['core', 'accent', 'primary'], glow: 0.56,
        path: (s, u): [number, number, number] => {
          const reach = s * beam(u * pulseEnd);
          return [lamp + reach * length, reach * slope * 1.05 * radius * k, reach * spread * 1.05 * radius * k];
        },
        width: u => light(u * pulseEnd) * 0.15, taper: s => Math.sin(Math.PI * s) ** 0.6,
      });
    }
    fx.shape(burst, { name: 'source', pos: [lamp, 0], size: light, rot: phase, color: 'accent', color2: 'core', glow: 0.68,
      p: { spikes: 8, inner: 0.36, jitter: 0.18, sharp: 2.4 } });
    fx.shape(disc, { name: 'source', pos: [lamp, 0], size: u => light(u) * 0.54, color: 'primary', color2: 'core', glow: 0.8, p: { radius: 0.58, hole: -0.1, bloom: 0.3 } });

    fx.shape(recoilCell, { name: 'membrane', pos: u => [x(u), y(u), zCell(u)], facing: [-0.14, 0.03, 1],
      size: [wide, tall],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.08,
      p: { ...cellP, part: 0 } });
    fx.shape(recoilCell, { name: 'membrane', pos: u => [x(u), y(u), zInner(u)], facing: [0.22, 0.06, 1],
      size: [wide, tall],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.08,
      p: { ...cellP, part: 1 } });
    // The nucleus drifts into the trailing wall, then catches up as the membrane rounds out.
    const lag = 0.2 - 0.8 * Math.max(0, nucleus - 0.28);
    const nx = (u: number) => x(u) + wide(u) * (0.075 + 0.055 * tuck(u) - lag * stretch(u));
    const ny = (u: number) => y(u) + tall(u) * 0.075 * Math.cos(phase + u * 2.5);
    fx.shape(disc, { name: 'nucleus', pos: u => [nx(u), ny(u), zNucleus(u)], facing: [0.38, 0.10, 1],
      size: [u => wide(u) * nucleus * 1.28, u => tall(u) * nucleus * 1.28],
      color: 'secondary', color2: 'accent', p: { radius: 0.72, hole: -0.1, bloom: 0.2 } });
    fx.shape(disc, { name: 'nucleus', pos: u => [nx(u) - wide(u) * nucleus * 0.31, ny(u) + tall(u) * nucleus * 0.23, zCore(u)], facing: [0.52, 0.14, 1],
      size: u => cell(u) * nucleus * 0.5, color: 'accent', color2: 'core', p: { radius: 0.55, hole: -0.1, bloom: 0.2 } });
    fx.sound('hit', { at: response * fx.duration, volume: 0.22 });
  },
});
