import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import { rainDunes } from '../../shapes/rain-dunes.ts';

// Elevated profile in the same coordinates as the two slip faces in rainDunes.
function surface(x: number, relief: number): number {
  return -0.75 + 1.35 * Math.max(
    -0.2 + relief * (0.84 - 1.47 * Math.abs(x + 0.34) ** 1.34),
    -0.3 + relief * (0.68 - 1.33 * Math.abs(x - 0.37) ** 1.42),
  );
}

export default defineEffect({
  id: 'weather.dune-rain', title: 'Rain on sand dunes', category: 'weather',
  use: 'Centre a passing desert shower over a pair of dunes as the first drops darken the dry sand in streaks.',
  find: {
    en: ['rain streaks darken sand dunes', 'desert shower', 'wet sand running down dune slopes', 'rain on rippled sand'],
    zh: ['雨水打湿沙丘', '沙漠阵雨', '沙坡上深色的雨痕', '雨水浸湿沙纹'],
  },
  events: ['weather.rain', 'weather.storm'], kind: 'drops', objects: ['dunes'],
  timing: 'sustained', duration: 3, release: 0.75, extent: 3.2, extentMax: 4,
  params: {
    radius: { default: 3, min: 2.3, max: 3.9, about: 'Half the span of the dunes and shower in units.' },
    relief: { default: 1, min: 0.68, max: 1.32, about: 'Height of the two ridges above the sand bed.' },
    count: { default: 144, min: 64, max: 260, about: 'Shower density across both depths, with 100 giving 60 drops per second.' },
    slant: { default: 0.23, min: -0.38, max: 0.38, about: 'Sideways drift per unit of descent, positive to the right.' },
    length: { default: 1, min: 0.55, max: 1.45, about: 'Length of the trails behind the drops.' },
    channels: { default: 9, min: 5, max: 15, about: 'Number of wet channels per dune radius.' },
    stain: { default: 0.61, min: 0.32, max: 0.81, about: 'Share of reflected light lost as the grains get wet.' },
    soakTime: { default: 1.65, min: 1, max: 2.15, about: 'Seconds for the wet trails to reach full spread.' },
  },
  variants: {
    sprinkle: { about: 'A few short drops draw fine, faint trails on low dunes.', params: { count: 74, length: 0.6, relief: 0.72, channels: 14, stain: 0.36, soakTime: 2.1 } },
    squall: { about: 'A dense crosswind shower quickly soaks the tallest ridges.', params: { count: 242, slant: -0.37, relief: 1.28, stain: 0.77, soakTime: 1.1 } },
    sunset: { about: 'Broad rust-red dunes catch the last light beneath a silver shower.', colors: ['#ffa451', '#973b32', '#ffe6a4', '#d0edff'], params: { radius: 3.8, channels: 5, length: 1.32, slant: 0.06 } },
  },
  build(fx) {
    const { radius, relief, count, slant, length, channels, stain, soakTime } = fx.p as Record<
      'radius' | 'relief' | 'count' | 'slant' | 'length' | 'channels' | 'stain' | 'soakTime', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const speed = calm ? 5.8 : 9;
    const close = { size: (u: number) => 1 - ease.smooth(clamp01((u - 0.18) / 0.77)) };
    const clear = { size: (u: number) => 1 - ease.smooth(clamp01(u / 0.32)) };
    for (const name of ['dunes', 'wetSand'] as const) {
      const wet = name === 'wetSand';
      fx.shape(rainDunes, {
        name, pos: [0, -0.75], size: [radius, 1.35], close,
        color: fx.recoloured(name) ? 'primary' : 'gold', color2: 'secondary', color3: 'accent', glow: 0,
        p: { phase, relief, wet: wet ? 1 : 0, delay: calm ? 0.56 : 0.38, soakTime, channels, stain },
      });
    }

    // Terminal fall with a little extra room at the sides for the slant.
    const g = fx.look.gravity;
    const flat = fx.look.solid > 0;
    // An ink outline consumes much of a narrow oval. Give it a broad body
    // and a shorter aspect; keep the small, solid marks on an art grid.
    const inked = flat && fx.look.theme.pixel === 0;
    const drop = (fx.look.theme.pixel > 0 ? 0.034 : inked ? 0.088 : 0.071) / Math.sqrt(fx.look.chunk);
    const trail = length * (inked ? 0.68 : 1);
    const lean = calm ? slant * 0.55 : slant;
    const ceiling = 2.28;
    for (const far of [true, false]) {
      const name = far ? 'farRain' : 'rain';
      const weight = far ? 0.94 : 1.24;
      const velocity = far ? speed * 0.82 : speed;
      fx.sprites({
        name, sprite: flat ? 'disc' : 'streak', rate: count * fx.intensity * (far ? 0.35 : 0.25), close: clear,
        from: { shape: 'box', w: radius * 1.7, h: 0.54, at: [-lean * 1.26, ceiling] },
        life: calm ? 1 : 0.6, gravity: [lean * velocity * 4, -velocity * 4], drag: 4,
        dir: Math.atan2(-g, lean * g), speed: velocity * Math.hypot(1, lean) * Math.abs(g), spread: 0.035,
        size: [drop * 0.8 * weight, drop * 1.22 * weight], aspect: [4 * trail, 7 * trail], rot: 'velocity',
        color: fx.recoloured(name) ? (far ? 'secondary' : 'accent') : far ? 'accent' : ['accent', 'core', 'primary'],
        glow: 0.18, alphaOver: fade(0.11, 0.16),
        each(p) {
          const x = p.x / radius;
          const margin = p.y - surface(x, relief);
          p.alpha *= clamp01((0.91 - Math.abs(x)) * 10) * clamp01((margin + 0.12) * 5) * clamp01((2.57 - p.y) * 4);
          p.aspect = Math.min(p.aspect, Math.max(1, (margin + 0.17) / Math.max(0.001, p.size)));
        },
      });
    }
    // Small sprays follow the crest rather than a horizontal ground plane.
    for (let i = 0; i < 12; i++) {
      const x = 0.79 * Math.cos(phase + i * 2.4);
      const y = surface(x, relief);
      fx.sprites({
        name: 'spatter', sprite: 'mote', at: (ceiling - y) / speed + 0.21 * i, close: clear,
        from: { shape: 'point', at: [x * radius, y - 0.055] }, count: count * fx.intensity / 34,
        life: [0.14, 0.24], size: [0.035, 0.068], sizeOver: u => 1 - u * u,
        dir: 1.57, spread: 2.6, speed: [0.55, calm ? 0.9 : 1.7], gravity: 10,
        color: ['core', 'accent', 'primary'], glow: 0.18,
      });
    }
    fx.sound('rain', { loop: true, volume: 0.25 + 0.002 * count });
  },
});
