import { defineEffect, ease } from '../../core/index.ts';
import { countingTread } from '../../shapes/numbered-stairs.ts';

const unit = (value: number) => Math.max(0, Math.min(1, value));

export default defineEffect({
  id: 'ui.numbered-stairs',
  title: 'Numbers appearing on successive stairs',
  category: 'ui',
  use: 'Center on a staircase to count progress from the lowest tread to the landing, one lit number per step.',
  find: {
    en: ['numbers appearing on successive stairs', 'stair treads light up with digits', 'numbered staircase', 'count up steps one by one', 'ascending step counter'],
    zh: ['楼梯上依次出现数字', '台阶数字逐级点亮', '阶梯计数', '楼梯进度提示'],
  },
  events: ['checkpoint', 'score.gain'],
  timing: 'once', duration: 2.6, extent: 3.25, extentMax: 5.1,
  kind: 'hud', objects: ['stairs'], needs: ['text'],
  params: {
    steps: { default: 5, min: 3, max: 6, about: 'Number of treads, rounded to the nearest step.' },
    span: { default: 2.42, min: 1.95, max: 3.3, about: 'Width of the front edge of each step.' },
    run: { default: 0.72, min: 0.28, max: 1.04, about: 'Horizontal offset to the next tread.' },
    depth: { default: 0.86, min: 0.69, max: 1.04, about: 'Visible depth of the surface carrying a digit.' },
    rise: { default: 0.36, min: 0.22, max: 0.52, about: 'Height of the vertical face below each tread.' },
    numeral: { default: 1.04, min: 0.78, max: 1.16, about: 'Type size of a number relative to the tread depth.' },
    climb: { default: 1.36, min: 0.82, max: 1.68, about: 'Seconds from the first number appearing to the last.' },
    stripe: { default: 0.3, min: 0.16, max: 0.56, about: 'Fraction of the riser occupied by the running light.' },
  },
  variants: {
    podium: { about: 'Three broad gold steps count out the places on a winners’ podium.', colors: ['#ffc349', '#813419', '#ff8d25', '#fffadc'], params: { steps: 3, span: 3.2, climb: 0.86, depth: 1.03, rise: 0.48 } },
    tower: { about: 'Six steep violet steps climb almost straight up for a floor counter.', colors: ['#9e92ff', '#412689', '#ec7bff'], params: { steps: 6, run: 0.32, rise: 0.51, span: 2.05, climb: 1.65 } },
    runway: { about: 'Shallow mint steps with broad lit edges mark a fast diagonal route.', colors: ['#27efbf', '#10536a', '#baff44'], params: { run: 1.04, depth: 0.7, rise: 0.24, stripe: 0.55, climb: 0.95 } },
  },
  build(fx) {
    const { steps, span, run, depth, rise, numeral, climb, stripe } = fx.p as Record<
      'steps' | 'span' | 'run' | 'depth' | 'rise' | 'numeral' | 'climb' | 'stripe', number>;
    const count = Math.round(steps);
    const scale = Math.sqrt(fx.intensity);
    const seconds = fx.duration;
    const calm = fx.reduced;
    const pitch = depth + rise;
    const boxX = (span + run) * 0.53;
    const boxY = depth * 0.55 + rise;
    for (let i = count - 1; i >= 0; --i) {
      const progress = i / (count - 1);
      const offset = i - (count - 1) / 2;
      const x = offset * run * scale;
      const y = (offset * pitch + rise / 2) * scale;
      const at = 0.16 + progress * climb;
      const polish = fx.rand.range(0.48, 0.94);
      const travel = fx.rand.range(0.31, 0.42);
      const open = (u: number) => ease.outCubic(unit((u * seconds - 0.11 * progress) / 0.21));
      const close = (u: number) => 1 - ease.smooth(unit((u * seconds - 2.04 - 0.12 * progress) / 0.27));
      const size = (u: number) => scale * open(u) * close(u);
      const age = (u: number) => unit((u * seconds - at) / travel);
      const light = (u: number) => ease.outCubic(unit((u * seconds - at) / (calm ? 0.26 : 0.17)));
      fx.shape(countingTread, {
        name: 'stairs', pos: [x, y], size: [u => boxX * size(u), u => boxY * size(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { span, run, depth, rise, stripe, charge: light, sweep: u => age(u) * 2.7 - 1.35, polish: calm ? 0 : polish },
      });
      // Only the travelling highlight needs a ribbon; the settled stripe belongs to the riser.
      const edgeSize = (u: number) => size((at + u * travel) / seconds);
      fx.ribbon({
        name: 'edgeLights', at, dur: travel, segments: 4, taper: () => 1,
        path: (s, u) => [x + ((s - 0.5) * span * 0.93 - run / 2) * edgeSize(u), y - (depth / 2 + rise * 0.46) * edgeSize(u)],
        head: u => calm ? 1 : ease.outCubic(unit(u * 1.8)),
        tail: u => calm ? 0 : ease.smooth(unit((u - 0.23) / 0.77)),
        width: u => rise * stripe * edgeSize(u) * Math.sin(Math.PI * u),
        color: ['primary', 'accent', 'core'], glow: 0.36,
      });
      fx.text({
        name: 'digits', text: String(i + 1), pos: [x, y], color: 'core',
        size: u => depth * numeral * size(u) * light(u) * (calm ? 1 : 1 + 0.08 * Math.sin(Math.PI * age(u))),
      });
      fx.sound('pop', { at, pitch: 0.92 + progress * 0.78, volume: 0.24 });
    }
  },
});
