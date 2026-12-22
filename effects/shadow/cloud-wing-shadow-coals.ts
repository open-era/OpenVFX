import { defineEffect, ease, keys } from '../../core/index.ts';
import { cinderMantle, coalBank } from '../../shapes/cloud-wing-shadow-coals.ts';

export default defineEffect({
  id: 'shadow.cloud-wing-shadow-coals',
  title: 'Wing shadow over glowing coals',
  category: 'shadow',
  use: 'Place at a fire pit when a heavy impact fans the coals and a pair of shadow wings opens in the smoke.',
  find: {
    en: ['cloud wing shadow coals', 'smoky wings over embers', 'soot feathers', 'winged shadow in an ash cloud', 'coals flare up'],
    zh: ['云翼煤火暗影', '炭火上方的黑翼', '烟雾翅膀', '余烬飞扬', '灰云翼影'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.6,
  extent: 2.35,
  extentMax: 3.15,
  kind: 'shadow',
  objects: ['coals'],
  elemental: true,
  params: {
    span: { default: 2.1, min: 1.45, max: 2.8, about: 'Reach of each shadow wing from the coal bed.' },
    lift: { default: 0.48, min: 0.18, max: 0.68, about: 'How steeply the outer feathers turn up.' },
    unfurl: { default: 0.32, min: 0.18, max: 0.58, about: 'Seconds for the shadow to reach full span.' },
    bed: { default: 1.12, min: 0.78, max: 1.52, about: 'Half width of the glowing coal bed.' },
    billow: { default: 0.32, min: 0.19, max: 0.43, about: 'Size of the smoke curls behind the wings.' },
    sparks: { default: 26, min: 10, max: 48, about: 'Number of hot flecks shaken free by the wingbeat.' },
    buoyancy: { default: 3.6, min: 1.6, max: 5.4, about: 'Upward acceleration of the drifting embers.' },
  },
  variants: {
    furnace: {
      about: 'A fast red and gold wingbeat showers the fire pit with sparks.',
      colors: ['#ff651e', '#8f2426', '#ffce52'], params: { sparks: 46, unfurl: 0.2, bed: 1.42 },
    },
    nightOmen: {
      about: 'Tall violet wings emerge slowly from thick smoke without a visible hearth.',
      colors: ['#a574ff', '#472972', '#7ceaff'], parts: { coals: { off: true } },
      params: { lift: 0.67, unfurl: 0.55, billow: 0.42, sparks: 12 }, speed: 0.8,
    },
    banked: {
      about: 'A small low shadow stirs a few embers in a dying fire.',
      params: { span: 1.48, lift: 0.2, bed: 0.86, sparks: 11, buoyancy: 1.8, billow: 0.2 },
      scale: 0.8,
    },
    radiantEagle: {
      about: 'A luminous golden eagle unfurls upward out of the fire, every feather lit bright with no shadow left.',
      colors: { core: '#ffffff', primary: '#fff0b8', secondary: '#ffd15c', accent: '#fffbe0', dark: '#ffac2e', ink: '#9a5410' },
      glow: 1.4,
      params: { span: 2.55, lift: 0.66, unfurl: 0.26, bed: 1.05, billow: 0.34, sparks: 44, buoyancy: 4.6 },
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const { span, lift, unfurl, bed, billow, sparks, buoyancy } = fx.p;
    const beat = unfurl / 1.17;
    const spread = keys([0, 0], [beat, 1], [0.64, 0.92], [0.82, 0.64], [1, 0]);
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'cloud', sprite: 'puff', count: 11 * fx.intensity, emit: 0.35,
        dir: side > 0 ? 0.18 : Math.PI - 0.18, spread: 0.44, speed: [1.1, 3.2], drag: 1.25,
        gravity: -2.5, life: [0.76, 1.08], size: [billow * 0.74, billow * 1.18],
        sizeOver: keys([0, 0.25], [0.36, 1.2], [0.68, 0.91], [1, 0]),
        color: fx.recoloured('cloud') ? ['primary', 'secondary'] : ['secondary', 'dark'], glow: 0,
      });
    }
    fx.shape(cinderMantle, {
      name: 'wings', at: 0.06, dur: 1.17, size: u => span * k * spread(u),
      color: fx.recoloured('wings') ? 'secondary' : 'dark', color2: 'primary', color3: 'accent', glow: 0,
      p: {
        open: keys([0, 0.52], [beat, 1], [0.7, 0.92], [1, 0.57]),
        lift: u => lift * (0.57 + 0.43 * Math.sin(u * Math.PI)),
        bend: keys([0, 0.06], [beat, 0.18], [0.68, 0.08], [1, 0.02]),
      },
    });
    fx.shape(coalBank, {
      name: 'coals', dur: 1.51, size: keys([0, 0], [0.1, bed * k], [0.73, bed * k], [1, 0]),
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.08,
      p: { heat: keys([0, 0.22], [0.13, 0.6], [0.34, 1], [0.64, 0.48], [1, 0]) },
    });
    fx.sprites({
      name: 'embers', sprite: 'spark', at: unfurl * 0.62, count: sparks * fx.intensity, emit: 0.32,
      life: [0.38, 0.81], speed: [0.34, 2.45], gravity: -buoyancy, drag: 1.5,
      size: [0.041, 0.079], aspect: [1.1, 2.4], sizeOver: u => 1 - ease.in(u),
      color: ['core', 'accent', 'primary'], glow: 0.65,
    });
    fx.sound('whoosh', { at: 0.06 });
    fx.feel({ shake: 0.07 });
  },
});
