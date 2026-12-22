import { defineEffect, ease, ramp } from '../../core/index.ts';
import { anemoneArm, anemoneTouch } from '../../shapes/anemone-touch.ts';

const duration = 1.5;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

function respond(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { pairs, spread, curl, girth, swell, fillTime, ripple } = fx.p as Record<'pairs' | 'spread' | 'curl' | 'girth' | 'swell' | 'fillTime' | 'ripple', number>;
  const k = Math.sqrt(fx.intensity);
  const size = 1.85 * k;
  const motion = calm ? 0.25 : 1;
  const pressure = (u: number) => smooth((u - 0.08) / fillTime) * (1 - smooth((u - 0.51) / 0.31));
  const retract = (u: number) => 1 - smooth((u - 0.72) / 0.25);
  const body = (u: number) => size * retract(u);
  const phase = fx.rand.range(0, 1) * Math.PI * 2;
  const n = Math.round(pairs);

  // The outside tentacles give way a beat after the centre one fills.
  for (let i = n; i >= 1; i--) {
    for (const side of [-1, 1]) {
      const f = i / n;
      const root = side * f * 0.32;
      const length = 0.97 - 0.36 * f + fx.rand.range(-0.045, 0.045) - (i % 2) * 0.064;
      const delay = 0.09 * f;
      const wave = (u: number) => pressure(u - delay);
      const give = (0.045 + 0.68 * swell * (1 - f)) * motion;
      const width = girth * (0.89 - 0.23 * f);
      const turn = phase + 2.1 * i + side;
      const zSign = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 1 : -1;
      const zSpan = zSign * (0.16 + 0.24 * f);
      // A band only shades its own footprint. Round both ends and leave a
      // narrow neck under the little bulb, with a second band for wet sheen.
      const path = (s: number, u: number, offset: number, zOff = 0): [number, number, number] => {
        const h = Math.max(0, Math.min(1, (s - 0.09) / 0.82));
        const drift = (spread - 0.32) * f + give * wave(u);
        const bend = curl * (0.46 * side + 0.54 * Math.sin(turn + motion * u * 6));
        const x = root + side * drift * h + bend * Math.sin(Math.PI * h);
        const y = -0.64 + h * (length - 0.1 * motion * wave(u)) + (s - 0.09 - 0.82 * h) * width * 10;
        const z = zSpan * (0.04 + 0.96 * h * (0.4 + 0.6 * h)) + curl * 0.28 * Math.cos(turn + motion * u * 6) * Math.sin(Math.PI * h);
        return [(x + offset) * body(u), y * body(u), (z + zOff) * body(u)];
      };
      const profile = (s: number) => {
        const end = (s - 0.91) / 0.09;
        const tip = Math.sqrt(Math.max(0, 1 - end * end));
        const stem = (1.16 - 0.66 * s) * (1 - smooth((s - 0.91) / 0.09));
        return Math.max(stem, tip) * Math.sqrt(1 - Math.pow(1 - Math.min(1, s / 0.09), 2));
      };
      fx.ribbon({
        name: 'fringe', dur: duration, glow: 0, alpha: u => smooth(retract(u) * 3),
        path: (s, u) => path(s, u, 0),
        width: u => width * 2 * body(u) * (1 + 0.14 * wave(u)), taper: profile,
        color: ['secondary', 'primary', 'primary', 'accent'],
      });
      fx.ribbon({
        name: 'fringe', dur: duration, glow: 0, alpha: u => smooth(retract(u) * 3),
        path: (s, u) => path(0.13 + 0.81 * s, u, -0.25 * width, 0.02),
        width: u => width * 0.32 * body(u), taper: s => Math.sin(s * Math.PI),
        color: ['secondary', 'primary', 'core'],
      });
    }
  }

  const lean = (u: number) => motion * curl * (0.72 * pressure(u) - 0.35 * pressure(u - 0.16));
  const height = (u: number) => 1.19 - motion * (0.09 * pressure(u) + 0.055 * Math.sin(Math.PI * smooth(u / 0.21)));
  fx.shape(anemoneArm, {
    name: 'arm', dur: duration, size: body, pos: [0, 0, 0], facing: 'upright', glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      root: 0, lean, length: height,
      bend: u => -curl * (0.49 + motion * 0.47 * Math.sin(6.28 * u)),
      girth: u => girth * (1 + 0.48 * pressure(u - 0.06)),
      bulb: u => girth * 0.86 + swell * (calm ? 0.65 : 1) * pressure(u),
    },
  });
  const contact = 0.46;
  fx.shape(anemoneTouch, {
    name: 'touch', dur: contact, size, pos: [0, 0, 0.02], facing: 'upright', color: 'core', color2: 'primary', glow: 0.22,
    alpha: fx.look.solid > 0 ? 1 : u => 1 - smooth((u - 0.52) / 0.48),
    p: {
      shift: u => lean(u * contact / duration),
      level: u => height(u * contact / duration) - 0.64,
      radius: ramp(girth, ripple * (calm ? 0.72 : 1), ease.outCubic),
      weight: u => 0.033 * (1 - smooth((u - 0.32) / 0.68)),
    },
  });
  fx.sound('pop');
}

export default defineEffect({
  id: 'ambient.anemone-touch',
  title: 'Anemone arm swelling on touch',
  category: 'ambient',
  use: 'Play over the centre of a sea anemone when a swimmer brushes it and one tentacle balloons between its neighbours.',
  find: {
    en: ['anemone arm swelling on touch', 'sea anemone touch reaction', 'inflating tentacle tip', 'reef polyp recoils', 'bubble tip anemone'],
    zh: ['触碰海葵触手膨胀', '海葵触手鼓起', '海底触须受刺激收缩', '奶嘴海葵'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 1.85, extentMax: 1.85,
  kind: 'deform', objects: ['fringe', 'arm'],
  params: {
    pairs: { default: 3, min: 2, max: 5, about: 'Number of smaller tentacles on each side of the touched arm.' },
    spread: { default: 0.68, min: 0.49, max: 0.76, about: 'How far the outer tips fan away from the middle.' },
    curl: { default: 0.12, min: 0.04, max: 0.2, about: 'Sideways curve and recoil of the arms.' },
    girth: { default: 0.105, min: 0.08, max: 0.14, about: 'Resting thickness of the tentacles.' },
    swell: { default: 0.18, min: 0.1, max: 0.26, about: 'Extra radius gained at the tip under pressure.' },
    fillTime: { default: 0.23, min: 0.11, max: 0.4, about: 'Fraction of the play spent filling the tip after contact.' },
    ripple: { default: 0.47, min: 0.32, max: 0.56, about: 'Reach of the two pressure arcs at contact.' },
  },
  variants: {
    brush: { about: 'A light passing brush produces a quick, narrow swell on a small polyp.', scale: 0.76, speed: 1.35, params: { pairs: 2, swell: 0.1, spread: 0.53, fillTime: 0.14 } },
    bubbleTip: { about: 'A large rose tip slowly fills above a thicket of violet tentacles.', colors: ['#ff907e', '#682c80', '#ff478b'], speed: 0.78, params: { pairs: 5, swell: 0.26, fillTime: 0.36, curl: 0.07 } },
    emberHeart: {
      about: 'A soft orange glow wells up inside a sea anemone as its tentacles gently part.',
      colors: ['#ffb347', '#ff8724', '#ffeab4'], speed: 0.55,
      params: { pairs: 5, spread: 0.58, girth: 0.13, curl: 0.065, swell: 0.1, fillTime: 0.4 },
      parts: {
        touch: { off: true },
        arm: { size: 0.87, opacity: 0.9 },
        fringe: { colors: ['#ee7526', '#ffb534', '#d05327'], opacity: 0.83 },
      },
    },
    rippleSway: {
      about: 'A slow wave bends the sea anemone’s tentacles one after another.',
      colors: ['#54d9c4', '#35478c', '#ffb294'], speed: 0.55,
      params: { pairs: 4, spread: 0.76, curl: 0.17, girth: 0.095, swell: 0.1, fillTime: 0.4 },
      parts: { touch: { off: true }, arm: { off: true } },
    },
    sting: { about: 'A sharp chartreuse sting kicks the arms wide apart on contact.', colors: ['#69e2ac', '#135776', '#ceff4d'], params: { spread: 0.76, curl: 0.19, fillTime: 0.11, ripple: 0.56, girth: 0.085 } },
  },
  build(fx) { respond(fx, false); },
  reduced(fx) { respond(fx, true); },
});
