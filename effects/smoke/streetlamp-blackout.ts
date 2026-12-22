import { defineEffect, keys } from '../../core/index.ts';
import { streetLanterns, blackoutRoll } from '../../shapes/streetlamp-blackout.ts';

export default defineEffect({
  id: 'smoke.streetlamp-blackout',
  title: 'Dark smoke extinguishing streetlamps',
  category: 'smoke',
  use: 'Play at the centre of a street as a rolling bank of soot snuffs the lamps from left to right.',
  find: {
    en: ['dark smoke extinguishing streetlamps', 'street lights go out one by one', 'black fog snuffing lanterns', 'smoky street blackout'],
    zh: ['黑烟逐盏熄灭路灯', '街灯依次熄灭', '黑雾吞没灯光', '街道停电'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2.4,
  extent: 2.85,
  extentMax: 3.15,
  kind: 'fog',
  objects: ['lampposts'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of lamps to extinguish in succession.' },
    span: { default: 1.68, min: 1.32, max: 1.83, about: 'Distance from the midpoint to either end lamp.' },
    height: { default: 2.05, min: 1.7, max: 2.36, about: 'Height of the glass above the foot of each post.' },
    beam: { default: 0.62, min: 0.33, max: 0.79, about: 'Half width of the pool of lamplight at street level.' },
    sweep: { default: 0.57, min: 0.43, max: 0.64, about: 'Share of the play spent sweeping smoke across the street.' },
    radius: { default: 0.46, min: 0.32, max: 0.59, about: 'Thickness of the leading smoke billow.' },
    curl: { default: 0.29, min: 0.09, max: 0.47, about: 'Height of the rolling crests in the sooty wake.' },
  },
  variants: {
    gaslight: { about: 'A pair of amber gaslights disappear under a low slow fog.', colors: ['#ffb440', '#985438', '#ffe492'], params: { count: 2, height: 1.76, sweep: 0.64, curl: 0.12 } },
    boulevard: { about: 'Four tall cold streetlights wink out in quick succession.', colors: ['#59d5ff', '#5258ab', '#cff8ff'], params: { count: 4, span: 1.82, height: 2.32, sweep: 0.44, radius: 0.35 } },
    smother: { about: 'A deep bank of curling soot engulfs a tightly spaced row of lamps.', params: { span: 1.33, radius: 0.59, curl: 0.47, beam: 0.38 }, speed: 0.8 },
    corridor: { about: 'A tight row of high ceiling lights goes dark under a thick bank of rolling smoke down a narrow hallway.', colors: ['#eaf4ff', '#3f4650', '#ffffff'], parts: { lampposts: { off: true } }, params: { count: 4, span: 1.32, height: 2.36, beam: 0.33, sweep: 0.58, radius: 0.59, curl: 0.47 } },
    bridgeLanterns: { about: 'A long row of warm lanterns dims down the span one by one with no soot cloud.', colors: ['#ffc46b', '#5c4638', '#fff3cf'], parts: { smoke: { off: true } }, params: { count: 4, span: 1.83, height: 2.04, beam: 0.57, sweep: 0.64 } },
  },
  build(fx) {
    const { span, height, beam, sweep, radius, curl } = fx.p;
    const count = Math.round(fx.p.count);
    const size = 2.85;
    const dur = 2.4;
    const alpha = keys([0, 1], [0.82, 1], [0.9, 0.55], [0.966, 0], [1, 0]);
    const row = { count, span, height, beam, sweep };
    fx.shape(streetLanterns, {
      name: 'pools', dur, size, alpha, color: 'primary', color2: 'accent', glow: 0.38, p: { ...row, part: 0 },
    });
    fx.shape(streetLanterns, {
      name: 'lampposts', dur, size, alpha, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...row, part: 1 },
    });
    fx.shape(streetLanterns, {
      name: 'lamplight', dur, size, alpha, color: 'primary', color2: 'core', color3: 'accent', glow: 0.7, p: { ...row, part: 2 },
    });
    fx.shape(blackoutRoll, {
      name: 'smoke', dur, size, alpha, color: fx.recoloured('smoke') ? 'secondary' : 'dark', color2: 'secondary', color3: 'accent', glow: 0,
      p: { span, height, sweep, radius, curl },
    });
    fx.shape(streetLanterns, {
      name: 'cinders', dur, size, alpha, color: 'accent', color2: 'core', glow: 0.52, p: { ...row, part: 3 },
    });
    for (let i = 0; i < count; i++) {
      const x = span * (2 * i / (count - 1) - 1);
      const at = dur * (0.06 + sweep * (x + span + 0.68) / (2 * span + 1.36));
      fx.sound('hit', { at, volume: 0.18, pitch: 0.8 + i * 0.08 });
    }
  },
});
