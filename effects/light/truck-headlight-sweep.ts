import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { truckLights } from '../../shapes/truck-headlight-sweep.ts';

type Control = 'swing' | 'travel' | 'span' | 'reach' | 'spread' | 'lens' | 'ruts';

function headlights(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { swing, travel, span, reach, spread, lens, ruts } = fx.p as Record<Control, number>;
    const alignment = fx.rand.range(-0.035, 0.035);
    const texture = fx.rand.range(0.1, 4.9);
    const radius = 3.1 * Math.sqrt(fx.intensity);
    const smooth = (t: number) => ease.smooth(clamp01(t));
    const size = (u: number) => {
      const scale = smooth(u / 0.12) * smooth((0.93 - u) / 0.12);
      // Stop before both headlights collapse into a single art pixel.
      return 2 * span * radius * scale * 24 < fx.look.theme.pixel ? 0 : radius * scale;
    };
    const turn = (u: number) => alignment + swing * (calm ? -0.16 : 2 * smooth((u - 0.5) / travel + 0.5) - 1);
    const throwLength = (u: number) => reach * (0.29 + 0.71 * smooth((u - 0.04) / 0.16) * smooth((0.93 - u) / 0.19));
    for (const [layer, name] of (['truck', 'shafts', 'pools', 'lamps'] as const).entries()) {
      fx.shape(truckLights, {
        name, size, space: 'ground', glow: layer === 0 ? 0 : layer === 3 ? 0.82 : 0.42,
        color: 'primary', color2: 'secondary', color3: layer === 3 ? 'core' : 'accent',
        p: { layer, turn, span, reach: throwLength, spread, lens, ruts: Math.round(ruts), texture },
      });
    }
    fx.sound('sweep', { at: fx.duration * (0.5 - travel * 0.38), volume: 0.24, pitch: 0.62 });
  };
}

export default defineEffect({
  id: 'light.truck-headlight-sweep', title: 'Truck headlight sweep', category: 'light',
  kind: 'lightcast', objects: ['truck'], events: ['level.start'], timing: 'once', duration: 2.6, extent: 3.1,
  use: 'Place at the centre of a yard as a truck turns in, swinging twin headlights across the ground from left to right.',
  find: {
    en: ['truck headlights swinging across yard', 'lorry turning into driveway', 'twin headlight beams sweeping the ground', 'pickup high beams at night', 'vehicle headlights crossing gravel'],
    zh: ['卡车大灯扫过院子', '货车转弯车灯', '双束车灯掠过地面', '夜间驶入车道', '远光灯照亮碎石路'],
  },
  params: {
    swing: { default: 0.44, min: 0.14, max: 0.51, about: 'Sideways throw of the beams on either side of straight ahead.' },
    travel: { default: 0.75, min: 0.38, max: 0.91, about: 'Fraction of the play the driver takes to turn across the yard.' },
    span: { default: 0.18, min: 0.14, max: 0.22, about: 'Half the spacing between the truck headlights.' },
    reach: { default: 1.08, min: 0.72, max: 1.2, about: 'Distance from the grille to the pools of light.' },
    spread: { default: 0.18, min: 0.11, max: 0.215, about: 'Half width of each beam where it meets the ground.' },
    lens: { default: 0.047, min: 0.03, max: 0.065, about: 'Radius of the bright lamps and their flares.' },
    ruts: { default: 6, min: 3, max: 11, about: 'Number of horizontal tracks catching light in the yard.' },
  },
  variants: {
    fogLights: { about: 'Short amber fans spread close to the bumper in heavy fog.', colors: ['#ffb344', '#b15b30', '#ffe7a1'], params: { reach: 0.75, spread: 0.215, lens: 0.06, swing: 0.23 }, speed: 0.74 },
    highBeam: { about: 'Narrow ice blue beams pick out distant tracks on a quick turn.', colors: ['#96dfff', '#5474bd', '#e8feff'], params: { reach: 1.2, spread: 0.116, travel: 0.51, ruts: 10 }, speed: 1.26 },
    offscreen: { about: 'Only the shafts and their reflections sweep past from a vehicle outside the scene.', parts: { truck: { off: true }, lamps: { off: true } }, params: { span: 0.215, swing: 0.5, ruts: 4 } },
    wheatRows: { about: 'Warm amber beams of a combine pan across dense golden rows of wheat at night.', colors: ['#ffc857', '#a35f1c', '#fff0b8'], parts: { truck: { off: true }, pools: { size: 1.25 } }, params: { swing: 0.5, travel: 0.55, reach: 1.12, spread: 0.215, ruts: 11 }, speed: 0.86 },
    grassRows: { about: 'Twin tractor headlights sweep pale yellow beams across dense green rows of grass at night.', colors: ['#ffe07a', '#4fbf3a', '#fffbe0'], parts: { truck: { off: true }, pools: { size: 1.25 } }, params: { swing: 0.5, travel: 0.62, reach: 1.04, spread: 0.215, lens: 0.052, ruts: 11 }, speed: 0.94 },
  },
  build: headlights(false),
  reduced: headlights(true),
});
