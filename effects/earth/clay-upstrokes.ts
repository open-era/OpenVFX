import { defineEffect, ease } from '../../core/index.ts';
import { clayPull } from '../../shapes/clay-upstrokes.ts';

const unit = (v: number) => Math.min(1, Math.max(0, v));

export default defineEffect({
  id: 'earth.clay-upstrokes',
  title: 'Jittery upward clay strokes',
  category: 'earth',
  use: 'Play at the middle of a patch being painted with quick upward pulls of wet clay.',
  find: {
    en: ['jittery upward clay strokes', 'shaky clay brush strokes', 'wet slip brushed upwards', 'stop motion clay smears', 'ridged mud paint'],
    zh: ['抖动上刷的陶泥笔触', '向上涂抹黏土', '陶泥刷痕', '定格动画泥浆笔触'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.45, extent: 1.56, extentMax: 2,
  kind: 'trace', objects: [], elemental: true,
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of loaded brush strokes.' },
    span: { default: 1.83, min: 1.16, max: 2.35, about: 'Distance between the two outside pulls.' },
    height: { default: 2.54, min: 1.65, max: 3.2, about: 'Length of the tallest stroke from heel to tip.' },
    width: { default: 0.52, min: 0.3, max: 0.71, about: 'Breadth of the brush at full pressure.' },
    tremor: { default: 0.78, min: 0.12, max: 1.2, about: 'Sideways kicks and hesitations as the brush rises.' },
    ridges: { default: 4, min: 2, max: 7, about: 'Number of grooves combed into a brush load.' },
    pullTime: { default: 0.42, min: 0.26, max: 0.6, about: 'Seconds to draw each stroke from bottom to top.' },
  },
  variants: {
    terracotta: { about: 'Two broad, slow pulls of red earthenware slip.', colors: ['#c4633c', '#692b22', '#ffc590'], params: { count: 2, width: 0.71, span: 1.16, pullTime: 0.6, ridges: 3 } },
    rake: { about: 'A comb of close, thin strokes left by a rapidly shaken dry brush.', params: { count: 6, width: 0.31, tremor: 1.2, ridges: 2, pullTime: 0.27 }, speed: 1.22 },
    porcelain: { about: 'Short smooth swatches of pale porcelain with no stray crumbs.', colors: ['#add0df', '#456684', '#fffaeb'], params: { height: 1.71, span: 2.25, tremor: 0.15, ridges: 6 }, parts: { crumbs: { off: true } } },
  },
  build(fx) {
    const { count, span, height, width, tremor, ridges, pullTime } = fx.p as Record<
      'count' | 'span' | 'height' | 'width' | 'tremor' | 'ridges' | 'pullTime', number>;
    const calm = fx.reduced;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const shake = calm ? 0.08 : tremor;
    const zCurve = fx.rand.range(0.68, 1.05);
    const zSkew = fx.rand.range(-0.26, 0.26);
    // Keep the loose clay in a single foreground pass across all strokes.
    const crumbs: Array<() => void> = [];
    for (let i = 0; i < n; i++) {
      const lane = i / (n - 1);
      const arc = (lane - 0.5) * 2;
      const phase = fx.rand.angle();
      const side = i % 2 === 0 ? -1 : 1;
      const x = k * span * (lane - 0.5);
      const y = k * height * 0.048 * Math.sin(phase);
      // Place the pulls across a curved upright vessel face so the outer strokes wrap away in depth.
      const z = k * (zCurve * (0.42 - 0.88 * arc * arc) + zSkew * arc);
      const h = k * height * (0.51 - 0.1 * Math.abs(lane - 0.5) + 0.035 * Math.cos(phase));
      const w = k * width * (0.94 + 0.09 * Math.sin(phase));
      const at = lane * (calm ? 0.1 : 0.32);
      const dur = 1.07 + 0.04 * Math.cos(phase);
      const travel = calm ? 0.58 : pullTime;
      // Break the brush movement into alternating catches and releases.
      const front = (u: number) => {
        const t = unit(u * dur / travel);
        return ease.out(unit(t + shake * 0.023 * Math.sin(t * 12 * Math.PI)));
      };
      const remain = (u: number) => 1 - ease.smooth(unit((u - 0.64) / 0.33));
      const lift = (u: number) => 1 - remain(u);
      const angle = 0.095 * Math.cos(phase) - 0.24 * (lane - 0.5);
      const drag = 0.09 * Math.sin(phase);
      fx.shape(clayPull, {
        name: 'clay', at, dur, rot: angle,
        facing: [arc * 0.62 * zCurve, 0.16, 1],
        pos: u => [x - angle * h * 0.8 * lift(u), y + h * 0.8 * lift(u), z],
        size: [u => 1.22 * w * Math.sqrt(remain(u)), u => 1.12 * h * remain(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { front, tremor: shake, phase, comb: ridges, drag },
      });
      // A split tuft peels slightly proud of the heavy load along the same curved face.
      fx.shape(clayPull, {
        name: 'bristles', at, dur, rot: angle,
        facing: [arc * 0.72 * zCurve, 0.2, 1],
        pos: u => [x + side * w * 0.67 - angle * h * 0.65 * lift(u), y + h * (0.65 * lift(u) - 0.04), z + 0.11],
        size: [u => w * 0.19 * remain(u), u => h * 0.8 * remain(u)],
        color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
        p: { front, tremor: shake, phase: phase + 2, comb: 2, drag },
      });
      for (let j = 0; j < 3; j++) {
        const chip = fx.rand.angle();
        const along = (j + 0.5) / 3;
        const r = w * (0.084 + 0.037 * Math.cos(chip));
        const offset = h * (along * 1.45 - 0.78);
        crumbs.push(() => fx.sprites({
          name: 'crumbs', sprite: 'shard', count: fx.intensity, at: at + travel * (1 - Math.sqrt(1 - along * 0.84)),
          from: { shape: 'point', at: [x - angle * offset - side * w * (0.77 + 0.16 * Math.sin(chip)), y + offset] },
          depthOffset: (p) => z + 0.16 + (p.r[3] - 0.5) * 0.24,
          life: dur * 0.66, rot: chip, speed: 0, size: r, aspect: 1.46,
          sizeOver: u => ease.outCubic(unit(u * 6)) * (1 - ease.smooth(unit((u - 0.52) / 0.48))),
          color: ['primary', 'secondary'], glow: 0,
        }));
      }
    }
    for (const draw of crumbs) draw();
    fx.sound('hit', { volume: 0.28, pitch: 0.72 });
  },
});
