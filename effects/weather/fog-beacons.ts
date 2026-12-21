import { defineEffect, keys } from '../../core/index.ts';
import { beaconLens, beaconScatter, creepingBank } from '../../shapes/fog-beacons.ts';

export default defineEffect({
  id: 'weather.fog-beacons',
  title: 'Red beacons in creeping fog',
  category: 'weather',
  use: 'Place across a hazardous crossing or a runway to mark it with fixed warning lights blinking through drifting ground fog.',
  find: {
    en: ['red beacons in creeping fog', 'blinking lights through mist', 'foggy runway warning lights', 'low rolling fog with red lights'],
    zh: ['薄雾中的红色警示灯', '低空飘动的雾气', '雾中闪烁的信标', '跑道警示灯'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 3.5, extentMax: 4.7,
  kind: 'glow', objects: [],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of stationary warning lights.' },
    span: { default: 2.25, min: 1.55, max: 3, about: 'Half the distance between the end lights.' },
    radius: { default: 0.15, min: 0.1, max: 0.21, about: 'Radius of each beacon lens.' },
    bloom: { default: 0.93, min: 0.58, max: 1.32, about: 'Reach of the scattered light around each lens.' },
    beats: { default: 3, min: 1, max: 5, about: 'Blinks per four-second cycle at each light.' },
    drift: { default: 2.8, min: 1, max: 5, about: 'Distance the moving folds travel across the bank per cycle.' },
    height: { default: 1.22, min: 0.8, max: 1.72, about: 'Vertical reach of the rolling mist.' },
    density: { default: 0.71, min: 0.48, max: 0.94, about: 'Thickness of the fog between lights.' },
  },
  variants: {
    runway: { about: 'A wide row of seven quick flashes marks a clear landing strip.', params: { count: 7, span: 3, beats: 5, height: 0.8, density: 0.5, radius: 0.11 } },
    harbour: { about: 'Three large, slow signals burn through deep banks of sea mist.', params: { count: 3, beats: 1, radius: 0.21, bloom: 1.3, height: 1.68, density: 0.9, drift: 1.2 } },
    frost: { about: 'Cold blue lamps mark a narrow pass in fast silver fog.', colors: ['#39baff', '#435e96', '#c6eef5'], params: { span: 1.6, count: 4, drift: 4.9, height: 1.42, beats: 2 } },
  },
  build(fx) {
    const { count, span, radius, bloom, beats, drift, height, density } = fx.p as Record<
      'count' | 'span' | 'radius' | 'bloom' | 'beats' | 'drift' | 'height' | 'density', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const calm = fx.reduced;
    const phase = fx.rand.next() * 7;
    const offset = fx.rand.next();
    const flow = (u: number) => calm ? 0.35 : u;
    const settle = keys([0, 1], [0.45, 0.68], [0.88, 0]);
    const close = { size: keys([0, 1], [0.18, 0.69], [0.49, 0]) };
    const fogClose = { size: settle };
    const width = span + 1.18;
    fx.shape(creepingBank, {
      name: 'mist', size: [width * k, height * k], pos: [0, -0.07 * k], close: fogClose,
      color: 'core', color2: 'primary', color3: 'secondary', material: 'steam',
      p: { phase, travel: drift * 0.7, grain: 1.07, density, drift: flow },
    });

    // Keep the lens and its spill anchored together. Alternate depths so fog
    // can pass in front of one light while leaving its neighbour in the clear.
    for (let i = 0; i < n; i++) {
      const t = 2 * i / (n - 1) - 1;
      const depth = (i % 2 ? 0.73 : 1) * (0.94 + fx.rand.next() * 0.12);
      const x = k * (t * span + (1 - t * t) * (fx.rand.next() - 0.5) * 0.17);
      const y = k * (0.23 + (1 - depth) * 1.1 + (fx.rand.next() - 0.5) * 0.19 - 0.19 * t);
      const delay = offset + i * 0.39 + fx.rand.next() * 0.06;
      const pulse = (u: number) => calm ? 0.62 : Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * (Math.round(beats) * u - delay)), 3);
      const pos = [x, y] as const;
      fx.shape(beaconScatter, {
        name: 'halos', pos, close, size: bloom * k * depth,
        color: 'bad', color2: 'core', glow: 0.45, p: { power: pulse, streak: 0.98 },
      });
      fx.shape(beaconLens, {
        name: 'beacons', pos, close, size: u => radius * k * depth * (1.26 + 0.97 * pulse(u)),
        color: 'bad', color2: 'core', p: { power: pulse },
      });
    }
    fx.shape(creepingBank, {
      name: 'wisps', pos: [0, -0.46 * k], size: [width * k, height * 0.57 * k], close: fogClose,
      color: 'core', color2: 'accent', color3: 'primary', material: 'steam',
      p: { phase: phase + 9.4, grain: 0.87, travel: drift, density: density * 0.88, drift: flow },
    });
    fx.sound('rain', { loop: true, volume: 0.09 * density });
  },
});
