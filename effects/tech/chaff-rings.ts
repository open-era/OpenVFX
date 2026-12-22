import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'tech.chaff-rings',
  title: 'Expanding rings of flying chaff',
  category: 'tech',
  use: 'Play at a decoy dispenser as it ejects three concentric waves of tumbling metal foil.',
  find: {
    en: ['expanding rings of flying chaff', 'chaff rings', 'radar decoy burst', 'metal foil countermeasures', 'ripples of tumbling strips'],
    zh: ['向外扩散的箔条环', '雷达干扰箔条', '金属箔条抛撒', '诱饵弹释放'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.2,
  extent: 3.15, extentMax: 4.3,
  kind: 'rings', objects: [], elemental: true,
  params: {
    radius: { default: 2.65, min: 1.85, max: 3.45, about: 'Reach of the outer foil ring in units.' },
    count: { default: 54, min: 32, max: 76, about: 'Number of foil pieces in the leading wave.' },
    spacing: { default: 0.12, min: 0.07, max: 0.16, about: 'Seconds between successive ejections.' },
    length: { default: 3.1, min: 1.9, max: 4.3, about: 'Length of a foil strip in strip widths.' },
    width: { default: 0.096, min: 0.068, max: 0.12, about: 'Half width of the broadest foil face in units.' },
    tumble: { default: 8, min: 3, max: 14, about: 'How quickly the strips roll and catch the light in radians per second.' },
    scatter: { default: 0.055, min: 0.018, max: 0.105, about: 'Fractional variation in launch speed within each ring.' },
    weight: { default: 1.2, min: 0.3, max: 2.4, about: 'Downward acceleration as the foil loses momentum.' },
  },
  variants: {
    silverScreen: {
      about: 'Dense, fine silver needles spread wide to cover a large vehicle.',
      colors: ['#cce8ff', '#7199ca', '#edfaff', '#ffffff'],
      params: { count: 76, radius: 3.4, length: 4, width: 0.076, scatter: 0.09 },
    },
    copperFlakes: {
      about: 'Broad copper flakes turn slowly and settle close to the dispenser.',
      colors: ['#ff994b', '#c55231', '#ffdf90'], speed: 0.82,
      params: { width: 0.116, length: 2, weight: 2.3, tumble: 4, count: 34, radius: 2.1 },
    },
    quickSalvo: {
      about: 'A quick, tightly grouped salvo of thin strips for a small decoy.',
      speed: 1.35, scale: 0.8, params: { spacing: 0.075, scatter: 0.02, tumble: 13, length: 3.9 },
      parts: { glints: { off: true } },
    },
  },
  build(fx) {
    const { radius, count, spacing, length, width, tumble, scatter, weight } = fx.p as
      Record<'radius' | 'count' | 'spacing' | 'length' | 'width' | 'tumble' | 'scatter' | 'weight', number>;
    const k = Math.sqrt(fx.intensity);
    const roll = tumble * (fx.reduced ? 0.16 : 1);
    const face = width * k / Math.sqrt(fx.look.chunk);
    const phase = fx.rand.angle();
    const drag = 3.2;
    for (let wave = 0; wave < 3; wave++) {
      // Shorter throws keep the three rims apart even after the launch impulse dies out.
      const reach = radius * k * (1 - 0.25 * wave);
      const start = reach * (fx.reduced ? 0.53 : 0.055);
      const speed = (reach - start) * drag / (1 - Math.exp(-drag * 0.82));
      const at = spacing * wave;
      const pieces = count * fx.intensity * (1 - 0.2 * wave);
      const from = { shape: 'ring' as const, r: start };
      const gravity = weight * k;
      const waveZ = (1 - wave) * 0.44;
      // Distribute each cut of foil around the rim, leaving jitter within every sector.
      const sectors = 6;
      for (let section = 0; section < sectors * 2; section++) {
        const narrow = section % 2 === 1;
        const w = face * (narrow ? 0.78 : 1) * (1 - 0.09 * wave);
        const arc = 2 * Math.PI / sectors;
        const a0 = phase + arc * (Math.floor(section / 2) + 0.37 * wave + (narrow ? 0.5 : 0));
        fx.sprites({
          name: narrow ? 'slivers' : 'foil', sprite: 'square', at, drag, gravity,
          from: { shape: 'arc', r: start, a0, a1: a0 + arc },
          count: pieces * (narrow ? 0.44 : 0.56) / sectors, life: [0.68, 0.86],
          speed: [speed * (1 - scatter), speed * (1 + scatter)],
          size: [w * 0.74, w], aspect: [length * 0.74, length * 1.13],
          depthOffset: p => waveZ * Math.min(1, p.u * 2.5) + (p.r[3] - 0.5) * 1.1 * (0.2 + 0.8 * p.u),
          rot: 'radial', spin: [-roll, roll],
          color: narrow ? ['accent', 'accent', 'secondary']
            : (section / 2 + wave) % 2 === 0 ? ['core', 'primary', 'primary'] : ['primary', 'secondary', 'secondary'],
          sizeOver: keys([0, 0.32], [0.16, 1], [0.69, 1], [0.86, 0.65], [1, 0]),
          glow: 0.42,
          each(p) {
            // Foreshorten across the fold, retaining the long edge as the face turns away.
            const tilt = phase + p.r[0] * 6.28 + p.age * roll * (0.8 + p.r[1]);
            const projected = 0.5 + 0.5 * Math.abs(Math.cos(tilt));
            p.size *= projected;
            p.aspect /= projected;
            p.rot += (p.r[2] - 0.5) * 2.4;
            p.alpha *= 0.62 + 0.38 * projected;
          },
        });
      }
      fx.sprites({
        name: 'glints', sprite: 'flare', at, from, drag, gravity, count: pieces * 0.17,
        speed: [speed * 0.97, speed * 1.03], life: [0.38, 0.72], size: [face * 1.3, face * 2.2],
        depthOffset: p => waveZ * Math.min(1, p.u * 2.5) + (p.r[3] - 0.5) * 0.9 * (0.2 + 0.8 * p.u),
        sizeOver: keys([0, 0], [0.32, 1], [0.48, 0.65], [1, 0]),
        rot: phase, color: ['primary', 'core', 'accent'], glow: 0.75,
      });
    }
    fx.sound('hit', { volume: 0.35, pitch: 1.4 });
  },
});
