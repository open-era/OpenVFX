import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { scanGuides, scanHead, scanPrint } from '../../shapes/grayscale-color-scan.ts';


export default defineEffect({
  id: 'screen.grayscale-color-scan',
  title: 'Grayscale scan turning into colors',
  category: 'screen',
  use: 'Center this developing coastal print on a restored memory or unlocked photo; hide the print for scanner guides over your own art.',
  find: {
    en: ['grayscale scan turning into colors', 'black and white photo color reveal', 'monochrome to full colour', 'restore saturation sweep', 'colorize a picture', 'scanner line'],
    zh: ['灰度扫描变彩色', '黑白照片上色', '扫描线恢复色彩', '彩色显影', '记忆复原'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once', duration: 2, extent: 2.5, extentMax: 3.4,
  kind: 'sweep', objects: ['print'],
  params: {
    size: { default: 2.4, min: 1.4, max: 3.3, about: 'Half-width of the scanner in effect units.' },
    travel: { default: 0.56, min: 0.36, max: 0.64, about: 'Fraction of the play spent moving the light across the print.' },
    sun: { default: 0.22, min: 0.12, max: 0.3, about: 'Radius of the sun and its reflection relative to the scanner size.' },
    feather: { default: 0.055, min: 0.01, max: 0.19, about: 'Softness of the boundary between monochrome and color.' },
    beam: { default: 0.016, min: 0.009, max: 0.044, about: 'Half-width of the moving light slit.' },
    wake: { default: 0.16, min: 0.055, max: 0.35, about: 'Length of the broken bands of color trailing the slit.' },
    count: { default: 12, min: 6, max: 24, about: 'Number of color samples below the print and density of the scan bands.' },
    arm: { default: 0.2, min: 0.12, max: 0.36, about: 'Length of the registration marks at each corner.' },
  },
  variants: {
    instant: { about: 'A pocket print develops quickly under a fine scanning line.', scale: 0.74, speed: 1.4, params: { travel: 0.41, beam: 0.01, wake: 0.06, count: 6 } },
    sunset: { about: 'A low golden sun develops slowly over violet water.', colors: ['#ef6377', '#47236f', '#ffcb51'], speed: 0.84, params: { sun: 0.3, feather: 0.16, travel: 0.63 } },
    spectral: { about: 'An intense mint scanner leaves a broad, finely striped afterimage.', colors: ['#42edb6', '#105099', '#f9f481'], params: { wake: 0.34, beam: 0.034, count: 24, arm: 0.34 } },
  },
  build(fx) {
    const { size, travel, sun, feather, beam, wake, count, arm } = fx.p as Record<
      'size' | 'travel' | 'sun' | 'feather' | 'beam' | 'wake' | 'count' | 'arm', number>;
    const phase = fx.rand.angle();
    const offset = 0.24 + 0.14 * Math.sin(fx.rand.angle());
    const calm = fx.reduced ? 1 : 0;
    const progress = (u: number) => clamp01((u - 0.13) / travel);
    const front = (u: number) => {
      const t = progress(u);
      return 1.92 * (0.68 * t + 0.32 * ease.smooth(t) - 0.5);
    };
    const span = size * Math.sqrt(fx.intensity);
    const scale = (u: number) => span * ease.outCubic(clamp01(u / 0.12)) * (1 - ease.smooth(clamp01((u - 0.8) / 0.17)));
    const art = { size: scale, color: 'primary', color2: 'secondary', color3: 'accent' } as const;
    const scan = { front, calm, progress };
    // The print is an upright plate fixed in space, with its guides just in front of it and the scanner light
    // further forward, so the three planes sit at different depths and the print turns with the scene.
    const plate: [number, number, number] = [0.12, 0.08, 0.99];
    fx.shape(scanPrint, { ...art, name: 'print', pos: [0, 0, 0], facing: plate, p: { ...scan, sun, offset, phase, feather } });
    fx.shape(scanGuides, { ...art, name: 'guides', pos: [0, 0, 0.04], facing: plate, p: { ...scan, count: Math.round(count), arm } });
    if (!calm) {
      const padding = 1.25;
      const scanTime = (u: number) => 0.08 + u * (travel + 0.11);
      fx.shape(scanHead, {
        name: 'scanner', size: u => padding * scale(scanTime(u)), color: 'core', color2: 'primary', color3: 'accent', glow: 0.35,
        at: 0.08 * fx.duration, dur: (travel + 0.11) * fx.duration, pos: [0, 0, 0.15], facing: plate,
        p: {
          front: u => front(scanTime(u)), padding, beam, wake, phase, rows: count * 1.5,
          aperture: u => ease.smooth(clamp01(Math.min(u, 1 - u) * (travel + 0.11) / 0.055)),
        },
      });
    }
    fx.sound('sweep', { at: 0.13 * fx.duration, volume: 0.45, pitch: 0.6 / travel });
    fx.signal('developed', (0.13 + travel) * fx.duration);
  },
});
