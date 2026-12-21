import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { coffeeLight, milkFern, roast } from '../../shapes/light-coffee-glow-spread.ts';

type Params = 'radius' | 'foam' | 'leaves' | 'turn' | 'spread' | 'travel' | 'steam' | 'strength';

export default defineEffect({
  id: 'light.coffee-glow-spread',
  title: 'Warm glow spreading over coffee',
  category: 'light',
  use: 'Play at the centre of the drink surface when a fresh latte is served or a warming bonus takes effect.',
  find: {
    en: ['warm glow spreading over coffee', 'golden light across latte art', 'hot espresso crema', 'coffee surface glow'],
    zh: ['暖光在咖啡表面蔓延', '拿铁拉花泛光', '热咖啡金色光晕'],
  },
  events: ['pickup.health', 'pickup.powerup'],
  timing: 'once', duration: 2.4, extent: 1.65, extentMax: 2.1,
  kind: 'glow', objects: ['coffee', 'milk'],
  params: {
    radius: { default: 1.36, min: 0.85, max: 1.8, about: 'Half width of the surface artwork in units.' },
    foam: { default: 0.16, min: 0.06, max: 0.32, about: 'Width of the marbled crema around the edge.' },
    leaves: { default: 5, min: 3, max: 7, about: 'Number of paired leaves in the milk pour.' },
    turn: { default: -0.32, min: -1.3, max: 1.3, about: 'Angle of the latte art in radians.' },
    spread: { default: 0.24, min: 0.09, max: 0.42, about: 'Softness of the advancing light front.' },
    travel: { default: 0.59, min: 0.35, max: 0.8, about: 'Fraction of the play for light to reach the far rim.' },
    steam: { default: 12, min: 0, max: 26, about: 'Number of rising wisps, 0 for none.' },
    strength: { default: 0.93, min: 0.45, max: 1.25, about: 'Intensity of the warm reflection and its cast light.' },
  },
  variants: {
    espresso: { about: 'A quick amber wash across a small black coffee without milk.', params: { radius: 0.92, travel: 0.38, foam: 0.09, steam: 6 }, parts: { milk: { off: true } }, colors: ['#dc8534', '#72301e', '#ffb747'] },
    cappuccino: { about: 'A broad creamy pour with dense froth and a slow diffuse glow.', params: { radius: 1.62, leaves: 7, turn: 0.46, foam: 0.3, spread: 0.39, travel: 0.76, steam: 21 }, colors: ['#ebaa68', '#813d1c', '#fff1cd'] },
    iced: { about: 'Cool light sweeps over three wide leaves with no steam.', params: { turn: -1.12, leaves: 3, steam: 0, spread: 0.1 }, colors: ['#6bdde4', '#38273f', '#c0f4ff'] },
  },
  build(fx) {
    const { radius, foam, leaves, turn, spread, travel, steam, strength } = fx.p as Record<Params, number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6.28);
    const offset = fx.rand.range(0.19, 0.35);
    const angle = turn + fx.rand.range(-0.12, 0.12);
    const curl = fx.rand.range(-0.28, 0.28);
    const heat = keys([0, 0], [0.12, 0.65], [travel, 1], [0.81, 0.74], [0.94, 0]);
    const size = (u: number) => r * ease.outCubic(Math.min(1, u / 0.14, Math.max(0, (0.96-u) / 0.24)));
    const front = (u: number) => {
      const t = Math.min(1, Math.max(0, (u-0.06) / (travel-0.06)));
      return (fx.reduced ? 0.38 : 0.02) + (fx.reduced ? 0.78 : 1.14) * t * (2-t);
    };
    // The liquid plane is the anchor, so hiding both object parts leaves a light for an existing drink.
    const customBrew = fx.recoloured('coffee');
    fx.shape(roast, {
      name: 'coffee', space: 'ground', size, color: 'secondary',
      color2: customBrew ? 'secondary' : 'gold', color3: 'accent',
      p: { foam, phase, tint: customBrew ? 1 : 0 },
    });
    fx.shape(coffeeLight, {
      name: 'warmth', space: 'ground', size, color: 'primary',
      color2: fx.recoloured('warmth') ? 'accent' : 'gold', color3: 'core',
      glow: fx.look.solid > 0 ? 0 : 0.62,
      p: { front, spread, offset, phase, heat: u => heat(u)*strength },
    });
    fx.shape(milkFern, {
      name: 'milk', space: 'ground', size, rot: angle, color: 'accent',
      color2: fx.recoloured('milk') ? 'accent' : 'core', color3: 'gold',
      p: { leaves: Math.round(leaves), curl, phase, heat },
    });
    fx.light({ name: 'warmth', space: 'ground', pos: [-offset*r, 0.09*r], color: 'gold',
      radius: r*1.45, intensity: u => strength*heat(u)*fx.intensity });
    fx.sprites({
      name: 'steam', sprite: 'puff', at: 0.32, emit: 1, count: steam*fx.intensity,
      from: { shape: 'disc', at: [-0.25*r, 0.19*r], r: r*0.17 },
      flight: { from3d: { shape: 'sphere', at: [-0.25*r, r*0.13, -0.19*r], r: r*0.15 }, flowZ: 0.09 },
      life: [0.68, 0.92], dir: Math.PI/2, spread: 0.46, speed: [0.6*r, 0.87*r],
      gravity: -0.82*r, drag: 0.6, size: [0.085*r, 0.145*r], aspect: [1.3, 2.3],
      sizeOver: keys([0, 0.1], [0.52, 1], [1, 0]), alphaOver: fade(0.25, 0.55),
      alpha: 0.46, glow: 0.42, color: ['gold', 'core', 'accent'],
    });
    fx.sound('whoosh', { at: 0.14, volume: 0.12, pitch: 0.72 });
  },
});
