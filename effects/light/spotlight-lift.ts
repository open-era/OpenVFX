import { defineEffect, ease, keys } from '../../core/index.ts';
import { liftBeam, liftRow } from '../../shapes/spotlight-lift.ts';

const duration = 1.8;
const smooth = (v: number) => ease.smooth(Math.max(0, Math.min(1, v)));

export default defineEffect({
  id: 'light.spotlight-lift', title: 'Spotlights tilting up together', category: 'light',
  use: 'Place at the center of a stage apron to swing a bank of floor spotlights skyward in unison for a reveal.',
  find: {
    en: ['spotlights tilting up together', 'synchronized stage lights rising', 'concert beams pivot skyward', 'moving heads tilt up in unison', 'searchlight fan lifting'],
    zh: ['聚光灯同时向上抬起', '舞台灯光同步上扬', '演唱会摇头灯齐射天空', '成排光束一起升起'],
  },
  events: ['level.start', 'victory'], timing: 'once', duration, kind: 'lightcast', objects: ['mounts'],
  center: [0, 2.15], extent: 4.6, extentMax: 7.15,
  params: {
    pairs: { default: 2, min: 1, max: 3, about: 'Number of mirrored pairs of lamps.' },
    span: { default: 3.1, min: 2.4, max: 4.2, about: 'Distance between the two outer pivots.' },
    reach: { default: 4.8, min: 3.6, max: 5.8, about: 'Length of each shaft in space.' },
    width: { default: 0.47, min: 0.27, max: 0.65, about: 'Radius of the open end of a light cone.' },
    elevation: { default: 18, min: 10, max: 39, about: 'Starting elevation above the stage in degrees.' },
    tiltTime: { default: 0.96, min: 0.58, max: 1.17, about: 'Seconds the motors take to raise all the lamps.' },
    fan: { default: 0.58, min: 0.38, max: 0.8, about: 'Outward sine of the outer lamps’ horizontal bearing.' },
    lens: { default: 0.14, min: 0.1, max: 0.19, about: 'Radius of the luminous lens at each pivot.' },
  },
  variants: {
    gala: { about: 'Two broad gold shafts rise slowly for a formal entrance.', colors: ['#ffc152', '#c46a37', '#fff0b7'], params: { pairs: 1, width: 0.65, tiltTime: 1.17, span: 2.5 } },
    encore: { about: 'Six narrow electric beams snap upright on a concert downbeat.', colors: ['#37e9ff', '#7653db', '#ff7cdd'], params: { pairs: 3, width: 0.3, tiltTime: 0.58, span: 4, reach: 5.6 } },
    footlights: { about: 'Short wide cones open low over a small stage before the lift.', params: { reach: 3.6, elevation: 10, fan: 0.8, lens: 0.19, width: 0.59 }, parts: { dust: { off: true } } },
  },
  build(fx) {
    const { pairs, span, reach, width, elevation, tiltTime, fan, lens } = fx.p as Record<
      'pairs' | 'span' | 'reach' | 'width' | 'elevation' | 'tiltTime' | 'fan' | 'lens', number>;
    const k = Math.sqrt(fx.intensity);
    const n = 2 * Math.round(pairs);
    const soft = fx.look.edge > 0.2;
    const riseAt = 0.17;
    const lock = riseAt + tiltTime;
    const angle = (u: number) => {
      const travel = smooth((u * duration - riseAt) / tiltTime);
      const start = fx.reduced ? 70 : elevation;
      return (start + (85 - start) * travel) * Math.PI / 180;
    };
    const power = (u: number) => smooth(u / 0.105) * smooth((0.94 - u) / 0.16);
    const base = (u: number) => smooth(u / 0.07) * smooth((0.955 - u) / 0.13);
    const open = keys([0, 0], [0.1, 1], [0.78, 1], [0.86, 0.37], [0.91, 0]);
    const r = lens * k;
    const y = r * 1.85;
    const row = { count: n, pitch: span * k / (n - 1), bearing: fan, angle };
    const bar = 0.5 * span * k + 4.5 * r;
    fx.shape(liftRow, {
      name: 'spill', space: 'ground', size: [bar, u => 2.3 * r * base(u)], color: 'accent', color2: 'primary', color3: 'secondary',
      glow: 0.6, alpha: soft ? base : 1, p: { ...row, pass: 0, radius: u => r * base(u) },
    });
    fx.shape(liftRow, {
      name: 'mounts', pos: [0, y * 0.78], size: [bar, u => 2 * r * base(u)], color: 'accent', color2: 'primary', color3: 'secondary',
      p: { ...row, pass: 1, radius: u => r * base(u) },
    });
    for (let i = 0; i < n; i++) {
      const lane = 2 * i / (n - 1) - 1;
      const x = lane * span * 0.5 * k;
      const bearing = fan * lane;
      const length = reach * k * fx.rand.range(0.96, 1.02);
      const phase = fx.rand.angle();
      const outer = Math.abs(lane) > 0.75;
      const tint = outer ? 'primary' : 'accent';
      // Project the same unit axis used by the dust cone into the shape API's xy plane.
      const dx = (u: number) => bearing * Math.cos(angle(u));
      const dy = (u: number) => Math.sin(angle(u));
      const rot = (u: number) => Math.atan2(dy(u), dx(u));
      const half = (u: number) => 0.5 * length * open(u);
      // Keep a dark seam between adjacent shafts even on a tightly packed lighting bar.
      const radius = (u: number) => {
        const pitch = (span * k + 2 * length * fan * Math.cos(angle(u))) / (n - 1);
        return Math.min(width * k, 0.48 * pitch) * power(u);
      };
      fx.shape(liftBeam, {
        name: 'shafts', pos: u => [x + dx(u) * half(u), y + dy(u) * half(u)], rot,
        size: [u => 1.14 * Math.hypot(dx(u), dy(u)) * half(u), radius],
        color: tint, color2: 'secondary', color3: 'core', glow: soft ? 0.68 : 0,
        p: { aperture: 0.58 * lens / width, phase, focus: u => smooth((u * duration - lock + 0.24) / 0.24) },
      });
      // Dust becomes visible in the upper beams as the motors lock into their final elevation.
      const end = lock / duration;
      const depth = Math.sqrt(1 - bearing * bearing) * Math.cos(angle(end));
      fx.field({
        name: 'dust', sprite: 'mote', at: lock - 0.08, count: Math.round(11 * fx.intensity),
        from3d: { shape: 'cone', at: [x, y, 0], h: 0.78 * length, r: width * k * 0.72 },
        dir: rot(end), tilt: Math.asin(depth), speed: [0.01, 0.09], gravity: 0.12,
        emit: 0.09, life: [0.19, Math.min(0.45, duration - lock - 0.12)],
        size: [0.025 * k, 0.053 * k], sizeOver: u => Math.sin(Math.PI * u),
        color: ['accent', 'core', tint], glow: 0.8,
      });
      fx.light({ name: 'spill', pos: [x, y], color: tint, radius: 6 * r, intensity: u => power(u) * 0.48 });
    }
    fx.shape(liftRow, {
      name: 'lenses', pos: [0, y], size: [bar, u => 3.5 * r * power(u)], color: 'accent', color2: 'primary', color3: 'core',
      glow: 0.9, p: { ...row, pass: 2, radius: u => r * power(u) },
    });
    fx.signal('upright', lock);
    fx.sound('hit', { at: lock, pitch: 1.65, volume: 0.16 });
  },
});
