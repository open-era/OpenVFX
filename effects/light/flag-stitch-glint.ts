import { defineEffect, type Fx } from '../../core/index.ts';
import { needleStar, pennant } from '../../shapes/flag-stitch-glint.ts';

type Control = 'count' | 'wave' | 'depth' | 'notch' | 'gauge' | 'reach' | 'travel';
const duration = 2.2;

function smooth(t: number) {
  const a = Math.min(1, Math.max(0, t));
  return a*a*(3 - 2*a);
}

function reflect(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { count, wave, depth, notch, gauge, reach, travel } = fx.p as Record<Control, number>;
    const n = Math.round(count);
    const radius = 2.1*Math.sqrt(fx.intensity);
    const start = fx.rand.range(-2.6, 2.6);
    const turn = fx.rand.range(-0.32, 0.15);
    const phase = (u: number) => start + (calm ? 0.16 : 3.4)*u;
    const amplitude = wave*(calm ? 0.43 : 1);
    const size = (u: number) => radius*smooth(u/0.13)*smooth((0.96-u)/0.18);
    // Slow over the crown of each stitch and cross the dark gap quickly, without snapping.
    const head = (u: number) => {
      const t = Math.min(1, Math.max(0, (u-0.12)/travel));
      const cursor = (n-1)*(calm ? 0.46 + 0.08*smooth(t) : t);
      return cursor - (calm ? 0 : 0.09)*Math.sin(cursor*2*Math.PI);
    };
    const shine = (u: number) => smooth((u-0.06)/0.09)*smooth((0.25+travel-u)/0.15);
    const surface = { wave: amplitude, phase, depth, notch, count: n, gauge, head, shine };
    fx.shape(pennant, { name: 'flag', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...surface, pass: 0 } });
    fx.shape(pennant, { name: 'stitches', dur: duration, size, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
      p: { ...surface, pass: 1 } });
    fx.shape(pennant, { name: 'litThread', dur: duration, size, color: 'accent', color2: 'core', glow: 0.55,
      p: { ...surface, pass: 2 } });
    // Use the same cloth coordinates as the hem, including the slant of the yarn.
    const position = (u: number) => {
      const at = head(u);
      const pitch = 1.36/n;
      const x = -0.7 + (at+0.5)*pitch;
      const s = (x+0.76)/1.58;
      const phi = 7.7*s-phase(u);
      const lift = amplitude*s*(Math.sin(phi)+0.22*Math.sin(2*phi+0.6));
      const y = depth*(1-0.13*s) - 0.095 + lift + 0.036*Math.sin(at*2*Math.PI)*pitch;
      return [x*size(u), y*size(u)] as const;
    };
    fx.shape(needleStar, { name: 'glint', dur: duration, pos: position,
      size: u => size(u)*reach*shine(u)*(calm ? 0.72 : 0.91+0.09*Math.cos(2*Math.PI*head(u))),
      rot: u => turn + (calm ? 0 : 0.54*(u-0.5)), color: 'accent', color2: 'core',
      color3: fx.recoloured('glint', true) ? 'primary' : 'light', glow: fx.look.backdrop === 'light' ? 0 : 0.68,
      p: { luster: fx.look.backdrop === 'light' ? 2.5 : 1 } });
    fx.sound('sparkle', { at: 0.12*duration, pitch: 1.22, volume: 0.22 });
  };
}

export default defineEffect({
  id: 'light.flag-stitch-glint', title: 'Glint along flag stitching', category: 'light',
  use: 'Centre on a captured flag to send one reflection from the pole along the stitched top hem to the forked tip.',
  find: {
    en: ['glint travels along flag stitching', 'light runs stitch by stitch', 'banner seam sparkle', 'embroidered pennant glimmer', 'shine along a flag hem'],
    zh: ['旗帜缝线上掠过的闪光', '旗边逐针闪亮', '燕尾旗滚边反光', '沿绣线移动的星光'],
  },
  events: ['checkpoint', 'victory'], timing: 'once', duration, extent: 2.05, extentMax: 2.28,
  kind: 'pathpulse', objects: ['flag', 'stitches'],
  params: {
    count: { default: 12, min: 7, max: 17, about: 'Number of stitches along the top hem.' },
    wave: { default: 0.12, min: 0.025, max: 0.18, about: 'Height of the ripple at the free end of the flag.' },
    depth: { default: 0.43, min: 0.29, max: 0.55, about: 'Half height of the cloth relative to its frame.' },
    notch: { default: 0.28, min: 0.06, max: 0.39, about: 'Depth of the V cut in the flying edge.' },
    gauge: { default: 0.019, min: 0.012, max: 0.027, about: 'Thickness of the raised embroidery thread.' },
    reach: { default: 0.32, min: 0.2, max: 0.41, about: 'Reach of the glint rays relative to the flag frame.' },
    travel: { default: 0.64, min: 0.42, max: 0.71, about: 'Fraction of the play spent crossing the seam.' },
  },
  variants: {
    royalStandard: { about: 'A tall indigo standard with a slow gleam on heavy gold thread.', colors: ['#7248c6','#23144d','#ffba40','#fff5b0'], params: { depth: 0.54, notch: 0.08, gauge: 0.026, count: 9, travel: 0.7 } },
    racingPennant: { about: 'A quick glint skips over a narrow, windblown red pennant.', colors: ['#ff4936','#851230','#ffc771','#fffadd'], speed: 1.24, params: { notch: 0.38, depth: 0.3, wave: 0.17, count: 7, travel: 0.47 } },
    silverSilk: { about: 'Fine silver stitching catches a small light on nearly still blue silk.', colors: ['#337abb','#142f58','#c2eeff','#ffffff'], params: { wave: 0.03, count: 16, gauge: 0.014, reach: 0.22 }, speed: 0.84 },
    chargingPennant: { about: 'A red lance pennant flared by a wide, blazing red flash during a charge.', colors: ['#ff3030','#5a0710','#ff4a2e','#ff9a6a'], speed: 1.12, intensity: 1.5, glow: 3, params: { count: 8, depth: 0.35, notch: 0.37, gauge: 0.027, reach: 0.41, wave: 0.17, travel: 0.56 }, parts: { glint: { size: 1.45, glow: 1.8, colors: ['#ff3030','#5a0710','#ff4a2e','#ff9a6a'] }, litThread: { glow: 1.8 } } },
  },
  build: reflect(false), reduced: reflect(true),
});
