import { defineEffect, keys } from '../../core/index.ts';
import { forestMist } from '../../shapes/forest-mist.ts';

export default defineEffect({
  id: 'ambient.forest-mist-columns',
  title: 'Rising forest mist columns',
  category: 'ambient',
  use: 'Place at ground level in a damp clearing for ribbons of morning fog lifting out of a low mist bank.',
  find: {
    en: ['rising forest mist columns', 'woodland ground fog', 'morning mist rising between trees', 'wisps of woodland vapour'],
    zh: ['森林雾柱升腾', '林间晨雾', '林地薄雾上升', '林间地雾'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: 6,
  release: 1.2,
  extent: 3.3,
  extentMax: 4.6,
  center: [0, 1.85],
  kind: 'fog',
  objects: [],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of separate mist columns along the forest floor.' },
    spread: { default: 2.05, min: 1.35, max: 2.75, about: 'Distance from the middle to the outer columns.' },
    height: { default: 4.4, min: 2.8, max: 5.5, about: 'Height reached by the tallest rising folds.' },
    width: { default: .84, min: .56, max: 1.15, about: 'Breadth of each plume before it disperses.' },
    curl: { default: 1, min: .35, max: 1.45, about: 'Sideways bend of the rising veils.' },
    depth: { default: .62, min: .38, max: .98, about: 'Thickness of the fog pooled at the roots.' },
    speed: { default: 2, min: 1, max: 3, about: 'Whole waves of vapour lifting through each column per loop.' },
  },
  variants: {
    slowForestFloor: {
      about: 'A deep carpet of silvery green ground fog lifts slowly in short folds beneath the trees.',
      colors: ['#beddd0', '#63958d', '#ecfff4'], speed: .68,
      params: { depth: .94, height: 3.1, width: .95, spread: 2.22, count: 4, speed: 1, curl: .52 },
    },
    moonlit: {
      about: 'Two tall, narrow blue mist trails wind between distant trunks in moonlight.',
      colors: ['#96b9e6', '#55669f', '#d6f6ff'], params: { count: 2, height: 5.4, width: .68, spread: 1.46, curl: 1.38 },
    },
    sunbreak: {
      about: 'A warm breeze draws scattered golden wisps out of a shallow bank after rain.',
      colors: ['#ffe6ad', '#b09871', '#fff9df'], params: { count: 6, depth: .4, width: .61, speed: 3, spread: 2.5 },
    },
    snowMoonVeil: {
      about: 'A wide low bank of icy silver mist drifts slowly across snow and veils the moonlight.',
      colors: ['#bcd7ff', '#5e77a8', '#f4fbff'],
      params: { count: 6, spread: 2.75, height: 3.5, width: 1.15, curl: .35, depth: .98, speed: 1 },
    },
    moonlitStageFog: {
      about: 'A broad bank of rising stage fog glows from behind in pale moonlight, with luminous silver-blue columns and a bright low haze.',
      colors: ['#a9c8ff', '#4f68a8', '#eaf4ff'],
      glow: 2.6, intensity: 1.3, saturation: 1.05, brightness: 1.05,
      params: { count: 6, spread: 2.62, height: 3.5, width: 1.1, curl: .55, depth: .96, speed: 1 },
    },
  },
  build(fx) {
    const { spread, height, width, curl, depth } = fx.p;
    const count = Math.round(fx.p.count);
    const flat = fx.look.solid > 0;
    const flow = (fx as typeof fx & { reduced?: boolean }).reduced ? 0 : Math.round(fx.p.speed);
    const strength = Math.min(1.45, Math.sqrt(fx.intensity));
    const close = {
      size: keys([0, 1], [.28, .95], [.58, .68], [.88, 0], [1, 0]),
      p: { fadeOut: keys([0, 1], [.24, .88], [.56, .41], [.83, 0], [1, 0]) },
    };
    for (let i = 0; i < count; i++) {
      const lane = (i / (count - 1)) * 2 - 1;
      const phase = (i * .618 + .27) % 1;
      const x = lane * spread + .16 * (phase - .5);
      const tall = height * (1.04 - .18 * Math.abs(lane) - .16 * phase);
      const wide = width * (.91 + .22 * phase);
      fx.shape(forestMist, {
        name: 'columns', dur: 6, pos: [x, tall * .44], size: [wide, tall * .56],
        color: 'core', color2: 'primary', color3: 'accent', glow: 0,
        alpha: flat ? 1 : .5 * strength, close,
        p: { form: 1, phase, curl, flow },
      });
      fx.shape(forestMist, {
        name: 'wisps', dur: 6, pos: [x + wide * .18, tall * .56], size: [wide * .94, tall * .49],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        alpha: flat ? 1 : .44 * strength, close,
        p: { form: 2, phase: phase + .13, curl, flow },
      });
    }
    for (let i = 0; i < 2; i++) {
      fx.shape(forestMist, {
        name: 'groundFog', dur: 6, pos: [0, depth * (.46 - .32 * i)],
        size: [spread + width + .42, depth * (1.1 - .36 * i)],
        color: i ? 'primary' : 'secondary', color2: i ? 'secondary' : 'accent', color3: i ? 'core' : 'primary',
        glow: 0, alpha: flat ? 1 : .62 * strength, close,
        p: { form: 0, phase: i * .47, curl, flow: flow ? 1 : 0 },
      });
    }
    fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: .1 });
  },
});
