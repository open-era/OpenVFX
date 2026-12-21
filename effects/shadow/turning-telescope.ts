import { defineEffect, ease } from '../../core/index.ts';
import { apertureLight, tripodCast, telescopeCast } from '../../shapes/turning-telescope.ts';

export default defineEffect({
  id: 'shadow.turning-telescope', category: 'shadow', title: 'Turning telescope tube shadow',
  use: 'Place at the projected mount pivot on the observatory floor as a telescope slews to a new target.',
  find: {
    en: ['turning telescope tube shadow', 'rotating telescope barrel silhouette', 'observatory tripod shadow', 'telescope slewing in moonlight', 'moving spyglass shadow'],
    zh: ['望远镜镜筒转动的影子', '天文台望远镜投影', '月光下的三脚架影子', '转向的望远镜剪影'],
  },
  events: ['checkpoint'], timing: 'once', duration: 2.8, extent: 2.4, extentMax: 3.2,
  kind: 'shadow', objects: [],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.2, about: 'Radius of the light falling through the dome opening.' },
    length: { default: 0.68, min: 0.52, max: 0.74, about: 'Distance from pivot to objective in light radii before projection.' },
    bore: { default: 0.105, min: 0.073, max: 0.137, about: 'Half-width of the barrel relative to the light pool.' },
    turn: { default: 1.22, min: 0.48, max: 1.75, about: 'Azimuth traversed by the optical axis in radians.' },
    elevation: { default: 0.42, min: 0.15, max: 0.78, about: 'Upward tilt of the tube in radians, foreshortening its cast.' },
    stance: { default: 0.43, min: 0.28, max: 0.56, about: 'Half-span of the outer tripod feet in light radii.' },
    travel: { default: 0.58, min: 0.35, max: 0.7, about: 'Fraction of the play spent slewing before the drive locks.' },
    softness: { default: 0.037, min: 0.012, max: 0.08, about: 'Breadth of the penumbra at the elevated tube.' },
  },
  variants: {
    moonwatch: { about: 'A slim long refractor tracks slowly across a cold shaft of moonlight.',
      colors: ['#80b8e9', '#354076', '#c6faff'], speed: 0.75, params: { length: 0.74, bore: 0.076, turn: 0.65, elevation: 0.24 } },
    sunset: { about: 'A wide survey telescope swings through a hazy amber patch of evening sun.',
      colors: ['#f79e52', '#903457', '#ffedaa'], params: { turn: 1.72, softness: 0.077, bore: 0.13, stance: 0.55 } },
    spotter: { about: 'A compact spotting scope pivots quickly on a narrow stand.',
      speed: 1.4, params: { radius: 1.76, length: 0.53, stance: 0.29, travel: 0.38, elevation: 0.62 } },
  },
  build(fx) {
    const { radius, length, bore, turn, elevation, stance, travel, softness } = fx.p as Record<
      'radius' | 'length' | 'bore' | 'turn' | 'elevation' | 'stance' | 'travel' | 'softness', number>;
    const bearing = fx.rand.range(-0.12, 0.14);
    const lightX = fx.rand.range(-0.14, 0.09);
    const smooth = (u: number) => ease.smooth(Math.min(1, Math.max(0, u)));
    const sweep = (u: number) => bearing + turn * (smooth((u - 0.09) / travel) - 0.44) * (fx.reduced ? 0.16 : 1);
    // Project a unit optical axis onto the floor along the incoming rays. The stand is stationary.
    const reach = Math.cos(elevation);
    const rise = Math.sin(elevation);
    const axisX = (u: number) => reach * Math.cos(sweep(u)) + rise * lightX;
    const axisY = (u: number) => reach * Math.sin(sweep(u)) + rise * 0.58;
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * smooth((u - 0.02) / 0.12) * smooth((0.97 - u) / 0.17);
    const floor = { space: 'ground' as const, size, dur: fx.duration, glow: 0 };
    fx.shape(apertureLight, { ...floor, name: 'moonlight', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { slant: lightX, softness } });
    fx.shape(tripodCast, { ...floor, name: 'tripodShadow', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { stance, lightX, softness } });
    fx.shape(telescopeCast, { ...floor, name: 'tubeShadow', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { axisX, axisY, reach: length, bore, softness } });
    fx.sound('hum', { at: fx.duration * 0.09, volume: 0.12, pitch: 0.79 });
    fx.sound('hit', { at: fx.duration * (0.09 + travel), volume: 0.1, pitch: 1.35 });
  },
});
