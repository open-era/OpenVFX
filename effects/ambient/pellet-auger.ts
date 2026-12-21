import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { charge, flight, rail, spindle } from '../../shapes/pellet-auger.ts';

export default defineEffect({
  id: 'ambient.pellet-auger', title: 'Pellet auger', category: 'ambient',
  use: 'Centre on a running screw feeder to carry granules to a discharge chute on the right.',
  find: {
    en: ['spinning screw pushing pellets', 'auger conveyor', 'rotating screw feeder', 'extruder pellets', 'granules sliding along a screw'],
    zh: ['螺旋输送机', '旋转螺杆推动颗粒', '螺杆送料', '挤出机颗粒'],
  },
  events: ['slide'], timing: 'loop', duration: 3, attack: 0, release: 0.48,
  extent: 2.65, extentMax: 3.15, kind: 'grains', objects: ['shaft', 'flights', 'trough'],
  params: {
    length: { default: 3.6, min: 2.8, max: 4.3, about: 'Length of threaded stock between the drive and the outlet.' },
    radius: { default: 0.71, min: 0.52, max: 0.88, about: 'Distance from the shaft centre to the cutting edge.' },
    turns: { default: 4, min: 2.6, max: 5.6, about: 'Number of helical turns along the shaft.' },
    speed: { default: 3, min: 1, max: 5, about: 'Whole screw revolutions in each three-second cycle.' },
    hub: { default: 0.31, min: 0.21, max: 0.46, about: 'Shaft radius as a fraction of the flight radius.' },
    load: { default: 5, min: 2, max: 8, about: 'Pellets carried in each pocket between the flights.' },
    grain: { default: 0.099, min: 0.067, max: 0.133, about: 'Radius of a pellet before size variation.' },
  },
  variants: {
    coarse: { about: 'A slow open pitch meters a few large feed pellets.', params: { turns: 2.7, grain: 0.133, load: 3, speed: 2, radius: 0.83 } },
    extruder: { about: 'A long fine screw drives small resin granules at high speed.', params: { turns: 5.5, grain: 0.071, load: 7, length: 4.2, radius: 0.54, speed: 5 } },
    hopper: { about: 'A short broad hopper carries a full bed of grain.', params: { length: 2.85, radius: 0.88, load: 8, hub: 0.24, turns: 3.2 }, parts: { pellets: { hue: 85 } } },
  },
  build(fx) {
    const { length, radius, turns, speed, hub, load, grain } = fx.p as Record<'length' | 'radius' | 'turns' | 'speed' | 'hub' | 'load' | 'grain', number>;
    const start = fx.rand.next();
    const rpm = fx.reduced ? 1 : Math.round(speed);
    const phase = (u: number) => start + rpm * u;
    const pitch = length / turns;
    const left = -length / 2;
    const close = { size: (u: number) => 1 - ease.smooth(clamp01(u * 1.5)) };
    const blade = { phase, turns, hub, gauge: 0.36 };
    const box = [length / 1.92, radius / 0.88] as const;
    fx.shape(flight, { name: 'flights', size: box, color: 'secondary', color2: 'secondary', color3: 'primary', p: { ...blade, side: -1 }, close });
    fx.shape(spindle, { name: 'shaft', size: [length * 0.59, radius], pos: [-length * 0.05, 0],
      color: 'primary', color2: 'secondary', color3: 'core', p: { phase, hub }, close });

    // Captive pellets ride the pushing face. Each row has a different contact angle
    // around the shaft, so a half-turn moves a pocket by exactly half a pitch.
    const count = Math.min(8, Math.max(2, Math.round(load * Math.sqrt(fx.intensity))));
    fx.shape(charge, { name: 'pellets', size: box, color: 'accent', color2: 'secondary', color3: 'core',
      p: { phase, turns, count, grain: grain / radius, pitch: pitch / radius, seed: fx.rand.next() }, close });
    fx.shape(flight, { name: 'flights', size: box, color: 'primary', color2: 'secondary', color3: 'core', p: { ...blade, side: 1 }, close });
    fx.shape(rail, { name: 'trough', size: [box[0], radius / 0.76], color: 'accent', color2: 'secondary', color3: 'core', close });
    fx.field({ name: 'spill', sprite: 'disc', from3d: { shape: 'box', at: [-left, -radius * 0.7, 0.12], w: grain, h: grain * 2, d: radius * 0.65 },
      dir: 0, spread: 0.45, speed: [0.51, 1.12], gravity: 8, life: 0.5, rate: load * (1 + rpm * 0.65) * fx.intensity,
      size: [grain * 0.71, grain], sizeOver: u => 1 - ease.smooth(clamp01((u - 0.53) / 0.47)),
      glow: 0, color: ['accent', 'accent', 'core'], close });
    fx.sound('hit', { volume: 0.26, pitch: 0.72 });
  },
});
