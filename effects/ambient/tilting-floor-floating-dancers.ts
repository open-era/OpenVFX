import { defineEffect, keys, TAU } from '../../core/index.ts';
import { airSoloist, danceDeck } from '../../shapes/ambient-tilting-floor-floating-dancers.ts';

type Control = 'radius' | 'tilt' | 'hover' | 'spacing' | 'stature' | 'flare' | 'tiles' | 'tempo' | 'lights';

export default defineEffect({
  id: 'ambient.tilting-floor-floating-dancers',
  title: 'Floating dancers on a tilting floor',
  category: 'ambient',
  use: 'Place at the central pivot of a dream ballroom to float two dancers above a rocking parquet stage until the music stops.',
  find: {
    en: ['tilting floor floating dancers', 'levitating ballet duet', 'rocking dance floor', 'weightless ballroom', 'dancers suspended over a sloping stage'],
    zh: ['倾斜舞池上的悬浮舞者', '漂浮双人舞', '失重芭蕾', '摇摆舞台', '梦幻舞厅'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2.4, extentMax: 3.18, center: [0, 0.88],
  kind: 'figure', objects: ['stage', 'lead', 'partner'],
  params: {
    radius: { default: 1.94, min: 1.65, max: 2.48, about: 'Outside radius of the round dance floor in units.' },
    tilt: { default: 0.32, min: 0.12, max: 0.44, about: 'Peak bank angle of the stage in radians.' },
    hover: { default: 0.26, min: 0.16, max: 0.57, about: 'Extra clearance of the pointed toes above the far edge of the stage.' },
    spacing: { default: 0.37, min: 0.31, max: 0.46, about: 'Distance of each dancer from the pivot as a share of the stage radius.' },
    stature: { default: 0.91, min: 0.73, max: 1.07, about: 'Half-height of a dancer including the raised hand.' },
    flare: { default: 0.37, min: 0.18, max: 0.67, about: 'How widely the pleated skirts fan out in the air.' },
    tiles: { default: 4.5, min: 2, max: 7, about: 'Pairs of contrasting parquet tiles across the stage.' },
    tempo: { default: 1, min: 1, max: 3, about: 'Floor swings per four bars, rounded to whole cycles.' },
    lights: { default: 13, min: 3, max: 32, about: 'Tiny footlight sparks released per second.' },
  },
  variants: {
    moonWaltz: { about: 'A high, slow duet under blue and silver light.', colors: ['#70dfff', '#4949ac', '#ffe4af'], speed: 0.76, params: { hover: 0.55, tilt: 0.17, lights: 7 } },
    cabaret: { about: 'A lively double kick over large red and gold checks.', colors: ['#ed3959', '#7b1548', '#ffbf4f'], params: { tempo: 2, tiles: 2.4, flare: 0.64, tilt: 0.42 } },
    musicBox: { about: 'A miniature stage with close-set dancers and a sparse dusting of light.', scale: 0.75, params: { radius: 1.67, spacing: 0.33, stature: 0.78, lights: 4, tiles: 6 } },
  },
  build(fx) {
    const { radius, tilt, hover, spacing, stature, flare, tiles, tempo, lights } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const calm = fx.reduced;
    const amplitude = calm ? 0.16 : 1;
    const start = fx.rand.range(0.48, 1.12);
    const delay = fx.rand.range(0.4, 0.95);
    const phase = (u: number) => start + u * TAU * (calm ? 1 : Math.round(tempo));
    const bank = (u: number) => tilt * ((calm ? 0.48 : 0) + amplitude * Math.sin(phase(u)));
    const span = (u: number) => spacing + 0.036 * amplitude * Math.cos(phase(u) * 2);
    const close = { size: keys([0, 1], [0.16, 0.97], [0.72, 0]) };

    // Keep the bevel and the parquet on one ground plane so both share the camera squash.
    fx.shape(danceDeck, { name: 'stage', space: 'ground', size: [r / 0.91, r * 0.72],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.08,
      p: { bank: u => Math.sin(bank(u)) / (0.91 * 0.76), spacing: u => 0.91 * span(u),
        tiles, beat: u => amplitude * Math.cos(phase(u) * 2) }, close });

    fx.sprites({ name: 'footlights', sprite: 'mote', rate: lights * fx.intensity, life: [0.72, 1],
      from: { shape: 'box', at: [0, 0.6 * k], w: 1.64 * r, h: 0.59 * k },
      flight: { from3d: { shape: 'sphere', at: [0, 0.6 * k, 0], r: 0.56 * r }, dragZ: 0.8 },
      speed: [0.026, 0.13], drag: 0.8, gravity: -1.8 * k * amplitude,
      size: [0.035 * k, 0.064 * k], sizeOver: keys([0, 0], [0.27, 1], [0.63, 0.79], [1, 0]),
      color: ['accent', 'core', 'primary'], glow: 0.7, close: { size: keys([0, 1], [0.32, 0]) } });

    for (const side of [-1, 1]) {
      const beat = (u: number) => phase(u) * 2 + (side < 0 ? 0 : Math.PI + delay);
      const height = stature * k;
      fx.shape(airSoloist, { name: side < 0 ? 'lead' : 'partner', size: height,
        pos: u => {
          const x = side * r * span(u);
          const lift = hover * k + r * 0.36 + 0.12 * k * amplitude * Math.sin(beat(u));
          return [x, 0.89 * height + lift + 0.83 * x * Math.sin(bank(u))];
        },
        rot: u => side * (0.09 + amplitude * 0.18 * Math.sin(beat(u) - 0.6)) - 0.33 * bank(u),
        color: side < 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        p: { side: -side, step: u => amplitude * Math.cos(beat(u)), reach: u => amplitude * Math.sin(beat(u)), flare },
        glow: 0.13, close: { size: keys([0, 1], [0.12, 0.96], [0.55, 0]) } });
    }
    fx.sound('sweep', { volume: 0.24 });
  },
});
