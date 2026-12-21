import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.gold-street-trace',
  title: 'Gold street trace',
  category: 'light',
  use: 'Centre on a district as it unlocks to trace its avenues and side streets in fine gold lines from a roundabout.',
  find: {
    en: ['thin gold lines tracing streets', 'golden street network', 'city map reveal', 'roads lighting up block by block', 'glowing avenues on the ground'],
    zh: ['金色细线勾勒街道', '城市路网点亮', '街区地图显现', '金光沿道路蔓延'],
  },
  events: ['ui.select'],
  timing: 'once', duration: 2.4, extent: 3.05, extentMax: 4.2,
  kind: 'trace', objects: [],
  params: {
    radius: { default: 2.55, min: 1.65, max: 3.4, about: 'Reach of the avenues from the centre of the district.' },
    width: { default: 0.058, min: 0.039, max: 0.083, about: 'Width of the main strokes in ground units.' },
    streets: { default: 5, min: 3, max: 7, about: 'Number of cross streets on each side of the square.' },
    bend: { default: 0.48, min: 0.1, max: 0.95, about: 'How far the two neighbourhoods veer apart beyond the square.' },
    draw: { default: 0.54, min: 0.32, max: 0.64, about: 'Share of the play spent extending the network.' },
    plaza: { default: 0.33, min: 0.21, max: 0.43, about: 'Radius of the central roundabout before scaling the map.' },
    tip: { default: 0.102, min: 0.068, max: 0.155, about: 'Size of each travelling point of light.' },
  },
  variants: {
    oldTown: { about: 'Close-set lanes bend around a large square in the old town.', params: { radius: 2.15, bend: 0.93, streets: 7, plaza: 0.42, draw: 0.63 } },
    blueprint: { about: 'Straight blue streets and white pen tips sketch out a planned district.', colors: ['#4baaff', '#4591ce', '#9afafa', '#ffffff'], params: { bend: 0.1, streets: 6, width: 0.044, radius: 3.15 } },
    express: { about: 'Broad copper highways race out to the edge of a sparse suburb.', colors: ['#ff8134', '#db481e', '#ffb951'], params: { draw: 0.33, streets: 3, width: 0.08, tip: 0.15, plaza: 0.24 } },
  },
  build(fx) {
    const { radius, width, streets, bend, draw, plaza, tip } = fx.p as Record<'radius' | 'width' | 'streets' | 'bend' | 'draw' | 'plaza' | 'tip', number>;
    const scale = radius / 2.55;
    const angle = fx.rand.range(-0.29, -0.13);
    const c = Math.cos(angle) * scale, s = Math.sin(angle) * scale;
    const weight = Math.sqrt(fx.intensity);
    const pen = width * weight * (fx.look.theme.pixel ? 1.72 : 1.48);
    const calm = fx.reduced;
    const fade = (u: number) => ease.smooth(clamp01(u / (calm ? 0.25 : 0.06))) * ease.smooth(clamp01((0.97 - u) / 0.24));
    // Transform all junctions together, so even the short cul-de-sacs meet the bent streets.
    const ground = (x: number, y: number): Vec2 => {
      const east = x + bend * (Math.max(0, y - 0.48) * 0.42 - Math.max(0, -y - 1.05) * 0.35);
      const north = y + bend * (Math.max(0, x - 0.72) * 0.46 + Math.max(0, -x - 1.2) * 0.28);
      return [c * east - s * north, s * east + c * north];
    };
    const gold = fx.recoloured('avenues') ? 'primary' : 'gold';
    const cross = fx.recoloured('crossroads') ? 'accent' : 'gold';
    const side = fx.recoloured('lanes') ? 'secondary' : 'gold';
    const tips: Array<{ pos: (u: number) => Vec2; size: (u: number) => number }> = [];
    const road = (x: number, y: number, dx: number, dy: number, start: number, span: number,
      name: 'avenues' | 'crossroads' | 'lanes', breadth: number) => {
      const path = (t: number) => ground(x + dx * t, y + dy * t);
      const head = (u: number) => calm ? 1 : clamp01((u / draw - start) / span);
      // Rewind the same street clock so a branch never outlives its parent junction.
      const end = (u: number) => calm ? 1 : clamp01(((0.96 - u) / 0.31 - start) / span);
      const progress = (u: number) => Math.min(head(u), end(u));
      fx.ribbon({ name, space: 'ground', path, head: progress, segments: 7, taper: () => 1,
        color: name === 'avenues' ? gold : name === 'crossroads' ? cross : side,
        width: u => pen * breadth * fade(u), glow: 0.42 });
      if (name === 'avenues') {
        fx.ribbon({ name: 'filaments', space: 'ground', path, head: progress, segments: 7, taper: () => 1,
          width: u => pen * 0.42 * fade(u), color: 'core', glow: 0.65 });
      }
      if (!calm && start < 0.1) {
        tips.push({ pos: u => path(head(u)),
          size: u => 1.6 * tip * weight * breadth * Math.min(1, head(u) * 9, (1 - head(u)) * 7) });
      }
    };
    const n = Math.round(streets);
    for (const sign of [-1, 1]) {
      road(sign * plaza, 0, sign * (2.55 - plaza), 0, 0.04, 0.52, 'avenues', 1.6);
      road(0, sign * plaza, 0, sign * (2.3 - plaza), 0.04, 0.52, 'avenues', 1.4);
      // Interleave short and long blocks on each bank of the boulevard.
      for (let i = 0; i < n; i++) {
        const alongX = i % 2 === 0;
        const t = (Math.floor(i / 2) + fx.rand.range(0.48, 0.84)) / (alongX ? Math.ceil(n / 2) : Math.floor(n / 2));
        const offset = sign * (plaza + t * ((alongX ? 2.55 : 2.3) - plaza));
        for (const bank of [-1, 1]) {
          const reach = bank * fx.rand.range(1.85, 2.4) * (1 - 0.35 * t * t);
          const start = 0.04 + 0.52 * t;
          const span = 0.43 * Math.abs(reach) / 2.4;
          road(alongX ? offset : 0, alongX ? 0 : offset, alongX ? 0 : reach, alongX ? reach : 0,
            start, span, alongX ? 'lanes' : 'crossroads', alongX ? 0.91 : 1.03);
        }
      }
      const diagonal = sign * plaza / Math.SQRT2;
      road(diagonal, diagonal, sign * 1.58, sign * 1.58, 0.09, 0.67, 'crossroads', 1.08);
    }
    const hub = scale * plaza;
    fx.ribbon({ name: 'roundabout', space: 'ground', dur: fx.duration * 0.97, segments: 48, taper: () => 1,
      path: t => [hub * Math.cos(t * TAU), hub * Math.sin(t * TAU)],
      width: u => pen * 1.2 * fade(u), color: ['gold', 'core', 'gold'], glow: 0.55 });
    fx.ribbon({ name: 'roundabout', space: 'ground', dur: fx.duration * 0.97, segments: 24, taper: () => 1,
      path: (t, u) => {
        const r = hub * (0.46 + (calm ? 0 : 0.06 * Math.sin(TAU * u)));
        return [r * Math.cos(t * TAU), r * Math.sin(t * TAU)];
      }, width: u => Math.min(hub * 0.21, pen * 0.78) * fade(u), color: 'gold', glow: 0.5 });
    // Keep the ground strokes in one batch, then lay the travelling lights over them.
    for (const light of tips) {
      fx.shape(disc, { name: 'tips', space: 'ground', ...light, color: 'gold', color2: 'core',
        p: { hole: -0.1, radius: 0.46, bloom: 0.65 }, glow: 0.85 });
    }
    fx.sound('sweep', { volume: 0.24, pitch: 1.2 });
    fx.sound('sparkle', { at: draw * fx.duration, volume: 0.18 });
  },
});
