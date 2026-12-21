import { defineEffect, type Fx } from '../../core/index.ts';
import { needleStar } from '../../shapes/flag-stitch-glint.ts';

type Control = 'count' | 'wave' | 'depth' | 'notch' | 'gauge' | 'reach' | 'travel';
const duration = 2.2;
const POLE_X = -0.79;
const BASE_Y = 0.825;
const FLAG_X0 = -0.765;
const FLAG_X1 = 0.82;
const FLAG_SPAN = FLAG_X1 - FLAG_X0;
const poleProfile: readonly [number, number][] = [
  [0, 0],
  [0.042, 0],
  [0.035, 0.05],
  [0.035, 1.42],
  [0.052, 1.435],
  [0.036, 1.45],
  [0.079, 1.54],
  [0, 1.65],
];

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
    const live = (u: number) => (size(u) > 0.002 ? 1 : 0);
    const halfH = (x: number) => {
      const s = Math.min(1, Math.max(0, (x - FLAG_X0)/FLAG_SPAN));
      return depth*(1 - 0.13*s);
    };
    const clothPoint = (x: number, y: number, u: number, zBias = 0): [number, number, number] => {
      const s = Math.min(1, Math.max(0, (x - FLAG_X0)/FLAG_SPAN));
      const phi = 7.7*s - phase(u);
      const wave = amplitude*s*(Math.sin(phi) + 0.22*Math.sin(2*phi + 0.6));
      const liftZ = amplitude*1.05*s*(Math.sin(phi) + 0.22*Math.sin(2*phi + 0.6));
      const sc = size(u);
      return [POLE_X*radius + (x - POLE_X)*sc, (y + BASE_Y + wave)*sc, (liftZ + zBias)*sc];
    };
    const xNotch = FLAG_X1 - notch;
    const xTip = FLAG_X1 - 0.03;
    const xBodyEnd = Math.min(xTip, xNotch + 0.02);
    const xTailStart = Math.max(FLAG_X0 + 0.1, xNotch - 0.18);
    const tailLen = xTip - xTailStart;
    const xHemTrimEnd = Math.min(xTip, xNotch + Math.max(0, notch - 0.03)*(1 - Math.min(0.95, 0.163/Math.max(0.18, halfH(xTip)))));
    const head = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.12)/travel));
      const cursor = (n - 1)*(calm ? 0.46 + 0.08*smooth(t) : t);
      return cursor - (calm ? 0 : 0.09)*Math.sin(cursor*2*Math.PI);
    };
    const shine = (u: number) => smooth((u - 0.06)/0.09)*smooth((0.25 + travel - u)/0.15);
    const seamStart = -0.7;
    const seamLen = 1.36;
    const seamPoint = (q: number, u: number, zBias = 0.028): [number, number, number] => {
      const x = seamStart + q*seamLen;
      const at = q*n - 0.5;
      return clothPoint(x, halfH(x) - 0.095 + 0.036*Math.sin(at*2*Math.PI)*(seamLen/n), u, zBias);
    };
    const stitchGap = (q: number) => {
      const local = (q*n)%1;
      const dist = Math.abs(local - 0.5);
      return dist < 0.23 ? 1 : 0;
    };
    // Turned flagpole and diamond finial stand on the floor pivot so cloth and shaft scale together.
    fx.mesh({ name: 'pole', size, pos: [POLE_X*radius, 0, 0], color: 'secondary', color2: 'accent', color3: 'primary',
      rim: 0.65, emissive: 0.22, fallback: 'none',
      geometry: { kind: 'lathe', profile: poleProfile, segments: 12 } });
    // Waving cloth body, swallowtail tips, folded top hem and border trim all ride the same 3D wave surface.
    fx.ribbon({ name: 'flag', dur: duration, glow: 0, alpha: live, segments: 24,
      color: ['primary', 'secondary', 'primary', 'secondary'],
      width: u => 1.96*depth*size(u),
      taper: q => halfH(FLAG_X0 + q*(xBodyEnd - FLAG_X0))/depth,
      path: (q, u) => clothPoint(FLAG_X0 + q*(xBodyEnd - FLAG_X0), 0, u, 0) });
    fx.ribbon({ name: 'flag', dur: duration, glow: 0, alpha: live, segments: 10, color: ['secondary', 'secondary', 'primary'],
      width: u => 0.96*halfH(xTailStart)*size(u),
      taper: q => {
        const x = xTailStart + q*tailLen;
        return x <= xNotch ? 1 : Math.max(0.02, 1 - (x - xNotch)/Math.max(0.02, xTip - xNotch));
      },
      path: (q, u) => {
        const x = xTailStart + q*tailLen;
        const h = halfH(x);
        const f = x <= xNotch ? 0 : (x - xNotch)/Math.max(0.02, xTip - xNotch);
        return clothPoint(x, h*(0.52 + 0.43*f), u, -0.004);
      } });
    fx.ribbon({ name: 'flag', dur: duration, glow: 0, alpha: live, segments: 10, color: ['secondary', 'secondary', 'primary'],
      width: u => 0.96*halfH(xTailStart)*size(u),
      taper: q => {
        const x = xTailStart + q*tailLen;
        return x <= xNotch ? 1 : Math.max(0.02, 1 - (x - xNotch)/Math.max(0.02, xTip - xNotch));
      },
      path: (q, u) => {
        const x = xTailStart + q*tailLen;
        const h = halfH(x);
        const f = x <= xNotch ? 0 : (x - xNotch)/Math.max(0.02, xTip - xNotch);
        return clothPoint(x, -h*(0.52 + 0.43*f), u, -0.004);
      } });
    fx.ribbon({ name: 'flag', dur: duration, glow: 0, alpha: live, segments: 20, color: 'secondary',
      width: u => 0.172*size(u),
      taper: q => {
        const x = FLAG_X0 + q*(xTip - FLAG_X0);
        return x <= xHemTrimEnd ? 1 : Math.max(0.05, 1 - (x - xHemTrimEnd)/Math.max(0.02, xTip - xHemTrimEnd));
      },
      path: (q, u) => {
        const x = FLAG_X0 + q*(xTip - FLAG_X0);
        return clothPoint(x, halfH(x) - 0.083, u, 0.008);
      } });
    fx.ribbon({ name: 'flag', dur: duration, glow: 0, alpha: live, segments: 18, color: 'accent',
      width: u => 0.036*size(u),
      taper: () => 1,
      path: (q, u) => {
        const x = FLAG_X0 + q*(xHemTrimEnd - FLAG_X0);
        return clothPoint(x, halfH(x) - 0.163, u, 0.015);
      } });
    fx.ribbon({ name: 'flag', dur: duration, glow: 0, alpha: live, segments: 18, color: 'accent',
      width: u => 0.054*size(u),
      taper: () => 1,
      path: (q, u) => {
        const x = FLAG_X0 + q*(xTip - FLAG_X0);
        return clothPoint(x, -halfH(x) + 0.055, u, 0.015);
      } });
    fx.ribbon({ name: 'flag', dur: duration, glow: 0, alpha: live, segments: 6, color: 'accent',
      width: u => 0.05*size(u),
      taper: () => 1,
      path: (q, u) => {
        const x = xNotch + q*(xTip - xNotch);
        return clothPoint(x, q*(-halfH(xTip) + 0.055), u, 0.015);
      } });
    fx.ribbon({ name: 'flag', dur: duration, glow: 0, alpha: live, segments: 6, color: 'accent',
      width: u => 0.05*size(u),
      taper: () => 1,
      path: (q, u) => {
        const x = xNotch + q*(xTip - xNotch);
        return clothPoint(x, q*(halfH(xTip) - 0.055), u, 0.015);
      } });
    // Raised embroidery dashes and the travelling highlight pulse share the 3D seam path.
    fx.ribbon({ name: 'stitches', dur: duration, glow: 0, alpha: live, segments: n*6, color: 'accent',
      width: u => Math.max(0.024, gauge*2.6)*size(u),
      taper: stitchGap,
      path: (q, u) => seamPoint(q, u, 0.024) });
    fx.ribbon({ name: 'litThread', dur: duration, glow: 0.55, alpha: u => live(u)*(shine(u) > 0.002 ? 1 : 0), segments: 24, color: ['accent', 'core'],
      head: u => Math.min(1, Math.max(0.01, (head(u) + 0.7)/n)),
      tail: u => Math.max(0, Math.min(1, (head(u) - 2.3)/n)),
      width: u => Math.max(0.026, gauge*2.7)*size(u)*shine(u),
      taper: q => smooth(q/0.2)*smooth((1 - q)/0.2),
      path: (q, u) => seamPoint(q, u, 0.034) });
    const position = (u: number) => seamPoint((head(u) + 0.5)/n, u, 0.048);
    fx.shape(needleStar, { name: 'glint', dur: duration, pos: position,
      size: u => size(u)*reach*shine(u)*(calm ? 0.72 : 0.91 + 0.09*Math.cos(2*Math.PI*head(u))),
      rot: u => turn + (calm ? 0 : 0.54*(u - 0.5)), color: 'accent', color2: 'core',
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
  events: ['checkpoint', 'victory'], timing: 'once', duration, extent: 2.05, extentMax: 2.28, center: [0, 1.73],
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
