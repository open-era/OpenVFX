import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { frescoRelief, frescoWall } from '../../shapes/mural-relief.ts';

type Controls = 'radius' | 'depth' | 'shadow' | 'rise' | 'stagger' | 'courses' | 'rays' | 'sun' | 'snow' | 'crest';

export default defineEffect({
  id: 'earth.mural-relief',
  title: 'Mural popping into relief',
  category: 'earth',
  use: 'Place at the centre of a wall puzzle when the painted sun, mountains and waves spring out of the stone.',
  find: {
    en: ['mural popping into relief', 'painted wall comes to life', 'fresco rising into bas-relief', 'embossed mountain landscape', 'wall art casting shadows'],
    zh: ['壁画变浮雕', '墙绘立体浮起', '山水壁画凸出墙面', '浮雕投影'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2, extent: 2.35, extentMax: 3.1,
  kind: 'deform', objects: ['wall'],
  params: {
    radius: { default: 2.3, min: 1.45, max: 3, about: 'Half span of the mural in world units including the unfinished ends.' },
    depth: { default: 0.14, min: 0.065, max: 0.18, about: 'Projection of the raised foreground as a share of the half span.' },
    shadow: { default: 0.85, min: 0.38, max: 1.12, about: 'Length of each cast shadow relative to the stone relief.' },
    rise: { default: 0.36, min: 0.21, max: 0.58, about: 'Seconds for each painted shape to spring out and settle.' },
    stagger: { default: 0.21, min: 0.08, max: 0.31, about: 'Seconds between the sun, the peaks and the surf lifting off the wall.' },
    courses: { default: 6, min: 4, max: 9, about: 'Number of masonry courses across the wall height.' },
    rays: { default: 12, min: 6, max: 17, about: 'Number of tapered points in the sunburst.' },
    sun: { default: 0.31, min: 0.22, max: 0.37, about: 'Outer radius of the sun in mural half spans.' },
    snow: { default: 0.145, min: 0.065, max: 0.255, about: 'How far the contrasting snow caps run down the peaks.' },
    crest: { default: 0.046, min: 0.014, max: 0.08, about: 'Height of the repeating painted wave crests.' },
  },
  variants: {
    sandstone: { about: 'A slow ochre temple carving with a broad sun and shallow cuts.', colors: ['#e49147', '#773934', '#ffd368', '#fff1cd'], params: { depth: 0.08, rise: 0.56, sun: 0.365, rays: 8, courses: 4 } },
    glacier: { about: 'Tall snow caps and steep blue waves leap forward in quick succession.', colors: ['#54cada', '#233676', '#f59265', '#e5fcff'], params: { snow: 0.255, crest: 0.078, depth: 0.175, stagger: 0.1, sun: 0.24 } },
    inlay: { about: 'A small, closely carved scene for a door with its own stone surface.', scale: 0.76, parts: { wall: { off: true } }, params: { rays: 16, rise: 0.24, stagger: 0.29, shadow: 0.5 } },
  },
  build(fx) {
    const { radius, depth, shadow, rise, stagger, courses, rays, sun, snow, crest } = fx.p as Record<Controls, number>;
    const calm = fx.reduced === true;
    const span = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const size = (u: number) => span * ease.smooth(clamp01((0.98 - u) / 0.21));
    fx.shape(frescoWall, {
      name: 'wall', size, color: 'secondary', color2: 'core', color3: 'accent',
      p: { courses: Math.round(courses), grain: fx.rand.next() },
    });

    // All three planes start with paint flush against the same wall. Each occludes the
    // previous one, with a cast silhouette on the far side and a continuous cut edge.
    const planes = ['sun', 'peaks', 'surf'] as const;
    for (let piece = 0; piece < planes.length; piece++) {
      const name = planes[piece]!;
      const at = 0.23 + piece * stagger;
      const progress = (u: number) => clamp01((u * fx.duration - at) / rise);
      const height = (u: number) => depth * (0.7 + 0.15 * piece) *
        (calm ? 0.55 * ease.smooth(progress(u)) : ease.outBack(progress(u)));
      const p = { piece, height, reach: shadow, rays: Math.round(rays), sun, snow, crest, phase };
      fx.shape(frescoRelief, {
        name: 'shadows', size, color: 'secondary', p: { ...p, cast: 1 },
      });
      fx.shape(frescoRelief, {
        name, size, color: piece === 1 ? 'primary' : 'accent', color2: piece === 0 ? 'primary' : 'secondary',
        color3: 'core',
        p: { ...p, gleam: u => calm ? 0 : Math.sin(Math.PI * progress(u)) },
      });
      fx.sound('hit', { at: at + rise * 0.55, volume: 0.37 + piece * 0.09, pitch: 1.32 - piece * 0.27 });
    }
  },
});
