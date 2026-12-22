import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { mycelialCoast } from '../../shapes/mycelial-coast.ts';

type Point = [number, number];
type Site = [number, number, number];

// The third coordinate is arrival time along the web, shared by all paths into a junction.
const sites: Site[] = [
  [-0.74, 0.04, 0], [-0.60, 0.29, 0.13], [-0.54, 0.01, 0.12], [-0.59, -0.24, 0.15],
  [-0.47, 0.48, 0.24], [-0.36, 0.19, 0.25], [-0.32, -0.14, 0.28], [-0.32, -0.42, 0.32],
  [-0.23, -0.65, 0.47], [-0.15, 0.03, 0.39], [-0.09, -0.24, 0.43], [0.02, 0.28, 0.51],
  [0.09, -0.06, 0.54], [0.20, 0.13, 0.63], [0.23, 0.44, 0.66], [0.31, -0.24, 0.7],
  [0.38, 0.01, 0.73], [0.40, 0.62, 0.78], [0.46, 0.33, 0.8], [0.39, -0.43, 0.81],
  [0.62, 0.12, 0.87], [0.67, -0.15, 0.91], [0.78, 0.22, 1],
];
const links: [number, number][] = [
  [0,1],[0,2],[0,3],[1,4],[1,5],[2,5],[2,6],[3,6],[3,7],[5,9],[6,9],[6,10],[7,8],
  [7,10],[9,11],[9,12],[10,12],[11,13],[11,14],[12,13],[12,15],[13,16],[13,18],
  [14,17],[14,18],[15,16],[15,19],[16,20],[16,21],[18,20],[18,22],[20,22],
];

function colony(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, width, bend, count, travel, gap, bulb, coast } = fx.p as
      Record<'radius' | 'width' | 'bend' | 'count' | 'travel' | 'gap' | 'bulb' | 'coast', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const cord = r * width * (1.18 + 0.17 * fx.look.solid);
    const jitter = () => fx.rand.range(-1, 1);
    const nodes: Site[] = sites.map(([x,y,t]) => [r * (x + 0.026*jitter()), r * (y + 0.031*jitter()), t]);
    const dur = fx.duration * 0.94;
    const fade = (u: number, x: number) => ease.smooth(clamp01((0.846 + 0.046*x/Math.max(r, 0.001) - u)/0.115));
    const arrival = (t: number) => 0.075 + t * (calm ? 0.12 : travel);
    const beat = (u: number, t: number) => (u - arrival(t) + 2 * gap) % gap;
    fx.shape(mycelialCoast, {
      name: 'continent', space: 'ground', dur, size: r, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { coast, seed: fx.rand.range(1, 8), opening: u => ease.outCubic(clamp01(u / 0.24)),
        retreat: u => ease.smooth(clamp01((u - 0.79) / 0.18)) },
    });

    // Forked hairs sprout from the cords behind each wave, not at arbitrary points on the ground.
    for (const [a,b] of links) {
      const [x,y,start] = nodes[a]!;
      const [ex,ey,end] = nodes[b]!;
      const dx = ex-x, dy = ey-y;
      const curve = bend * jitter(), kink = 0.36 * bend * jitter();
      const path = (s: number): Point => {
        const offset = curve*Math.sin(Math.PI*s) + kink*Math.sin(3*Math.PI*s);
        return [x+dx*s-dy*offset, y+dy*s+dx*offset];
      };
      const interval = arrival(end)-arrival(start);
      const head = (u: number) => clamp01((u-arrival(start))/interval);
      const weight = cord * (1.18-0.4*start) * (1+0.15*jitter());
      fx.ribbon({ name: 'cords', space: 'ground', dur, path, segments: 5, head,
        width: u => weight*fade(u,x), taper: s => 1-0.3*Math.sin(Math.PI*s), color: 'primary', glow: 0.22 });
      const hairs = Math.max(1, Math.round(count * Math.min(1, Math.hypot(dx,dy) / Math.max(0.39*r, 0.001))));
      for (let i=0; i<hairs; i++) {
        const at = (i+0.5+0.23*jitter())/hairs;
        const [px,py] = path(at);
        const sign = (a+i)%2 === 0 ? 1 : -1;
        const spread = sign*(0.36 + 0.15*jitter());
        const sprout = arrival(start) + interval*at;
        fx.ribbon({ name: 'hyphae', space: 'ground', dur, segments: 2,
          path: s => {
            const side = spread*s*(1+0.35*Math.sin(4*s));
            const reach = s*(0.06+0.32*s);
            return [px+dx*reach-dy*side,py+dy*reach+dx*side];
          }, head: u => ease.out(clamp01((u-sprout)/0.08)),
          width: u => weight*0.74*fade(u,x), taper: s => 1-0.82*s, color: ['primary','accent'], glow: 0.24 });
      }
      // A single band is reused after its tail clears this link; both ends use the same travelling clock.
      fx.ribbon({ name: 'signal', space: 'ground', dur, segments: 5, path,
        head: u => u < arrival(start) ? 0 : calm ? head(u) : clamp01(beat(u,start)/interval),
        tail: u => u < arrival(start) || calm ? 0 : clamp01((beat(u,start)-0.05)/interval),
        width: u => weight * (calm ? 0.47 : 1.45) * fade(u,x), taper: s => 1-0.16*s,
        color: ['accent','core','accent'], glow: 0.75 });
    }
    for (let i = 0; i < nodes.length; i += 2) {
      const [x,y,t] = nodes[i]!;
      const size = r * bulb * (i === 0 ? 2.1 : 1.24+0.29*jitter());
      const grow = (u: number) => ease.outCubic(clamp01((u-arrival(t)+0.012)/0.05))*fade(u,x);
      const swell = (u: number) => calm ? 0.2 : (1-clamp01(beat(u,t)/0.10))**2;
      fx.shape(disc, { name: 'colonies', space: 'ground', dur, pos: [x,y],
        size: u => size * grow(u) * (1+0.64*swell(u)), color: 'accent', color2: 'core',
        p: { hole: -0.1, radius: 0.63, bloom: 0.25 }, glow: 0.36 });
    }
    fx.sound('sweep', { at: 0.08, volume: 0.32, pitch: 0.68 });
    fx.sound('sparkle', { at: dur*arrival(0.54), volume: 0.26, pitch: 0.82 });
  };
}

export default defineEffect({
  id: 'nature.mycelial-pulse', title: 'Continental mycelium pulses', category: 'nature', kind: 'branch', objects: ['continent'],
  use: 'Centre on a world map to show a fungal colony spreading from the western shore and relaying pulses across the land.',
  find: {
    en: ['fungal web pulses across continent', 'mycelial network spreading over terrain', 'glowing hyphae', 'pulses along linked fungus branches', 'fungal world map'],
    zh: ['菌丝网络脉冲横跨大陆', '菌丝沿地表蔓延', '发光菌丝网', '真菌扩散地图'],
  },
  events: ['level.start', 'checkpoint'], timing: 'once', duration: 3.6, extent: 3.5, extentMax: 4.8, elemental: true,
  params: {
    radius: { default: 3.5, min: 2.2, max: 4.8, about: 'Half the width of the map in world units.' },
    width: { default: 0.023, min: 0.015, max: 0.036, about: 'Thickness of the fungal cords relative to the map radius.' },
    bend: { default: 0.23, min: 0.08, max: 0.36, about: 'Sideways bow of a strand as a fraction of its length.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of fine branching hairs on each link.' },
    travel: { default: 0.38, min: 0.26, max: 0.5, about: 'Fraction of the play for the first pulse to cross the land.' },
    gap: { default: 0.23, min: 0.17, max: 0.36, about: 'Interval between pulses as a fraction of the play.' },
    bulb: { default: 0.046, min: 0.028, max: 0.062, about: 'Radius of colonies at junctions relative to the map radius.' },
    coast: { default: 0.13, min: 0.04, max: 0.19, about: 'Roughness of the shore and uplands.' },
  },
  variants: {
    blight: { about: 'Thick sickly strands spread quickly in a dense infestation.', colors: ['#abeb42','#352746','#ff9866','#fffcca'], params: { count: 5, width: 0.032, gap: 0.18, travel: 0.29 } },
    deepWinter: { about: 'Sparse icy filaments carry a slow signal between enlarged colonies.', colors: ['#73bbff','#1c365b','#a0fff4','#f6ffff'], params: { count: 1, bulb: 0.061, gap: 0.35, travel: 0.49 }, speed: 0.8 },
    rootOverlay: { about: 'A finely curled web without the continent for use on existing terrain.', objects: false, params: { width: 0.018, bend: 0.34, count: 4, bulb: 0.032 } },
    blueMold: { about: 'Bold azure mould veins branch and pulse through pale curd without the landmass.', objects: false, colors: ['#0b7fe8','#d8c89a','#5fb8ff','#eef8ff'], params: { count: 5, width: 0.023, bend: 0.32, bulb: 0.028, gap: 0.18, travel: 0.28 }, speed: 1.1 },
  },
  build: colony(false), reduced: colony(true),
});
