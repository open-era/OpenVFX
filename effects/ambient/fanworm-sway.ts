import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { fanwormPlumes, fanwormTube } from '../../shapes/fanworm-sway.ts';

const period = 4;
const tau = 2 * Math.PI;

function colony(calm: boolean) {
  return function build(fx: Fx) {
    const { count, spacing, height, radius, spread, feathers, swing, delay, girth } = fx.p as
      Record<'count' | 'spacing' | 'height' | 'radius' | 'spread' | 'feathers' | 'swing' | 'delay' | 'girth', number>;
    const n = Math.round(count);
    const start = fx.rand.angle();
    const current = swing * (calm ? 0.16 : 1) * Math.min(1.25, Math.sqrt(fx.intensity));
    const plumes = Math.round(feathers);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) * 0.5) * spacing;
      const h = height * fx.rand.range(0.84, 1.12) * (i % 2 ? 1.08 : 0.91);
      const w = 2 * girth * fx.rand.range(0.91, 1.08);
      const size = radius * fx.rand.range(0.93, 1.04);
      const phase = start - i * delay * tau / period;
      const bias = fx.rand.range(-0.1, 0.1);
      const wave = (u: number) => tau * u + phase;
      const lean = (u: number) => bias + current * Math.sin(wave(u));
      const bend = (u: number) => 0.49 * lean(u);
      // Stand each worm at its own depth along the reef and turn its crown about the upright axis,
      // so the colony reads in space: the near row hides the far one and the crowns face the current.
      const z = 0.36 * Math.sin(phase * 1.7 + 0.3);
      const yaw = 0.44 * Math.sin(phase * 1.3 + 0.9);
      const sn = Math.sin(yaw);
      const face = (turn: number, pitch: number): [number, number, number] =>
        [Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), Math.cos(turn) * Math.cos(pitch)];
      const lip = (u: number): [number, number, number] => [x + w * bend(u), h, z - 0.05 - w * bend(u) * sn];
      const ruffle = (u: number): [number, number, number] => [x + w * bend(u), h, z + 0.12 - w * bend(u) * sn];
      const fold = 0.52 + 0.055 * i;
      const close = { size: keys([0, 1], [0.16, 0.94], [fold, 0], [1, 0]) };
      fx.shape(fanwormTube, {
        name: 'tubes', dur: period, size: [w, h / 1.66], pos: [x, h * 0.52, z], facing: face(yaw, 0),
        p: { bend, ribs: Math.round(7 * h), arch: fx.rand.range(-0.19, 0.19), reach: 1 },
        color: 'secondary', color2: 'primary', color3: 'accent',
        close: { p: { reach: keys([0, 1], [fold - 0.07, 1], [0.91, 0], [1, 0]) }, size: keys([0, 1], [0.92, 1], [0.96, 0], [1, 0]) },
      });
      // The tube leads the crown, and the flexible ends trail the root on each reversal.
      const curl = (u: number) => -0.46 * current * Math.cos(wave(u));
      fx.shape(fanwormPlumes, {
        name: 'fans', dur: period, size, pos: lip, facing: face(yaw, 0.16 + 0.08 * Math.sin(phase * 2.1 + 0.4)), close,
        p: { lean, curl, span: spread, rays: plumes, phase: fx.rand.angle() },
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.12,
      });
      fx.shape(fanwormPlumes, {
        name: 'ruff', dur: period, size: size * 0.59, pos: ruffle,
        facing: face(yaw + 0.32 * Math.sin(phase * 0.85 + 2.1), -0.10 + 0.08 * Math.sin(phase * 1.9 + 1.1)), close,
        p: { lean: u => 0.68 * lean(u), curl: u => 0.6 * curl(u), span: spread * 1.22,
          rays: Math.max(3, plumes - 2), phase: fx.rand.angle() },
        color: 'secondary', color2: 'primary', color3: 'accent',
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.07, pitch: 0.73 });
  };
}

export default defineEffect({
  id: 'ambient.fanworm-sway', title: 'Fanworms sway in sequence', category: 'ambient',
  use: 'Place the origin on the seabed at the middle of a row of tube worms to show a current passing along the reef.',
  find: {
    en: ['fanworms sway in sequence', 'feather duster worms', 'tube worm fans bending one after another', 'underwater reef current'],
    zh: ['羽毛管虫依次摇摆', '扇虫随水流摆动', '海底管虫', '珊瑚礁水流'],
  },
  kind: 'figure', objects: ['tubes'], events: ['ambient.fireflies'], elemental: true,
  timing: 'loop', duration: period, release: 0.7, center: [0, 1.04], extent: 3.12, extentMax: 4.6,
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of worms across the reef.' },
    spacing: { default: 1.43, min: 1.24, max: 1.71, about: 'Distance between adjacent tube feet.' },
    height: { default: 0.92, min: 0.62, max: 1.42, about: 'Typical height of a tube above the reef.' },
    girth: { default: 0.19, min: 0.13, max: 0.26, about: 'Width of each ridged tube near its base.' },
    radius: { default: 0.91, min: 0.65, max: 1.06, about: 'Length of the longest feathers in each fan.' },
    spread: { default: 1.04, min: 0.66, max: 1.29, about: 'Opening angle of either half of the crown in radians.' },
    feathers: { default: 6, min: 4, max: 8, about: 'Number of feathers on each side of a fan.' },
    swing: { default: 0.58, min: 0.21, max: 0.85, about: 'Maximum angle of the sway in radians.' },
    delay: { default: 0.59, min: 0.29, max: 0.83, about: 'Seconds for the current to reach the next worm.' },
  },
  variants: {
    lagoon: { about: 'Three broad turquoise fans drift slowly in a sheltered lagoon.',
      colors: ['#32cebc', '#266392', '#ffda8d'], speed: 0.65, params: { count: 3, spread: 1.25, radius: 1.04, swing: 0.32 } },
    surge: { about: 'A fast surge bends a tight row of slender fans nearly sideways.',
      speed: 1.43, params: { count: 5, spacing: 1.25, spread: 0.72, swing: 0.85, delay: 0.38, girth: 0.14 } },
    roseGarden: { about: 'Dense rose and cream plumes bloom on short tubes in a shallow reef bed.',
      colors: ['#ff7481', '#924374', '#ffe3a3'], params: { height: 0.7, girth: 0.24, feathers: 8, radius: 0.98, delay: 0.79 } },
  },
  build: colony(false), reduced: colony(true),
});
