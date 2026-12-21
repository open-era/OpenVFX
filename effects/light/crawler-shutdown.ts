import { defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { crawler, workLights } from '../../shapes/crawler-shutdown.ts';

const duration = 2.4;
const unit = (v: number) => Math.max(0, Math.min(1, v));

export default defineEffect({
  id: 'light.crawler-shutdown',
  title: 'Crawler settles and floodlights dim',
  category: 'light',
  use: 'Play at ground level between the tracks when a heavy rig parks, sinks on its hydraulics and shuts off its work lights.',
  find: {
    en: ['heavy machine settles floodlights dim', 'crawler shutdown', 'hydraulic suspension sinks', 'work lights power down', 'tracked vehicle parking dust'],
    zh: ['重型机械下沉探照灯变暗', '履带车停机', '液压悬挂回落', '工作灯熄灭', '停车扬尘'],
  },
  events: ['hit.heavy'], timing: 'once', duration,
  extent: 3.2, extentMax: 3.45, center: [0, 1.12],
  kind: 'glow', objects: ['machine'],
  params: {
    stroke: { default: 0.64, min: 0.28, max: 0.86, about: 'Distance the cab travels down the pistons.' },
    settle: { default: 0.77, min: 0.46, max: 1.02, about: 'Seconds before the suspension bottoms out.' },
    reach: { default: 1.17, min: 0.78, max: 1.36, about: 'Outward throw of each work light on the ground.' },
    spread: { default: 0.51, min: 0.29, max: 0.63, about: 'Half width of each fan at the floor.' },
    dim: { default: 0.84, min: 0.54, max: 1.05, about: 'Seconds for the hot lenses to go dark after the cab sinks.' },
    count: { default: 12, min: 5, max: 23, about: 'Dust puffs squeezed from under each track.' },
    drift: { default: 1.38, min: 0.65, max: 1.95, about: 'Outward speed of the displaced dust.' },
  },
  variants: {
    quarry: { about: 'An ochre hauler drops hard into loose quarry dust.', colors: ['#e48320', '#484058', '#ffd758', '#fff9d2'],
      params: { stroke: 0.83, settle: 0.55, drift: 1.9, count: 22 } },
    nightWatch: { about: 'Cool wide lamps linger on a slowly parking patrol rig.', colors: ['#68b6ef', '#343367', '#82ffe9', '#efffff'],
      params: { reach: 1.34, spread: 0.62, settle: 0.98, dim: 1.03 }, parts: { dust: { off: true } } },
    blackout: { about: 'A squat recovery vehicle cuts its narrow beams in a hurry.', speed: 1.24, stretch: [1, 0.79],
      params: { dim: 0.54, reach: 0.84, spread: 0.31, stroke: 0.35, count: 6 } },
  },
  build(fx) {
    const { stroke, settle, reach, spread, dim, count, drift } = fx.p as Record<
      'stroke' | 'settle' | 'reach' | 'spread' | 'dim' | 'count' | 'drift', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const trim = fx.rand.range(0, 1);
    const throwDistance = reach * fx.rand.range(0.96, 1.03);
    const rebound = fx.reduced ? 0 : fx.rand.range(0.09, 0.16);
    const spring = keys([0, -0.55], [0.125, 1], [0.32, -0.19], [0.5, 0]);
    const height = (u: number) => {
      const t = duration * u;
      const drop = unit(t / settle);
      const offset = t < settle ? 1 - Math.pow(drop, 2.35) * (1 + 0.55 * rebound) : rebound * spring(t - settle);
      return 0.12 + stroke * (fx.reduced ? 0.38 : 1) * offset;
    };
    const lampY = (u: number) => height(u) + 1.152;
    const power = (u: number) => 1 - ease.smooth(unit((duration * u - settle * 0.83) / dim));
    const exit = (u: number) => 1 - ease.smooth(unit((u - 0.79) / (flat ? 0.156 : 0.19)));
    const chassisScale = (u: number) => k * (flat ? exit(u) : 1);
    // Build a 3D tracked chassis volume behind the detailed front face; in 2D all slices align pixel-for-pixel.
    for (let i = 8; i >= 1; i--) {
      const z = -0.09 * i * k;
      fx.shape(crawler, {
        name: 'machine', dur: duration, size: u => 1.8 * chassisScale(u),
        pos: u => [0, 1.56 * chassisScale(u), z * (flat ? exit(u) : 1)], facing: 'upright',
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        alpha: flat ? 1 : u => exit(u) * exit(u), p: { travel: height, trim, body: 1 },
      });
    }
    fx.shape(crawler, {
      name: 'machine', dur: duration, size: u => 1.8 * chassisScale(u),
      pos: u => [0, 1.56 * chassisScale(u), 0], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: flat ? 1 : exit, p: { travel: height, trim, body: 0 },
    });
    // Vertical floodlight fans at the front bezels plus matching ground-space footprint pools on the floor.
    fx.shape(workLights, {
      name: 'beams', dur: duration, pos: [0, 1.1 * k, 0.02 * k], facing: 'upright', size: [3.2 * k, 1.45 * k],
      color: 'core', color2: 'primary', color3: 'accent', glow: flat ? 0 : 0.64,
      alpha: u => power(u) > 0 ? 1 : 0,
      p: { height: lampY, reach: throwDistance, spread, power, part: 1 },
    });
    fx.shape(workLights, {
      name: 'beams', space: 'ground', dur: duration, pos: [0, 0, 0.03 * k], size: [3.2 * k, 0.65 * k],
      color: 'core', color2: 'primary', color3: 'accent', glow: flat ? 0 : 0.64,
      alpha: u => power(u) > 0 ? 1 : 0,
      p: { height: lampY, reach: throwDistance, spread, power, part: 2 },
    });
    for (const side of [-1, 1]) {
      const x = side * 1.018 * k;
      const lens = fx.rand.range(0.96, 1.04);
      fx.shape(disc, {
        name: 'lamps', dur: duration, pos: u => [x, lampY(u) * k, 0.04 * k], facing: 'upright',
        size: u => k * lens * (0.23 + 0.17 * power(u)) * Math.sqrt(power(u)),
        p: { radius: 0.51, hole: -0.1, bloom: 1.1 },
        color: 'accent', color2: 'core', glow: 0.85, alpha: power,
      });
      fx.sprites({
        name: 'dust', at: settle, sprite: 'puff', count: count * fx.intensity, emit: 0.15,
        from: { shape: 'point', at: [side * 1.12 * k, 0.08 * k] },
        depthOffset: p => -0.36 * k + (p.r[3] - 0.5) * 0.9 * k,
        dir: side > 0 ? 0.33 : Math.PI - 0.33, spread: 0.55,
        gravity: 0.74 * k, drag: 1.45, speed: [0.48 * drift * k, 1.48 * drift * k],
        life: [0.54, 1.08], size: [0.075 * k, 0.23 * k], spin: [-1.9, 1.9],
        sizeOver: keys([0, 0.22], [0.29, 1], [0.57, 0.84], [1, 0]),
        alphaOver: u => 1 - u * u, alpha: 0.72, glow: 0,
        color: ['accent', 'primary', 'secondary'],
      });
    }
    fx.feel({ at: settle, shake: 0.23 * stroke });
    fx.sound('hit', { at: settle, pitch: 0.52, volume: 0.84 });
    fx.sound('hit', { at: settle + dim * 0.82, pitch: 1.15, volume: 0.17 });
  },
});
