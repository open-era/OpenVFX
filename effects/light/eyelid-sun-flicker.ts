import { defineEffect } from '../../core/index.ts';
import { grazingSun, sleepingLid } from '../../shapes/eyelid-sun-flicker.ts';

export default defineEffect({
  id: 'light.eyelid-sun-flicker',
  title: 'Tilting sun flickers on eyelid',
  category: 'light',
  use: 'Centre on a closed eye when a turn of the head sweeps broken sunlight across the lid.',
  find: {
    en: ['tilting sun flickers on eyelid', 'sunlight across closed lashes', 'sleeping eye in dappled light', 'waking in morning sun'],
    zh: ['斜阳在眼皮上闪烁', '阳光掠过闭合的眼睑', '睫毛上的晨光', '睡眼光斑'],
  },
  events: ['respawn'],
  timing: 'once', duration: 1.85, extent: 2, extentMax: 2.6,
  kind: 'lightcast', objects: ['eyelid', 'lashes', 'crease'],
  params: {
    radius: { default: 1.85, min: 1.35, max: 2.35, about: 'Scale of the lid and its patch of light in world units.' },
    arch: { default: 0.31, min: 0.18, max: 0.45, about: 'Height of the upper lid above the corners.' },
    lashes: { default: 10, min: 5, max: 15, about: 'Number of curved lashes on the lower edge.' },
    length: { default: 0.19, min: 0.11, max: 0.29, about: 'Length of the outer lashes relative to the lid.' },
    tilt: { default: 0.73, min: 0.22, max: 1.08, about: 'Swing of the shafts either side of vertical in radians.' },
    beam: { default: 0.15, min: 0.08, max: 0.24, about: 'Width of the central sun patch relative to the eye.' },
    flickers: { default: 3, min: 1, max: 4, about: 'Number of glints during the turn.' },
  },
  variants: {
    firstLight: { about: 'A broad, slow wash of apricot light for a gentle awakening.', speed: 0.74,
      colors: ['#d5785a', '#653448', '#ffbf58', '#fff6cb'], params: { beam: 0.23, tilt: 0.35, flickers: 1 } },
    throughBlinds: { about: 'Narrow bars flick across a long fringe as the face turns past a window.',
      params: { tilt: 1.04, beam: 0.085, length: 0.27, lashes: 14, flickers: 4 }, colors: ['#985466', '#392036', '#ffde80'] },
    snowGlare: { about: 'A cool high reflection catches a small eye in winter sun.',
      params: { radius: 1.42, arch: 0.42, lashes: 6, flickers: 2 }, colors: ['#6291d0', '#262d61', '#96faff'] },
  },
  build(fx) {
    const { radius, arch, lashes, length, tilt, beam, flickers } = fx.p as
      Record<'radius' | 'arch' | 'lashes' | 'length' | 'tilt' | 'beam' | 'flickers', number>;
    const phase = fx.rand.next() * 1.2;
    const quiet = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => {
      const t = Math.max(0, Math.min(1, u / 0.13, (0.97 - u) / 0.22));
      return r * t*t*(3 - 2*t);
    };
    const edgeFade = (u: number) => Math.min(1, size(u) / (0.45*r));
    const sweep = (u: number) => -Math.cos(Math.PI * u) * (quiet ? 0.23 : 1);
    const pulse = (u: number) => quiet ? 0.78 : 0.56 - 0.43 * Math.cos(2 * Math.PI * flickers * u + phase);
    const seam = (x: number) => 0.04 + 0.055*x - 0.32*(1 - x*x);
    fx.shape(sleepingLid, { name: 'eyelid', size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { arch }, glow: 0 });
    fx.shape(grazingSun, { name: 'sunlight', size, color: 'accent', color2: 'gold', color3: 'core',
      p: { arch, angle: u => tilt * sweep(u), offset: u => 0.52*sweep(u) + 0.035*(phase - 0.6),
        beam, strength: pulse }, glow: 0.36 });
    fx.ribbon({ alpha: edgeFade, name: 'crease', segments: 30, color: ['secondary', 'primary', 'accent', 'secondary'],
      path: (s, u) => {
        const x = 1.84*s - 0.95;
        return [size(u)*0.8*x, size(u)*(0.04 + 0.055*x + (arch + 0.095)*(1 - x*x))];
      }, width: u => 0.032*size(u), taper: s => Math.sin(Math.PI*s) });
    fx.ribbon({ alpha: edgeFade, name: 'lashes', segments: 36, color: 'ink',
      path: (s, u) => {
        const x = 2.12*s - 1;
        return [size(u)*0.8*x, size(u)*seam(x)];
      }, width: u => 0.09*size(u), taper: s => Math.pow(Math.sin(Math.PI*s), 0.47) * (0.55 + s) });
    fx.ribbon({ alpha: edgeFade, name: 'glint', segments: 18, color: ['accent', 'core', 'accent'], glow: 0.64,
      path: (s, u) => {
        const x = 0.51*sweep(u) + (s - 0.5)*beam*2.4;
        return [size(u)*0.8*x, size(u)*(seam(x) + 0.038)];
      }, width: u => (0.022 + 0.052*pulse(u))*size(u), taper: s => Math.sin(Math.PI*s) });
    const count = Math.round(lashes);
    for (let i = 0; i < count; i++) {
      const x = -0.77 + 1.75*(i + 0.24*fx.rand.next()) / count;
      const reach = length*(0.83 + 0.34*x + 0.24*fx.rand.next());
      fx.ribbon({ alpha: edgeFade, name: 'lashes', segments: 8, color: ['secondary', 'secondary', 'accent'],
        path: (s, u) => [size(u)*(0.8*x + reach*s*(0.64*x + 0.54*s)),
          size(u)*(seam(x) - reach*s*(1 - 0.24*x*x - 0.41*s*x))],
        width: u => size(u)*0.061, taper: s => 1 - s*s });
    }
    fx.field({ name: 'dust', sprite: 'mote', count: Math.round(15*fx.intensity), at: 0.12, emit: 0.88,
      from3d: { shape: 'box', at: [0, 0.13*r, 0.32*r], w: 1.24*r, h: 0.81*r, d: 0.68*r },
      speed: [0.04, 0.23], gravity: -0.13, drag: 1.2, life: [0.31, 0.62], size: [0.021*r, 0.042*r],
      sizeOver: u => Math.sin(Math.PI*u), color: ['accent', 'core', 'primary'], glow: 0.63 });
    fx.sound('sparkle', { at: 0.28, volume: 0.15, pitch: 1.12 });
  },
});
