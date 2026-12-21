import { defineEffect } from '../../core/index.ts';
import { tubeOptics, tubeWall } from '../../shapes/glass-tube-refraction.ts';

export default defineEffect({
  id: 'light.glass-tube-refraction', category: 'light', title: 'Light bending through glass tubes',
  use: 'Center on an optical puzzle or spell focus as a ray passes through hollow glass tubes and splits into a fan of color.',
  find: {
    en: ['light bending through glass tubes', 'beam refracting through cylinders', 'glass tube refraction', 'split light ray', 'spectral fan through lenses'],
    zh: ['光线穿过玻璃管发生折射', '玻璃管折光', '圆柱透镜分光', '彩色光束折射'],
  },
  events: ['spell.cast', 'charge.release'], kind: 'lightcast', objects: ['tubes'], elemental: true,
  timing: 'once', duration: 2, extent: 2.8, extentMax: 3.5,
  params: {
    count: { default: 3, min: 2, max: 6, about: 'Number of hollow lenses in the path of the ray.' },
    reach: { default: 2.8, min: 2.1, max: 3.5, about: 'Half the span of the optical assembly including the emerging light.' },
    height: { default: 0.56, min: 0.42, max: 0.72, about: 'Half-height of the tubes relative to the reach.' },
    thickness: { default: 0.64, min: 0.42, max: 0.82, about: 'Fraction of the spacing occupied by each tube.' },
    bend: { default: 0.14, min: 0.07, max: 0.2, about: 'Deflection to either side of the central axis at successive walls.' },
    spread: { default: 0.31, min: 0.14, max: 0.45, about: 'Half-width of the spectrum at the exit relative to the reach.' },
    width: { default: 0.035, min: 0.018, max: 0.06, about: 'Half-width of the incident shaft as a fraction of reach.' },
    travel: { default: 0.37, min: 0.24, max: 0.5, about: 'Fraction of the play the leading edge takes to cross the lenses.' },
    fin: { default: 0, min: 0, max: 1, about: 'Curvature and taper of the lenses, from straight tubes at 0 to gill folds at 1.' },
  },
  variants: {
    rainbowGills: {
      about: 'Rainbow light bends through a comb of curved gills and spreads into a broad spectrum.',
      params: { fin: 1, count: 6, bend: 0.085, spread: 0.45, thickness: 0.76, height: 0.64 },
      colors: ['#ff3828', '#55fa85', '#6543ff', '#ffefa6'],
      parts: { tubes: { colors: ['#334289', '#63e5d9', '#ef85ff'] } },
    },
    emberPair: {
      about: 'Two short, thick lenses redirect an amber beam for a quick firing cue.',
      colors: ['#ff8c22', '#c02c36', '#ffee62'], speed: 1.3,
      params: { count: 2, height: 0.43, thickness: 0.79, width: 0.055, spread: 0.16, bend: 0.19 },
    },
    iceNeedles: {
      about: 'A fine blue ray picks its way slowly through five slender ice tubes.',
      colors: ['#36caff', '#3652ba', '#78ffe0'], speed: 0.8,
      params: { count: 5, thickness: 0.45, height: 0.7, travel: 0.49, width: 0.021, bend: 0.1 },
    },
  },
  build(fx) {
    const { count, reach, height, thickness, bend, spread, width, travel, fin } = fx.p as
      Record<'count' | 'reach' | 'height' | 'thickness' | 'bend' | 'spread' | 'width' | 'travel' | 'fin', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced ? 1 : 0;
    const n = Math.round(count);
    const p = { count: n, height, thickness, bend, spread, width, travel, fin, phase, calm };
    const radius = reach * Math.sqrt(fx.intensity);
    const env = (u: number) => Math.min(1, u / 0.1, Math.max(0, (0.96 - u) / 0.13));
    const size = (u: number) => radius * env(u);
    const lens = { dur: 2, size };
    // 3D-first: the hollow glass tubes are the main subject, so each lens is designed in space as its own
    // upright plate: the row bows in depth (outer tubes step toward the viewer) and every tube turns a little
    // toward the focal point in front, while the incident ray, its spectral fan and the wall flares share the
    // centre plane. Each cell keeps the original drawing untouched, so the 2D projection stays exactly the same.
    const pitch = 1.06 / n;
    const k = radius / 1.18;
    const mid = (n - 1) / 2;
    const depth = 0.13 * radius;
    const turn = 0.28;
    const lightZ = 0.05 * radius;
    const tube = (i: number) => {
      const cx = -0.59 + (i + 0.5) * pitch;
      const rise = 0.055 * Math.sin(4.8 * cx + phase);
      const left = i === 0 ? -1.18 : -0.59 + i * pitch;
      const right = i === n - 1 ? 1.18 : -0.59 + (i + 1) * pitch;
      const xc = (left + right) / 2;
      const hw = (right - left) / 2;
      const t = n > 1 ? (i - mid) / mid : 0;
      const z = depth * t * t;
      const yaw = -turn * t;
      const facing: [number, number, number] = [Math.sin(yaw), 0, Math.cos(yaw)];
      const cell = { ...p, index: i, xc, hw };
      const plate = {
        dur: 2, facing,
        pos: (u: number): [number, number, number] => {
          const e = env(u);
          return [xc * k * e, rise * k * e, z * e];
        },
        size: [(u: number) => hw * k * env(u), (u: number) => radius * env(u)] as [(u: number) => number, (u: number) => number],
      };
      return { cell, plate };
    };
    for (let i = 0; i < n; i += 1) {
      const m = tube(i);
      fx.shape(tubeWall, { ...m.plate, name: 'tubes', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...m.cell, pass: 0 } });
    }
    const plane = { dur: 2, facing: 'upright' as const, pos: (u: number): [number, number, number] => [0, 0, lightZ * env(u)] };
    fx.shape(tubeOptics, { ...lens, ...plane, name: 'spectrum', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32, p: { ...p, pass: 1 } });
    fx.shape(tubeOptics, { ...lens, ...plane, name: 'ray', color: 'core', color2: 'primary', color3: 'accent', glow: 0.65, p: { ...p, pass: 2 } });
    for (let i = 0; i < n; i += 1) {
      const m = tube(i);
      fx.shape(tubeWall, { ...m.plate, name: 'caustics', color: 'core', color2: 'accent', color3: 'primary', glow: 0.55, p: { ...m.cell, pass: 3 } });
    }
    fx.sound('sweep', { at: 0.15, volume: 0.27, pitch: 1.18 });
    fx.sound('sparkle', { at: 0.15 + travel, volume: 0.32, pitch: 1.28 });
  },
});
