import { defineEffect } from '../../core/index.ts';
import { wetFabric } from '../../shapes/wet-fabric-creases.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];
const duration = 2.1;

function drape(fx: Parameters<Builder>[0], calm: boolean) {
  const { reach, folds, travelSpeed, amplitude, bow, sheen } = fx.p as Record<'reach' | 'folds' | 'travelSpeed' | 'amplitude' | 'bow' | 'sheen', number>;
  const k = Math.sqrt(fx.intensity);
  const smooth = (t: number) => {
    const a = Math.min(1, Math.max(0, t));
    return a*a*(3 - 2*a);
  };
  const size = (u: number) => reach * k * smooth(u / 0.14) * smooth((0.96 - u) / 0.22);
  const soft = fx.look.edge > 0.2;
  const rippleSeed = fx.rand.range(0, 6.28);
  const phase = (u: number) => (calm ? 0.11 : 1) * travelSpeed * 6.28 * (1 - (1-u)**1.65);
  const lift = (u: number) => amplitude * (calm ? 0.55 : 1) * (1 - 0.64*smooth((u - 0.48)/0.42));
  const p = {
    folds, bow, sheen, seed: rippleSeed,
    // A sharp pull that loses speed as the soaked cloth settles.
    phase, lift,
  };
  // Tight layered cloth planes give the draped sheet body in 3D while keeping the 2D swatch exact.
  for (const cz of [-0.055, 0, 0.055] as const) {
    fx.shape(wetFabric, {
      name: 'cloth', facing: 'upright', pos: u => [0, 0, cz * size(u)], dur: duration, size,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, pass: 0 },
    });
  }
  // Travelling crease highlights lifted slightly proud on both faces of the cloth.
  for (const rz of [-0.085, 0.085] as const) {
    fx.shape(wetFabric, {
      name: 'creases', facing: 'upright', pos: u => [0, 0, rz * size(u)], dur: duration, size,
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0, p: { ...p, pass: 1 },
    });
  }
  // Billowing 3D wave ribbons hugging the upper and lower stitched hems in sync with the cloth shader.
  for (const hy of [-0.535, 0.535] as const) {
    fx.ribbon({
      name: 'creases', dur: duration,
      path: (s, u) => {
        const sc = size(u);
        const ph = phase(u);
        const lf = lift(u);
        const xFin = -0.82 + 1.64 * s;
        let xMat = xFin;
        let yMat = hy;
        let wave = 0;
        for (let i = 0; i < 2; i++) {
          const bend = bow * (yMat + 0.42 * Math.sin(4.4 * yMat + 2.9 * xMat + rippleSeed));
          const along = (xMat + bend) * folds * 3.5 - ph + rippleSeed;
          wave = Math.sin(along + 0.26 * Math.sin(2.0 * along + 2.8 * yMat));
          const rise = lf * (0.77 * wave + 0.23 * Math.sin(1.9 * along + 3.1 * yMat));
          yMat = hy + rise * (0.68 - 0.55 * yMat);
          xMat = xFin - 0.038 * Math.sin(yMat * 4.0 + rippleSeed) + 0.22 * rise;
        }
        const uvY = yMat - 0.105 * (1 - xMat * xMat) + 0.045 * xMat;
        const uvX = xMat - 0.055 * uvY;
        const z = 0.06 + lf * 1.9 * wave;
        return [uvX * sc, uvY * sc, z * sc];
      },
      width: (u) => 0.024 * size(u) * (size(u) > 0.05 ? 1 : 0),
      taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * s) ** 0.35,
      color: ['accent', 'core', 'accent'],
      alpha: (u) => (size(u) > 0.05 ? (soft ? 0.58 : 1) : 0),
      glow: soft ? 0.35 : 0,
      segments: 24,
    });
  }
  // Glossy water beads clinging proud off both sides of the billowing cloth.
  for (const bz of [-0.14, 0.14] as const) {
    fx.shape(wetFabric, {
      name: 'beads', facing: 'upright', pos: u => [0, 0, bz * size(u)], dur: duration, size,
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { ...p, pass: 2 },
    });
  }
  fx.sound('whoosh', { pitch: 0.72 });
}

export default defineEffect({
  id: 'liquid.wet-fabric-creases',
  title: 'Creases travelling along wet fabric',
  category: 'liquid',
  use: 'Centre on a soaked sheet as it is tugged, or hide the cloth to send wet folds across an existing garment.',
  find: {
    en: ['creases travel along wet fabric', 'wrinkles running across damp cloth', 'wet folds ripple', 'water beads on a billowing sheet', 'soaked sail pulled taut'],
    zh: ['湿布上移动的褶皱', '湿衣料起伏', '水珠随布面波动', '拉动湿床单'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 1.65, extentMax: 2.15,
  kind: 'deform', objects: ['cloth'],
  params: {
    reach: { default: 1.65, min: 1.1, max: 2.15, about: 'Half size of the draped cloth and its moving wrinkles.' },
    folds: { default: 3.4, min: 1.8, max: 5, about: 'Number of creases packed along the cloth.' },
    travelSpeed: { default: 2.55, min: 1.1, max: 3.8, about: 'How many crests pass a stitch before the pull dies away.' },
    amplitude: { default: 0.105, min: 0.035, max: 0.16, about: 'How far each wave lifts the hem and the beads riding it.' },
    bow: { default: 0.19, min: 0.04, max: 0.37, about: 'How much each crease curves across the grain.' },
    sheen: { default: 0.68, min: 0.25, max: 1, about: 'Size of the clinging drops and breadth of the reflected streaks.' },
  },
  variants: {
    heavyCanvas: { about: 'A few deep slow bends pull at waterlogged canvas.', speed: 0.74, params: { folds: 1.95, travelSpeed: 1.4, amplitude: 0.15, sheen: 0.32 } },
    satin: { about: 'Fine bright ripples race along slick satin.', speed: 1.22, params: { folds: 4.8, bow: 0.09, amplitude: 0.055, sheen: 1 }, colors: ['#9c69ce', '#311e56', '#ffb3e2'] },
    sleeve: { about: 'A narrow strip of drenched sleeve twists under a tug.', stretch: [1, 0.56], params: { bow: 0.36, folds: 2.7, reach: 1.3 }, colors: ['#369ca6', '#123950', '#94efe2'] },
    ironedRings: { about: 'Dense circular wrinkles in damp linen flatten as a slow pressing pass smooths them away.', speed: 0.7, params: { folds: 4.2, bow: 0.37, amplitude: 0.038, travelSpeed: 1.1, sheen: 0.4, reach: 1.5 }, colors: ['#ded5c2', '#6e6455', '#fbf5e6'] },
    wetsuitSheen: { about: 'Bright wet highlights sweep fast across a taut, dark neoprene wetsuit panel.', speed: 1.25, stretch: [0.64, 1.28], params: { folds: 2.8, bow: 0.04, amplitude: 0.035, sheen: 1, travelSpeed: 3.8 }, colors: { primary: '#102436', secondary: '#040a10', accent: '#aee6ff', core: '#ffffff' }, parts: { beads: { off: true } } },
    stripedShirt: { about: 'Bright wet glints run down the bold vertical stripes of a taut, soaked shirt.', speed: 1.12, stretch: [0.84, 1.22], params: { reach: 1.5, folds: 5, bow: 0.05, amplitude: 0.05, travelSpeed: 2.8, sheen: 1 }, colors: { primary: '#eefaff', secondary: '#0f3557', accent: '#8ff2ff', core: '#ffffff' }, parts: { beads: { off: true } } },
  },
  build(fx) { drape(fx, false); },
  reduced(fx) { drape(fx, true); },
});
