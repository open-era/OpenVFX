import { defineEffect } from '../../core/index.ts';
import { flourBank } from '../../shapes/flour-bank.ts';

function smooth(x: number) {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
}

export default defineEffect({
  id: 'ambient.flour-regather',
  title: 'Flour slides back into a pile',
  category: 'ambient',
  use: 'Place at the foot of the original mound when scattered flour slides back together on a work surface.',
  find: {
    en: ['flour slides back into pile', 'fine flour sliding inward', 're-form a powder mound', 'spilled flour gathers back up', 'reverse flour spill'],
    zh: ['面粉滑回粉堆', '散落的面粉向内聚拢', '粉末重新堆成小山', '面粉回流'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.7,
  kind: 'grains', objects: [], extent: 2.25, extentMax: 2.95, center: [0, 0.38],
  params: {
    spread: { default: 1.98, min: 1.46, max: 2.62, about: 'Distance to the outside of the spilled flour.' },
    radius: { default: 1.14, min: 0.79, max: 1.4, about: 'Half width of the gathered mound at its foot.' },
    height: { default: 1.05, min: 0.68, max: 1.36, about: 'Height of the crest once the slide finishes.' },
    slide: { default: 0.92, min: 0.64, max: 1.14, about: 'Seconds for the loose powder to return to the pile.' },
    count: { default: 94, min: 36, max: 156, about: 'Number of loose grains skating in from each side.' },
    grain: { default: 0.041, min: 0.027, max: 0.061, about: 'Size of the skimming grains and the surface stipple.' },
    depth: { default: 0.27, min: 0.15, max: 0.43, about: 'Front to back spread of the powder on the counter.' },
  },
  variants: {
    pinch: { about: 'A small pinch of flour pulls together quickly.', params: { spread: 1.48, radius: 0.91, height: 0.86, slide: 0.66, count: 42 } },
    sifted: { about: 'A broad drift of very fine flour gathers into a shallow heap.', params: { radius: 1.4, spread: 2.56, height: 0.7, count: 152, grain: 0.03, depth: 0.4 } },
    wholemeal: { about: 'Coarse brown meal trickles into a tall, narrow pile.', colors: ['#dba05f', '#81503a', '#f5ca81', '#fff1c7'], params: { radius: 0.9, height: 1.29, grain: 0.058, slide: 1.12 } },
    discs: {
      about: 'Scattered flat metal discs slide inward and stack into a small pile.',
      colors: ['#c99442', '#6e4420', '#f7d78c', '#fff5d8'],
      parts: {
        grains: { sprite: 'disc', colors: ['#e9c16e', '#9a6326', '#fff0c4'], size: 2.4 },
        sweeps: { sprite: 'disc', colors: ['#d9a84e', '#8a5a2b', '#ffe3a3'], size: 0.9 },
        dusting: { off: true },
      },
      params: { spread: 2.28, radius: 1.06, height: 1.04, slide: 0.84, count: 68, grain: 0.06, depth: 0.38 },
    },
  },
  build(fx) {
    const { spread, radius, height, slide, count, grain, depth } = fx.p as Record<'spread' | 'radius' | 'height' | 'slide' | 'count' | 'grain' | 'depth', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const reach = k * (calm ? spread * 0.52 + radius * 0.33 : spread);
    const foot = k * radius;
    const tilt = fx.rand.range(-0.14, 0.12);
    const grit = grain / 0.041;
    const speck = grain * k / Math.max(1, fx.look.chunk * 0.87);
    const travel = (u: number) => smooth((u * 1.7 - 0.035) / slide);
    const leave = (u: number) => 1 - smooth((u - 0.76) / 0.215);
    const rise = (u: number) => (calm ? 0.55 : 0.13) + (calm ? 0.45 : 0.87) * travel(u);
    const h = (u: number) => height * k * 0.74 * rise(u) * leave(u);

    // Flat, offset swathes move edge first; their leading ends disappear under the growing crest.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const delay = j * 0.068 + fx.rand.range(0, 0.046);
        const start = reach * (0.4 + j * 0.116 + fx.rand.range(-0.048, 0.048));
        const width = reach * fx.rand.range(0.36, 0.44);
        const z = (1 - j) * depth * k * 0.43;
        const slideIn = (u: number) => smooth((u * 1.7 - delay) / (slide * 0.92));
        const bed = (u: number) => (1 - slideIn(u)) * (1 + 0.44 * Math.sin(slideIn(u) * Math.PI));
        fx.shape(flourBank, {
          name: 'sweeps', dur: 1.7,
          pos: u => [side * (start + (0.22 * foot - start) * slideIn(u)), z * (1 - slideIn(u))],
          size: [u => width * bed(u), u => depth * k * 0.53 * bed(u)],
          color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
          p: { peak: -side * 0.34, drift: u => side * slideIn(u), loose: 1, grit, flour: fx.recoloured('sweeps') ? 0 : 1 },
        });
      }
      const life = slide * 0.78;
      const speed = reach * 0.82 / life;
      fx.sprites({
        name: 'grains', sprite: 'mote', count: count * fx.intensity, emit: slide * 0.25, life: [life * 0.8, life],
        from: { shape: 'box', at: [side * reach * 0.69, 0], w: reach * 0.64, h: depth * k * 1.7 },
        dir: side < 0 ? 0 : Math.PI, spread: 0.12, speed: [speed * 0.69, speed * 1.14],
        size: [speck * 0.48, speck * 1.21], sizeOver: u => (1 - smooth((u - 0.62) / 0.38)),
        color: fx.recoloured('grains') ? ['secondary', 'primary', 'core'] : ['core', 'core', 'primary'], glow: 0, aspect: [1, 1.42],
      });
    }
    const skirt = (u: number) => (0.45 + 0.55 * travel(u)) * leave(u);
    fx.shape(flourBank, {
      name: 'dusting', dur: 1.7,
      pos: u => [tilt * foot * skirt(u), -0.21 * depth * k * skirt(u)],
      size: [u => foot * 1.27 * skirt(u), u => depth * k * 0.65 * skirt(u)],
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { drift: u => travel(u) * 0.47, peak: -tilt, loose: 1, grit, flour: fx.recoloured('dusting') ? 0 : 1 },
    });
    fx.shape(flourBank, {
      name: 'mound', dur: 1.7, pos: u => [0, 0.49 * h(u)],
      size: [u => foot * (0.77 + 0.34 * travel(u)) * leave(u), h],
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { drift: u => 0.72 * travel(u), peak: u => tilt + 0.11 * (1 - travel(u)), loose: 0, grit, flour: fx.recoloured('mound') ? 0 : 1 },
    });
    // The last few grains roll up to the toe of the pile and come to rest.
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'dusting', sprite: 'mote', at: slide * 0.36, count: count * fx.intensity * 0.37,
        emit: slide * 0.39, life: [0.26, 0.46], from: { shape: 'box', at: [side * foot * 0.86, -0.48 * depth * k], w: foot * 0.68, h: depth * k * 0.74 },
        dir: side < 0 ? 0 : Math.PI, spread: 0.26, speed: [foot * 0.56, foot * 1.47], drag: 3,
        size: [speck * 0.54, speck * 1.19], sizeOver: u => smooth(u * 6) * (1 - smooth((u - 0.52) / 0.48)),
        color: fx.recoloured('dusting') ? ['primary', 'core', 'secondary'] : ['primary', 'core', 'core'], glow: 0,
      });
    }
    fx.sound('whoosh', { at: slide * 0.12, volume: 0.14, pitch: 1.36 });
  },
});
