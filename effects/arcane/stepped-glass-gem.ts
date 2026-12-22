import { defineEffect, ease, keys } from '../../core/index.ts';
import { glassStepCut, gemCatchlight } from '../../shapes/stepped-glass-gem.ts';

// Advance at the start of each beat, then let the new cut hold still.
function growth(t: number, beats: number, span: number) {
  const beat = Math.max(0, Math.min(beats, t * beats / span));
  const whole = Math.floor(beat);
  return (whole + ease.outCubic(Math.min(1, (beat - whole) * 2.4))) / beats;
}

export default defineEffect({
  id: 'arcane.stepped-glass-gem',
  title: 'Stepped glass gem growth',
  category: 'arcane',
  use: 'Place at the foot of a forming treasure to grow a glass jewel in distinct beats before it folds away.',
  find: {
    en: ['stepped glass gem growth', 'crystal grows in stages', 'faceted jewel rising', 'step cut gemstone', 'crystal cluster sprouting'],
    zh: ['玻璃宝石分段生长', '阶梯切割宝石', '水晶簇生长', '晶体逐级长出', '宝石成形'],
  },
  events: ['spawn', 'pickup.gem', 'reward.big'],
  timing: 'once', duration: 1.65, elemental: true,
  extent: 1.57, extentMax: 2.12, center: [0, 1.1],
  kind: 'growth', objects: [],
  params: {
    height: { default: 2.22, min: 1.68, max: 2.72, about: 'Height of the fully grown central crystal.' },
    width: { default: 0.66, min: 0.44, max: 0.86, about: 'Half width of the cut glass before the bevel.' },
    steps: { default: 4, min: 2, max: 6, about: 'Number of separate growth beats before the jewel settles.' },
    growTime: { default: 0.84, min: 0.56, max: 1.03, about: 'Seconds spent growing to full height.' },
    bevel: { default: 0.39, min: 0.22, max: 0.61, about: 'Share of each face occupied by the two cut ledges.' },
    fan: { default: 0.73, min: 0.48, max: 0.97, about: 'Angle in radians between the side shoots and the centre.' },
    glintSize: { default: 0.31, min: 0.17, max: 0.47, about: 'Length of the glints that catch on the finished facets.' },
  },
  variants: {
    rose: { about: 'A broad rose quartz opens in two quick beats for a small reward.', colors: ['#ff739b', '#8a225f', '#ffe4bb'], params: { height: 1.75, width: 0.83, growTime: 0.58, steps: 2 } },
    spire: { about: 'A tall sapphire needle builds slowly with narrow satellite crystals.', colors: ['#4684ff', '#292283', '#92faff'], params: { height: 2.68, width: 0.48, fan: 0.49, steps: 6, growTime: 1.02 } },
    emerald: { about: 'A wide fan of deep green gems catches large flashes along heavy cut edges.', colors: ['#20dc94', '#00586a', '#ceff9a'], params: { bevel: 0.58, fan: 0.94, glintSize: 0.44 } },
  },
  build(fx) {
    const { height, width, steps, growTime, bevel, fan, glintSize } = fx.p as Record<'height' | 'width' | 'steps' | 'growTime' | 'bevel' | 'fan' | 'glintSize', number>;
    const k = Math.sqrt(fx.intensity);
    const beats = Math.round(steps);
    const glass = fx.look.solid > 0 ? 0 : 1;
    const close = keys([0, 1], [0.73, 1], [0.79, 0.94], [0.89, 0.32], [0.95, 0], [1, 0]);
    const reflections: Array<() => void> = [];
    for (const side of [-1, 1, 0]) {
      const offset = side === 0 ? 0 : growTime * (side < 0 ? 0.21 : 0.36);
      const angle = side * fan + (fx.rand.next() - 0.5) * 0.09;
      const phase = (fx.rand.next() - 0.5) * 0.35;
      const h = height * k * 0.5 * (side === 0 ? 1 : 0.62 + 0.13 * fx.rand.next());
      const w = width * k * (side === 0 ? 1 : 0.59);
      const dx = Math.sin(angle), dy = Math.cos(angle);
      const level = (u: number) => growth(u * 1.65 - offset, beats, growTime - offset) * close(u);
      const broad = (u: number) => Math.pow(level(u), 0.72);
      const dz = side === 0 ? 0 : -side * 0.28;
      fx.shape(glassStepCut, {
        name: side === 0 ? 'jewel' : 'shoots', dur: 1.65,
        pos: u => [dx * h * level(u), dy * h * level(u), dz * h * level(u)], rot: -angle, facing: 'upright',
        size: [u => w * broad(u), u => h * level(u)],
        color: side === 0 ? 'primary' : 'accent', color2: 'secondary', color3: side === 0 ? 'accent' : 'primary',
        p: { bevel, phase, glass, sweep: u => (u*1.65 - growTime)*3.4 - 0.25 },
      });
      const at = growTime * 0.88 + (side === 0 ? 0.19 : side < 0 ? 0 : 0.09);
      const length = glintSize * k * (side === 0 ? 1 : 0.74);
      reflections.push(() => fx.shape(gemCatchlight, {
        name: 'glints', at, dur: 0.32, color: 'core', glow: 0.76, facing: 'upright',
        size: keys([0, 0], [0.29, length], [0.52, length*0.72], [1, 0]),
        pos: u => {
          const t = (at + u*0.32)/1.65;
          const y = h * 1.61 * level(t), x = w * (side || -1) * 0.49 * broad(t);
          return [dx*y + dy*x, dy*y - dx*x, dz * h * level(t) + 0.03];
        },
      }));
    }
    for (const reflect of reflections) reflect();
    fx.sound('hit', { at: growTime * (1 - 1 / beats), pitch: 1.8, volume: 0.23 });
  },
  reduced(fx) {
    const { height, width, steps, growTime, bevel } = fx.p as Record<'height' | 'width' | 'steps' | 'growTime' | 'bevel', number>;
    const k = Math.sqrt(fx.intensity);
    const level = keys([0, 0], [0.3, 0.86], [0.65, 1], [0.94, 0], [1, 0]);
    fx.shape(glassStepCut, {
      name: 'jewel', dur: 1.65, pos: u => [0, height*k*0.5*level(u), 0], facing: 'upright',
      size: [u => width*k*level(u), u => height*k*0.5*level(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { bevel, phase: fx.rand.next()*0.3, glass: fx.look.solid > 0 ? 0 : 1, sweep: 0.35 },
    });
    fx.sound('hit', { at: growTime * (1 - 1 / Math.round(steps)), pitch: 1.8, volume: 0.23 });
  },
});
