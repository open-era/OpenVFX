import { defineEffect, keys } from '../../core/index.ts';
import { lensHem, lensPowder, opticRim, polishStar } from '../../shapes/dusty-lens-wipe.ts';

export default defineEffect({
  id: 'ambient.dusty-lens-wipe',
  title: 'Dusty lens wipes clean',
  category: 'ambient',
  use: 'Centre on a camera or scope when a cloth sweeps the dust off its round lens and the view clears.',
  find: {
    en: ['dusty lens wipes clean', 'wipe dust off camera lens', 'clean scope glass', 'polish a circular lens', 'lens cloth sweep'],
    zh: ['擦净镜头灰尘', '擦拭镜片', '清洁瞄准镜', '镜头布擦过圆形玻璃'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.6, extent: 1.55, extentMax: 2.12,
  kind: 'creep', objects: ['lens', 'cloth'],
  params: {
    radius: { default: 1.5, min: 0.94, max: 2.08, about: 'Half-size of the lens assembly in scene units.' },
    bezel: { default: 0.125, min: 0.085, max: 0.18, about: 'Width of the ridged rim relative to the lens size.' },
    grain: { default: 11, min: 6, max: 18, about: 'Number of dust clusters per radius of glass.' },
    load: { default: 0.64, min: 0.22, max: 1, about: 'Amount of grime between larger specks.' },
    angle: { default: 0.38, min: -1.4, max: 1.4, about: 'Direction of the wipe in radians from the right.' },
    band: { default: 0.21, min: 0.12, max: 0.36, about: 'Width of the folded cloth edge as a fraction of the radius.' },
    bow: { default: 0.36, min: 0.08, max: 0.74, about: 'How far the centre of the cloth leads its ends.' },
    wipeTime: { default: 0.82, min: 0.56, max: 0.98, about: 'Seconds the cloth spends crossing the lens.' },
    glint: { default: 0.23, min: 0.13, max: 0.34, about: 'Size of the final glints relative to the lens.' },
  },
  variants: {
    sandstorm: { about: 'Thick sand and a broad, slow swipe for outdoor optics.', colors: ['#daa16c', '#714139', '#ffe2a3'], params: { load: 1, band: 0.33, grain: 7, wipeTime: 0.98, angle: -0.46 } },
    pocket: { about: 'A small eyepiece gets a quick vertical polish.', params: { radius: 1, angle: 1.4, wipeTime: 0.57, grain: 9, glint: 0.31, bezel: 0.18 } },
    fineFilm: { about: 'A thin film of fine dust lifts from a wide blue lens.', colors: ['#62d6e6', '#314884', '#cafff4'], params: { radius: 1.85, load: 0.28, grain: 17, band: 0.13, angle: -0.94, bow: 0.14 } },
    laserSweep: { about: 'A thin bright green laser beam sweeps straight across the lens and clears a dense circular patch of fine dust.', colors: { primary: '#35ff8a', secondary: '#0b3d27', accent: '#ccffe2', core: '#f4fff9' }, glow: 1.8, parts: { dust: { colors: ['#c9bda6', '#4a4438', '#f0e6d2'], glow: 0.5, brightness: 0.95 }, cloth: { glow: 2.4, brightness: 1.35 }, glints: { glow: 2.2 } }, params: { band: 0.12, bow: 0.08, angle: 0.24, wipeTime: 0.56, grain: 16, load: 0.85, glint: 0.34 } },
  },
  build(fx) {
    const { radius, bezel, grain, load, angle, band, bow, wipeTime, glint } = fx.p as Record<
      'radius' | 'bezel' | 'grain' | 'load' | 'angle' | 'band' | 'bow' | 'wipeTime' | 'glint', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const salt = fx.rand.range(1, 23);
    const calm = fx.reduced;
    const start = 0.14;
    const travel = calm ? 0.97 : wipeTime;
    const finish = start + travel;
    const front = (u: number) => {
      const t = Math.max(0, Math.min(1, (u * finish - start) / travel));
      return -0.84 + (1.71 + band) * (calm ? t : t * (1.45 - 0.45*t));
    };
    const lensFade = keys([0, 1], [0.79, 1], [0.86, 0.69], [0.94, 0.13], [1, 0]);
    const barrelR = (0.78 + bezel * 0.5) * size;
    fx.ribbon({
      name: 'lens', dur: 1.53, segments: 32, taper: () => 1,
      color: ['secondary', 'primary', 'accent', 'secondary'], alpha: lensFade,
      width: bezel * size,
      path: s => {
        const a = s * Math.PI * 2;
        return [Math.cos(a) * barrelR, Math.sin(a) * barrelR, -0.34 * size];
      },
    });
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'lens', dur: 1.53, segments: 3, taper: () => 1,
        color: ['secondary', 'primary'], alpha: lensFade,
        width: bezel * size * 0.85,
        path: s => [side * barrelR, 0, (-0.34 + 0.3 * s) * size],
      });
    }
    fx.shape(opticRim, {
      name: 'lens', dur: 1.53, pos: [0, 0, -0.04 * size], facing: 'upright', size, color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: lensFade,
      p: { bezel, shine: u => Math.min(1, u * 1.53 / finish) },
    });
    fx.shape(lensPowder, {
      name: 'dust', dur: finish, pos: [0, 0, 0.05 * size], facing: 'upright', size, rot: angle, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { salt, grain, load, front, bow },
    });
    fx.shape(lensHem, {
      name: 'cloth', dur: finish, pos: [0, 0, 0.11 * size], facing: 'upright', size, rot: angle, color: 'primary', color2: 'secondary', color3: 'core',
      p: { salt, front, bow, band: calm ? band * 0.7 : band },
    });
    const tilt = fx.rand.range(-0.18, 0.18);
    for (let i = 0; i < (calm ? 1 : 2); i++) {
      const a = 2.56 + tilt - i * 0.76;
      const reach = (i ? 0.4 : 0.49) * size;
      fx.shape(polishStar, {
        name: 'glints', at: finish - 0.08 + i * 0.105, dur: 0.33,
        pos: [reach * Math.cos(a), reach * Math.sin(a), 0.16 * size], rot: tilt,
        size: u => size * glint * (i || calm ? 0.57 : 1) * Math.sin(Math.PI * u),
        color: 'core', color2: 'accent', glow: 0.45, p: { pinch: 0.12 },
      });
    }
    fx.sound('sweep', { at: start, pitch: 0.96, volume: 0.32 });
  },
});
