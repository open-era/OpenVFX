import { defineEffect, fade } from '../../core/index.ts';
import { trackDrift } from '../../shapes/track-drift.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ice.track-snowbank',
  title: 'Snowbank growing around a track bend',
  category: 'ice',
  use: 'Place at the middle of a snowy turn to pile powder along its outer shoulder, hiding the track if the road is already drawn.',
  find: {
    en: ['snowbank growing around track bend', 'snow piling up along a curved road', 'snowdrift on the outside of a hairpin', 'snowy race track corner'],
    zh: ['赛道弯道积雪', '弯道外沿堆起雪堤', '雪堆沿弯路蔓延', '发卡弯积雪'],
  },
  events: ['spawn'], elemental: true,
  timing: 'once', duration: 2.8, extent: 3.35, extentMax: 4.35,
  kind: 'growth', objects: ['track'],
  params: {
    radius: { default: 2.35, min: 1.95, max: 3, about: 'Radius to the middle of the snow ridge.' },
    bend: { default: 1.73, min: 1.06, max: 2.12, about: 'Half angle of the turn in radians.' },
    width: { default: 0.53, min: 0.31, max: 0.72, about: 'Half width of settled snow before wind scalloping.' },
    roughness: { default: 0.23, min: 0.07, max: 0.4, about: 'Depth of the wind-carved notches in the lip.' },
    travel: { default: 1.48, min: 0.88, max: 1.82, about: 'Seconds for the snow front to round the corner.' },
    flakes: { default: 12, min: 5, max: 26, about: 'Number of powder grains thrown up at each stretch of the bend.' },
    lane: { default: 0.7, min: 0.38, max: 0.9, about: 'Width of the exposed racing lane beside the bank.' },
  },
  variants: {
    hairpin: { about: 'A tight switchback fills quickly with a thick cap of powder.', params: { radius: 2.05, bend: 2.1, travel: 0.94, width: 0.68, flakes: 22 } },
    flurry: { about: 'A shallow sweeper gathers only a narrow dusting.', params: { bend: 1.08, radius: 2.84, width: 0.32, roughness: 0.1, flakes: 6, travel: 1.8 } },
    blueHour: { about: 'Deep blue shadows mark a ragged ridge on an unmarked winter trail.', colors: ['#89cfff', '#284a96', '#c4eaff', '#f2fcff'], parts: { track: { off: true } }, params: { roughness: 0.39, width: 0.63, bend: 1.45 } },
  },
  build(fx) {
    const { radius, bend, width, roughness, travel, flakes, lane } = fx.p as Record<'radius' | 'bend' | 'width' | 'roughness' | 'travel' | 'flakes' | 'lane', number>;
    const phase = fx.rand.angle();
    const offset = -radius * (1 + Math.cos(bend)) * 0.5;
    const point = (s: number, r: number): [number, number] => {
      const a = (2 * s - 1) * bend;
      return [r * Math.sin(a), offset + r * Math.cos(a)];
    };
    const dur = 2.68;
    const clear = (u: number) => 1 - smooth((u - 0.76) / 0.215);
    const road = radius - 0.69 * width - lane * 0.5;
    const show = (u: number) => smooth(u * 9) * clear(u);
    fx.ribbon({ name: 'track', space: 'ground', dur, color: 'secondary', glow: 0,
      path: s => point(s, road), width: u => lane * show(u), taper: s => smooth(12 * Math.min(s, 1-s)), segments: 68 });
    fx.ribbon({ name: 'track', space: 'ground', dur, color: 'primary', glow: 0,
      path: (s, u) => point(s, road - 0.43 * lane * show(u)), width: u => 0.095 * lane * show(u), taper: s => smooth(12 * Math.min(s, 1-s)), segments: 68 });
    for (let i = 0; i < 8; i++) {
      fx.ribbon({ name: 'track', space: 'ground', dur, color: 'accent', glow: 0,
        path: (s, u) => point((i + 0.22 + 0.56 * s) / 8, road - 0.1 * lane * show(u)), width: u => lane * 0.23 * show(u), taper: () => 1, segments: 6 });
    }

    const box = radius + 1.6 * width + 0.1;
    const front = (u: number) => Math.min(1, u * dur / travel);
    fx.shape(trackDrift, {
      name: 'snow', space: 'ground', dur, size: box, glow: 0,
      color: 'core', color2: 'primary', color3: 'accent',
      p: { radius: u => (radius - 0.32 * width * (1 - smooth(front(u)))) / box, bend, offset: offset / box, phase, roughness,
        end: u => bend * (2 * front(u) * clear(u) - 1),
        breadth: u => width / box * smooth(u * 14) * (0.57 + 0.43 * smooth(front(u))) * clear(u) },
    });

    // Each local spray rises normal to the track and spreads over the verge.
    for (let i = 0; i < 12; i++) {
      const s = (i + 0.5) / 12;
      const [x, y] = point(s, radius + width * 0.12 * Math.sin(12 * (phase + (2 * s - 1) * bend)));
      fx.field({ name: 'powder', space: 'ground', at: travel * s, emit: travel / 11,
        from3d: { shape: 'sphere', at: [x, y, 0.21], r: width * 0.72 },
        count: flakes * fx.intensity, sprite: 'mote', life: [0.34, 0.58],
        speed: [1.2, 2.6], tilt: 0.48, dir: Math.PI / 2 - (2 * s - 1) * bend, spread: 3.3,
        drag: 1.9, gravity: 0.7, gravityZ: -3.6, size: [0.052, 0.128], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary'], alphaOver: fade(0.1, 0.38), glow: 0.24 });
    }
    fx.sound('hit', { at: 0.08, volume: 0.18, pitch: 0.62 });
  },
});
