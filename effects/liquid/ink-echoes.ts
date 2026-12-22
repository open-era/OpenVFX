import { defineEffect, ease } from '../../core/index.ts';
import { inkTransfer } from '../../shapes/ink-transfer.ts';

export default defineEffect({
  id: 'liquid.ink-echoes',
  title: 'Wall ink echoes',
  category: 'liquid',
  use: 'Place the wet brush mark at the contact point on a wall to leave a row of successively fainter ink impressions.',
  find: {
    en: ['faint ink echoes on wall', 'ghost ink prints', 'fading brush marks', 'repeated ink stain', 'dry brush afterimage', 'ink stamp echoes'],
    zh: ['墙上的淡墨残影', '渐淡的墨印', '重复的笔迹', '干刷墨痕', '墙面墨迹重影'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.1,
  extent: 2.3, center: [1.11, 0.29], extentMax: 3.2,
  kind: 'echo', objects: [], elemental: true,
  params: {
    copies: { default: 3, min: 2, max: 5, about: 'How many dry transfers follow the first wet print.' },
    radius: { default: 1.04, min: 0.76, max: 1.26, about: 'Half-size of the brush and its surrounding ink specks.' },
    span: { default: 2.22, min: 1.5, max: 2.94, about: 'Distance along the wall from the original to the last echo.' },
    slope: { default: 0.26, min: -0.42, max: 0.48, about: 'Vertical offset per unit of horizontal travel.' },
    cadence: { default: 0.51, min: 0.24, max: 0.86, about: 'Seconds until the last transfer touches the wall.' },
    pressure: { default: 1, min: 0.68, max: 1.35, about: 'Bristle pressure controlling the breadth of the stroke.' },
    grain: { default: 0.12, min: 0.035, max: 0.23, about: 'Roughness of the surface that breaks up the wet edges.' },
    loss: { default: 0.72, min: 0.4, max: 0.88, about: 'Proportion of ink lost by the time the last copy lands.' },
  },
  variants: {
    carbon: { about: 'Two broad charcoal transfers settle close together on porous plaster.',
      colors: ['#686074', '#27273f', '#aaa3ad'], params: { copies: 2, span: 1.52, pressure: 1.32, grain: 0.22, loss: 0.48 } },
    seals: { about: 'A rising line of small vermilion prints appears in quick succession.',
      colors: ['#cf3524', '#821634', '#ff9660'], params: { copies: 4, radius: 0.8, slope: 0.44, cadence: 0.33, span: 2.88 } },
    wash: { about: 'Fine indigo strokes step slowly down the wall and fade into the surface.',
      colors: ['#678bdd', '#333575', '#94d7da'], params: { slope: -0.4, pressure: 0.77, cadence: 0.82, grain: 0.065, loss: 0.84 } },
  },
  build(fx) {
    const { copies, radius, span, slope, cadence, pressure, grain, loss } = fx.p as
      Record<'copies' | 'radius' | 'span' | 'slope' | 'cadence' | 'pressure' | 'grain' | 'loss', number>;
    const total = Math.round(copies);
    const salt = fx.rand.range(1, 16);
    const rot = fx.rand.range(-0.21, 0.18);
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    // All transfers share the same bristles. The wall takes less ink with every press.
    for (let i = total; i >= 0; --i) {
      const t = i / total;
      const at = t * cadence;
      const dur = 1.8 + 0.22*t - at;
      const x = span * t;
      const y = x * slope + t * fx.rand.range(-0.075, 0.075);
      // Step each successive dry transfer back in depth so the echoes recede in 3D space.
      const z = -t * 1.1 * k;
      const pos: [number, number, number] = [x, y, z];
      const spatterPos: [number, number, number] = [x, y, z + 0.06];
      // A narrow brush face keeps densely packed transfers individually legible.
      const height = radius * k * (1 - 0.13*t);
      const size: [number, number] = [height * Math.min(1, 1.36 * span / total), height];
      const wet = 1 - loss*t;
      const dry = (u: number) => {
        const contact = ease.outCubic(Math.min(1, u * dur / 0.16));
        const lift = ease.in(Math.max(0, (u - 0.43) / 0.57));
        return (flat ? 0.29 : 0.14) * (1-wet) + 1.5 * (1-contact) + 1.32 * lift;
      };
      const alpha = flat
        ? (u: number) => 1 - ease.smooth(Math.max(0, (u - 0.79) / 0.21))
        : (u: number) => 0.78 * wet * (1 - ease.smooth(u));
      fx.shape(inkTransfer, {
        name: i === 0 ? 'imprint' : 'echoes', at, dur, pos, facing: 'upright', rot, size, alpha, glow: 0,
        color: 'primary', color2: 'secondary', color3: 'accent', p: { salt, grain, pressure, dry },
      });
      fx.shape(inkTransfer, {
        name: 'spatter', at: at + 0.028, dur: dur * 0.86, pos: spatterPos, facing: 'upright', rot, size, alpha, glow: 0,
        color: 'accent', color2: 'primary', color3: 'secondary', p: { salt, grain, dry, flecks: 1 },
      });
    }
    fx.sound('hit', { volume: 0.22, pitch: 0.83 });
  },
});
