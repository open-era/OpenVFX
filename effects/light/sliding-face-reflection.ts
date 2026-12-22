import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { sidePortrait, paneBevel, paneStripes } from '../../shapes/sliding-face-reflection.ts';

type Control = 'radius' | 'portrait' | 'travel' | 'tilt' | 'separation' | 'rim' | 'streak' | 'linger';

function passage(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, portrait, travel, tilt, separation, rim, streak, linger } = fx.p as Record<Control, number>;
    const half = radius * Math.sqrt(fx.intensity);
    const level = fx.rand.range(-0.055, 0.065);
    const slant = fx.rand.range(0.31, 0.53);
    const glint = fx.rand.range(0.42, 0.65);
    const flat = fx.look.solid > 0;
    const envelope = (u: number) => ease.smooth(Math.max(0, Math.min(1, u / 0.15, (0.98 - u) / 0.2)));
    const size = (u: number) => u < 0.98 ? half : 0;
    const amount = (u: number) => flat ? 1 : envelope(u);
    // The walker slows near the middle, but the glass itself stays put.
    const slide = (u: number) => {
      const t = 2 * u - 1;
      return travel * (calm ? 0.11 : 1) * t * (1 - linger * (1 - t * t));
    };
    const paneDepth = 0.24 + separation * 3.8;
    // Double-glazed pane: front and rear glass frames tied at the four corners, with echo on the back face.
    for (const [dz, aScale] of [[-paneDepth, 0.38], [0, 1]] as const) {
      fx.shape(paneBevel, {
        name: 'pane', pos: [0, 0, dz], facing: 'upright', size,
        color: 'secondary', color2: dz < 0 ? 'accent' : 'primary', color3: 'accent', glow: 0,
        alpha: u => amount(u) * (flat ? 1 : aScale), p: { rim },
      });
    }
    const cornerAlpha = (u: number) => flat ? (u < 0.94 ? 1 : 0) : envelope(u) * 0.72;
    const cornerWidth = (u: number) => u < 0.94 ? rim * half * 1.4 : 0;
    for (const [cx, cy] of [[-0.95, -0.73], [0.95, -0.73], [0.95, 0.73], [-0.95, 0.73]] as const) {
      fx.ribbon({
        name: 'pane', segments: 2,
        path: s => [cx * half, cy * half, -paneDepth * s],
        width: cornerWidth, taper: () => 1, alpha: cornerAlpha,
        color: ['secondary', 'primary', 'accent'], glow: 0,
      });
    }
    for (const back of [1, 0]) {
      fx.shape(sidePortrait, {
        name: back ? 'echo' : 'reflection',
        pos: [0, 0, back ? -paneDepth + 0.02 : 0.02], facing: 'upright', size, glow: 0,
        color: back ? 'accent' : 'primary', color2: 'secondary', color3: back ? 'primary' : 'core',
        alpha: u => amount(u) * (flat ? 1 : (back ? 0.24 : 0.65) * (1 - 0.32 * Math.abs(slide(u)))),
        p: {
          offset: u => slide(u) - back * separation,
          level: u => level + 0.065 * slide(u) - 0.34 * back * separation,
          tilt, portrait, back, rim,
        },
      });
    }
    fx.shape(paneStripes, {
      name: 'sheen', pos: [0, 0, 0.08], facing: 'upright', size, color: 'accent', color2: 'core', glow: 0,
      alpha: u => amount(u) * (flat ? 1 : 0.50),
      p: { slant, streak, rim, center: u => glint - 0.19 * slide(u) },
    });
    fx.sound('hit', { at: 0.32, pitch: 1.55, volume: 0.035 });
  };
}

export default defineEffect({
  id: 'light.sliding-face-reflection', title: 'Faint face sliding across glass', category: 'light',
  kind: 'reflect', objects: ['pane'], timing: 'once', duration: 3.2, extent: 2.2, extentMax: 3,
  use: 'Center on a window as a passerby goes by to show a faint profile slipping across the pane.',
  find: {
    en: ['faint face reflection sliding pane', 'passing face in a window', 'ghostly profile reflected in glass', 'fleeting double reflection', 'face sliding across glass'],
    zh: ['玻璃上滑过的淡淡人脸倒影', '窗玻璃上的侧脸', '一闪而过的人影', '玻璃重影'],
  },
  events: ['spawn'],
  params: {
    radius: { default: 2.2, min: 1.4, max: 3, about: 'Half-width of the glass in world units.' },
    portrait: { default: 0.54, min: 0.38, max: 0.65, about: 'Size of the reflected head relative to the pane.' },
    travel: { default: 1.16, min: 0.59, max: 1.42, about: 'Distance on either side of center covered by the face.' },
    tilt: { default: 0.03, min: -0.24, max: 0.28, about: 'Angle of the reflected face in radians.' },
    separation: { default: 0.054, min: 0.028, max: 0.13, about: 'Spacing of reflections from the two glass surfaces.' },
    rim: { default: 0.022, min: 0.012, max: 0.054, about: 'Thickness of the beveled edge of the pane.' },
    streak: { default: 0.066, min: 0.028, max: 0.12, about: 'Width of the diagonal reflections on the surface.' },
    linger: { default: 0.25, min: 0.04, max: 0.73, about: 'How much the passing face slows at the middle of the window.' },
  },
  variants: {
    nightTrain: { about: 'A small cool reflection moves quickly past a carriage window.', speed: 1.55,
      colors: ['#80c8de', '#384874', '#adcaf9'], params: { portrait: 0.4, travel: 1.39, linger: 0.06, streak: 0.11 } },
    closeUp: { about: 'A bowed head lingers against the glass before moving on.', speed: 0.72,
      params: { portrait: 0.65, travel: 0.74, tilt: -0.22, linger: 0.69, streak: 0.034 } },
    shopfront: { about: 'Two amber images appear on thick display glass as the passerby looks up.',
      colors: ['#ffb776', '#874052', '#ffe9ad'], params: { separation: 0.12, rim: 0.049, tilt: 0.23, portrait: 0.49 } },
  },
  build: passage(false), reduced: passage(true),
});
