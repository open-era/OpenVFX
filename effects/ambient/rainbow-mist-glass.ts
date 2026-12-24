import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { mistPane, prismBreath, prismDew } from '../../shapes/rainbow-mist-glass.ts';

export default defineEffect({
  id: 'ambient.rainbow-mist-glass',
  title: 'Rainbow mist settling on glass',
  category: 'ambient',
  use: 'Place at the centre of a cold window when iridescent vapour rolls onto it and condenses into beads.',
  find: {
    en: ['rainbow mist settling on glass', 'iridescent condensation', 'prismatic fog on a window', 'multicolour vapour collecting on a pane', 'rainbow dew on glass'],
    zh: ['彩虹雾凝结在玻璃上', '窗玻璃上的彩色水汽', '虹彩雾气', '玻璃上的露珠'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.8, extent: 2.2, extentMax: 3,
  kind: 'fog', objects: ['pane'], elemental: true,
  params: {
    radius: { default: 2.2, min: 1.4, max: 3, about: 'Half size of the glass and the mist together.' },
    rim: { default: 0.023, min: 0.012, max: 0.048, about: 'Thickness of the polished bevel.' },
    settle: { default: 0.47, min: 0.28, max: 0.64, about: 'Fraction of the play before the vapour spreads flat.' },
    curl: { default: 1, min: 0.35, max: 1.6, about: 'Turbulence of the mist edge and the colours within it.' },
    bands: { default: 1.3, min: 0.7, max: 2.4, about: 'Frequency of the spectral folds across the mist.' },
    cells: { default: 13, min: 8, max: 20, about: 'Number of condensation sites across the pane.' },
    bead: { default: 1, min: 0.65, max: 1.3, about: 'Diameter of each droplet relative to the spacing.' },
  },
  variants: {
    fineDew: { about: 'A slowly clouding window covered in tiny beads.', speed: 0.77, params: { cells: 20, bead: 0.79, curl: 0.45, settle: 0.61 } },
    sunshower: { about: 'A quick gust of warm mist leaves large drops on the pane.', colors: ['#ff7174', '#9340c7', '#ffda67'], params: { cells: 9, bead: 1.28, bands: 0.85, settle: 0.29 } },
    seaGlass: { about: 'Narrow cool ribbons curl over a thick glass edge.', colors: ['#40ead4', '#2169ae', '#bdff93'], params: { bands: 2.3, rim: 0.045, curl: 1.5 } },
    inwardFade: { about: 'A bright rainbow mist clears away band by band from the outer edge inward.', colors: ['#ff4d8d', '#ffd84a', '#4cc9ff'], speed: 0.55, glow: 1.2, params: { bands: 2.4, curl: 0.35, settle: 0.64, cells: 11, bead: 1.12 } },
    rimGlow: {
      about: 'A rainbow glow runs around the thick bevel of the glass rim, with the mist and dew cleared away.',
      colors: ['#ff4fa3', '#4fd8ff', '#ffe066'],
      glow: 1.4,
      speed: 0.85,
      params: { rim: 0.048 },
      parts: { pane: { brightness: 1.2 }, mist: { off: true }, dew: { off: true } },
    },
  },
  build(fx) {
    const { radius, rim, settle, curl, bands, cells, bead } = fx.p as Record<'radius' | 'rim' | 'settle' | 'curl' | 'bands' | 'cells' | 'bead', number>;
    const phase = fx.rand.next();
    const size = radius * Math.sqrt(fx.intensity);
    const contact = (u: number) => ease.out(clamp01(u / settle));
    const end = keys([0, 1], [0.91, 1], [0.98, 0]);
    fx.shape(mistPane, {
      name: 'pane', dur: 2.8, size: u => size * end(u), color: 'primary', color2: 'secondary', color3: 'core',
      p: { rim, reveal: keys([0, 0], [0.13, 1], [0.73, 1], [0.93, 0]) },
    });
    fx.shape(prismBreath, {
      name: 'mist', dur: 2.8, size: u => size * end(u), color: 'primary', color2: 'secondary', color3: 'accent',
      p: { phase, curl, bands, contact, spectrum: fx.recoloured('mist') ? 0 : 1,
        veil: keys([0, 0], [0.16, 1], [settle, 1], [0.68, 0.87], [0.89, 0]) },
    });
    fx.shape(prismDew, {
      name: 'dew', dur: 2.8, size: u => size * end(u), color: 'secondary', color2: 'accent', color3: 'core',
      p: { phase, cells, bead, wet: u => clamp01((u - 0.12) / (settle + 0.04)), dry: u => clamp01((u - 0.64) / 0.29) },
    });
    fx.sound('rain', { at: 0.18, volume: 0.21 });
  },
});
