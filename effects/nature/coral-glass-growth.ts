import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { reefFan, reefPane } from '../../shapes/coral-glass-growth.ts';

type Controls = 'radius' | 'count' | 'height' | 'width' | 'spread' | 'travel' | 'buds' | 'glint';

function growth(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, count, height, width, spread, travel, buds, glint } = fx.p as Record<Controls, number>;
    const r = radius * Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const wave = fx.rand.range(-0.55, 0.55);
    const n = Math.round(count);
    const front = calm ? travel * 0.46 : travel;
    const start = (s: number) => 0.035 + front * s;
    const settle = (u: number, s: number) => ease.smooth(clamp01((0.94 - 0.074*s - u)/0.145));
    const y = (s: number) => -0.27 + 0.35*s + 0.067*Math.sin(8.7*s + wave);
    const path = (s: number): [number, number] => [r*(-0.72 + 1.44*s), r*y(s)];
    const head = (u: number) => Math.min(clamp01((u-start(0))/front), ease.smooth(clamp01((0.94-u)/0.094)));
    const pane = (u: number) => Math.min(ease.outCubic(clamp01(u/0.105)), ease.smooth(clamp01((0.962-u)/0.17)));
    fx.shape(reefPane, { name: 'glass', dur, size: r, color: 'secondary', color2: 'primary', color3: 'core',
      p: { reveal: pane, glint }, alpha: u => pane(u) > 0 ? 1 : 0, glow: 0.1 });

    // A single encrusting foot feeds both sides. The forks cannot start until the foot reaches them.
    const foot = (u: number) => r*width*settle(u,0);
    fx.ribbon({ name: 'foot', dur, segments: 46, path, head, width: u => 1.9*foot(u),
      taper: s => 0.92-0.21*s+0.16*Math.sin(42*s+wave), color: ['secondary','primary','secondary'], glow: 0.14 });
    fx.ribbon({ name: 'foot', dur, segments: 46, path, head, width: u => 0.61*foot(u),
      taper: s => 1.1-0.63*s, color: ['primary','accent','primary'], glow: 0.45 });
    for (let i = 0; i < n; i++) {
      const s = (i+0.47+fx.rand.range(-0.16,0.16))/n;
      const [x, base] = path(s);
      const up = i%2 === 0;
      const reach = (up ? 0.61-y(s) : 0.61+y(s)) * height * fx.rand.range(0.71,1);
      const h = r*reach;
      const sign = up ? 1 : -1;
      const lean = sign * (0.14*(0.5-s)+fx.rand.range(-0.09,0.09));
      const seed = fx.rand.range(0.5,15);
      const life = fx.rand.range(0.17,0.235);
      const grow = (u: number) => ease.out(clamp01((u-start(s))/life));
      const live = (u: number) => grow(u)*settle(u,s);
      const stout = width*(0.86+0.18/reach);
      const room = Math.min(1, (0.83-Math.abs(1.44*s-0.72))/(spread*reach));
      fx.shape(reefFan, { name: up ? 'fans' : 'sprigs', dur,
        pos: [x,base+sign*0.49*h], size: [h*0.65,h*0.91], rot: up ? 0 : Math.PI,
        color: 'secondary', color2: up ? 'primary' : 'accent', color3: 'core',
        p: { growth: live, girth: u => stout*ease.out(clamp01(live(u)*3.2)), lean, spread: spread*room, seed, buds,
          crown: u => calm ? 1 : 1+0.38*(1-grow(u)) },
        alpha: u => live(u) > 0 ? 1 : 0, glow: 0.26 });
    }
    fx.sound('sweep', { at: dur*start(0), pitch: 0.71, volume: 0.23 });
    fx.sound('sparkle', { at: dur*(start(0.65)+0.09), pitch: 1.16, volume: 0.27 });
  };
}

export default defineEffect({
  id: 'nature.coral-glass-growth', category: 'nature', title: 'Glowing coral spreading across glass',
  use: 'Centre on an aquarium window when a luminous coral colony takes hold and spreads from left to right.',
  find: {
    en: ['glowing coral spreading across glass', 'bioluminescent staghorn coral growth', 'reef growing over aquarium window', 'branching coral polyps on a pane'],
    zh: ['发光珊瑚沿玻璃蔓延', '鹿角珊瑚生长', '水族箱玻璃上长出珊瑚', '荧光珊瑚虫分枝'],
  },
  events: ['level.start', 'checkpoint'], timing: 'once', duration: 3.8, elemental: true,
  extent: 3.3, extentMax: 4.5, kind: 'branch', objects: ['glass'],
  params: {
    radius: { default: 3.3, min: 2.3, max: 4.5, about: 'Half the size of the glass and colony in world units.' },
    count: { default: 11, min: 6, max: 14, about: 'Number of fans budding along the encrusting foot.' },
    height: { default: 0.91, min: 0.55, max: 1, about: 'Fraction of the available pane reached by the tallest tips.' },
    width: { default: 0.054, min: 0.036, max: 0.074, about: 'Thickness of the coral skeleton relative to each fan.' },
    spread: { default: 0.235, min: 0.13, max: 0.31, about: 'Sideways reach of each fork in fan heights.' },
    travel: { default: 0.41, min: 0.23, max: 0.51, about: 'Fraction of the play taken by the foot to cross the pane.' },
    buds: { default: 1.1, min: 0.69, max: 1.5, about: 'Diameter multiplier for the luminous polyp lips.' },
    glint: { default: 0.045, min: 0.016, max: 0.08, about: 'Width of the reflected streaks in the glass.' },
  },
  variants: {
    fireCoral: { about: 'A fast thicket of copper branches with hot peach tips.', colors: ['#ff623f','#a71f50','#ffb353','#fff4bc'], params: { count: 14, travel: 0.26, width: 0.063 } },
    deepSea: { about: 'A slow stand of tall blue antlers capped by large green lights.', colors: ['#19c4df','#3657b0','#57ffb4','#defffa'], params: { count: 8, height: 1, buds: 1.48, travel: 0.5 }, speed: 0.8 },
    encrusting: { about: 'Low, thick lavender fingers creep over an existing surface without drawing glass.', objects: false, colors: ['#c787ff','#683780','#ffb6df'], params: { height: 0.57, count: 14, spread: 0.3, width: 0.07 } },
  },
  build: growth(false), reduced: growth(true),
});
