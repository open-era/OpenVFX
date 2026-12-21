import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { pendantCast, pendantGlare, pendantPool, pendantShade } from '../../shapes/overhead-lamp.ts';

type Param = 'shade' | 'reach' | 'spread' | 'bulb' | 'bloom' | 'gap' | 'depth' | 'pool';

function lamp(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const split = fx.rand.range(-0.12, 0.12);
  const first = 0.28 + fx.rand.range(-0.016, 0.016);
  const second = first + p.gap;
  const smooth = (v: number) => ease.smooth(Math.min(1, Math.max(0, v)));
  const show = (u: number) => smooth(u / 0.095) * smooth((0.95 - u) / 0.15);
  const dip = (t: number, hold: number) => smooth((t + 0.046) / 0.032) * (1 - smooth((t - hold) / 0.043));
  const power = (u: number) => {
    const loss = calm ? 0.10 * (1 - Math.cos(Math.PI * 2 * u))
      : Math.max(dip(u - first, 0.017), dip(u - second, 0.048));
    return 1 - p.depth * loss;
  };
  const strength = Math.sqrt(fx.intensity);
  const lit = (u: number) => show(u) * power(u);
  const width = p.spread * (0.8 + 0.2 * strength);
  const length = (u: number) => p.reach * show(u);
  const span = (u: number) => width * (flat ? lit(u) : show(u));
  const radius = (u: number) => p.bloom * lit(u) * (0.72 + 0.28 * strength);

  fx.shape(pendantPool, {
    name: 'pool', pos: u => [0, -p.reach * show(u)],
    size: [u => width * lit(u), u => p.pool * lit(u)],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.52,
    p: { power },
  });
  fx.shape(pendantCast, {
    name: 'beam', pos: u => [0, -length(u) * 0.5], size: [span, u => length(u) * 0.625],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.36,
    p: { power, mouth: 0.51 * p.shade / width, split },
  });
  if (flat) {
    fx.shape(pendantGlare, {
      name: 'bloom', size: u => radius(u) * 0.75, color: 'core', color2: 'accent', glow: 0,
    });
  } else {
    fx.shape(glow, {
      name: 'bloom', size: radius, color: 'accent', color2: 'primary', glow: 0.88,
      p: { radius: 0.98, power: 2.35 },
    });
  }
  fx.shape(pendantShade, {
    name: 'shade', pos: u => [0, p.shade * 0.50 * show(u)],
    size: [u => p.shade * show(u), u => p.shade * 0.81 * show(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { power },
  });
  fx.shape(disc, {
    name: 'bulb', pos: u => [0, -0.045 * show(u)], size: u => p.bulb * show(u),
    color: 'secondary', color2: 'accent', glow: 0,
    p: { radius: 0.80, hole: -0.1, bloom: 0 },
  });
  fx.shape(disc, {
    name: 'bulb', pos: u => [0, -0.045 * show(u)], size: u => p.bulb * lit(u),
    color: 'core', color2: 'primary', glow: 0.78,
    p: { radius: 0.79, hole: -0.1, bloom: 0.6 },
  });
  if (!flat) {
    fx.shape(glow, {
      name: 'bloom', size: [radius, u => radius(u) * 0.24],
      color: 'primary', color2: 'core', glow: 0.86, p: { radius: 0.94, power: 2 },
    });
  }
  for (const at of [first, second]) {
    fx.sound('zap', { at: at * fx.duration, volume: p.depth * 0.14, pitch: at === first ? 1.56 : 1.22 });
  }
}

export default defineEffect({
  id: 'light.overhead-lamp',
  title: 'Overhead lamp flickering twice',
  category: 'light',
  use: 'Place at the bulb of a hanging light to interrupt its beam twice before the power steadies.',
  find: {
    en: ['overhead lamp flickering twice', 'ceiling light double flicker', 'hanging light cuts out', 'faulty pendant lamp', 'power dip'],
    zh: ['吊灯闪烁两次', '顶灯忽明忽暗', '灯泡接触不良', '天花板灯闪两下'],
  },
  events: ['weather.thunder'],
  timing: 'once', duration: 1.8,
  extent: 1.88, extentMax: 2.38, center: [0, -0.38],
  kind: 'lightcast', objects: ['shade'],
  params: {
    shade: { default: 0.79, min: 0.54, max: 1.02, about: 'Size of the hanging reflector and its suspension wire.' },
    reach: { default: 1.93, min: 1.28, max: 2.34, about: 'Distance from the bulb to the lit floor.' },
    spread: { default: 1.32, min: 0.85, max: 1.79, about: 'Half span of the cone at its foot.' },
    bulb: { default: 0.235, min: 0.15, max: 0.34, about: 'Radius of the glass globe under the shade.' },
    bloom: { default: 1.06, min: 0.64, max: 1.64, about: 'Reach of the glare around the bulb.' },
    gap: { default: 0.265, min: 0.20, max: 0.38, about: 'Fraction of the play separating the two interruptions.' },
    depth: { default: 0.98, min: 0, max: 1, about: 'Power lost on each dip, or 0 for steady light without a flicker.' },
    pool: { default: 0.21, min: 0.12, max: 0.36, about: 'Depth of the oval of light on the floor.' },
  },
  variants: {
    brightBloom: {
      about: 'A steady overhead lamp casts a broad warm bloom for a well-lit entrance.',
      colors: ['#ffcd66', '#985036', '#fff5ac', '#fffef1'],
      params: { depth: 0, bloom: 1.64, spread: 1.65, bulb: 0.32 },
      parts: { bloom: { brightness: 1.55 } },
    },
    interrogation: {
      about: 'A cold narrow cone isolates a single spot under a large metal shade.',
      colors: ['#9cc8eb', '#33406a', '#578fff', '#f2ffff'],
      params: { shade: 1.01, spread: 0.85, reach: 2.3, bloom: 0.74, gap: 0.36 },
    },
    pilotLight: {
      about: 'A small amber fixture throws a short pool of light in a cramped passage.',
      colors: ['#ff8a36', '#872353', '#ffd148', '#ffefc2'],
      params: { reach: 1.3, shade: 0.56, spread: 0.92, pool: 0.31, depth: 0.7 },
      speed: 1.16,
    },
    bareBulb: {
      about: 'A bare warm bulb sputters twice in its small hanging socket before glowing steadily.',
      colors: ['#ffb44a', '#584037', '#874728', '#fff4cb'],
      params: { shade: 0.54, bulb: 0.34, bloom: 0.94, gap: 0.25, depth: 1 },
      parts: {
        beam: { off: true }, pool: { off: true },
        shade: { stretch: [0.32, 1.18], offset: [0, 0.22] }, bulb: { stretch: [1, 1.13] },
      },
      speed: 1.65,
    },
    amberIndicator: {
      about: 'A small amber panel indicator flickers twice before settling into a steady glow.',
      colors: ['#c96a00', '#2e1700', '#8a3f00', '#ffc75a'],
      params: { bulb: 0.27, bloom: 1.22, gap: 0.26, depth: 1 },
      parts: {
        beam: { off: true }, pool: { off: true }, shade: { off: true },
        bulb: { stretch: [1.38, 0.66], brightness: 1.35 },
        bloom: { brightness: 1.15 },
      },
      speed: 1.1,
    },
    beaconBulb: {
      about: 'A replacement beacon bulb flickers on with two sharp bursts of red glare and then holds its light.',
      colors: ['#ff3020', '#391322', '#a4070a', '#ffdd97'],
      params: { bulb: 0.3, bloom: 1.52, gap: 0.24, depth: 1 },
      parts: {
        beam: { off: true }, pool: { off: true }, shade: { off: true },
        bulb: { stretch: [1, 1.35] }, bloom: { brightness: 1.1 },
      },
      speed: 1.9,
    },
  },
  build(fx) { lamp(fx, false); },
  reduced(fx) { lamp(fx, true); },
});
