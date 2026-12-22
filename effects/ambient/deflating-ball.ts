import { defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { vinylBall } from '../../shapes/deflating-ball.ts';

const duration = 2.2;
const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'ambient.deflating-ball',
  title: 'Deflating ball',
  category: 'ambient',
  use: 'Play at the centre of an inflated ball as its valve opens and the skin folds down onto the ground.',
  find: {
    en: ['ball wrinkling as air escapes', 'deflating beach ball', 'leaking inflatable', 'rubber ball going flat', 'vinyl shell buckles', 'air hissing out of a valve'],
    zh: ['球漏气起皱', '沙滩球放气', '充气球瘪下去', '橡胶球泄气', '气阀漏气', '球皮塌陷'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 1.72, extentMax: 2.55, center: [0, 1.05],
  kind: 'deform', objects: ['shell', 'valve'],
  params: {
    radius: { default: 1.12, min: 0.76, max: 1.45, about: 'Radius of the ball before the air begins to escape.' },
    leakTime: { default: 1.42, min: 0.86, max: 1.68, about: 'Seconds from opening the valve to the last breath.' },
    collapse: { default: 0.73, min: 0.5, max: 0.84, about: 'Fraction of the original height lost to deflation.' },
    folds: { default: 6, min: 3, max: 8, about: 'Number of pleats gathered along the side walls.' },
    depth: { default: 0.91, min: 0.48, max: 1.12, about: 'Depth of the notches and shadows in the loose skin.' },
    jet: { default: 0.84, min: 0.52, max: 1.09, about: 'Length of an escaping breath in ball radii.' },
    spread: { default: 0.32, min: 0.17, max: 0.49, about: 'Angle in radians on each side of the central stream of air.' },
  },
  variants: {
    slowLeak: { about: 'A slow seep leaves a soft, half-full ball with just a few folds.', speed: 0.72, params: { leakTime: 1.67, collapse: 0.53, folds: 3, jet: 0.55 } },
    puncture: { about: 'A strong burst of air flattens the ball into tight pleats.', speed: 1.3, params: { leakTime: 0.9, collapse: 0.84, jet: 1.08, spread: 0.48, folds: 8 } },
    poolToy: { about: 'A small, brightly striped pool toy crumples into wide soft folds.', scale: 0.74, colors: ['#ff6047', '#942149', '#ffdf73'], params: { folds: 4, depth: 0.63 } },
  },
  build(fx) {
    const { radius, leakTime, collapse, folds, depth, jet, spread } = fx.p as Record<
      'radius' | 'leakTime' | 'collapse' | 'folds' | 'depth' | 'jet' | 'spread', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const slack = (u: number) => smooth((u * duration - 0.08) / leakTime);
    const settle = (u: number) => 1 - smooth((u - 0.79) / 0.19);
    const rx = (u: number) => r * settle(u) * (1 - 0.17 * slack(u));
    const ry = (u: number) => r * settle(u) * (1 - collapse * slack(u));
    const drift = (u: number) => calm ? 0 : -r * 0.032 * Math.sin(phase + 22 * u) * Math.sin(Math.PI * slack(u));
    const valve = (u: number): [number, number, number] => [
      drift(u) + 0.54 * rx(u), (1.48 - 0.24 * slack(u)) * ry(u), 0.58 * ry(u),
    ];

    fx.shape(disc, {
      name: 'shell', space: 'ground', dur: duration, pos: u => [drift(u), 0, 0],
      size: [u => rx(u) * 1.12, u => rx(u) * 0.26],
      color: 'secondary', color2: 'secondary', alpha: u => 0.42 * settle(u), glow: 0,
      p: { radius: 0.72, hole: -0.6, bloom: 0 },
    });
    fx.shape(vinylBall, {
      name: 'shell', dur: duration, pos: u => [drift(u), ry(u), 0],
      size: [u => rx(u) / 0.86, u => ry(u) / 0.86],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { slack, folds: Math.round(folds), depth, phase },
    });
    fx.shape(disc, {
      name: 'valve', dur: duration, pos: valve, facing: [0.54, 0.36, 0.76], rot: -0.6,
      size: [u => rx(u) * 0.274, u => ry(u) * 0.208],
      color: 'accent', color2: 'secondary', glow: 0, p: { radius: 0.46, hole: -0.5, bloom: 0 },
    });
    fx.shape(disc, {
      name: 'valve', dur: duration, pos: u => {
        const [x, y, z] = valve(u);
        return [x, y, z + 0.02 * ry(u)];
      }, facing: [0.54, 0.36, 0.76], rot: -0.6,
      size: [u => rx(u) * 0.136, u => ry(u) * 0.098],
      color: 'secondary', color2: 'secondary', glow: 0, p: { radius: 0.45, hole: -0.5, bloom: 0 },
    });

    // Each stream starts at the moving valve and curls out in 3D as its pressure ebbs.
    for (let i = -1; i <= 1; ++i) {
      const angle = 0.68 + i * spread;
      const length = r * jet * (i === 0 ? 1 : 0.76);
      const at = 0.08 + Math.abs(i) * 0.07;
      const dur = leakTime - at + 0.08;
      fx.ribbon({
        name: 'air', at, dur, color: ['core', 'accent', 'secondary'], glow: 0.08,
        width: u => r * (i === 0 ? 0.094 : 0.066) * smooth(u * 7) * smooth((1 - u) * 3),
        taper: s => Math.sin(Math.PI * s) ** 0.55,
        path(s, u) {
          const [x, y, z] = valve((at + u * dur) / duration);
          const wave = calm ? 0 : Math.sin(phase + 10 * s - 19 * u + i);
          const reach = length * (0.07 + s * (1 - 0.37 * u + 0.08 * wave)) * smooth(u * 6) * smooth((1 - u) * 3.2);
          const bend = reach * (i * 0.18 * s + 0.1 * wave);
          return [
            x + reach * Math.cos(angle) - bend * Math.sin(angle),
            y + reach * Math.sin(angle) + bend * Math.cos(angle),
            z + reach * (0.44 + i * 0.34 + 0.14 * wave),
          ];
        },
      });
    }
    fx.sound('hit', { at: 0.08, volume: 0.24, pitch: 1.4 });
  },
});
