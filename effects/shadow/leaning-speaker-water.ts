import { defineEffect, ease } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { speakerWater } from '../../shapes/leaning-speaker-water.ts';

const CAB_H = 1.7;
const CAB_INSET = CAB_H * (2 - Math.sqrt(3));

export default defineEffect({
  id: 'shadow.leaning-speaker-water',
  title: 'Leaning speaker shadow on water',
  category: 'shadow',
  use: 'Place at the waterline under a tilted loudspeaker to cast its wavering silhouette across a pool.',
  find: {
    en: ['leaning speaker shadow water', 'tilted loudspeaker silhouette on waves', 'poolside speaker shadow', 'rippling speaker cabinet reflection'],
    zh: ['倾斜音箱的水面投影', '音响水中倒影', '泳池边的喇叭影子', '波浪中的音箱剪影'],
  },
  events: ['level.start'],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 3, extentMax: 4.4, center: [0, CAB_H],
  kind: 'shadow', objects: ['cabinet', 'water'],
  params: {
    radius: { default: 3, min: 1.8, max: 4.4, about: 'Half the width of the water patch in world units.' },
    lean: { default: 0.36, min: -0.42, max: 0.52, about: 'Tilt of the speaker from upright in radians.' },
    breadth: { default: 0.235, min: 0.19, max: 0.27, about: 'Half the cabinet width in water radii.' },
    reach: { default: 0.85, min: 0.54, max: 0.96, about: 'Projected length of the shadow relative to the cabinet.' },
    cast: { default: 0.48, min: -0.46, max: 0.65, about: 'Sideways displacement of the shadow tip from the light angle.' },
    rows: { default: 9, min: 5, max: 14, about: 'Number of wave crests per water radius.' },
    swell: { default: 0.047, min: 0.012, max: 0.083, about: 'How far the waves shear the silhouette from side to side.' },
    current: { default: 3, min: 1, max: 5, about: 'Whole wave cycles passing the speaker per loop.' },
  },
  variants: {
    glassy: { about: 'A short, almost undisturbed shadow on a quiet turquoise inlet.',
      params: { rows: 5, current: 1, swell: 0.013, reach: 0.58, lean: 0.16 }, colors: ['#41c8bb', '#205778', '#abf4dc'] },
    crosswind: { about: 'A wide speaker tilted left over fast broken waves.',
      params: { lean: -0.4, breadth: 0.265, cast: -0.38, rows: 12, swell: 0.078, current: 5 }, speed: 1.2 },
    sunset: { about: 'Low evening light stretches a slim silhouette across amber water.',
      params: { reach: 0.95, breadth: 0.195, lean: 0.48, cast: 0.62, rows: 7 }, colors: ['#f38258', '#65385f', '#ffd282'] },
  },
  build(fx) {
    const { radius, lean, breadth, reach, cast, rows, swell, current } = fx.p as Record<
      'radius' | 'lean' | 'breadth' | 'reach' | 'cast' | 'rows' | 'swell' | 'current', number>;
    const motion = fx.reduced ? 0.14 : 1;
    const phase = fx.rand.range(0, Math.PI * 2);
    const cycles = fx.reduced ? 1 : Math.round(current);
    const size = radius * Math.sqrt(fx.intensity);
    const closeSize = (u: number) => 1 - ease.smooth(Math.min(1, u / 0.86));
    const field = {
      lean, breadth, reach, cast, rows, swell: swell * motion, phase,
      tide: (u: number) => Math.PI * 2 * cycles * u,
      drift: (u: number) => Math.PI * 2 * u,
    };
    const plane = { dur: fx.duration, size, glow: 0, close: { size: closeSize } };
    // Receding water plane tilted back around the waterline (y = 0) so the pool sweeps forward toward the viewer.
    fx.shape(speakerWater, { ...plane, name: 'water', facing: [0, 1.35, 1], pos: [0, CAB_H, -CAB_INSET],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { ...field, layer: 0 } });
    fx.shape(speakerWater, { ...plane, name: 'shadow', facing: [0, 1.35, 1], pos: [0, CAB_H + 0.018, -CAB_INSET],
      color: 'secondary', color2: 'primary', color3: 'accent', p: { ...field, layer: 1 } });
    fx.shape(speakerWater, { ...plane, name: 'crests', facing: [0, 1.35, 1], pos: [0, CAB_H + 0.036, -CAB_INSET],
      color: 'accent', color2: 'core', color3: 'primary', p: { ...field, layer: 2 } });
    // Solid beveled 3D cabinet box sandwiched between rear and front upright speaker faces.
    const cabOutline: readonly Vec2[] = [
      [-breadth * 0.88, 0.04],
      [breadth * 0.88, 0.04],
      [breadth * 0.88, 0.72],
      [-breadth * 0.88, 0.72],
    ];
    fx.shape(speakerWater, { ...plane, name: 'cabinet', facing: 'upright', pos: [0, CAB_H, -0.16 - CAB_INSET],
      color: 'secondary', color2: 'accent', color3: 'primary', p: { ...field, layer: 3 } });
    fx.mesh({
      name: 'cabinet', fallback: 'none', dur: fx.duration,
      geometry: { kind: 'extrude', outline: cabOutline, depth: 0.3 / size, bevel: 0.006 },
      pos: [-0.12 * size, CAB_INSET, CAB_H + 0.025 * size],
      rot: 0, tilt: -lean, variation: 0, size,
      close: { size: (u: number) => (closeSize(u) > 0.92 ? closeSize(u) : 0) },
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.45, emissive: fx.look.solid > 0 ? 0.02 : 0.06,
    });
    fx.shape(speakerWater, { ...plane, name: 'cabinet', facing: 'upright', pos: [0, CAB_H, 0.16 - CAB_INSET],
      color: 'secondary', color2: 'accent', color3: 'primary', p: { ...field, layer: 3 } });
    fx.sound('water', { loop: true, volume: 0.14 });
  },
});
