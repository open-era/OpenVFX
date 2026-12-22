import { defineEffect, ease, keys } from '../../core/index.ts';
import { fingerRidges, readerBeam, readerCorners, rejectSeal } from '../../shapes/fingerprint-scan-failure.ts';

export default defineEffect({
  id: 'tech.fingerprint-scan-failure',
  title: 'Blurry fingerprint scan failure',
  category: 'tech',
  use: 'Play over a biometric reader when a smudged fingerprint fails to unlock it.',
  find: {
    en: ['blurry fingerprint scan failure', 'fingerprint rejected', 'biometric access denied', 'smudged thumbprint', 'failed finger scan'],
    zh: ['模糊指纹扫描失败', '指纹识别错误', '指纹解锁失败', '生物识别拒绝访问'],
  },
  events: ['ui.error'],
  timing: 'once', duration: 1.5, extent: 1.85, extentMax: 2.35,
  kind: 'sweep', objects: ['fingerprint'],
  params: {
    radius: { default: 1.72, min: 1.15, max: 2.18, about: 'Half size of the scanner in game units.' },
    ridges: { default: 6, min: 4, max: 8, about: 'Number of nested loops in the fingerprint.' },
    smudge: { default: 0.85, min: 0.2, max: 1.25, about: 'Spread of the blurred ink across the middle ridges.' },
    scanTime: { default: 0.72, min: 0.46, max: 0.92, about: 'Seconds for the read head to cross the print before rejection.' },
    beam: { default: 0.032, min: 0.02, max: 0.056, about: 'Thickness of the bright reading slit relative to the scanner.' },
    brackets: { default: 0.3, min: 0.17, max: 0.49, about: 'Length of each corner of the alignment frame.' },
    stamp: { default: 0.42, min: 0.32, max: 0.56, about: 'Radius of the rejection badge relative to the scanner.' },
  },
  variants: {
    lockout: { about: 'A red reader with a large warning badge for the final failed attempt.',
      colors: ['#ff424d', '#a42758', '#ffac50'], params: { stamp: 0.55, brackets: 0.48, scanTime: 0.49 } },
    dirtyLens: { about: 'A slow, broad amber sweep over thick, heavily smeared ridges.',
      colors: ['#ffb334', '#bd502d', '#ffed9b'], params: { ridges: 4, smudge: 1.23, scanTime: 0.92, beam: 0.055 } },
    pocketReader: { about: 'A compact quick check in cool blue with short registration marks.',
      scale: 0.75, speed: 1.3, colors: ['#36d6ff', '#496ded', '#9dffef'], params: { brackets: 0.17, ridges: 5, scanTime: 0.54 } },
  },
  build(fx) {
    const { radius, ridges, smudge, scanTime, beam, brackets, stamp } = fx.p as
      Record<'radius' | 'ridges' | 'smudge' | 'scanTime' | 'beam' | 'brackets' | 'stamp', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const curl = fx.rand.range(0.095, 0.21);
    const angle = fx.rand.range(-0.16, 0.08);
    const stop = 0.1 + scanTime;
    const calm = fx.reduced;
    const line = (u: number) => (calm ? 0.12 : 0.78) * (1 - 2 * ease.smooth(Math.min(1, Math.max(0, u))));
    const alert = (t: number) => ease.outCubic(Math.max(0, Math.min(1, (t - stop) / 0.11)));
    const close = keys([0, 0.82], [0.09, 1], [0.78, 1], [0.89, 0.87], [0.96, 0]);
    const ink = keys([0, 0], [0.08, 1], [0.83, 1], [1, 0]);
    fx.shape(readerCorners, {
      name: 'brackets', dur: 1.41, size: u => r * close(u),
      pos: u => [0, 0, -0.05 * r * close(u)], facing: 'upright',
      color: 'secondary', color2: 'accent', color3: 'bad',
      p: { arm: brackets, weight: 0.034, alert: u => alert(u * 1.41) },
    });
    fx.shape(fingerRidges, {
      name: 'fingerprint', dur: 1.41, size: u => r * close(u) * 0.93, rot: angle,
      pos: [0, 0, 0], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent', alpha: fx.look.solid ? 1 : ink,
      p: { count: Math.round(ridges), curl, line: u => line((1.41 * u - 0.1) / scanTime),
        blur: u => smudge * (0.65 + 0.35 * alert(1.41 * u)), pressure: u => 1 - 0.21 * alert(1.41 * u) },
    });
    fx.shape(readerBeam, {
      name: 'scan', at: 0.1, dur: scanTime, size: r,
      pos: [0, 0, 0.06 * r], facing: 'upright',
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.47,
      p: { weight: beam, line, span: u => Math.min(1, u * 8, (1 - u) * 7) },
    });
    const seal = keys([0, 0], [0.18, calm ? 1 : 1.1], [0.32, 1], [0.72, 1], [1, 0]);
    fx.shape(rejectSeal, {
      name: 'denied', at: stop, dur: 1.45 - stop,
      pos: u => {
        const offset = r * close((stop + u * (1.45 - stop)) / 1.41);
        return [0.4 * offset, -0.41 * offset, 0.13 * offset];
      },
      facing: 'upright',
      size: u => r * stamp * seal(u), color: 'bad', color2: 'core', color3: 'accent',
      p: { weight: 0.125 },
    });
    fx.sound('sweep', { at: 0.1, pitch: 1.3, volume: 0.23 });
    fx.sound('hit', { at: stop, pitch: 0.72, volume: 0.32 });
  },
});
