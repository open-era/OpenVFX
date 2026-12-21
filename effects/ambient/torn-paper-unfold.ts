import { defineEffect, ease, clamp01 } from '../../core/index.ts';
import { notePane, tornLeaf } from '../../shapes/torn-paper-unfold.ts';

export default defineEffect({
  id: 'ambient.torn-paper-unfold', category: 'ambient',
  title: 'Torn paper unfolding on glass',
  use: 'Place at the centre of a window when a folded, ragged note opens against the glass.',
  find: {
    en: ['torn paper unfolding on glass', 'ragged note opens on window', 'unfold a ripped sheet', 'creased paper against glass'],
    zh: ['撕破的纸在玻璃上展开', '窗上的折叠纸条', '残破纸张展开', '玻璃上的碎纸'],
  },
  events: ['hit.light'], timing: 'once', duration: 2, extent: 2.25, extentMax: 2.85,
  kind: 'strips', objects: ['glass'],
  params: {
    width: { default: 2, min: 1.45, max: 2.55, about: 'Half-width of the pane and the folded note together.' },
    height: { default: 0.45, min: 0.32, max: 0.54, about: 'Half-height of the note relative to the pane width.' },
    rip: { default: 1, min: 0.42, max: 1.55, about: 'Depth of the torn notches and ragged bottom edge.' },
    opening: { default: 0.76, min: 0.46, max: 0.94, about: 'Seconds each outer flap takes to turn over.' },
    pitch: { default: 0.37, min: 0.16, max: 0.59, about: 'Projected lift of the paper as the folds stand out from the glass.' },
    bevel: { default: 0.029, min: 0.016, max: 0.048, about: 'Thickness of the polished glass edge.' },
    fibers: { default: 9, min: 3, max: 20, about: 'Loose paper fibres shed when each flap lands.' },
  },
  variants: {
    receipt: { about: 'A slim strip of lightly torn paper snaps open.', params: { height: 0.32, rip: 0.5, opening: 0.48, fibers: 4 }, speed: 1.15 },
    weathered: { about: 'A heavily torn, warm scrap scatters loose fibres.', colors: ['#e9b469', '#643a29', '#ad5b38', '#fff2cd'], params: { rip: 1.55, fibers: 19, height: 0.52, pitch: 0.54 } },
    frosted: { about: 'A small pale blue note opens slowly on thick glass.', colors: ['#86dbec', '#304e91', '#598fd2', '#e5ffff'], params: { width: 1.62, opening: 0.94, bevel: 0.047, pitch: 0.21 }, speed: 0.85 },
  },
  build(fx) {
    const { width, height, rip, opening, pitch, bevel, fibers } = fx.p as Record<
      'width' | 'height' | 'rip' | 'opening' | 'pitch' | 'bevel' | 'fibers', number>;
    const scale = width * Math.sqrt(fx.intensity);
    const grain = fx.rand.range(1, 26);
    const rot = fx.rand.range(-0.125, -0.045);
    const calm = fx.reduced;
    const size = (u: number) => scale * ease.outCubic(clamp01(u / 0.14)) *
      ease.smooth(clamp01((0.94 - u) / 0.21));
    const start = (side: number) => side > 0 ? 0.14 : 0.41;
    const angle = (side: number, u: number) => {
      if (side === 0) return 0;
      const turn = clamp01((u * fx.duration - start(side)) / opening);
      const hinge = (calm ? 1.04 : 2.98) * (1 - ease.smooth(turn));
      const settle = clamp01((u * fx.duration - start(side) - opening) / 0.22);
      return hinge + (calm ? 0 : 0.11 * Math.sin(Math.PI * settle) * (1 - settle));
    };
    fx.shape(notePane, {
      name: 'glass', size, dur: fx.duration, color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { bevel, sweep: u => calm ? -0.54 : -1.06 + 1.86 * ease.smooth(clamp01(u / 0.78)) },
    });
    // Back to front: the cast silhouettes, then the centre, lower leaf and upper leaf.
    for (const shadow of [1, 0]) {
      for (const side of [0, -1, 1]) {
        fx.shape(tornLeaf, {
          name: shadow ? 'shadow' : 'paper', size, dur: fx.duration, rot, glow: 0,
          color: shadow ? 'secondary' : 'core', color2: side < 0 ? 'secondary' : 'primary', color3: 'accent',
          p: { side, angle: u => angle(side, u), grain, rip, height, pitch, shadow },
        });
      }
    }
    for (const side of [-1, 1]) {
      const contact = start(side) + opening;
      const x = side * scale * 0.68;
      const y = rot * x - scale * 0.085 * side;
      fx.field({
        name: 'fibers', at: contact - 0.09, emit: 0.1, count: Math.round(fibers * fx.intensity),
        from3d: { shape: 'box', at: [x, y, 0.045 * scale], w: scale * 0.07, h: scale * height, d: scale * 0.09 },
        sprite: 'shard', size: [0.014 * scale, 0.028 * scale], aspect: [1.4, 2.6],
        spin: [-9, 9], dir: side > 0 ? 0.18 : Math.PI - 0.18, spread: 1.75, tilt: 0.38,
        life: [0.23, 0.42], gravity: 2.1 * scale, speed: [0.32 * scale, 0.91 * scale], drag: 2.3,
        sizeOver: u => (1 - u * u), color: ['core', 'primary', 'accent'], glow: 0,
      });
      fx.sound('whoosh', { at: start(side) + opening * 0.26, volume: 0.12, pitch: side > 0 ? 1.65 : 1.42 });
      fx.sound('hit', { at: contact, volume: 0.08, pitch: 1.8 });
    }
  },
});
