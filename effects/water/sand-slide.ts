import { defineEffect, ease, keys, TAU } from '../../core/index.ts';

export default defineEffect({
  id: 'water.sand-slide', category: 'water', title: 'Sand crumbs sliding into water',
  use: 'Place at the waterline where a little of a sandy bank slips loose and trickles into the shallows.',
  find: {
    en: ['sand crumbs sliding into water', 'sand slipping down a bank', 'shoreline erosion', 'grit trickling into a pond', 'crumbling sandcastle edge'],
    zh: ['沙粒滑入水中', '岸边细沙滑落', '沙岸侵蚀', '沙粒落水涟漪', '沙堡边缘崩落'],
  },
  events: ['water.splash'], timing: 'once', duration: 1.85,
  extent: 2.14, extentMax: 2.8, center: [-0.18, 0.38], kind: 'grains', objects: ['bank'],
  params: {
    count: { default: 72, min: 32, max: 112, about: 'Grains loosened along the slope.' },
    size: { default: 0.071, min: 0.045, max: 0.098, about: 'Radius of the largest sliding crumbs.' },
    run: { default: 1.88, min: 1.12, max: 2.4, about: 'Horizontal distance from the loose edge to the water.' },
    rise: { default: 1.46, min: 0.88, max: 2.04, about: 'Height of the loose edge above the waterline.' },
    spread: { default: 0.17, min: 0.07, max: 0.31, about: 'Half width of the stream as it breaks into grains.' },
    slide: { default: 0.46, min: 0.33, max: 0.58, about: 'Seconds for a grain to reach the water.' },
    radius: { default: 1.48, min: 0.88, max: 1.92, about: 'Reach of the largest ripple on the surface.' },
    sink: { default: 0.83, min: 0.4, max: 1.14, about: 'Depth reached by the wet sediment.' },
    spray: { default: 0.34, min: 0.15, max: 0.55, about: 'Height of the little jets kicked up by the crumbs.' },
  },
  variants: {
    steelRunoff: {
      about: 'Blue beads streak over the shiny bevel of a steel sheet and drip from its edge.',
      params: { run: 2.15, rise: 1.12, count: 44, size: 0.084, spread: 0.082, slide: 0.39, radius: 0.96 },
      parts: { bank: { offset: [0, 0.068], colors: ['#bfcdd6', '#52657c', '#effbff', '#ffffff'] },
        grains: { sprite: 'drop', colors: ['#44beed', '#baf8ff'] }, silt: { off: true }, surface: { off: true } },
      colors: ['#48bfea', '#246bae', '#8bedff', '#f2ffff'],
    },
    gravel: {
      about: 'A few heavy pebbles roll down a steep bank and throw up high drops.',
      params: { count: 32, size: 0.098, rise: 2, run: 1.24, spray: 0.55, sink: 1.1, spread: 0.3 },
      parts: { grains: { colors: ['#b17954', '#ffd794'], sprite: 'square' } }, speed: 1.14,
    },
    fineSand: {
      about: 'A long low sift of fine pale sand stirs a shallow turquoise pool.',
      params: { count: 112, size: 0.048, run: 2.3, rise: 0.91, spray: 0.15, slide: 0.57, radius: 1.8, sink: 0.54 },
      colors: ['#25cebe', '#207584', '#ffd987', '#fffae1'], speed: 0.84,
    },
    pavingGrit: {
      about: 'Grey grit crumbles off a worn paving edge and trickles down into a narrow crack.',
      params: { count: 112, size: 0.058, run: 1.16, rise: 0.9, spread: 0.07, slide: 0.5, radius: 0.9, sink: 0.42, spray: 0.15 },
      parts: {
        bank: { size: 0.66, colors: ['#5d636b', '#31363c', '#757c84', '#8f969e'] },
        grains: { colors: ['#9c8e76', '#6f6452', '#c8b998', '#877a62'] },
        silt: { colors: ['#a89e8c', '#6a6357', '#c4bcab', '#8a8274'] },
        surface: { off: true }, ripples: { off: true }, spray: { off: true },
      },
      sounds: { splash: false },
      speed: 0.9,
    },
    riverbankCrumble: {
      about: 'A crumbling riverbank sheds coarse sinking grains and sweeping ripples into green water.',
      params: { count: 104, size: 0.09, run: 2.05, rise: 1.75, spread: 0.265, slide: 0.53, radius: 1.74, sink: 1.02, spray: 0.44 },
      parts: {
        bank: { colors: ['#8b6b48', '#453220', '#c9a878', '#ead4ae'] },
        grains: { colors: ['#9c7b52', '#d8ba88'] },
        silt: { off: true },
        surface: { colors: { primary: '#5f7a64', secondary: '#354c3b', accent: '#a5bda3', core: '#e2ecdf' } },
        ripples: { colors: { primary: '#587c6a', secondary: '#334f42', accent: '#a9c4b2', core: '#e3efe7' } },
        spray: { colors: { primary: '#5a8a7a', secondary: '#386456', accent: '#bfe0d3', core: '#e6f3ed' } },
      },
    },
  },
  build(fx) {
    const { count, size, run, rise, spread, slide, radius, sink, spray } = fx.p as Record<
      'count' | 'size' | 'run' | 'rise' | 'spread' | 'slide' | 'radius' | 'sink' | 'spray', number>;
    const k = Math.sqrt(fx.intensity), motion = fx.reduced ? 0.64 : 1;
    const length = run * k * motion, height = rise * k * motion, reach = radius * k;
    const phase = fx.rand.next() * TAU;
    const sand = fx.recoloured('grains') ? 'accent' : 'gold';
    const edge = fx.recoloured('bank') ? 'accent' : 'gold';
    const flat = fx.look.solid > 0;
    const water = flat ? 'accent' : 'primary';
    const open = keys([0, 0.12], [0.1, 1], [0.67, 1], [1, 0]);
    // The lip follows the approach, but stops short of the last free arc into the water.
    for (let band = 0; band < 3; band++) {
      fx.ribbon({
        name: 'bank', dur: slide + 0.62, head: 1, segments: 24,
        path(s) {
          const t = 0.76 * s;
          const bevel = Math.sin(Math.PI * s) ** 0.45 * (1.4 - s);
          return [length * (t - 1), height * (1 - 0.52 * t - 0.48 * t * t)
            - k * (0.077 + (2 - band) * 0.105 * bevel + 0.018 * Math.sin(14 * s + phase))];
        },
        width: u => k * [0.32, 0.24, 0.094][band]! * open(u),
        taper: s => Math.sin(Math.PI * s) ** 0.35 * (1.42 - 0.94 * s),
        color: band === 0 ? 'secondary' : band === 1 ? [edge, 'primary', edge] : [edge, 'core', edge],
        glow: 0,
      });
    }
    // Reflections sit behind the splash. Their tapered ends pull back into the contact point.
    for (let i = 0; i < 4; i++) {
      const x = (fx.rand.next() - 0.5) * 0.4, y = -0.08 * i;
      fx.ribbon({
        name: 'surface', at: slide * 0.38 + 0.028 * i, dur: 1.31, head: 1, segments: 28,
        path(s, u) {
          const along = (2 * s - 1) * (1.15 - i * 0.19) * open(u);
          return [reach * (along + x), k * (y + 0.026 * Math.sin(6 * along + phase + 7 * u + i))];
        },
        width: u => k * (0.12 - 0.012 * i) * open(u), taper: s => Math.sin(Math.PI * s) ** 0.6,
        color: i === 0 ? [water, 'core', water] : ['secondary', water, water, 'secondary'], glow: 0.1,
      });
    }
    // Position, tangent and acceleration give the same descent time on any slope.
    for (let j = 0; j < 3; j++) {
      const shift = (j - 1) * spread * k * 0.62;
      const grain = size * k * (j === 1 ? 1 : 0.74) * (flat ? 0.91 : 1.46);
      fx.sprites({
        name: 'grains', at: 0.046 * j, count: count * fx.intensity * (j === 1 ? 0.5 : 0.25),
        emit: 0.43, life: slide, sprite: j === 1 ? 'shard' : 'disc',
        from: { shape: 'disc', r: spread * k * 0.53, at: [-length + shift, height + shift] },
        dir: Math.atan2(-0.52 * height, length), spread: 0.048,
        speed: Math.hypot(length, 0.52 * height) / slide, gravity: 0.96 * height / (slide * slide),
        size: [grain * 0.54, grain * 1.15], aspect: [1, 1.4], rot: 'velocity', spin: [-5, 5],
        sizeOver: keys([0, 0.22], [0.12, 1], [0.91, 1], [1, 0]),
        color: j === 1 ? [sand, sand, 'accent'] : ['core', sand, sand], glow: 0.04,
      });
    }
    fx.sprites({
      name: 'silt', sprite: 'mote', at: slide, count: count * 0.64 * fx.intensity, emit: 0.47,
      life: [0.46, 0.68], from: { shape: 'line', from: [-spread * k, 0], to: [spread * k, 0] },
      speed: [0.14 * k, 1.18 * k], dir: -1.13, spread: 2.15, gravity: sink * k * motion * 5.6, drag: 2.2,
      size: [size * k * 0.53, size * k * 1.35], sizeOver: u => 1 - u * u,
      color: ['accent', 'secondary', 'primary'], glow: 0.14,
    });
    for (let i = 0; i < 3; i++) {
      const at = slide + i * 0.198, x = (fx.rand.next() - 0.5) * spread * k;
      const r = reach * (1 - 0.19 * i), lift = k * motion * spray * (1 - 0.15 * i);
      for (let side = -1; side <= 1; side += 2) {
        fx.ribbon({
          name: 'ripples', at, dur: 0.78 - 0.056 * i, head: 1, segments: 26,
          path(s, u) {
            const a = Math.PI * (0.045 + s * 0.91 + (0.5 - s) * 0.38 * u * u);
            const wave = r * (0.085 + 0.915 * ease.out(u));
            return [x + wave * Math.cos(a), side * wave * 0.255 * Math.sin(a)];
          },
          width: u => k * (side < 0 ? 0.092 : 0.055) * (1 - u * u),
          taper: s => Math.sin(Math.PI * s) ** 0.4,
          color: side < 0 ? [water, 'core', water] : ['secondary', water, 'accent'], glow: 0.24,
        });
      }
      fx.sprites({
        name: 'spray', sprite: 'drop', at, emit: 0.07, life: [0.23, 0.32], count: 8 * fx.intensity,
        from: { shape: 'point', at: [x, 0] }, speed: [8 * lift, 12 * lift], dir: Math.PI / 2,
        spread: 2.34, gravity: 74 * lift, size: [0.043 * k, 0.073 * k], aspect: [1.2, 1.95],
        sizeOver: u => 1 - u * u, color: ['core', 'primary', 'secondary'], glow: 0.2,
      });
      if (i !== 1) fx.sound('splash', { at, pitch: 1.52 + 0.13 * i, volume: 0.18 - 0.04 * i });
    }
  },
});
