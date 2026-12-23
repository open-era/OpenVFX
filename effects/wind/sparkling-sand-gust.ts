import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';

export default defineEffect({
  id: 'wind.sparkling-sand-gust',
  title: 'Sparkling sand gust',
  category: 'wind',
  use: 'Play at the upwind edge of a dune when a hot blast lifts a single glittering sheet of sand along +x.',
  find: {
    en: ['hot wind sparkling sand burst', 'glittering desert gust', 'sunlit grains blowing sideways', 'sirocco blast', 'windblown sand spray'],
    zh: ['热风卷起闪光沙粒', '沙漠阵风', '金砂飞扬', '横向扬沙', '闪烁的沙尘爆发'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 0.96, elemental: true,
  kind: 'grains', objects: [],
  center: [1.52, 0.43], extent: 2.08, extentMax: 3.15,
  params: {
    count: { default: 104, min: 54, max: 158, about: 'Number of loose grains picked up by the gust.' },
    speed: { default: 8, min: 6.1, max: 10.3, about: 'Launch speed of the leading grains in units per second.' },
    spread: { default: 0.68, min: 0.38, max: 0.94, about: 'Opening angle of the sand fan in radians.' },
    grainSize: { default: 0.054, min: 0.039, max: 0.074, about: 'Half-width of the coarsest grains.' },
    curl: { default: 0.48, min: 0.22, max: 0.76, about: 'Height of the rolling crest on the wind streaks.' },
    streakWidth: { default: 0.105, min: 0.055, max: 0.17, about: 'Width of the strands of drifting sand.' },
    glints: { default: 13, min: 6, max: 22, about: 'Number of grains that catch the sun as the fan opens.' },
    sparkleSize: { default: 0.245, min: 0.15, max: 0.33, about: 'Radius of the brightest sun glints.' },
  },
  variants: {
    sirocco: { about: 'A fast copper blast rolls high off the dune on a scorching day.', colors: ['#ffad32', '#b94719', '#ffe574'], params: { curl: 0.74, speed: 10, count: 150, spread: 0.86 }, speed: 1.2 },
    saltFlats: { about: 'A low ribbon of cool salt crystals glitters over a dry lake bed.', colors: ['#8ddfff', '#33689d', '#68bddb'], params: { spread: 0.49, curl: 0.24, count: 138, glints: 21, grainSize: 0.059, streakWidth: 0.155 }, stretch: [1.12, 0.86] },
    goldDust: { about: 'A slow puff of coarse gold dust hangs over a treasure cache.', colors: ['#ffc439', '#a84a13', '#ff9637'], speed: 0.78, params: { count: 94, spread: 0.9, grainSize: 0.074, speed: 7.1, sparkleSize: 0.32, streakWidth: 0.08 } },
    rockSweep: { about: 'Fast low sand streams fan wide across rock in a driving desert gust.', colors: ['#d8b074', '#6e5a48', '#f2e3bf'], speed: 1.15, stretch: [1.2, 0.74], params: { spread: 0.88, curl: 0.22, speed: 10.3, count: 158, streakWidth: 0.17, grainSize: 0.065, glints: 7, sparkleSize: 0.15 }, parts: { wind: { size: 1.4 }, dust: { opacity: 0.58 }, grit: { size: 1.12 }, glints: { opacity: 0.5 } } },
    crystalFlash: { about: 'A sharp flash of ice-crystal glints bursts wide where the sand hits and scatters.', colors: ['#e9fbff', '#3f9fd0', '#ffffff'], params: { spread: 0.8, curl: 0.4, count: 122, grainSize: 0.066, glints: 22, sparkleSize: 0.33 }, parts: { glints: { delay: -0.02, speed: 1.5, size: 1.4, glow: 2, colors: ['#ffffff', '#c7f2ff', '#ffffff'] }, grit: { delay: -0.015, speed: 1.1, size: 1.3, glow: 2.4, colors: ['#d8f7ff', '#8adfff', '#ffffff'] }, dust: { opacity: 0.32 }, wind: { opacity: 0.75 } } },
    copperShavings: { about: 'Bright copper shavings and glittering curls skitter sideways in a low sunlit gust.', colors: ['#d08342', '#7d3a16', '#ffd9a6'], speed: 1.15, stretch: [1.5, 0.74], gravity: 0.55, params: { speed: 10.2, spread: 0.92, curl: 0.26, count: 150, grainSize: 0.07, streakWidth: 0.16, glints: 20, sparkleSize: 0.3 }, parts: { grit: { size: 1.55, density: 1.6, glow: 0.6 }, glints: { size: 1.1, density: 1.35, glow: 1.6 }, sand: { density: 0.65, colors: ['#e5a15c', '#c97a3c', '#ffe2b8'] }, dust: { opacity: 0.24, size: 0.8 }, wind: { opacity: 1, size: 1.2 } } },
  },
  build(fx) {
    const { count, speed, spread, grainSize, curl, streakWidth, glints, sparkleSize } = fx.p as Record<'count' | 'speed' | 'spread' | 'grainSize' | 'curl' | 'streakWidth' | 'glints' | 'sparkleSize', number>;
    const flat = fx.look.solid > 0;
    const reach = speed * 0.36;
    // A high rolling lip overtakes the low, ground-hugging streamers.
    for (let i = 0; i < 3; i++) {
      const lane = i - 1;
      fx.ribbon({
        name: 'wind', at: i * 0.033, dur: 0.49 + i * 0.045,
        path: (s, u) => [reach * s * (1 - 0.09 * Math.abs(lane)),
          s * (0.56 + lane * spread * 0.68) + curl * (0.48 + 0.62 * spread + lane * 0.24) * Math.sin(Math.PI * s) * Math.sin(4.7 * s - u * 2 + lane * 0.52)],
        head: ramp(0, 1, ease.out), tail: u => u ** 1.6,
        taper: s => Math.sin(Math.PI * s) ** 0.7,
        width: u => streakWidth * (1 - 0.27 * Math.abs(lane)) * Math.sin(Math.PI * Math.sqrt(u)),
        color: i === 0 ? ['secondary', 'gold'] : i === 1 ? ['primary', 'gold', 'core'] : ['accent', 'gold'],
        alpha: flat ? 1 : 0.72, glow: 0.22,
      });
    }
    fx.sprites({
      name: 'dust', sprite: 'puff', count: 0.19 * count * fx.intensity, emit: 0.14, life: [0.36, 0.66],
      from: { shape: 'disc', r: 0.12 }, dir: 0.22, spread: spread * 0.68, speed: [0.37 * speed, 0.86 * speed],
      drag: 2.5, gravity: -0.72, size: [0.085, 0.21], aspect: [1.45, 2.5], rot: 0.16,
      sizeOver: keys([0, 0.2], [0.34, 1], [0.65, 0.76], [1, 0]),
      color: ['gold', 'secondary', 'secondary', 'accent'], alpha: flat ? 0.33 : 0.55, alphaOver: fall(0.32), glow: 0.08,
    });
    fx.sprites({
      name: 'sand', sprite: 'mote', count: count * fx.intensity, emit: 0.13, life: [0.43, 0.8],
      from: { shape: 'disc', r: 0.095 }, dir: 0.31, spread, speed: [speed * 0.44, speed], drag: 2.25,
      gravity: 3.1, size: [grainSize * 0.5, grainSize], aspect: [1, 1.55], sizeOver: fall(0.5),
      color: ['gold', 'gold', 'primary', 'secondary'], glow: 0.32,
    });
    fx.sprites({
      name: 'grit', sprite: 'shard', count: count * 0.26 * fx.intensity, emit: 0.09, life: [0.32, 0.62],
      dir: 0.24, spread: spread * 0.88, speed: [speed * 0.6, speed * 1.1], drag: 2.3, gravity: 3.8,
      size: [grainSize * 0.7, grainSize * 1.26], aspect: [1.1, 2.2], sizeOver: fall(0.42),
      color: ['accent', 'accent', 'secondary'], glow: 0.12,
    });
    // Each sun catch blooms once, after its grain has cleared the source.
    fx.sprites({
      name: 'glints', sprite: 'flare', count: glints * fx.intensity, at: 0.025, emit: 0.17, life: [0.36, 0.68],
      from: { shape: 'disc', r: 0.11 }, dir: 0.36, spread: spread * 1.06, speed: [0.55 * speed, speed], drag: 2.18, gravity: 2.4,
      size: [sparkleSize * 0.62, sparkleSize], sizeOver: keys([0, 0], [0.24, 0.08], [0.53, 1], [0.71, 0.51], [1, 0]),
      color: ['accent', 'core', 'gold'], glow: 0.85,
    });
    fx.sound('hit');
  },
});
