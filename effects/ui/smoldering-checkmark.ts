import { clamp01, defineEffect, ease, keys, materialPaint } from '../../core/index.ts';
import { cinderTick } from '../../shapes/smoldering-checkmark.ts';

export default defineEffect({
  id: 'ui.smoldering-checkmark',
  title: 'Smoldering checkmark',
  category: 'ui',
  use: 'Place over a completed objective to brand a check into the display and shed glowing embers.',
  find: {
    en: ['smoldering checkmark with embers', 'smouldering check mark', 'burning success tick', 'fiery confirmation', 'charred task complete'],
    zh: ['冒火星的对勾', '余烬打勾', '燃烧的确认标记', '任务完成火花'],
  },
  events: ['ui.confirm', 'ui.ready'],
  elemental: true,
  timing: 'once', duration: 1.7,
  extent: 1.85, extentMax: 2.64, center: [0, .23],
  kind: 'hud', objects: [],
  params: {
    radius: { default: 1.75, min: 1.2, max: 2.2, about: 'Scales the tick and the bed the embers rise from.' },
    width: { default: .145, min: .095, max: .19, about: 'Half thickness of the charred stroke relative to the radius.' },
    depth: { default: .44, min: .3, max: .57, about: 'Sets how far the elbow dips below the centre.' },
    drawTime: { default: .28, min: .16, max: .48, about: 'Seconds for the glowing tip to finish the check.' },
    count: { default: 36, min: 14, max: 68, about: 'Number of sparks that break free across both strokes.' },
    rise: { default: 4.3, min: 1.6, max: 6.2, about: 'Buoyant acceleration of the floating cinders.' },
    fleck: { default: .083, min: .052, max: .112, about: 'Half width of the largest glowing chips.' },
    heat: { default: .94, min: .55, max: 1.24, about: 'How much of the coal surface turns incandescent.' },
  },
  variants: {
    forge: { about: 'A heavy orange brand throws a dense shower of hot chips.', colors: ['#ff651b', '#741908', '#ffd44e'],
      params: { count: 66, width: .188, heat: 1.16, rise: 6 } },
    ghostFire: { about: 'Pale green sparks drift above a slowly drawn spectral tick.', colors: ['#32edac', '#16435e', '#d8ffac'],
      speed: .8, params: { width: .1, drawTime: .46, count: 22, fleck: .072, depth: .55 } },
    banked: { about: 'A compact low coal glow with only a few stray embers suits a quiet confirmation.',
      scale: .78, params: { heat: .62, count: 14, rise: 2, depth: .31, drawTime: .18 } },
  },
  build(fx) {
    const { radius, width, depth, drawTime, count, rise, fleck, heat } = fx.p as Record<
      'radius' | 'width' | 'depth' | 'drawTime' | 'count' | 'rise' | 'fleck' | 'heat', number>;
    const k = Math.sqrt(fx.intensity);
    const size = radius * k;
    const grain = fx.rand.angle() * 3;
    const dur = fx.duration * .91;
    const natural = !fx.look.element;
    const progress = (u: number) => fx.reduced ? 1 : clamp01(u * dur / drawTime);
    const body = (u: number) => ease.outCubic(clamp01(u * 12)) * (1 - ease.in(clamp01((u - .56) / .42))) ** 1.7;
    const p = { depth, grain, head: progress, heat: (u: number) => heat * (1 - .76 * clamp01((u - .34) / .64)) };
    const char = natural && !fx.recoloured('crust');
    fx.shape(cinderTick, {
      name: 'crust', size, dur, color: char ? 'bad' : 'secondary', color2: char ? 'secondary' : 'primary',
      p: { ...p, crust: 1, shade: char ? .49 : 1, width: u => width * body(u) }, alpha: u => clamp01((1 - u) * 10),
    });
    const fire = natural && !fx.recoloured('coals');
    fx.shape(cinderTick, {
      name: 'coals', size, dur, color: fire ? 'bad' : 'primary', color2: 'secondary', color3: fire ? 'gold' : 'accent',
      glow: .29, p: { ...p, width: u => .76 * width * body(u) * (1 - .44 * u * u) },
      alpha: u => clamp01((.97 - u) * 6),
    });
    // Stagger the sources along the stroke so a spark never precedes the writing tip.
    const knots = [[-.69, .04, 0], [-.22, -depth, .32], [.245, (.57-depth)/2, .66], [.71, .57, 1]] as const;
    for (let i = 0; i < 3; i++) {
      const [x, y, t] = knots[i]!;
      const [xx, yy, end] = knots[i + 1]!;
      const at = drawTime * end;
      const from = { shape: 'line' as const, from: [x * size, y * size] as const, to: [xx * size, yy * size] as const };
      fx.sprites({
        name: 'soot', sprite: 'puff', at: at + .05, emit: .45, count: (end - t) * count * .34 * fx.intensity,
        from, life: [.43, .68], size: [.064 * k, .145 * k], sizeOver: keys([0, .25], [.54, 1], [1, 0]),
        color: 'dark', alpha: .34, spin: [-2, 2], speed: [.05, .34], gravity: -.66 * rise, drag: 1,
      });
      fx.sprites({
        name: 'embers', sprite: fx.look.edge > .2 ? 'mote' : 'shard', at, emit: .46, count: count * (end - t) * fx.intensity,
        from, life: [.48, .72], size: [fleck * .63 * k, fleck * k], aspect: [1, 1.65],
        sizeOver: keys([0, .34], [.32, 1], [.67, .86], [1, 0]), spin: [-6, 6],
        dir: Math.PI / 2, spread: 2.55, speed: [.72, 1.74], gravity: -rise, drag: 1.75,
        wobble: { amp: .075 * k, freq: 6 }, glow: .78,
        color: natural && !fx.recoloured('embers') ? ['gold', 'core', 'gold', 'bad'] : materialPaint('embers'),
      });
    }
    fx.signal('checked', drawTime);
    fx.sound('pop', { volume: .21, pitch: .78 });
    fx.sound('sparkle', { at: drawTime, volume: .25, pitch: .83 });
  },
});
