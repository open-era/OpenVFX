import { defineEffect } from '../../core/index.ts';
import { pleatedSilk } from '../../shapes/cloth-fold-glint.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function drape(fx: Builder, calm: boolean) {
  const {
    span = 0.8, length = 0.78, folds = 3.6, billow = 0.65,
    gather = 0.12, beam = 0.42, crossing = 0.62, hem = 0.09,
  } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const smooth = (x: number) => {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  };
  const open = (u: number) => smooth(u / 0.17) * smooth((0.95 - u) / 0.28);
  const pull = (u: number) => smooth((u - 0.13) / 0.41);
  // 3D depth: the drape hangs upright in space. Its four passes lie on vertical planes at
  // slightly different depths and yaw, so the body, woven hem, sheen and glint separate in
  // parallax, and the highlight drifts toward the viewer as it crosses the folds. The cloth
  // sways in depth with the billow; the 2D view still reads the same x/y projection.
  const sway = (u: number) => (calm ? 0.28 : 1) * 0.045 * Math.sin(2.2 * Math.PI * u + 0.55);
  const lift = (u: number) => smooth((u - 0.1) / crossing);
  const common = {
    dur: 1.6,
    size: (u: number) => k * open(u),
    glow: 0,
  };
  const surface = {
    span, length, folds, hem, beam, pouch: gather,
    gather: (u: number) => gather * (calm ? 0.9 : 0.22 + 0.78 * pull(u)),
    curl: (u: number) => billow * (calm ? 0.16 : Math.sin(7 * u - 0.65) * (1 - 0.5 * u)),
    sweep: (u: number) => (calm ? 0.26 : 1.4) * (2 * smooth((u - 0.1) / crossing) - 1),
    light: (u: number) => smooth((u - 0.08) / 0.2) * smooth((0.78 - u) / 0.22),
  };
  fx.shape(pleatedSilk, {
    ...common, name: 'cloth', color: 'secondary', color2: 'primary', color3: 'accent',
    pos: (u) => [0, 0, -0.10 + sway(u)], facing: [-0.07, 0, 0.9975],
    p: { ...surface, pass: 0 },
  });
  fx.shape(pleatedSilk, {
    ...common, name: 'selvedge', color: 'accent', color2: 'secondary', color3: 'primary',
    pos: (u) => [0, 0, -0.05 + sway(u)], facing: [-0.065, 0, 0.9979],
    p: { ...surface, pass: 1 },
  });
  fx.shape(pleatedSilk, {
    ...common, name: 'sheen', color: 'primary', color2: 'core', color3: 'accent',
    pos: (u) => [0, 0, 0.015 + sway(u) + 0.02 * lift(u)], facing: [0.025, 0, 0.9997],
    p: { ...surface, pass: 2 },
  });
  fx.shape(pleatedSilk, {
    ...common, name: 'glint', color: 'core', color2: 'primary', color3: 'accent',
    pos: (u) => [0, 0, 0.05 + sway(u) + 0.03 * lift(u)], facing: [0.06, 0, 0.9982],
    p: { ...surface, pass: 3 },
  });
  fx.sound('whoosh', { at: 0.12, volume: 0.18, pitch: 1.3 });
}

export default defineEffect({
  id: 'light.cloth-fold-glint',
  title: 'Cloth fold catching bright light',
  category: 'light',
  use: 'Place at the centre of a swatch, cape or hanging drape as its folds turn into the light.',
  find: {
    en: ['cloth fold catching bright light', 'satin highlight', 'silk folds glint', 'sunlight on drapery', 'shimmering pleated fabric'],
    zh: ['布料褶皱反光', '丝绸高光', '缎面闪光', '帷幔光泽'],
  },
  events: ['ui.select'],
  timing: 'once', duration: 1.6, extent: 1, extentMax: 1.2,
  kind: 'sweep', objects: ['cloth', 'selvedge'],
  params: {
    span: { default: 0.8, min: 0.5, max: 0.9, about: 'Half width of the hanging cloth.' },
    length: { default: 0.78, min: 0.52, max: 0.86, about: 'Half the drop from the upper edge to the hem.' },
    folds: { default: 3.6, min: 2, max: 6, about: 'Number of raised pleats across the fabric.' },
    billow: { default: 0.65, min: 0.15, max: 1, about: 'Sideways curl of the loose folds as they settle.' },
    gather: { default: 0.12, min: 0, max: 1, about: 'Tightness of the upper gathers, from a flat drape at 0 to a tied pouch at 1.' },
    beam: { default: 0.42, min: 0.24, max: 0.72, about: 'Width of the light crossing the folds.' },
    crossing: { default: 0.62, min: 0.4, max: 0.78, about: 'Fraction of the play taken by the travelling light.' },
    hem: { default: 0.09, min: 0.05, max: 0.18, about: 'Depth of the woven border at the lower edge.' },
  },
  variants: {
    greenStreetlight: {
      about: 'A green streetlight flashes across the folds of a coat without covering the fabric underneath.',
      colors: ['#20d66d', '#085438', '#61ff80', '#83ff9a'], speed: 1.65,
      parts: { cloth: { off: true }, selvedge: { off: true }, glint: { opacity: 0.45 } },
      params: { span: 0.65, length: 0.69, folds: 2.85, gather: 0.3, billow: 0.48, beam: 0.46, crossing: 0.56 },
    },
    drawstring: {
      about: 'A gold cord cinches the neck of a wine-red cloth bag into tight folds.',
      colors: ['#bc3454', '#471334', '#ffbd50', '#ffeac4'],
      params: { gather: 1, folds: 5, span: 0.66, length: 0.84, hem: 0.06, crossing: 0.75 },
    },
    moonSilk: {
      about: 'Slow silver light rolls over two broad folds of blue silk.',
      colors: ['#6888d4', '#112050', '#9cdaff', '#f8feff'], speed: 0.74,
      params: { folds: 2.3, beam: 0.68, length: 0.56, billow: 0.98, gather: 0 },
    },
    giltPleats: {
      about: 'A narrow glint skips quickly over densely pleated cloth with a deep brocade hem.',
      colors: ['#d67821', '#53213d', '#ffcc54', '#fff9db'], speed: 1.22,
      params: { folds: 5.8, hem: 0.17, crossing: 0.47, beam: 0.28, span: 0.88, billow: 0.25 },
    },
    checkeredBlanket: {
      about: 'A red-and-cream checked picnic blanket ripples as a warm diagonal band of sunlight sweeps across it.',
      colors: ['#c93c3c', '#f9edda', '#a52b2d', '#ffedb8'],
      params: { span: 0.88, length: 0.56, folds: 3.2, billow: 0.5, gather: 0, hem: 0.1, beam: 0.52, crossing: 0.74 },
      parts: {
        cloth: { rotation: 0.62 },
        selvedge: { rotation: 0.62 },
        sheen: { rotation: 2.1908, stretch: [0.602, 1.66], size: 0.8, colors: ['#ffdf9f', '#ffefc4', '#ffc266'] },
        glint: { rotation: 2.1908, stretch: [0.602, 1.66], size: 0.8, colors: ['#ffecb5', '#ffcb70', '#ffdc95'] },
      },
    },
    pressedSeam: {
      about: 'A crisp white glint runs down the single pressed crease of a flat ironed linen panel.',
      colors: ['#b9c3d1', '#6f7b8f', '#f4f7fb', '#ffffff'],
      params: { span: 0.88, length: 0.86, folds: 2, billow: 0.15, gather: 0, beam: 0.24, crossing: 0.78, hem: 0.05 },
    },
    embroideredHem: {
      about: 'A glowing band of light sweeps along the gold embroidered hem of dark pleated cloth.',
      colors: ['#ffc94d', '#7a4210', '#ffdf8a', '#fff6dd'],
      params: { folds: 5.6, hem: 0.18, length: 0.78, span: 0.84, billow: 0.55, gather: 0.12, beam: 0.34, crossing: 0.72 },
      parts: {
        cloth: { colors: ['#1a2440', '#31456e', '#4a5d8c'] },
        selvedge: { colors: ['#ffc94d', '#7a4210', '#ffcf66', '#ffffff'] },
        sheen: { colors: ['#ffcf66', '#7a4210', '#ffe9b0', '#fff9e6'], stretch: [1, 0.09], offset: [0, -0.63] },
        glint: { colors: ['#ffcf66', '#7a4210', '#ffe9b0', '#fffbe8'], stretch: [1, 0.09], offset: [0, -0.63], opacity: 0.85 },
      },
    },
    sunlitSail: {
      about: 'A broad cream canvas sail bellies and leans in the wind while a warm band of sunlight sweeps across it.',
      colors: ['#f2e7cb', '#a89573', '#ffe8a6', '#fffdf2'],
      speed: 1.08,
      params: { span: 0.88, length: 0.86, folds: 2, billow: 1, gather: 0, hem: 0.05, beam: 0.42, crossing: 0.72 },
      parts: {
        cloth: { rotation: 0.31, stretch: [0.84, 1.12] },
        sheen: { rotation: 0.31, stretch: [0.84, 1.12], colors: ['#fff1c0', '#fffbe6', '#ffd47a'] },
        glint: { rotation: 0.31, stretch: [0.84, 1.12], colors: ['#fff7d8', '#ffe4a4', '#fff1c0'] },
        selvedge: { off: true },
      },
    },
    rulerPleats: {
      about: 'A pale measuring strip with dark graduations runs along the hem while the cloth opens into even pleats.',
      colors: ['#e8dec6', '#8f8168', '#355f8c', '#ffffff'],
      params: { span: 0.88, length: 0.84, folds: 4.4, billow: 0.15, gather: 0, beam: 0.36, crossing: 0.7, hem: 0.18 },
      parts: {
        selvedge: { colors: ['#f2dfa0', '#2e2b26', '#fff6cf', '#ffffff'] },
      },
    },
  },
  build(fx) { drape(fx, false); },
  reduced(fx) { drape(fx, true); },
});
