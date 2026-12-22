import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { loweringBanner } from '../../shapes/wind-banner-lower-bounce.ts';

type Controls = 'length' | 'height' | 'notch' | 'folds' | 'flutter' | 'dropTime' | 'bounce' | 'gauge';

export default defineEffect({
  id: 'wind.banner-lower-bounce', category: 'wind', title: 'Banner drops and bounces',
  use: 'Place the pole foot at a lost checkpoint to lower its banner onto the catch with two diminishing hops.',
  find: {
    en: ['lowering banner pole bounce', 'flag slides down flagpole', 'lower the standard', 'checkpoint flag drops and rebounds', 'pennant hits bottom stop'],
    zh: ['降旗回弹', '旗帜沿旗杆滑下', '旗子落到底弹起', '据点失守降旗', '燕尾旗下降'],
  },
  events: ['game.over'], timing: 'once', duration: 2.4, kind: 'strips', objects: ['pole', 'catch'],
  center: [1.4, 2.28], extent: 2.62, extentMax: 2.9,
  params: {
    length: { default: 2.94, min: 1.95, max: 3.52, about: 'Width of the standard from its sleeve to the two tips.' },
    height: { default: 1.46, min: 1.02, max: 1.78, about: 'Vertical distance between the banner hems.' },
    notch: { default: 0.22, min: 0.04, max: 0.35, about: 'Fraction of the fly cut away at the centre.' },
    folds: { default: 1.24, min: 0.65, max: 2.3, about: 'Number of wind folds along the cloth.' },
    flutter: { default: 0.16, min: 0.045, max: 0.24, about: 'Wave height at the loose points in units.' },
    dropTime: { default: 0.94, min: 0.63, max: 1.15, about: 'Seconds from release to the first strike on the catch.' },
    bounce: { default: 0.72, min: 0.22, max: 1.05, about: 'Height of the first rebound in units.' },
    gauge: { default: 0.126, min: 0.09, max: 0.18, about: 'Thickness of the mast and its slide fittings.' },
  },
  variants: {
    surrender: { about: 'A pale, almost square flag lowers slowly with a muted hop.', colors: ['#f4ecd4', '#998e81', '#623e38'], params: { length: 2.06, height: 1.71, notch: 0.04, dropTime: 1.15, bounce: 0.23 } },
    racing: { about: 'A narrow racing streamer snaps down and springs high.', colors: ['#ff492d', '#961638', '#ffd955'], params: { length: 3.44, height: 1.05, dropTime: 0.64, bounce: 1.02, folds: 2 } },
    royal: { about: 'A heavy violet standard with deep tails lands on a stout staff.', colors: ['#9554d4', '#432365', '#ffcc57'], params: { height: 1.76, gauge: 0.175, notch: 0.34, flutter: 0.06, folds: 0.74, bounce: 0.4 } },
  },
  build(fx) {
    const { length, height, notch, folds, flutter, dropTime, bounce, gauge } = fx.p as Record<Controls, number>;
    const calm = fx.reduced;
    const phase = TAU * fx.rand.next();
    const breeze = Math.tanh(fx.look.wind / 28);
    const strength = Math.min(1.35, Math.sqrt(fx.intensity));
    const hit = 0.18 + dropTime;
    const rest = 0.68;
    const travel = 4 - height - rest;
    const time = (u: number) => u * fx.duration;
    const scale = (u: number) => {
      const remaining = ease.smooth(clamp01((0.944 - u) / 0.126));
      return fx.look.theme.pixel > 0 && remaining < 0.1 ? 0 : remaining;
    };
    const hop = (t: number) => 4 * clamp01(t) * (1 - clamp01(t));
    // A guided slide, not a free particle: each collar must land on the same fixed ledge.
    const slide = (t: number) => {
      const p = clamp01((t - 0.18) / dropTime);
      const release = t - hit - 0.055;
      const lift = calm ? 0.19 * hop(release / 0.53) : hop(release / 0.42) + 0.24 * hop((release - 0.42) / 0.22);
      return rest + travel * (1 - (calm ? ease.smooth(p) : p * p)) + bounce * strength * lift;
    };
    const span = Math.max(0.5 * length + 0.1, 0.5 * height + 0.8);
    const foot = rest - 0.58 * gauge;
    fx.ribbon({ name: 'pole', alpha: scale, path: (s, u) => [0, 4.33 * s * scale(u), 0], taper: () => 1,
      width: u => gauge * scale(u), color: ['secondary', 'primary', 'secondary'], glow: 0 });
    fx.ribbon({ name: 'pole', alpha: scale, path: (s, u) => [-0.21 * gauge * scale(u), 4.33 * s * scale(u), 0.5 * gauge * scale(u)], taper: () => 1,
      width: u => 0.24 * gauge * scale(u), color: 'core', glow: 0 });
    fx.shape(disc, { name: 'pole', pos: u => [0, 4.35 * scale(u), 0.2 * gauge], facing: 'upright', size: u => 1.51 * gauge * scale(u),
      color: 'secondary', color2: 'accent', p: { hole: -0.1, bloom: 0 }, glow: 0 });
    for (const y of [foot, 0.11, 4.13]) {
      const width = y === foot ? 4.2 : 2.7;
      // The ledges cross the pole at an angle through depth; their 2D line is unchanged.
      fx.ribbon({ name: 'catch', alpha: scale, path: (s, u) => [(s - 0.5) * width * gauge * scale(u), y * scale(u), (s - 0.5) * width * gauge * scale(u)],
        width: u => gauge * 1.16 * scale(u), taper: () => 1, color: ['secondary', 'accent', 'secondary'], glow: 0 });
    }
    fx.shape(loweringBanner, {
      name: 'banner', size: u => span * scale(u), glow: 0, facing: 'upright',
      pos: u => [(length * 0.5 + 0.36 * gauge) * scale(u), (slide(time(u)) + 0.5 * height) * scale(u), 0.03 * length * scale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { span, length, height, folds, notch,
        phase: u => phase + time(u) * (calm ? 2 : 8 + 2 * breeze),
        swell: flutter * strength * (calm ? 0.24 : 1 + 0.18 * breeze),
        lag: u => 0.36 * Math.tanh((slide(time(u) - 0.105) - slide(time(u))) * 2.4),
      },
    });
    for (const offset of [0.42 * gauge, height - 0.42 * gauge]) {
      fx.ribbon({ name: 'collars', alpha: scale, taper: () => 1, width: u => 0.84 * gauge * scale(u),
        path: (s, u) => [(s * 2.32 - 0.9) * gauge * scale(u), (slide(time(u)) + offset) * scale(u), (s * 2.32 - 0.9) * gauge * scale(u)],
        color: ['accent', 'core', 'accent'], glow: 0 });
    }
    const snap = (calm ? 0.34 : 1) * strength * Math.sqrt(bounce);
    for (const angle of [2.32, 3.11, 3.87, 5.68]) {
      fx.ribbon({ name: 'knock', at: hit, dur: 0.25, color: ['accent', 'core'], glow: 0.22,
        width: u => 1.35 * gauge * snap * (1 - u * u), taper: s => 1 - 0.66 * s,
        path: (s, u) => {
          const r = 2 * gauge + snap * (0.56 * ease.out(u) + 0.42 * s * (1 - u));
          return [r * Math.cos(angle), rest + r * Math.sin(angle), r * 0.8 * Math.cos(angle * 2.3 + 1)];
        },
      });
    }
    fx.sound('whoosh', { at: hit - 0.34, volume: 0.24, pitch: 0.88 });
    fx.sound('hit', { at: hit, volume: 0.31, pitch: 1.38 });
    fx.sound('hit', { at: hit + (calm ? 0.585 : 0.475), volume: 0.12, pitch: 1.55 });
    fx.signal('land', hit);
  },
});
