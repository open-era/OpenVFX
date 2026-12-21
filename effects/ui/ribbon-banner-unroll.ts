import { defineEffect } from '../../core/index.ts';
import { ribbonBanner } from '../../shapes/ribbon-banner-unroll.ts';

const duration = 2.4;
function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function unfurl(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, Math.PI * 2);
  const reach = p.span! + p.tails! + 0.1;
  const open = (u: number) => smooth((u * duration - 0.04) / p.unroll!);
  const leave = (u: number) => smooth((u - 0.77) / 0.2);
  const spread = (u: number) => calm ? 0.86 + 0.14 * open(u) : open(u) * (1 - leave(u));
  const common = {
    dur: duration,
    size: (u: number) => reach * k * smooth(u / 0.08) * (1 - smooth((u - (calm ? 0.78 : 0.875)) / (calm ? 0.2 : 0.105))),
    glow: 0,
  };
  const cloth = {
    span: (u: number) => (0.23 + (p.span! - 0.23) * spread(u)) / reach,
    height: p.height! / reach,
    tail: (u: number) => p.tails! * (0.14 + 0.86 * smooth((spread(u) - 0.46) / 0.54)) / reach,
    roll: (u: number) => p.curl! * (1 - 0.39 * spread(u)) / reach,
    arch: (u: number) => (p.arch! * spread(u) + (calm ? 0 : 0.06 * Math.sin(18 * u + phase))) / reach,
    ripple: (u: number) => p.wave! * (calm ? 0.08 : 1 - 0.65 * spread(u)) / reach,
    trim: p.trim!,
  };
  // 3D-first: the cloth's body is a curved ribbon sweeping through depth behind the painted face, while the four
  // painted layers stand upright in space on their own depth planes as the decorated front face. In flat 2D hosts
  // the ribbon is drawn first and stays inside the opaque painted cloth, so the 2D sheet keeps every pixel it had.
  const env = (u: number) => common.size(u) / (reach * k);
  const spanPx = (u: number) => (0.23 + (p.span! - 0.23) * spread(u)) * k * env(u);
  const heightPx = (u: number) => p.height! * k * env(u);
  const wavePx = (u: number) => p.wave! * (calm ? 0.08 : 1 - 0.65 * spread(u)) * k * env(u);
  const archAmp = (u: number) => (p.arch! * spread(u) + (calm ? 0 : 0.06 * Math.sin(18 * u + phase))) * k * env(u);
  const bandHalf = (u: number) => {
    const span = spanPx(u);
    if (span < 1e-4) return 0;
    const slope = (2 * Math.abs(archAmp(u))) / span;
    return (Math.max(0, heightPx(u) - wavePx(u)) * 0.82) / Math.sqrt(1 + slope * slope);
  };
  // Curved cloth body woven through depth: it follows the arch's centreline in x/y and sweeps back behind the
  // painted face toward the rolled ends, breathing gently as the banner opens. Its ends narrow so the depth
  // sweep never rises past the painted top hem in the lit front view.
  fx.ribbon({
    name: 'banner', dur: duration, segments: 28, glow: 0,
    width: (u: number) => 2 * bandHalf(u),
    alpha: (u: number) => env(u),
    taper: (s: number) => 0.70 + 0.30 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'secondary'],
    path: (s: number, u: number) => {
      const tt = 0.9 * (2 * s - 1);
      return [
        spanPx(u) * tt,
        archAmp(u) * (0.45 - tt * tt),
        -0.06 - 0.36 * tt * tt - 0.03 * (1 + Math.sin(2.5 * tt + 4 * u)) * 0.5,
      ];
    },
  });
  // A deeper inner fold behind the cloth body gives the sash visible thickness as it curls away from the face.
  fx.ribbon({
    name: 'banner', dur: duration, segments: 22, glow: 0,
    width: (u: number) => 2 * bandHalf(u) * 0.62,
    alpha: (u: number) => env(u),
    taper: (s: number) => 0.72 + 0.28 * Math.sin(Math.PI * s),
    color: ['secondary', 'accent', 'secondary'],
    path: (s: number, u: number) => {
      const tt = 0.9 * (2 * s - 1);
      return [
        spanPx(u) * tt,
        archAmp(u) * (0.45 - tt * tt) - 0.02,
        -0.14 - 0.40 * tt * tt - 0.03 * (1 + Math.sin(2.5 * tt + 4 * u)) * 0.5,
      ];
    },
  });
  fx.shape(ribbonBanner, {
    ...common, name: 'tails', pos: [0, 0, -0.12], facing: 'upright',
    color: 'accent', color2: 'secondary', color3: 'core', p: { ...cloth, layer: 0 },
  });
  fx.shape(ribbonBanner, {
    ...common, name: 'banner', pos: [0, 0, 0], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'core', p: { ...cloth, layer: 1 },
  });
  fx.shape(ribbonBanner, {
    ...common, name: 'embroidery', pos: [0, 0, 0.015], facing: 'upright',
    color: 'accent', color2: 'core', p: { ...cloth, layer: 2 },
  });
  fx.shape(ribbonBanner, {
    ...common, name: 'rolls', pos: [0, 0, 0.03], facing: 'upright',
    color: 'secondary', color2: 'accent', color3: 'core', p: { ...cloth, layer: 3 },
  });
  fx.sound('whoosh', { at: 0.05 });
  fx.signal('revealed', p.unroll! + 0.04);
}

export default defineEffect({
  id: 'ui.ribbon-banner-unroll',
  title: 'Ribbon banner unroll',
  category: 'ui',
  use: 'Play at the centre of an announcement to unroll a ribbon from both ends and frame a title in the exposed cloth.',
  find: {
    en: ['unrolling ribbons revealing banner', 'cloth banner unrolling', 'scroll unfurl', 'split tail ribbon', 'award sash reveal'],
    zh: ['缎带展开横幅', '布幅展开', '卷轴展开', '燕尾飘带', '奖励横幅'],
  },
  events: ['level.start'],
  timing: 'once', duration, extent: 2.85, extentMax: 3.65,
  kind: 'peel', objects: [],
  params: {
    span: { default: 1.94, min: 1.35, max: 2.45, about: 'Half the width of the exposed panel.' },
    height: { default: 0.51, min: 0.34, max: 0.74, about: 'Half the depth of the cloth between the hems.' },
    tails: { default: 0.8, min: 0.43, max: 1.08, about: 'Length of each forked ribbon behind its rolled edge.' },
    unroll: { default: 0.86, min: 0.48, max: 1.32, about: 'Seconds for the two rolls to reveal the full banner.' },
    curl: { default: 0.185, min: 0.11, max: 0.22, about: 'Radius of the tightly wound ends before opening.' },
    arch: { default: 0.19, min: -0.32, max: 0.4, about: 'Bow of the cloth, negative for a hanging centre.' },
    wave: { default: 0.09, min: 0.015, max: 0.18, about: 'Height of the travelling ripple through the fabric.' },
    trim: { default: 0.115, min: 0.06, max: 0.23, about: 'Width of the woven stripes relative to the panel depth.' },
  },
  variants: {
    clothBanner: {
      about: 'A deep, slowly opening cloth banner sags between its rolls for a guild announcement.',
      colors: ['#a7334d', '#541633', '#e9ad55', '#ffe6a0'],
      params: { height: 0.72, arch: -0.29, wave: 0.17, unroll: 1.28, tails: 0.72 },
    },
    victorySash: {
      about: 'A high arched blue sash with long gold tails snaps open for a win.',
      colors: ['#275cc8', '#192451', '#ffc34e', '#fff2ac'],
      params: { span: 2.32, height: 0.38, tails: 1.03, arch: 0.39, unroll: 0.5, trim: 0.22 },
    },
    plainScroll: {
      about: 'A short parchment scroll opens without tails for a quiet notification.',
      colors: ['#f2d49c', '#ad6f4c', '#733d35', '#fff1ce'],
      params: { span: 1.46, arch: 0, wave: 0.02, curl: 0.22 },
      parts: { tails: { off: true } },
    },
  },
  build(fx) { unfurl(fx, false); },
  reduced(fx) { unfurl(fx, true); },
});
