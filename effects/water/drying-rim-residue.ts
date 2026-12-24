import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { rimCoat } from '../../shapes/drying-rim-residue.ts';

const duration = 3;
type Control = 'radius' | 'depth' | 'band' | 'dryTime' | 'count' | 'run' | 'grain';

export default defineEffect({
  id: 'water.drying-rim-residue',
  title: 'Amber residue drying around a rim',
  category: 'water',
  use: 'Centre on the mouth of a cup or vial after pouring so the wet glaze retreats into a crust along the lip.',
  find: {
    en: ['amber residue drying around rim', 'syrup crust on cup lip', 'dried honey drips', 'sticky bottle mouth', 'resin tide mark', 'evaporating potion stain'],
    zh: ['杯口琥珀色残液干涸', '瓶口糖浆结痂', '蜂蜜干痕', '杯沿挂液', '药水残渍'],
  },
  events: ['water.splash'],
  timing: 'once', duration, extent: 1.8, extentMax: 2.45,
  kind: 'creep', objects: ['rim'],
  params: {
    radius: { default: 1.36, min: 0.85, max: 1.86, about: 'Distance from the centre to the rolled lip in units.' },
    depth: { default: 0.53, min: 0.32, max: 0.81, about: 'Apparent depth of the opening relative to its width.' },
    band: { default: 0.15, min: 0.10, max: 0.22, about: 'Thickness of syrup caught around the rim.' },
    dryTime: { default: 0.55, min: 0.31, max: 0.66, about: 'Fraction of the play spent losing the wet shine.' },
    count: { default: 5, min: 2, max: 8, about: 'Number of runs clinging to the near edge.' },
    run: { default: 0.21, min: 0.09, max: 0.28, about: 'Length of the longest attached drip relative to the opening.' },
    grain: { default: 1, min: 0.25, max: 1.65, about: 'Coarseness of the broken edge left by evaporation.' },
  },
  variants: {
    molasses: { about: 'Heavy dark syrup leaves broad streaks on a low jar.', colors: ['#d27429', '#552109', '#ffbf58'], params: { band: 0.22, depth: 0.35, run: 0.28, dryTime: 0.66, count: 4 } },
    salt: { about: 'A fine white mineral scale dries quickly around a wide opening.', colors: ['#e8f9ff', '#5e839e', '#c2d4ea'], params: { grain: 1.65, run: 0.09, dryTime: 0.32, depth: 0.79, band: 0.11 } },
    cordial: { about: 'Many small red droplets cling to a narrow bottle neck.', colors: ['#ce254b', '#570d2a', '#ff9678'], params: { count: 8, radius: 0.94, run: 0.16, grain: 0.4 } },
    caramelApple: { about: 'Thick golden caramel drips set around a round apple.', colors: ['#f2ae3c', '#8a4a13', '#ffe9a6'], params: { radius: 1.14, depth: 0.56, band: 0.22, run: 0.28, count: 6, dryTime: 0.62, grain: 0.32 } },
    condensation: { about: 'Pale cold dew beads gather around the lip and shrink away as they evaporate.', colors: ['#a8eeff', '#1f6480', '#f5feff'], params: { count: 8, radius: 1.62, depth: 0.6, band: 0.21, run: 0.09, dryTime: 0.38, grain: 0.25 }, parts: { crust: { off: true } } },
    inkRing: { about: 'Dark blue-black ink dries into a broad grainy ring inside a wide bowl with no drips down the side.', colors: ['#263b73', '#0c1229', '#5a78b8'], params: { radius: 1.86, depth: 0.74, band: 0.22, grain: 1.35, dryTime: 0.6, run: 0.09, count: 3 }, parts: { runs: { off: true } } },
    cocoaStain: { about: 'A matte cocoa-brown ring darkens slowly inside a mug with no drips down the outside.', colors: ['#5c2e17', '#211008', '#87552f'], params: { radius: 1.72, depth: 0.68, band: 0.22, grain: 1.3, dryTime: 0.66 }, parts: { runs: { off: true } } },
  },
  build(fx) {
    const { radius, depth, band, dryTime, count, run, grain } = fx.p as Record<Control, number>;
    const phase = fx.rand.range(0.1, 9.9);
    const box = radius / 0.77 * Math.sqrt(fx.intensity);
    const dry = (u: number) => clamp01((u - 0.105) / dryTime);
    const open = (u: number) => ease.smooth(clamp01(u / 0.12)) * (1 - ease.smooth(clamp01((u - 0.78) / 0.18)));
    const size = (u: number) => box * Math.min(1, 3 * open(u));
    const coat = { phase, dry, band, depth, run, count: Math.round(count), grain, open };
    // Tilt the rim mouth back so 0° looks into the rolled cup lip while 45° reveals stacked thickness.
    const rimFacing: [number, number, number] = [0, 0.68, 0.733];
    const atHeight = (d: number) => (u: number): [number, number, number] => {
      const sc = box * open(u) * d;
      return [0, rimFacing[1] * sc, rimFacing[2] * sc];
    };
    const film = { size, dur: duration, glow: 0, facing: rimFacing };
    // Four stepped rim slices form a solid rolled porcelain lip beneath the drying residue layers.
    for (const rz of [-0.12, -0.08, -0.04, 0] as const) {
      fx.shape(rimCoat, { ...film, name: 'rim', pos: atHeight(rz), color: 'secondary', color2: 'primary', color3: 'accent', p: { ...coat, layer: 0 } });
    }
    for (const [name, layer, height] of [['crust', 1, 0.016], ['syrup', 2, 0.032]] as const) {
      const tinted = fx.recoloured(name);
      fx.shape(rimCoat, { ...film, name, pos: atHeight(height), color: tinted ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
        p: { ...coat, layer, tint: tinted ? 1 : 0 } });
    }
    // Thick clinging amber drips hug the front wall across two tight layers.
    const runsTinted = fx.recoloured('runs');
    for (const dz of [-0.01, 0.024] as const) {
      fx.shape(rimCoat, { ...film, name: 'runs', pos: atHeight(dz), color: runsTinted ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
        p: { ...coat, layer: 4, tint: runsTinted ? 1 : 0 } });
    }
    fx.shape(rimCoat, { ...film, name: 'reflections', pos: atHeight(0.048), color: 'core', p: { ...coat, layer: 3 } });
    fx.sound('pop', { at: 0.09, volume: 0.23 });
  },
});
