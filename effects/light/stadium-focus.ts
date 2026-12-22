import { defineEffect } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { stadiumGlint, stadiumHousing, stadiumOrb } from '../../shapes/light-stadium-focus.ts';

function smooth(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.stadium-focus',
  title: 'Stadium lights coming into focus',
  category: 'light',
  kind: 'lamprow',
  objects: ['housing'],
  use: 'Place at the centre of a floodlight bank as the camera finds focus before a night match.',
  find: {
    en: ['stadium light orbs sharpening', 'floodlights coming into focus', 'arena bokeh focus pull', 'sports lights resolving into a grid', 'stadium rack focus'],
    zh: ['体育场灯光对焦', '球场灯光从模糊到清晰', '泛光灯阵', '夜场光斑逐渐清晰'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 1.6,
  extent: 2.45,
  extentMax: 3.95,
  params: {
    columns: { default: 5, min: 3, max: 7, about: 'Number of lamps across the bank.' },
    rows: { default: 3, min: 2, max: 4, about: 'Number of tiers of floodlights.' },
    pitch: { default: 0.74, min: 0.54, max: 0.88, about: 'Distance between adjacent lens centres.' },
    blur: { default: 1.04, min: 0.78, max: 1.35, about: 'Initial defocused orb size in lamp spacings.' },
    lens: { default: 0.47, min: 0.34, max: 0.56, about: 'Size of each resolved lamp relative to its socket.' },
    lock: { default: 0.54, min: 0.37, max: 0.66, about: 'Fraction of the shot at which the central row reaches focus.' },
    flare: { default: 1.19, min: 0.62, max: 1.63, about: 'Length of the diffraction rays as focus locks.' },
    tilt: { default: 0.13, min: -0.22, max: 0.32, about: 'Angle of the floodlight tray in radians.' },
  },
  variants: {
    nightFinal: { about: 'A wide blue-white stadium bank snaps into focus for kickoff.', colors: ['#69ceff', '#414ea2', '#b6f6ff', '#ffffff'], params: { columns: 7, rows: 3, lock: 0.39, tilt: -0.13, pitch: 0.65 } },
    trainingPitch: { about: 'Two short rows of warm lamps resolve slowly on a local training ground.', colors: ['#ffb850', '#ad5527', '#ffe89b', '#fff8db'], params: { rows: 2, columns: 3, blur: 1.26, lock: 0.65, flare: 0.77 }, speed: 0.85 },
    floatingLights: { about: 'A square cluster of bare lights sharpens over an existing fixture.', parts: { housing: { off: true } }, params: { tilt: 0, columns: 4, rows: 4, lens: 0.54, flare: 1.55 }, hue: 74 },
    viewfinderFocus: { about: 'A cold green camera viewfinder grid sharpens from soft green haze into a crisp focus lock.', colors: ['#9dffc8', '#123d2e', '#d8ffea', '#ffffff'], params: { columns: 7, rows: 4, pitch: 0.54, blur: 1.35, lens: 0.36, lock: 0.37, flare: 0.86, tilt: 0 }, glow: 0.85 },
    mistBloom: { about: 'A pale floodlight bank blooms through thick mist as wide soft haloes swallow the resolving lamps.', colors: ['#a6d9ec', '#406a80', '#e2f6ff', '#ffffff'], params: { columns: 5, rows: 3, blur: 1.35, lens: 0.34, lock: 0.66, flare: 0.62, tilt: 0.06 }, speed: 0.7, glow: 2.1, parts: { bloom: { size: 1.65, glow: 1.8 }, rays: { opacity: 0.3 } } },
  },
  build(fx) {
    const { columns, rows, pitch, blur, lens, lock, flare, tilt } = fx.p as Record<
      'columns' | 'rows' | 'pitch' | 'blur' | 'lens' | 'lock' | 'flare' | 'tilt', number>;
    const nx = Math.round(columns), ny = Math.round(rows);
    const step = pitch * Math.sqrt(fx.intensity);
    const c = Math.cos(tilt), s = Math.sin(tilt);
    const flat = fx.look.solid > 0;
    const exit = (u: number) => 1 - smooth((u - 0.75) / 0.21);
    const focus = (u: number) => smooth((u - 0.09) / (lock - 0.09));
    const tray = (u: number) => smooth((focus(u) - 0.38) / 0.62) * (1 - smooth((u - 0.74) / 0.15));
    fx.shape(stadiumHousing, {
      name: 'housing', size: [(nx * 0.5 + 0.17) * step, (ny * 0.5 + 0.17) * step], rot: tilt,
      color: 'secondary', color2: 'primary', color3: 'accent', alpha: flat ? u => tray(u) > 0 ? 1 : 0 : tray, glow: 0,
      p: { columns: nx, rows: ny, reveal: flat ? tray : 1 },
    });

    // Each tier shares a focal plane. One quad resolves all of its sockets together.
    const span = (nx - 1) / 2 + blur * 1.15;
    const accentRow = Math.floor(fx.rand.next() * ny);
    const tiers = Array.from({ length: ny }, (_, i) => {
      const y = i - (ny - 1) / 2;
      const pos: [number, number] = [-step * y * s, step * y * c];
      const lag = -0.09 * y / ny + 0.026 * (fx.rand.next() - 0.5);
      const phase = 6.28 * fx.rand.next();
      const sharp = (u: number) => focus(u - lag);
      const defocus = flat ? 0.69 + (blur - 0.78) * 0.3 : blur;
      const radius = (u: number) => (defocus * (1 - sharp(u)) + lens * sharp(u)) * exit(u);
      return { pos, lag, phase, sharp, radius };
    });
    for (const { pos, radius } of tiers) {
      fx.shape(glow, {
        name: 'bloom', pos, rot: tilt, size: [step * span, u => step * radius(u) * 1.44], color: 'secondary',
        alpha: u => 0.52 * exit(u), glow: 0.7, p: { radius: 0.99, power: 1.65 },
      });
    }
    for (const [i, { pos, phase, sharp, radius }] of tiers.entries()) {
      fx.shape(stadiumOrb, {
        name: 'lenses', pos, size: [step * span, u => step * radius(u) * 1.15], rot: tilt,
        color: i === accentRow ? 'accent' : 'primary', color2: 'secondary', color3: 'core', glow: 0.42,
        alpha: flat ? 1 : u => (0.64 + 0.36 * smooth(u / 0.13)) * exit(u),
        p: { focus: sharp, flat: flat ? 1 : 0, columns: nx, span, radius, phase },
      });
    }
    for (const { pos, lag, phase } of tiers) {
      const x = step * (Math.floor(nx * fx.rand.next()) - (nx - 1) / 2);
      const shine = (u: number) => step * flare * smooth((u - lock - lag + 0.14) / 0.14)
        * (1 - smooth((u - lock - lag) / 0.23)) * exit(u);
      fx.shape(stadiumGlint, {
        name: 'rays', pos: [pos[0] + c * x, pos[1] + s * x], rot: tilt + 0.09 * Math.sin(phase),
        size: [shine, u => shine(u) * 0.69], color: 'core', color2: 'accent', glow: 0.78,
      });
    }
    fx.sound('whoosh', { at: 0.05, volume: 0.18, pitch: 1.24 });
    fx.sound('sparkle', { at: 1.6 * lock, volume: 0.24, pitch: 1.32 });
  },
});
