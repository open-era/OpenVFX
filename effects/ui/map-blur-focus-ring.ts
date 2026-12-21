import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { focusPull } from '../../shapes/lens.ts';
import { approachDots, compassScale, mapRim, waypointPin } from '../../shapes/ui-map-blur-focus-ring.ts';

export default defineEffect({
  id: 'ui.map-blur-focus-ring',
  title: 'Map blur focus ring',
  category: 'ui',
  use: 'Play at a selected waypoint to trace the approach and blur the map outside a sharp compass ring.',
  find: {
    en: ['map blur focus ring', 'minimap waypoint highlight', 'focus on map pin', 'blur around selected destination', 'navigation route marker'],
    zh: ['地图模糊聚焦环', '地图选点', '小地图定位标记', '目的地高亮', '导航路线聚焦'],
  },
  events: ['ui.select'],
  timing: 'once', duration: 1.25, extent: 1.95, extentMax: 2.85,
  kind: 'rings', objects: ['pin'], needs: ['scene-image'],
  params: {
    radius: { default: 1.22, min: 0.85, max: 1.8, about: 'Radius of the clear map window in units.' },
    blur: { default: 0.019, min: 0.006, max: 0.036, about: 'Blur outside the ring and spread of its fallback halo.' },
    thickness: { default: 0.062, min: 0.035, max: 0.1, about: 'Width of the focus line in window radii.' },
    marker: { default: 0.84, min: 0.54, max: 0.96, about: 'Size of the pin relative to the clear window.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of dots leading to the destination.' },
    lockTime: { default: 0.36, min: 0.2, max: 0.62, about: 'Seconds before the route arrives and the pin locks in.' },
    arc: { default: 0.32, min: 0.15, max: 0.47, about: 'Length of the four compass arcs from each bearing.' },
  },
  variants: {
    quickPing: { about: 'A compact, fast map ping for a nearby stop.', speed: 1.45, params: { radius: 0.88, count: 3, lockTime: 0.23, thickness: 0.09 } },
    expedition: { about: 'A wide, slow compass with a long approach for a distant objective.', speed: 0.85, params: { radius: 1.67, arc: 0.45, count: 8, lockTime: 0.59, blur: 0.03 } },
    survey: { about: 'Leave the centre clear for the map’s own landmark and mark it with short bearings.', parts: { pin: { off: true } }, params: { arc: 0.17, thickness: 0.045, blur: 0.01 }, hue: 85 },
  },
  build(fx) {
    const { radius, blur, thickness, marker, count, lockTime, arc } = fx.p as Record<
      'radius' | 'blur' | 'thickness' | 'marker' | 'count' | 'lockTime' | 'arc', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const bearing = fx.rand.range(-0.36, 0.36);
    const direction = fx.rand.range(-0.48, 0.48);
    const bend = fx.rand.range(0.08, 0.16);
    const lock = lockTime / fx.duration;
    const arrive = (u: number) => clamp01(u / lock);
    const close = (u: number) => 1 - ease.inOut(clamp01((u - 0.72) / 0.24));
    const windowSize = (u: number) => R * close(u) * (fx.reduced ? 1 : 0.45 + 0.55 * ease.outCubic(arrive(u)));
    const rim = (u: number) => windowSize(u) * 1.3;
    const focus = (u: number) => windowSize(u) * (1 + 0.035 * Math.sin(Math.PI * arrive(u)));

    fx.post(focusPull, {
      name: 'defocus', anchored: true, dur: fx.duration, color: 'secondary',
      p: { radius: focus, feather: 0.34 * R, strength: u => blur * close(u) },
      fallback: { shape: ring, spec: {
        name: 'defocus', size: rim, color: 'secondary', color2: 'primary', glow: 0.35,
        p: { radius: 0.77, width: u => (0.04 + 2.45 * blur) * (0.6 + 1.6 * u * (1 - u)), bloom: 0.8 },
      } },
    });
    fx.shape(mapRim, {
      name: 'focusRing', size: rim, color: 'primary', color2: 'secondary', glow: 0.18,
      p: { width: u => thickness * (1.15 - 0.38 * arrive(u)) },
    });
    fx.shape(compassScale, {
      name: 'compass', size: u => windowSize(u) * 1.55, color: 'secondary', color2: 'accent', color3: 'core',
      rot: u => bearing + (fx.reduced ? 0 : 0.52 * (1 - ease.outCubic(arrive(u)))),
      p: { span: arc },
    });
    fx.shape(approachDots, {
      name: 'route', size: windowSize, color: 'accent', color2: 'core', rot: direction,
      p: { count: Math.round(count), bend, progress: u => fx.reduced ? 1 : arrive(u) },
    });
    const pinSize = (u: number) => {
      const t = clamp01((u - lock * 0.44) / (lock * 0.72));
      const settle = 0.7 * ease.outCubic(t) + 0.3 * ease.outBack(t);
      return windowSize(u) * marker * (fx.reduced ? 1 : settle);
    };
    fx.shape(waypointPin, {
      name: 'pin', color: 'accent', color2: 'primary', color3: 'core', size: pinSize,
    });
    fx.sound('sweep', { volume: 0.19, pitch: 1.24 });
    fx.sound('pop', { at: lockTime, volume: 0.42, pitch: 1.32 });
    fx.signal('focused', lockTime);
  },
});
