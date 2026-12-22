import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'fire.windblown-grass-sparks',
  title: 'Windblown sparks dying in grass',
  category: 'fire',
  use: 'Place at ground level where a gust sweeps live sparks into a patch of grass and they wink out.',
  find: {
    en: ['windblown sparks dying in grass', 'embers blowing through grass', 'grass extinguishing sparks', 'wind swept cinders', 'sparks going out in weeds'],
    zh: ['风吹火星落入草丛熄灭', '风中余烬', '草间火花', '随风飘散的火星'],
  },
  events: ['bullet.impact'], elemental: true,
  timing: 'once', duration: 1.65, extent: 1.95, extentMax: 2.7, center: [0, 0.59],
  kind: 'motes', objects: ['grass'],
  params: {
    count: { default: 32, min: 15, max: 60, about: 'Number of sparks in the gust.' },
    size: { default: 0.073, min: 0.05, max: 0.11, about: 'Half width of the brightest coals.' },
    speed: { default: 4.8, min: 3.6, max: 5.6, about: 'Speed of the crosswind carrying the sparks.' },
    height: { default: 1.05, min: 0.58, max: 1.42, about: 'Height where sparks enter the gust.' },
    fall: { default: 4.9, min: 2.7, max: 7, about: 'Downward acceleration as the sparks cool.' },
    spread: { default: 0.38, min: 0.15, max: 0.6, about: 'Opening angle of the spray in radians.' },
    blade: { default: 0.64, min: 0.36, max: 0.82, about: 'Height of the tallest blades of grass.' },
    bend: { default: 0.55, min: 0.18, max: 0.95, about: 'How far the blades lean as the gust passes.' },
    sweep: { default: 0.42, min: 0.22, max: 0.54, about: 'Seconds over which the gust sheds its sparks.' },
  },
  variants: {
    fireplace: {
      about: 'A draught carries hot fireplace sparks up and across the hearth without grass.',
      params: { height: 0.74, speed: 4.3, spread: 0.59, count: 54, size: 0.106, fall: 3.2, sweep: 0.5 },
      gravity: -0.64, blend: 'normal', parts: { grass: { off: true }, coals: { off: true } },
      colors: ['#e75e15', '#a52b19', '#ffab31', '#ffd873'],
    },
    campfire: {
      about: 'Campfire sparks drift sideways on a gentle breeze with no grass in the way.',
      params: { count: 50, size: 0.09, speed: 5.3, height: 0.88, fall: 2.7, spread: 0.34, sweep: 0.52 },
      gravity: -0.1, speed: 0.9, parts: { grass: { off: true }, coals: { off: true } },
      colors: ['#ff3d0a', '#a8220f', '#ff7a1f', '#ffd166'],
    },
    gale: {
      about: 'A dense gust skims low over strongly bent stubble.',
      params: { count: 58, speed: 5.5, bend: 0.93, height: 0.75, blade: 0.38, spread: 0.22, sweep: 0.28 },
      speed: 1.2,
    },
    lastEmbers: {
      about: 'A few large red embers drop slowly between tall blades after a fire dies down.',
      params: { count: 16, size: 0.105, speed: 3.9, blade: 0.78, bend: 0.24, sweep: 0.53, spread: 0.25 },
      colors: ['#ff633b', '#923347', '#ffaf4e', '#ffe7ac'], speed: 0.8,
    },
  },
  build(fx) {
    const { count, size, speed, height, fall, spread, blade, bend, sweep } = fx.p as Record<
      'count' | 'size' | 'speed' | 'height' | 'fall' | 'spread' | 'blade' | 'bend' | 'sweep', number>;
    const calm = fx.reduced;
    const breeze = calm ? 0.48 : 1;
    const heat = size * Math.sqrt(fx.intensity) / Math.pow(fx.look.chunk, 0.85);
    const phase = fx.rand.angle();
    const start = -1.46 * breeze;
    const air = height * (calm ? 0.7 : 1);
    // Back blades catch the light before the sparks pass behind the foreground tips.
    const grassRow = (row: number) => {
      for (let tuft = 0; tuft < 6; tuft++) {
        const x = -1.18 + tuft * 0.46 + row * 0.12 + fx.rand.range(-0.085, 0.085);
        const y = fx.rand.range(-0.085, 0.035) - row * 0.055;
        const h = blade * fx.rand.range(0.76, 1.15) * (row ? 0.66 : 1);
        const flex = fx.rand.range(0.85, 1.15) * bend * breeze;
        const envelope = keys([0, 0], [0.16, 1], [0.66, 1], [0.94, 0]);
        for (let j = -1; j <= 1; j++) {
          const lean = j * fx.rand.range(0.4, 0.76);
          const length = h * (j ? fx.rand.range(0.55, 0.95) : 1);
          const breadth = (0.04 + length * fx.rand.range(0.18, 0.26)) * (fx.look.theme.pixel ? 1.32 : 1);
          fx.ribbon({
            name: 'grass', at: 0.05 * tuft, dur: 1.35, segments: 7,
            path: (s, u) => {
              const gust = flex * (0.65 + 0.4 * Math.sin(phase + u * 6 - x));
              const t = s * length * Math.sqrt(envelope(u));
              return [x + t * (lean + s * gust), y + t * (1 - 0.34 * gust * s)];
            },
            width: u => breadth * envelope(u), taper: s => (1 - s) * (0.78 + s),
            color: row ? ['secondary', 'primary', 'accent'] : ['secondary', 'secondary', 'primary'], glow: 0,
          });
        }
      }
    };
    grassRow(0);
    const scatter = () => {
      for (let gust = 0; gust < 2; gust++) {
        const v = speed * breeze * (gust ? 0.84 : 1);
        fx.sprites({
          name: gust ? 'flecks' : 'sparks', sprite: gust ? 'mote' : 'spark',
          at: gust * sweep * 0.45, emit: sweep * (gust ? 0.55 : 0.86), count: count * fx.intensity * (gust ? 0.66 : 1),
          from: { shape: 'line', from: [start, air * 0.62], to: [start + 0.52, air * 1.37] },
          dir: 0.085, spread, speed: [v * 0.82, v * 1.1], drag: 1.55, gravity: fall,
          life: [0.72, 1.05], size: [heat * (gust ? 0.42 : 0.66), heat * (gust ? 0.85 : 1.23)],
          velocityStretch: gust ? 0.09 : 0.56 - 0.29 * fx.look.solid, rot: 'velocity',
          color: gust ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary', 'secondary'],
          glow: gust ? 0.6 : 0.94, sizeOver: keys([0, 0.18], [0.085, 1], [0.61, 0.9], [1, 0]),
          each(p) {
            const cool = Math.max(0, Math.min(1, (p.y + 0.025) / (blade * 0.55)));
            p.size *= cool * (0.9 + 0.1 * Math.sin(phase + p.r[0] * 6 + p.age * 13));
            p.aspect = 1 + (p.aspect - 1) * cool * (1 - p.u);
          },
        });
      }
      // A last pinprick of heat remains caught at different depths in the tufts.
      fx.sprites({
        name: 'coals', sprite: 'mote', at: 0.63, emit: sweep + 0.03, life: [0.28, 0.44],
        count: count * 0.61 * fx.intensity, from: { shape: 'line', from: [-0.48, blade * 0.31], to: [1.24, blade * 0.23] },
        dir: 0, spread: 0.34, speed: [0.1, 0.42], drag: 4, gravity: 1.4,
        color: ['accent', 'primary', 'secondary'], size: [heat * 0.68, heat * 1.45],
        sizeOver: keys([0, 0], [0.18, 1], [0.47, 0.68], [1, 0]), glow: 0.78,
      });
    };
    scatter();
    grassRow(1);
    fx.sound('wind', { volume: 0.24 });
    fx.sound('fire', { at: 0.22, volume: 0.28 });
    fx.sound('hiss', { at: 0.73, volume: 0.16 });
  },
});
