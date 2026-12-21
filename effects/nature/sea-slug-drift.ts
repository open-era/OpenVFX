import { defineEffect, keys, TAU } from '../../core/index.ts';
import { seaSlug } from '../../shapes/sea-slug.ts';

type Params = 'size' | 'drift' | 'bob' | 'flex' | 'plume' | 'horns' | 'spots' | 'blades' | 'height' | 'width' | 'sway' | 'motes';

export default defineEffect({
  id: 'nature.sea-slug-drift',
  title: 'Sea slug drifting in seaweed',
  category: 'nature',
  use: 'Place at swimming height above a reef to show a spotted sea slug riding the current between waving kelp blades.',
  find: {
    en: ['sea slug drifting in seaweed', 'floating nudibranch', 'spotted sea slug', 'reef creature in waving kelp', 'sea slug swimming in seagrass'],
    zh: ['海蛞蝓在海藻间漂浮', '斑点海兔', '裸鳃海蛞蝓', '海草丛中游动的海蛞蝓'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.65,
  extent: 2.35, extentMax: 2.95,
  kind: 'figure', objects: ['kelp', 'fronds', 'slug'],
  params: {
    size: { default: 1.48, min: 1.04, max: 1.75, about: 'Half length of the swimming animal including room for the trailing skirt.' },
    drift: { default: 0.45, min: 0.12, max: 0.68, about: 'Distance the current carries the slug to either side.' },
    bob: { default: 0.26, min: 0.06, max: 0.46, about: 'Height of each slow swell under the slug.' },
    flex: { default: 0.09, min: 0.025, max: 0.15, about: 'Strength of the travelling ripple from head to tail.' },
    plume: { default: 1, min: 0.68, max: 1.32, about: 'Spread and height of the gill fan on the back.' },
    horns: { default: 1, min: 0.74, max: 1.28, about: 'Length of the paired clubbed feelers.' },
    spots: { default: 1, min: 0.56, max: 1.5, about: 'Size of the contrasting spots along the mantle.' },
    blades: { default: 7, min: 4, max: 10, about: 'Number of long blades in the two stands of seaweed.' },
    height: { default: 3.28, min: 2.45, max: 3.75, about: 'Length of the tallest blades from the roots.' },
    width: { default: 0.32, min: 0.18, max: 0.46, about: 'Width of each rippling kelp blade.' },
    sway: { default: 0.24, min: 0.07, max: 0.39, about: 'Reach of the current at the seaweed tips.' },
    motes: { default: 8, min: 3, max: 16, about: 'Number of suspended plankton grains released per second.' },
  },
  variants: {
    seaLemon: { about: 'A plump yellow slug with large freckles floats low in a bed of short olive grass.',
      colors: ['#ffcc42', '#793b2b', '#fff4af'], parts: { kelp: { colors: ['#8fbc62', '#29533e'] }, fronds: { colors: '#a4bf4d' } },
      params: { size: 1.72, spots: 1.48, height: 2.45, drift: 0.22, horns: 0.8 } },
    violetTide: { about: 'A violet slug with a tall orange gill fan undulates in a strong tidal surge.',
      colors: ['#bf88ff', '#432688', '#ff922e'], speed: 1.35, params: { plume: 1.31, flex: 0.14, sway: 0.38, blades: 4, drift: 0.65 } },
    hatchling: { about: 'A small pearl slug hangs almost still among tall, fine blades of turquoise seaweed.',
      colors: ['#eff9ec', '#147b91', '#54efcb'], speed: 0.7, params: { size: 1.06, blades: 10, width: 0.19, height: 3.65, bob: 0.09, motes: 4 } },
  },
  build(fx) {
    const { size, drift, bob, flex, plume, horns, spots, blades, height, width, sway, motes } = fx.p as Record<Params, number>;
    const calm = fx.reduced ? 0.22 : 1;
    const offset = TAU * fx.rand.next();
    const tide = (u: number) => TAU * u + offset;
    const close = { size: keys([0, 1], [0.22, 0.86], [0.76, 0]) };
    const bladeClose = { size: close.size, alpha: keys([0, 1], [0.4, 1], [0.74, 0]) };
    const count = Math.round(blades);
    // Alternating banks leave an open channel. The tips lag the middle as a wave runs up the blade.
    for (let i = 0; i < count + 4; i++) {
      const front = i >= count;
      if (i === count) {
        // The animal is an organic subject, so it keeps its drawing on layered planes in space: the gill rosette
        // sits back behind the body, the paired feelers stand just behind it, and the spotted mantle is in front.
        // Each layer turns a little differently so the creature reads in depth as the camera orbits.
        const sx = (u: number) => calm * drift * Math.sin(tide(u));
        const sy = (u: number) => 0.04 + calm * bob * Math.sin(2*tide(u) + 0.7);
        const rot = (u: number) => calm * 0.15 * Math.cos(2*tide(u) + 0.25);
        const p = { phase: (u: number) => -2*tide(u), flex: flex*calm, plume, horns, spots };
        fx.shape(seaSlug, {
          name: 'slug', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          pos: u => [sx(u), sy(u), -0.26 + 0.07*Math.sin(tide(u) + 0.4)], facing: [-0.32, 0.20, 1], rot,
          p: { ...p, part: 1 },
        });
        fx.shape(seaSlug, {
          name: 'slug', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          pos: u => [sx(u), sy(u), -0.04 + 0.06*Math.cos(tide(u) + 0.2)], facing: [0.38, 0.08, 1], rot,
          p: { ...p, part: 2 },
        });
        fx.shape(seaSlug, {
          name: 'slug', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          pos: u => [sx(u), sy(u), 0.12 + 0.08*Math.sin(2*tide(u) + 0.7)], facing: [0.08, 0.06, 1], rot,
          p: { ...p, part: 0 },
        });
      }
      const j = front ? i - count : i;
      const side = j % 2 === 0 ? -1 : 1;
      const rank = front ? Math.floor(j/2) : Math.floor(j/2) / Math.max(1, Math.ceil(count/2)-1);
      const root = side * (front ? 0.54 + 0.47*rank : 0.68 + 0.66*rank);
      const lean = side * (front ? 0.24 + 0.18*rank : 0.24 + 0.18*rank + 0.13*fx.rand.next());
      const length = height * (front ? 0.18 + 0.088*rank : 0.62 + 0.32*rank + 0.09*fx.rand.next());
      const phase = fx.rand.next()*TAU;
      const breadth = width * (0.78 + 0.38*fx.rand.next());
      // The stands frame the animal in depth too: tall kelp root behind it, short fronds in front, and each blade
      // sways a little in z along its length. The 2D projection reads the x and y terms only.
      const bank = front ? 0.30 + 0.20*rank : -0.16 - 0.46*rank;
      const splay = front ? 0.12 : 0.22;
      const path = (s: number, u: number): [number, number, number] => {
        const wave = sway * calm * Math.sin(tide(u) - 4*s + 0.6*side);
        const curl = 0.14 * Math.sin(8*s + phase + calm*Math.sin(2*tide(u)));
        const z = bank + s*(side*splay + 0.34*calm*Math.sin(tide(u) - 3.3*s + 0.9*side + phase));
        return [root + lean*s + s*(wave + curl), -1.67 + length*s - 0.16*s*s*Math.abs(wave), z];
      };
      const name = front ? 'fronds' : 'kelp';
      const taper = (s: number) => Math.pow(Math.sin(Math.PI*s), 0.63) * (0.91 + 0.09*Math.sin(23*s + phase));
      const segments = front ? 9 : 16;
      fx.ribbon({ name, path, width: breadth, segments, taper, head: 1, tail: 0, close: bladeClose,
        color: front ? ['secondary', 'primary', 'accent'] : ['secondary', 'accent', 'accent'], glow: 0 });
      fx.ribbon({ name, path, width: breadth*0.13, segments, taper: s => taper(s)*(1-s*s), head: 1, tail: 0, close: bladeClose,
        color: front ? 'primary' : ['primary', 'accent'], glow: 0 });
    }
    fx.sprites({ name: 'plankton', sprite: 'mote', rate: motes*fx.intensity, life: [1.25, 2],
      from: { shape: 'box', w: 3.65, h: 2.3, at: [0,-0.42] }, gravity: -0.42*calm,
      depthOffset: p => (p.r[3] - 0.5) * 1.5 * (0.4 + 0.6*p.u),
      size: [0.026, 0.062], sizeOver: keys([0, 0], [0.28, 1], [0.65, 0.85], [1, 0]),
      color: ['primary','core','accent'], glow: 0.32, close: { size: keys([0, 1], [0.32, 0]) } });
    fx.sound('rain', { loop: true, volume: 0.07, pitch: 0.58 });
  },
});
