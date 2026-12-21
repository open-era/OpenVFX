import { defineEffect, ease } from '../../core/index.ts';
import { cottonSleeve, cottonTuft } from '../../shapes/cotton-surge.ts';

export default defineEffect({
  id: 'ambient.cotton-surge',
  title: 'Cotton surging through a fabric tube',
  category: 'ambient',
  use: 'Centre on a stuffing chute and aim along the feed direction as a plug of cotton shoots through the cloth.',
  find: {
    en: ['cotton surging through fabric tube', 'stuffing bulge moving down a sleeve', 'wadding pushed through cloth', 'stuffing machine', 'fabric tube swelling around cotton'],
    zh: ['棉花涌过布管', '布套充棉', '棉絮挤过布筒', '填充棉移动鼓包', '充棉机'],
  },
  events: ['projectile.fire'],
  timing: 'once',
  duration: 1.65,
  extent: 2.85,
  extentMax: 3.7,
  kind: 'pathpulse',
  objects: ['sleeve', 'hems'],
  params: {
    length: { default: 2.5, min: 1.75, max: 3.1, about: 'Half-length of the sleeve panel before the ends are turned in.' },
    girth: { default: 0.29, min: 0.2, max: 0.37, about: 'Resting radius of the empty tube.' },
    loft: { default: 0.44, min: 0.24, max: 0.5, about: 'Extra radius where the cotton presses against the fabric.' },
    breadth: { default: 0.31, min: 0.21, max: 0.42, about: 'Length of the cotton plug relative to the tube.' },
    sag: { default: 0.15, min: 0.02, max: 0.26, about: 'Downward bow in the middle of the suspended cloth.' },
    stitches: { default: 18, min: 8, max: 28, about: 'Number of running stitches along each turned edge.' },
    transit: { default: 0.69, min: 0.49, max: 0.77, about: 'Share of the play spent pushing the cotton through the tube.' },
  },
  variants: {
    overstuffed: { about: 'A wide, slow roll stretches a slack sleeve to its limit.', speed: 0.8, params: { loft: 0.5, breadth: 0.41, sag: 0.25, girth: 0.36, transit: 0.76 } },
    quickFeed: { about: 'A short plug darts down a narrow taut feed tube.', speed: 1.25, params: { breadth: 0.22, girth: 0.21, transit: 0.5, sag: 0.04, stitches: 25 } },
    denim: { about: 'A short indigo sleeve with contrasting gold seams carries a cream tuft.', colors: ['#4889bd', '#203562', '#f0b85c', '#fff8e7'], params: { length: 1.85, stitches: 10, loft: 0.38 } },
  },
  build(fx) {
    const { length, girth, loft, breadth, sag, stitches, transit } = fx.p as Record<
      'length' | 'girth' | 'loft' | 'breadth' | 'sag' | 'stitches' | 'transit', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const quiet = fx.reduced;
    const progress = (u: number) => Math.max(0, Math.min(1, (u - 0.092) / transit));
    const centre = (u: number) => {
      const t = progress(u);
      return (quiet ? 0.48 : 1.74) * (0.58 * t + 0.42 * ease.smooth(t) - 0.5);
    };
    const close = (u: number) => ease.smooth(Math.max(0, Math.min(1, (0.99 - u) / 0.19)));
    const open = (u: number) => ease.outCubic(Math.min(1, u / 0.12)) * close(u);
    const width = (u: number) => k * length * (0.76 + 0.24 * open(u));
    const height = (u: number) => k * open(u);
    const load = (u: number) => ease.smooth(Math.min(1, u / 0.135)) * ease.smooth(Math.max(0, Math.min(1, (1.14 - (u - 0.092) / transit) / 0.19)));
    const pressure = (u: number) => loft * load(u) * (quiet ? 0.72 : 1);
    const profile = { centre, girth, loft: pressure, breadth, sag, phase, stitches: Math.round(stitches) };
    // Cylindrical 3D path matching the sleeve's sag and travelling bulge so ribbons, cotton and hems wrap in depth.
    const sleeveY = (xn: number): number => sag * (1.5 * xn * xn - 0.5) + 0.025 * Math.sin(7 * xn + phase);
    const bulgeR = (xn: number, u: number): number => {
      const z = (xn - centre(u)) / breadth;
      return girth + pressure(u) * Math.exp(-1.32 * z * z);
    };
    const tubePath = (yScale: number, zScale: number) => (s: number, u: number): [number, number, number] => {
      const xn = (s * 2 - 1) * 0.78;
      const w = width(u);
      const h = height(u);
      const r = bulgeR(xn, u) * h;
      return [xn * w, h * sleeveY(xn) + r * yScale, r * zScale];
    };
    const cottonPos = (zOff: number) => (u: number): [number, number, number] => {
      const x = centre(u);
      return [x * width(u), height(u) * sleeveY(x), zOff * height(u)];
    };
    const cottonSize: [(u: number) => number, (u: number) => number] = [
      (u) => width(u) * breadth * load(u),
      (u) => k * (girth + loft * (quiet ? 0.72 : 1)) * 0.96 * load(u),
    ];
    const scaledCotton = (factor: number): [(u: number) => number, (u: number) => number] => [
      (u) => cottonSize[0](u) * factor,
      (u) => cottonSize[1](u) * factor,
    ];
    const bandW = (base: number) => (u: number): number => base * k * open(u);
    const seamW = (u: number): number => 0.095 * k * open(u);
    const ribbonAlpha = (u: number): number => (u < 0.9 ? 1 : Math.max(0, (0.975 - u) / 0.075));

    fx.shape(cottonSleeve, {
      name: 'sleeve', pos: [0, 0, -0.32 * k], facing: 'upright', size: [width, height], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: profile,
    });
    // Rear cloth wall and upper/lower back arches curving behind the travelling bulge.
    fx.ribbon({
      name: 'sleeve', path: tubePath(0, -1.05), width: bandW(0.28), taper: () => 1, segments: 24,
      color: ['secondary', 'primary', 'secondary'], alpha: ribbonAlpha, glow: 0,
    });
    fx.ribbon({
      name: 'sleeve', path: tubePath(0.76, -0.64), width: bandW(0.14), taper: () => 1, segments: 24,
      color: ['secondary', 'primary', 'secondary'], alpha: ribbonAlpha, glow: 0,
    });
    fx.ribbon({
      name: 'sleeve', path: tubePath(-0.76, -0.64), width: bandW(0.14), taper: () => 1, segments: 24,
      color: ['secondary', 'primary', 'secondary'], alpha: ribbonAlpha, glow: 0,
    });
    // Layered and crossed tufts give the moving batting real volume from every camera angle.
    fx.shape(cottonTuft, {
      name: 'cotton', pos: cottonPos(-0.18), facing: 'upright', size: scaledCotton(0.86),
      color: 'primary', color2: 'secondary', color3: 'secondary', glow: 0,
      p: { phase: phase + 0.4, roll: u => (quiet ? 0.15 : 1.65) * progress(u) - 0.3, fuzz: 0.095 },
    });
    fx.shape(cottonTuft, {
      name: 'cotton', pos: cottonPos(0), facing: [0.65, 0, 0.76], size: scaledCotton(0.86),
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { phase: phase + 1.1, roll: u => (quiet ? 0.15 : 1.65) * progress(u) + 0.5, fuzz: 0.095 },
    });
    fx.shape(cottonTuft, {
      name: 'cotton', pos: cottonPos(0), facing: [-0.65, 0, 0.76], size: scaledCotton(0.86),
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { phase: phase + 2.2, roll: u => (quiet ? 0.15 : 1.65) * progress(u) - 0.6, fuzz: 0.095 },
    });
    fx.shape(cottonTuft, {
      name: 'cotton', pos: cottonPos(0), facing: 'upright', size: cottonSize,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { phase, roll: u => (quiet ? 0.15 : 1.65) * progress(u), fuzz: 0.095 },
    });
    // Front stitched selvages and 3D hem bands bowing forward around the cotton plug.
    fx.ribbon({
      name: 'hems', path: tubePath(0.66, 0.74), width: seamW, taper: () => 1, segments: 24,
      color: ['accent', 'primary', 'accent'], alpha: ribbonAlpha, glow: 0,
    });
    fx.ribbon({
      name: 'hems', path: tubePath(-0.66, 0.74), width: seamW, taper: () => 1, segments: 24,
      color: ['accent', 'primary', 'accent'], alpha: ribbonAlpha, glow: 0,
    });
    fx.shape(cottonSleeve, {
      name: 'hems', pos: [0, 0, 0.34 * k], facing: 'upright', size: [width, height], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...profile, front: 1 },
    });
    fx.sound('hit', { at: fx.duration * (0.092 + transit * 0.94), pitch: 0.76, volume: 0.22 });
  },
});
