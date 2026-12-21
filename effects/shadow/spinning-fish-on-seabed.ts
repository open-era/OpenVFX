import { defineEffect, keys, TAU } from '../../core/index.ts';
import { fishBank, turningFish } from '../../shapes/spinning-fish-on-seabed.ts';

export default defineEffect({
  id: 'shadow.spinning-fish-on-seabed',
  title: 'Spinning fish shadow on seabed', category: 'shadow', kind: 'shadow', objects: ['sand'],
  use: 'Place on the seafloor below a fish turning tightly in shallow water, hiding the sand over an existing seabed.',
  find: {
    en: ['spinning fish shadow on seabed', 'fish silhouette turning in place', 'circling fish shadow on sand', 'underwater fish pivot', 'rotating fish shadow'],
    zh: ['海底旋转的鱼影', '水下原地转圈的鱼影', '沙滩上的鱼形投影', '浅海波光鱼影'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 4, release: 0.8,
  // Include the diagonal of the padded shadow at maximum radius and length.
  extent: 2.6, extentMax: 5.1,
  params: {
    radius: { default: 2.6, min: 1.6, max: 3.7, about: 'Half-width of the seabed patch in world units.' },
    length: { default: 0.71, min: 0.48, max: 0.8, about: 'Size of the fish relative to the sand bank.' },
    girth: { default: 1, min: 0.72, max: 1.27, about: 'Width of the silhouette across the fins.' },
    bend: { default: 0.16, min: 0.04, max: 0.25, about: 'Sideways sweep of the tail with each swimming stroke.' },
    fork: { default: 0.31, min: 0.2, max: 0.37, about: 'Spread of the two lobes of the tail.' },
    surge: { default: 0.38, min: 0.05, max: 0.79, about: 'Change in turning speed between the dart and glide.' },
    bars: { default: 6, min: 3, max: 10, about: 'Number of ripples across the bed of sand.' },
    depth: { default: 0.82, min: 0.58, max: 0.95, about: 'Darkness of the cast shadow as the fish nears the bed.' },
  },
  variants: {
    reef: { about: 'A broad reef fish pivots slowly above bright turquoise shallows.', speed: 0.69,
      colors: ['#54d4d1', '#216d92', '#ffedb0'], params: { girth: 1.26, bars: 4, length: 0.78, surge: 0.18 } },
    dart: { about: 'A slender minnow makes a quick, uneven turn over fine sand ripples.', speed: 1.55,
      colors: ['#eabf71', '#977250', '#ffedb5'], params: { girth: 0.75, length: 0.53, bars: 10, bend: 0.24, surge: 0.76 } },
    deep: { about: 'A large, faint shadow turns below the reach of surface light.', speed: 0.8,
      colors: ['#417ba6', '#203359', '#5ca2b3'], parts: { caustics: { off: true } }, params: { depth: 0.6, fork: 0.36, bars: 3 } },
  },
  build(fx) {
    const { radius, length, girth, bend, fork, surge, bars, depth } = fx.p as Record<
      'radius' | 'length' | 'girth' | 'bend' | 'fork' | 'surge' | 'bars' | 'depth', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const heading = fx.rand.angle();
    const calm = fx.reduced;
    const close = { size: keys([0, 1], [0.18, 0.89], [0.66, 0], [1, 0]) };
    const turn = (u: number) => calm ? 0.05*Math.sin(TAU*u) : TAU*u + surge*0.5*Math.sin(2*TAU*u+phase);
    const light = calm && fx.look.backdrop !== 'light' ? 0.52 : 1;
    for (const [pass, name] of ['sand', 'caustics'].entries()) {
      fx.shape(fishBank, {
        name, space: 'ground', size: r, close, glow: 0,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { pass, phase, bars, light, tide: u => calm ? 0 : TAU*u },
      });
    }
    fx.shape(turningFish, {
      name: 'shadow', space: 'ground', size: 1.4 * 0.87 * r * length, close, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rot: u => heading + turn(u),
      p: { girth, fork, bend: calm ? bend*0.25 : bend, beat: u => phase + TAU*u*(calm ? 1 : 6),
        shade: fx.recoloured('shadow', true) ? 1 : (1-depth)*light,
        blur: u => 0.035 + (1-depth)*0.14 + 0.016*Math.sin(turn(u)+phase) },
    });
    fx.sound('sweep', { volume: 0.065, pitch: 0.62 });
  },
});
