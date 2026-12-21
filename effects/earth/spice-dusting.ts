import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'earth.spice-dusting',
  title: 'Falling brown spice powder',
  category: 'earth',
  use: 'Place at the mouth of a shaker to sift two pinches of ground spice over a dish.',
  find: {
    en: ['falling brown spice powder', 'sprinkle ground cinnamon', 'dusting of cocoa powder', 'shaking seasoning over food', 'pinch of spice falling'],
    zh: ['棕色香料粉末飘落', '撒肉桂粉', '筛落可可粉', '撒调味粉', '香料细粉落下'],
  },
  events: ['pickup.item'],
  kind: 'spray', objects: [],
  timing: 'once', duration: 1.72,
  center: [0, -1.28], extent: 1.76, extentMax: 2.6,
  params: {
    count: { default: 164, min: 88, max: 230, about: 'Number of grains in the two pinches before the fine dust.' },
    grain: { default: 0.048, min: 0.033, max: 0.067, about: 'Half width of a typical grain of spice.' },
    width: { default: 0.33, min: 0.16, max: 0.56, about: 'Radius of the patch of powder leaving the shaker.' },
    spread: { default: 1.05, min: 0.45, max: 1.52, about: 'Sideways speed of grains spilling out of the pinch.' },
    fall: { default: 8.7, min: 6.4, max: 10.5, about: 'Acceleration of the ground spice in units per second squared.' },
    pour: { default: 0.58, min: 0.35, max: 0.73, about: 'Seconds between the first specks and the last shake.' },
    fines: { default: 1, min: 0.4, max: 1.6, about: 'Amount of fine powder trailing the heavier grains.' },
  },
  variants: {
    cinnamon: { about: 'A narrow trickle of warm ground cinnamon for a drink.',
      colors: ['#a45228', '#6e301d', '#de9254'], params: { width: 0.18, spread: 0.58, count: 128, pour: 0.71 } },
    cocoa: { about: 'A broad, slow sifting of fine cocoa over a dessert.',
      colors: ['#894329', '#512717', '#c47b4d'], params: { width: 0.54, grain: 0.038, count: 220, fines: 1.55, fall: 7 }, speed: 0.82 },
    chili: { about: 'A quick shake of coarse red chili with very little dust.',
      colors: ['#d54216', '#871a0c', '#ffad48'], params: { grain: 0.064, count: 101, fines: 0.45, spread: 1.4, pour: 0.37 }, speed: 1.18 },
  },
  build(fx) {
    const { count, grain, width, spread, fall, pour, fines } = fx.p as Record<
      'count' | 'grain' | 'width' | 'spread' | 'fall' | 'pour' | 'fines', number>;
    const calm = fx.reduced;
    const gravity = fall * (calm ? 0.63 : 1);
    const fan = spread * (calm ? 0.48 : 1);
    const radius = grain * Math.pow(fx.intensity, 0.2) * (fx.look.solid ? 0.94 : 1.23) / Math.sqrt(fx.look.chunk);
    const hand = fx.rand.range(0.42, 0.78) * (fx.rand.next() < 0.5 ? -1 : 1);
    const fade = keys([0, 0], [0.08, 1], [0.7, 1], [0.9, 0.55], [1, 0]);
    const taper = keys([0, 0.45], [0.12, 1], [0.73, 0.88], [1, 0]);

    for (const second of [false, true]) {
      const at = second ? pour * 0.59 : 0;
      const emit = pour * (second ? 0.41 : 0.47);
      const amount = count * fx.intensity * (second ? 0.4 : 0.6);
      const x = width * hand * (second ? 1 : -1);
      const z = fx.rand.range(-0.3, 0.3) * width;
      const source = { shape: 'sphere' as const, at: [x, 0, z] as const, r: width * 0.74 };
      // The lightest meal trails behind in a loose, deep cloud, not a shaft of light.
      fx.field({
        name: 'powder', at: at + 0.035, count: Math.round(amount * fines * (fx.look.theme.pixel ? 0.26 : 1.1)), emit,
        from3d: { shape: 'box', w: width * 1.65, h: width * 0.4, d: width * 1.4, at: [x, 0, z] },
        life: [0.74, 0.88], speed: [0.08, fan * 0.92], drag: 1.35, gravity: gravity * 0.82,
        flow: { strength: fan * 0.21, scale: 0.38, scroll: 1.3, z: 0.15 * fan },
        sprite: 'mote', size: [radius * 0.36, radius * 0.84], sizeOver: taper,
        color: fx.recoloured('powder') ? 'accent' : 'gold', alpha: 0.34, alphaOver: fade, glow: 0,
      });
      const fineTint = fx.recoloured('powder');
      const soft = fx.look.edge > 0.2;
      fx.sprites({
        name: 'powder', at: at + 0.025, emit, count: Math.round(amount * fines * 0.33),
        from: { shape: 'disc', r: width, at: [x, 0] }, flight: { from3d: source, flowZ: fan * 0.21 },
        life: [0.76, 0.88], gravity: gravity * 0.86, drag: 1.22, speed: [fan * 0.18, fan * 1.05],
        sprite: 'puff', size: [radius * 1.3, radius * (soft ? 3.8 : 1.95)],
        sizeOver: keys([0, 0], [0.37, 1], [0.7, 1.1], [1, 0]),
        alpha: soft ? 0.32 : 0.56, alphaOver: fade, color: fineTint ? 'accent' : 'gold', glow: 0,
        each(p) {
          if (fineTint) return;
          p.rgb[0] *= 0.74;
          p.rgb[1] *= 0.42;
          p.rgb[2] *= 0.31;
        },
      });
      // Split the meal into two grades; the larger fragments tumble out ahead of the powder.
      for (const coarse of [false, true]) {
        const name = coarse ? 'flakes' : 'grains';
        const tinted = fx.recoloured(name);
        fx.sprites({
          name, at, emit, count: Math.round(amount * (coarse ? 0.34 : 1)),
          from: { shape: 'disc', r: source.r, at: [x, 0] },
          flight: { from3d: source, dragZ: 0.8, flowZ: fan * 0.16 },
          life: coarse ? [0.64, 0.76] : [0.72, 0.84],
          speed: [0.12 * fan, fan * (coarse ? 1.2 : 1)], drag: coarse ? 0.45 : 0.72,
          gravity: gravity * (coarse ? 1.14 : 1),
          sprite: coarse ? 'shard' : 'disc', size: coarse ? [radius, 1.47 * radius] : [0.58 * radius, 1.05 * radius],
          aspect: coarse ? [1.05, 1.54] : [0.78, 1.12], rot: [-3, 3], spin: calm ? [-1, 1] : [-6, 6],
          sizeOver: taper, alphaOver: fade, glow: 0,
          color: tinted ? (coarse ? 'secondary' : 'primary') : 'gold',
          each(p) {
            if (tinted) return;
            // The milled faces catch more light than the dark fragments of bark.
            const shade = (coarse ? 0.43 : 0.62) + p.r[1] * 0.27;
            p.rgb[0] *= shade;
            p.rgb[1] *= shade * 0.66;
            p.rgb[2] *= shade * 0.52;
          },
        });
      }
      fx.sound('sweep', { at, volume: second ? 0.095 : 0.14, pitch: second ? 1.66 : 1.48 });
    }
  },
});
