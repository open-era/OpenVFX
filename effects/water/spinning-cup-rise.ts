import { defineEffect, ease } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { rotatingWater, spinningTumbler } from '../../shapes/spinning-cup-rise.ts';

const tau = 2 * Math.PI;
const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'water.spinning-cup-rise',
  title: 'Water climbing a spinning cup',
  category: 'water',
  use: 'Place at the foot of a rotating glass to show the water climbing its inner walls and settling as it slows.',
  find: {
    en: ['water climbing spinning cup walls', 'centrifugal water rise', 'rotating glass of water', 'parabolic liquid surface', 'vortex in a tumbler'],
    zh: ['旋转杯中水沿杯壁上升', '离心水面', '玻璃杯里的漩涡', '旋转液面抛物线'],
  },
  events: ['water.splash'],
  elemental: true,
  timing: 'once', duration: 3.2,
  center: [0, 1.16], extent: 1.72, extentMax: 2.25,
  kind: 'vortex', objects: ['foot', 'glass'],
  params: {
    radius: { default: 1.12, min: 0.79, max: 1.41, about: 'Outside radius of the spinning tumbler.' },
    height: { default: 1.16, min: 0.91, max: 1.39, about: 'Half the height of the glass from foot to lip.' },
    level: { default: -0.04, min: -0.17, max: 0.16, about: 'Still water level relative to the middle of the glass.' },
    rise: { default: 0.59, min: 0.32, max: 0.69, about: 'Peak climb at the wall in half heights, matched by the dip at the axis.' },
    turns: { default: 2.3, min: 0.85, max: 3.8, about: 'Turns made by the glass as it spins up and coasts.' },
    gauge: { default: 0.056, min: 0.038, max: 0.095, about: 'Thickness of the glass lip and engraved facets.' },
    streaks: { default: 6, min: 3, max: 10, about: 'Number of curling reflections carried around the surface.' },
  },
  variants: {
    centrifuge: { about: 'Rapid rotation hollows out a deep well in a tall, narrow glass.', params: { turns: 3.8, rise: 0.69, height: 1.37, radius: 0.86, streaks: 9 } },
    shallowDish: { about: 'A wide, low vessel turns slowly with a modest climb at its edge.', params: { height: 0.92, radius: 1.4, turns: 1.1, rise: 0.34, level: -0.15, streaks: 4 } },
    brimming: { about: 'High water curls just beneath a heavy rolled rim.', params: { level: 0.16, rise: 0.68, gauge: 0.09, streaks: 7 }, speed: 0.8 },
    chromeStreaks: {
      about: 'Thin wet trails sweep across the polished silver of a fast-spinning chrome vessel.',
      params: { radius: 1.3, height: 1.07, level: -0.1, rise: 0.5, turns: 3.6, gauge: 0.084, streaks: 10 },
      parts: {
        glass: { colors: ['#aab8c6', '#5c6874', '#ffffff'], brightness: 1.05, glow: 1.1 },
        foot: { colors: ['#aab8c6', '#5c6874'] },
        water: { colors: ['#8a97a4', '#46515c', '#e8f1f8'] },
        bubbles: { off: true },
        swirl: { colors: ['#57c6ff', '#ecfcff', '#2a86ff'], size: 0.85, glow: 1.6 },
        meniscus: { colors: ['#7fd4ff', '#ffffff', '#3a97ff'], size: 0.8, glow: 1.4 },
      },
    },
  },
  build(fx) {
    const { radius, height, level, rise, turns, gauge, streaks } = fx.p as Record<'radius' | 'height' | 'level' | 'rise' | 'turns' | 'gauge' | 'streaks', number>;
    const seed = fx.rand.angle();
    const calm = fx.reduced;
    const inside = 1 - gauge * 1.22;
    const appear = (u: number) => smooth(u / 0.105) * smooth((0.985 - u) / 0.155);
    const turn = (u: number) => seed + tau * turns * (calm ? 0.13 : 1) * smooth((u - 0.04) / 0.83);
    // A delayed response leaves the water turning for a beat after the vessel slows.
    const liquid = (u: number) => turn(u - 0.064);
    const climb = (u: number) => rise * (1 - Math.max(0, level + 0.08) * 0.72) * (calm ? 0.68 : 1)
      * smooth((u - 0.13) / 0.34) * smooth((0.87 - u) / 0.22);
    const width = (u: number) => 1.27 * radius * appear(u);
    const half = (u: number) => 1.4 * height * appear(u);
    const middle = (u: number): [number, number] => [0, height * appear(u)];

    fx.shape(ring, { name: 'foot', space: 'ground', size: [u => radius * 1.08 * appear(u), u => height * 0.24 * appear(u)],
      color: 'secondary', color2: 'primary', p: { radius: 0.89, width: 0.15, bloom: 0.12 } });
    fx.shape(rotatingWater, {
      name: 'water', pos: middle, size: [width, half], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { level, rise: climb, turn: liquid, radius: inside },
    });

    // Tiny air pockets caught under the outer shoulders of the rising liquid.
    for (const side of [-1, 1]) {
      fx.field({ name: 'bubbles', at: 0.54, count: Math.round(16 * fx.intensity), emit: 1.51,
        from3d: { shape: 'box', at: [side * radius * 0.71, height * 0.39, 0], w: 0.21 * radius, h: 0.41 * height, d: 0.72 * radius },
        life: [0.28, 0.49], sprite: 'mote', speed: [0.02, 0.09], gravity: -1.55 * height,
        size: [0.022, 0.046], sizeOver: u => Math.sin(Math.PI * u), color: ['primary', 'core', 'accent'], glow: 0.28 });
    }

    // One radial coordinate defines both surface elevation and depth. Project onto
    // the same oblique view as the glass; ribbons accept only the projected pair.
    const reflection = (u: number) => smooth((u - 0.07) / 0.15) * smooth((0.89 - u) / 0.13);
    const count = Math.round(streaks);
    for (let i = 0; i < count; i++) {
      const offset = tau * i / count + fx.rand.range(-0.14, 0.14);
      const outer = fx.rand.range(0.76, 0.99);
      const length = fx.rand.range(0.24, 0.53);
      const span = fx.rand.range(0.88, 1.73);
      fx.ribbon({ name: 'swirl', segments: 24, color: ['primary', 'accent', 'core'], alpha: reflection,
        width: u => radius * (0.023 + 0.026 * climb(u)) * appear(u),
        taper: s => Math.sin(Math.PI * s) ** 0.65,
        path: (s, u) => {
          const a = liquid(u) + offset + span * s;
          const r = outer - length * s;
          const z = r * Math.sin(a);
          const y = level + climb(u) * (2 * r * r - 1);
          const scale = appear(u);
          return [scale * inside * radius * r * Math.cos(a), scale * height * (1 + y + 0.19 * z)];
        },
      });
    }
    fx.ribbon({ name: 'meniscus', segments: 48, color: ['accent', 'core', 'accent'], alpha: reflection,
      width: u => radius * (0.028 + 0.025 * climb(u)) * appear(u),
      taper: s => 0.4 + 0.6 * Math.sin(Math.PI * s),
      path: (s, u) => {
        const x = 2 * s - 1;
        const y = level + climb(u) * (2 * x * x - 1);
        return [radius * inside * x * appear(u), height * (1 + y) * appear(u)];
      },
    });
    fx.shape(spinningTumbler, {
      name: 'glass', pos: middle, size: [width, half], color: 'primary', color2: 'secondary', color3: 'core',
      p: { turn, gauge },
    });
    fx.sound('water', { at: 0.39, pitch: 0.89, volume: 0.46 });
    fx.sound('bubble', { at: 1.41, volume: 0.23, pitch: 1.15 });
  },
});
