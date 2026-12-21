import { defineEffect, keys, TAU } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'ui.radar-blip-label',
  title: 'Radar blip label',
  category: 'ui',
  use: 'Play on a radar contact with its callsign as text, move the blip and its green label together with handle.moveTo and stop when contact is lost.',
  find: {
    en: ['green text label following blip', 'radar blip label', 'tracking callsign', 'persistent minimap contact tag', 'friendly target identifier'],
    zh: ['跟随雷达光点的绿色文字标签', '雷达目标呼号', '小地图友军标记', '目标跟踪标签'],
  },
  events: ['ui.target'], needs: ['text'], kind: 'hud', objects: [],
  timing: 'sustained', duration: 2, attack: 0.09, release: 0.36,
  center: [1.2, 0.5], extent: 2.43, extentMax: 4.4,
  params: {
    radius: { default: 0.47, min: 0.32, max: 0.64, about: 'Radius of the contact tracking brackets.' },
    dot: { default: 0.46, min: 0.28, max: 0.66, about: 'Blip radius as a fraction of the tracking radius.' },
    stem: { default: 0.85, min: 0.6, max: 1.16, about: 'Horizontal and vertical reach of the angled leader.' },
    span: { default: 2.12, min: 1.54, max: 2.75, about: 'Length of the callsign underline and room for the text.' },
    textSize: { default: 0.75, min: 0.48, max: 0.98, about: 'Cap height of the callsign before fitting long names.' },
    stroke: { default: 0.085, min: 0.058, max: 0.11, about: 'Line weight of the leader and the signal bars.' },
    bars: { default: 3, min: 2, max: 5, about: 'Number of stepped signal bars beside the label.' },
    patrol: { default: 0, min: 0, max: 0.42, about: 'Radius of a local patrol path, 0 for a blip fixed to the game position.' },
  },
  variants: {
    compact: { about: 'A short callsign close to a small contact for a busy minimap.', scale: 0.78, params: { radius: 0.34, stem: 0.61, span: 1.6, bars: 2 } },
    alert: { about: 'An amber priority track with a broader dot and a heavier leader.', colors: ['#ffb52d', '#ed592d', '#fff683'], params: { dot: 0.63, stroke: 0.09, bars: 5 }, speed: 1.35 },
    patrol: { about: 'A cyan contact circling a waypoint with its callsign in tow.', colors: ['#47eefa', '#5883ff', '#91fff2'], params: { patrol: 0.4, radius: 0.56, stem: 0.73, span: 1.96 } },
  },
  build(fx) {
    const { radius, dot, stem, span, textSize, stroke, bars, patrol } = fx.p as Record<
      'radius' | 'dot' | 'stem' | 'span' | 'textSize' | 'stroke' | 'bars' | 'patrol', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, TAU);
    const travel = calm ? 0 : patrol;
    // All layers share one clock and anchor. The callsign never drifts from its leader.
    const x = (u: number) => travel * Math.cos(TAU * u + phase);
    const y = (u: number) => travel * 0.7 * Math.sin(TAU * u + phase);
    const beat = (u: number) => calm ? 0.4 : (0.5 + 0.5 * Math.cos(2 * TAU * u + phase)) ** 3;
    const close = {
      size: keys([0, 1], [0.12, 0.95], [0.52, 0], [1, 0]),
      alpha: keys([0, 1], [0.22, 1], [0.48, 0], [1, 0]),
    };
    const line = stroke * (0.8 + 0.2 * Math.sqrt(fx.intensity));
    const label = fx.label || 'R-07';
    // A numeric transponder code is narrower than a word or a full-width glyph.
    const units = Array.from(label).reduce((n, ch) =>
      n + (ch.charCodeAt(0) > 255 ? 1 : /[0-9]/.test(ch) ? 0.53 : 0.72), 0);
    const cap = Math.min(textSize, span / units);
    const end = stem + span;
    const count = Math.round(bars);

    fx.shape(ring, {
      name: 'echo', pos: u => [x(u), y(u)], size: u => radius * (1.45 + 0.38 * (1 - beat(u))),
      color: 'secondary', color2: 'secondary', glow: 0.32, close,
      p: { radius: 0.8, width: u => 0.055 + 0.055 * beat(u), bloom: 0.55 },
    });
    // Leave a gap on each diagonal so the leader passes between the arcs.
    for (let i = 0; i < 4; i++) {
      fx.ribbon({
        name: 'brackets', width: line * 1.45, segments: 10, taper: () => 1,
        path: (s, u) => {
          const a = i * TAU / 4 + (s - 0.5) * (0.95 + 0.32 * beat(u));
          return [x(u) + radius * Math.cos(a), y(u) + radius * Math.sin(a)];
        },
        color: i % 2 ? 'accent' : 'good', glow: 0.28, close,
      });
    }
    fx.shape(disc, {
      name: 'blip', pos: u => [x(u), y(u)], size: u => radius * dot * (1.76 + 0.46 * beat(u)),
      color: 'good', color2: 'core', glow: 0.55, p: { radius: 0.53, hole: -0.1, bloom: 0.65 }, close,
    });
    fx.ribbon({
      name: 'leader', width: u => line * (0.9 + 0.3 * beat(u)), segments: 2, taper: () => 1,
      path: (s, u) => {
        const d = radius * 0.45 + (stem - radius * 0.45) * s;
        return [x(u) + d, y(u) + d];
      }, color: ['good', 'primary'], glow: 0.15, close,
    });
    fx.ribbon({
      name: 'leader', width: u => line * (0.9 + 0.3 * beat(u)), segments: 4, taper: () => 1,
      path: (s, u) => [x(u) + stem - line * 0.22 + s * span, y(u) + stem],
      color: ['primary', 'accent'], glow: 0.15, close,
    });
    for (let i = 0; i < count; i++) {
      const level = (i + 1) / count;
      fx.ribbon({
        name: 'signal', width: line * 1.28, segments: 2, taper: () => 1,
        path: (s, u) => [x(u) + end + line * (1.8 + 2.08 * i),
          y(u) + stem + s * textSize * (0.18 + 0.6 * level) * (0.86 + 0.14 * beat(u))],
        color: i === count - 1 ? 'good' : 'secondary', glow: 0.25, close,
      });
    }
    fx.text({
      name: 'callsign', text: label, size: u => cap * (0.95 + 0.05 * beat(u)), color: 'good', close,
      pos: u => [x(u) + stem + span / 2, y(u) + stem + 0.13 + cap * 0.56],
    });
    fx.sound('pop', { volume: 0.22, pitch: 1.55 });
  },
});
