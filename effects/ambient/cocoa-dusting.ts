import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { pipedCream } from '../../shapes/piped-cream.ts';

type Controls = 'count' | 'grain' | 'spread' | 'height' | 'sift' | 'radius' | 'peak' | 'coat';

export default defineEffect({
  id: 'ambient.cocoa-dusting',
  title: 'Cocoa dusting on frosting',
  category: 'ambient',
  use: 'Play at the centre of a piped frosting swirl when a baker sifts cocoa over a dessert.',
  find: {
    en: ['brown dust falling onto frosting', 'cocoa powder on whipped cream', 'sift chocolate over icing', 'dust a cupcake', 'cinnamon sprinkle'],
    zh: ['棕色粉末落在糖霜上', '奶油上撒可可粉', '蛋糕装饰', '筛巧克力粉', '撒肉桂粉'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 2.4, center: [0, 0.7], extent: 1.95, extentMax: 2.45,
  kind: 'grains', objects: ['frosting'],
  params: {
    count: { default: 240, min: 80, max: 420, about: 'Number of grains released during the pass.' },
    grain: { default: 1, min: 0.65, max: 1.5, about: 'Size of the particles and of the speckles they leave.' },
    spread: { default: 0.77, min: 0.36, max: 0.88, about: 'Half-width of the sieve as a fraction of the cream radius.' },
    height: { default: 2.32, min: 1.72, max: 2.82, about: 'Height of the sieve above the centre of the frosting.' },
    sift: { default: 0.98, min: 0.56, max: 1.16, about: 'Seconds spent shaking powder out of the sieve.' },
    radius: { default: 1.54, min: 1.06, max: 1.94, about: 'Half-width of the piped cream in effect units.' },
    peak: { default: 0.95, min: 0.65, max: 1.15, about: 'Height of the folds from the middle to the tip.' },
    coat: { default: 0.92, min: 0.35, max: 1.2, about: 'Amount of powder that sticks to the ridges.' },
  },
  variants: {
    cinnamon: { about: 'A quick, narrow pinch of cinnamon on a tall vanilla swirl.',
      colors: { primary: '#ffe0a7', secondary: '#bd754a', accent: '#ffefd3', core: '#fff9ec' },
      parts: { powder: { colors: '#b55119' }, crumbs: { colors: '#713110' }, speckles: { colors: '#b9571c' } },
      params: { spread: 0.43, count: 120, peak: 1.12, sift: 0.62, grain: 1.24 } },
    matcha: { about: 'Fine green tea powder settles slowly across a wide, low rosette.',
      colors: { primary: '#d3e6a2', secondary: '#7f9d51', accent: '#f0efb8', core: '#fffde2' },
      parts: { powder: { colors: '#98b33f' }, crumbs: { colors: '#608121' }, speckles: { colors: '#809535' } },
      params: { radius: 1.85, peak: 0.71, count: 370, grain: 0.8, sift: 1.16, spread: 0.87 } },
    truffle: { about: 'Large chocolate crumbs cover a small mound of coffee cream.',
      colors: { primary: '#e9a373', secondary: '#8b4734', accent: '#ffcf9d', core: '#fff0d7' },
      parts: { powder: { colors: '#975121' }, crumbs: { colors: '#793825' }, speckles: { colors: '#a46138' } },
      params: { radius: 1.12, grain: 1.48, count: 170, coat: 1.2, height: 1.85 } },
    peanut: { about: 'Coarse golden peanut pieces scatter over a wide vanilla cream swirl.',
      colors: { primary: '#f0d5a0', secondary: '#b9813f', accent: '#fff5df', core: '#fffdf6' },
      parts: { powder: { off: true }, crumbs: { colors: '#cfa26a', size: 1.38 }, speckles: { colors: '#9a6a38' } },
      params: { radius: 1.68, peak: 0.86, count: 420, grain: 1.45, spread: 0.84, height: 2.18, sift: 0.88, coat: 1.12 } },
  },
  build(fx) {
    const { count, grain, spread, height, sift, radius, peak, coat } = fx.p as Record<Controls, number>;
    const lean = fx.rand.range(-0.16, 0.15);
    const centre = fx.rand.range(-0.055, 0.055);
    const top = fx.reduced ? height * 0.74 : height;
    const gravity = 12;
    const reach = spread * radius;
    const first = Math.sqrt(2 * (top - 0.72 * peak) / gravity);
    const close = (u: number) => ease.smooth(clamp01((0.975 - u) / 0.19));
    const scale = (u: number) => ease.outCubic(clamp01(u / 0.13)) * close(u);

    // The cream occludes the lower part of the shower. Grains outside its edge taper out below the lip.
    for (const fine of [true, false]) {
      const name = fine ? 'powder' : 'crumbs';
      const painted = fx.recoloured(name);
      const size = grain * (fine ? 0.046 : 0.073) * (1 + fx.look.edge * 0.42) / Math.sqrt(fx.look.chunk);
      const g = gravity * (fine ? 0.9 : 1.15);
      const life = Math.sqrt(2 * (top + peak * 0.64) / g);
      // Stagger the holes across the circular sieve, keeping depth in the
      // spatial source and a continuous strip for the planar projection.
      const outlets = 9;
      const amount = count * fx.intensity * (fine ? 0.74 : 0.26);
      for (let i = 0; i < outlets; i++) {
        const offset = (2 * i + 1) / outlets - 1;
        const x = centre * radius + offset * reach;
        const chord = reach * Math.sqrt(1 - offset * offset);
        const row = (i * 4 + (fine ? 0 : 4)) % outlets;
        const z = chord * ((2 * row + 1) / outlets - 1);
        // The leading edge of the shake crosses the sieve before the last
        // outlets start shedding. Keep the final release inside the sift window.
        const lag = sift * 0.055 * (1 + offset);
        const grains = Math.round(amount * (i + 1) / outlets) - Math.round(amount * i / outlets);
        fx.sprites({
          name, at: (fine ? 0.04 : 0.13) + lag, sprite: fine ? 'disc' : 'mote',
          from: { shape: 'box', w: 2 * reach / outlets, h: 0.18, at: [x, top] },
          flight: { from3d: { shape: 'sphere', r: 1.55 * reach / outlets, at: [x, top, z] },
            dragZ: fine ? 1.4 : 0.6, flowZ: fine ? 0.16 : 0.06 },
          count: grains, emit: sift - lag, life, gravity: g,
          speed: [0.02, 0.18], spread: 6.28, size: [size * 0.53, size * 1.22],
          sizeOver: u => clamp01(u * 9) * clamp01((1 - u) * 5),
          color: painted ? (fine ? 'primary' : 'secondary') : 'gold', glow: 0,
          each(p) {
            if (!painted) {
              const value = (fine ? 0.54 : 0.32) + p.r[0] * 0.3;
              p.rgb[0] *= value;
              p.rgb[1] *= value * 0.66;
              p.rgb[2] *= value * 0.58;
            }
          },
        });
      }
    }
    const width = (u: number) => radius * scale(u);
    const depth = (u: number) => peak * scale(u);
    fx.shape(pipedCream, {
      name: 'frosting', size: [width, depth], color: fx.recoloured('frosting') ? 'accent' : 'core',
      color2: 'primary', color3: 'secondary', glow: 0,
      p: { lean },
    });
    // With no downward acceleration there is no new coating. A crosswind shifts the landing zone.
    const pull = gravity * fx.look.gravity - fx.look.lift;
    const fall = pull > 0 ? first * Math.sqrt(gravity / pull) : fx.duration;
    const drift = centre + fx.look.wind * fall * fall / (2 * radius);
    const custom = fx.recoloured('speckles');
    fx.shape(pipedCream, {
      name: 'speckles', size: [width, depth], color: custom ? 'accent' : 'gold', color2: custom ? 'secondary' : 'gold', glow: 0,
      p: { lean, dust: 1, drift, spread, grain,
        coverage: u => coat * clamp01((u * fx.duration - fall - 0.04) / sift) },
    });
    fx.sound('hit', { at: 0.04, pitch: 1.6, volume: 0.08 });
  },
});
