import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { tippingFlask } from '../../shapes/tipping-flask.ts';

export default defineEffect({
  id: 'light.tipping-flask',
  title: 'Potion flask light burst',
  category: 'light',
  use: 'Play at the drinker’s hand when a potion tips over and its first drop bursts into light.',
  find: {
    en: ['tipping potion flask light burst', 'tilting magic bottle', 'pour glowing elixir', 'potion use flash'],
    zh: ['药水瓶倾倒迸发光芒', '倾斜的药剂瓶', '倒出发光药水', '使用魔法药剂'],
  },
  events: ['pickup.item'], elemental: true,
  timing: 'once', duration: 1.2, extent: 1.95, extentMax: 2.6,
  kind: 'glow', objects: ['flask'],
  params: {
    bottle: { default: 1.26, min: 0.95, max: 1.48, about: 'Scale of the glass bulb, neck and rolled lip.' },
    tilt: { default: 1.81, min: 1.48, max: 2.06, about: 'Final clockwise tip of the flask in radians.' },
    pour: { default: 0.4, min: 0.28, max: 0.51, about: 'Seconds until the light escapes the lip.' },
    radius: { default: 1.12, min: 0.73, max: 1.42, about: 'Reach of the star and its reflected light.' },
    rays: { default: 9, min: 5, max: 14, about: 'Number of long points in the starburst.' },
    count: { default: 34, min: 14, max: 62, about: 'Number of radiant grains scattered from the mouth.' },
    speed: { default: 4.7, min: 3, max: 5.8, about: 'Launch speed of the luminous spray in units per second.' },
  },
  variants: {
    sunDrop: { about: 'A broad golden sun opens in a dozen rays for a powerful draught.', colors: ['#ffae29', '#b83b28', '#ffed76'], params: { radius: 1.4, rays: 12, count: 56 } },
    quickSip: { about: 'A small vial tips quickly with a short five-point glint.', params: { bottle: 0.98, pour: 0.28, radius: 0.78, rays: 5, count: 16 }, speed: 1.2 },
    nightBrew: { about: 'A slow violet pour releases a dense shower at a steep angle.', colors: ['#b779ff', '#5033b5', '#41eafa'], params: { tilt: 2.04, pour: 0.5, speed: 3.4, count: 58 } },
  },
  build(fx) {
    const { bottle, tilt, pour, radius, rays, count, speed } = fx.p as Record<'bottle' | 'tilt' | 'pour' | 'radius' | 'rays' | 'count' | 'speed', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const start = calm ? tilt * 0.73 : fx.rand.range(-0.18, -0.05);
    const pivot = [-0.52 * bottle, 0.09] as const;
    const mouth = [pivot[0] + 0.91 * bottle * Math.sin(tilt), pivot[1] + 0.91 * bottle * Math.cos(tilt)] as const;
    const tip = (u: number) => {
      const t = Math.min(1, u * 0.98 / pour);
      return start + (tilt - start) * t * t * (3 - 2 * t);
    };
    const power = radius * (calm ? 0.72 : 1) * Math.sqrt(fx.intensity);
    const jet = speed * (calm ? 0.48 : 1);
    fx.shape(tippingFlask, {
      name: 'flask', dur: 0.98, pos: pivot,
      size: keys([0, 0.77 * bottle], [0.11, bottle], [0.72, bottle], [0.86, 0.82 * bottle], [1, 0]),
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { turn: tip, level: keys([0, 0.11], [pour / 0.98, 0.08], [0.78, -0.36], [1, -0.44]),
        ripple: u => (calm ? 0.01 : 0.047) * Math.sin(12 * u), phase: u => phase + 7 * u },
    });
    fx.shape(glow, {
      name: 'lipLight', at: pour, pos: mouth, dur: 0.27,
      size: u => power * (0.32 + 0.45 * ease.outCubic(u)) * (1 - u * u),
      color: 'primary', color2: 'core', glow: 0.9, alpha: u => (calm ? 0.44 : 0.85) * (1 - u),
      p: { radius: 0.94, power: 2.4 },
    });
    fx.light({ name: 'lipLight', at: pour, pos: mouth, dur: 0.27, radius: power * 1.8,
      color: 'accent', intensity: u => (calm ? 0.36 : 1.15) * (1 - u) ** 2 });
    fx.shape(burst, {
      name: 'rays', at: pour, dur: 0.43, pos: mouth, rot: phase,
      size: u => power * 1.15 * ease.outCubic(Math.min(1, u * 5)) * (1 - u * u),
      color: 'accent', color2: 'core', glow: 0.55,
      p: { spikes: Math.round(rays), sharp: 1.28, inner: u => 0.32 * (1 - u), jitter: 0.28 },
    });
    fx.field({
      name: 'sparks', at: pour + 0.06, count: Math.round(count * fx.intensity), emit: 0.09,
      from3d: { shape: 'sphere', at: [mouth[0], mouth[1], 0], r: 0.18 },
      sprite: 'spark', life: [0.29, 0.5], speed: [jet * 0.53, jet], drag: 3.6, gravity: 1.5,
      size: [0.052, 0.096], sizeOver: keys([0, 0.12], [0.24, 1], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.86,
    });
    fx.field({
      name: 'drops', at: pour + 0.1, count: Math.round(count * 0.27 * fx.intensity), emit: 0.1,
      from3d: { shape: 'cone', at: [mouth[0], mouth[1], 0], h: 0.16, r: 0.14 },
      dir: Math.PI / 2 - tilt, tilt: 0.08, speed: [jet * 0.42, jet * 0.81], gravity: 3.2, drag: 2.9,
      sprite: 'mote', life: [0.28, 0.46], size: [0.046, 0.085], sizeOver: fall(0.21),
      color: ['accent', 'primary', 'secondary'], glow: 0.42,
    });
    fx.sound('whoosh', { at: 0.04, pitch: 1.42, volume: 0.23 });
    fx.sound('pop', { at: pour, volume: 0.6, pitch: 1.52 });
    fx.feel({ at: pour, shake: 0.065 });
  },
});
