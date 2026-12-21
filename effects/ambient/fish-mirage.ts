import { defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Point = [number, number];
const tau = Math.PI * 2;
const arch = (s: number) => Math.sin(Math.PI * s);

// Each pair following the first point is a control and the end of a quadratic arc.
function trace(points: Point[], s: number): Point {
  const n = (points.length - 1) / 2;
  const i = Math.min(n - 1, Math.floor(s * n));
  const t = s * n - i;
  const [x, y] = points[2 * i]!;
  const [cx, cy] = points[2 * i + 1]!;
  const [ex, ey] = points[2 * i + 2]!;
  return [(1-t)**2*x + 2*t*(1-t)*cx + t*t*ex, (1-t)**2*y + 2*t*(1-t)*cy + t*t*ey];
}

export default defineEffect({
  id: 'ambient.fish-mirage', category: 'ambient', title: 'Fish outline in heat haze',
  use: 'Play at the centre of a hot spring or desert mirage as a shimmering fish comes into view and melts away.',
  find: {
    en: ['fish outline warping in heat', 'rippling fish silhouette', 'heat shimmer around a fish', 'fish mirage', 'fish contour distorted by hot air'],
    zh: ['热浪中扭曲的鱼形轮廓', '热气中的鱼影', '游鱼幻象', '鱼身波纹变形', '高温折射鱼影'],
  },
  kind: 'figure', objects: ['outline', 'fins', 'face'], events: ['spell.cast'],
  timing: 'once', duration: 2.8, extent: 2.35, extentMax: 3.15,
  params: {
    length: { default: 2, min: 1.35, max: 2.55, about: 'Half length of the fish from tail to nose.' },
    depth: { default: 1, min: 0.74, max: 1.28, about: 'Depth of the belly and height of the fins.' },
    width: { default: 0.048, min: 0.034, max: 0.069, about: 'Thickness of the luminous outline relative to half length.' },
    heat: { default: 1, min: 0.25, max: 1.55, about: 'Strength of the rolling refraction across the contour.' },
    speed: { default: 1.3, min: 0.55, max: 2.1, about: 'Number of rising heat waves per second.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of separate curls of hot air around the fish.' },
    reach: { default: 0.36, min: 0.2, max: 0.51, about: 'Height of each heat curl relative to half length.' },
  },
  variants: {
    furnace: { about: 'Thick amber edges buckle quickly over a bed of hot coals.', colors: ['#ff982c', '#be3925', '#ffe572', '#fff9de'], params: { heat: 1.5, count: 8, speed: 1.94, width: 0.062 } },
    minnow: { about: 'A slender silver fish flickers in a few short threads of steam.', colors: ['#80dcea', '#426fa2', '#dcfffb'], params: { length: 1.43, depth: 0.77, count: 3, reach: 0.23 }, speed: 1.25 },
    lantern: { about: 'A deep violet fish hangs almost still in tall, slow waves.', colors: ['#dc8aff', '#803cb9', '#ffbd95'], params: { depth: 1.27, heat: 0.49, speed: 0.61, reach: 0.5 }, speed: 0.8 },
  },
  build(fx) {
    const { length, depth, width, heat, speed, count, reach } = fx.p as Record<
      'length' | 'depth' | 'width' | 'heat' | 'speed' | 'count' | 'reach', number>;
    const r = length * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, tau);
    const motion = fx.reduced ? 0.22 : 1;
    const bend = heat * (fx.reduced ? 0.32 : 1);
    const air = (u: number) => phase + tau * speed * fx.duration * motion * u;
    const show = (u: number) => ease.smooth(Math.max(0, Math.min(1, u / 0.16, (0.96-u) / 0.22)));
    const weight = (u: number) => r * width * show(u);
    const head = (u: number) => ease.smooth(Math.max(0, Math.min(1, (0.95-u) / 0.14)));
    // All features use the same refracted coordinates so that fin roots stay attached.
    const warp = (x: number, y: number, u: number): Point => {
      const t = air(u);
      const v = y * depth;
      const dx = 0.039 * Math.sin(13*v + 3*x - t) + 0.011 * Math.sin(25*v - 5*x - 1.6*t);
      const dy = 0.039 * Math.sin(10*x + 4*v - 0.78*t) + 0.011 * Math.sin(19*x + 6*v + t);
      const flick = Math.max(0, -x-0.28) ** 2 * 0.19 * Math.sin(0.63*t) * motion;
      const edge = 1 - 0.62 * ease.smooth(Math.max(0, (Math.abs(x) - 0.48) / 0.52));
      return [r * (x + bend*dx*edge), r * (v + bend*dy*edge + flick + 0.025*motion*Math.sin(t*0.46))];
    };
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const x = -0.76 + 1.52*i/(n-1) + fx.rand.range(-0.055, 0.055);
      const offset = fx.rand.range(0, tau);
      const h = reach * fx.rand.range(0.72, 1.15);
      const side = i % 2 === 0 ? 1 : -1;
      const base = (0.46 - 0.23*x*x)*depth;
      // Each curl of hot air rises in its own depth lane and corkscrews as it climbs.
      const zOff = 0.30 * ((i % 3) - 1) + 0.10*Math.sin(offset);
      fx.ribbon({
        name: 'heat', head, segments: 12, color: ['secondary', 'primary', 'accent'], glow: 0.32,
        path: (s,u) => {
          const t = air(u) + offset;
          return [r*(x + bend*0.042*Math.sin(7*s - t) + 0.055*s),
            r*(side*base + h*(s - 0.5 + side*0.44) + 0.047*motion*Math.sin(t*0.56)),
            r*(0.27*x + zOff + 0.095*Math.sin(5.5*s - t) + 0.045*side*(s - 0.5))];
        },
        width: u => weight(u) * (0.91 + 0.25*Math.cos(air(u)+offset)), taper: arch,
      });
    }
    // The fish lives in space: its body sweeps in a lazy arc in depth, its near side bulges
    // toward the viewer, and its fins fan out in front of and behind that arc.
    const bodyZ = (x: number, u: number) => {
      const t = air(u);
      return r * (0.27*x + 0.06*Math.sin(4.2*x) + 0.05*motion*Math.sin(0.42*t + 1.1*x));
    };
    // A slight roll turns the back toward the viewer, so the rim and the near-side details
    // sit on different depths instead of one plane.
    const ridgeZ = (x: number, y: number, u: number) => bodyZ(x, u) + r * 0.07 * (y / 0.35);
    const thick = (x: number) => 0.18 * Math.max(0, 1 - ((x - 0.06) / 0.95) ** 2);
    const nearZ = (x: number, y: number, u: number) =>
      ridgeZ(x, y, u) + r * thick(x) * Math.sqrt(Math.max(0, 1 - (y / 0.44) ** 2));
    for (const side of [1, -1]) {
      const rim: Point[] = [[-0.77,0], [-0.84,0.19], [-0.98,0.35], [-0.75,0.32], [-0.48,0.065],
        [-0.34,0.075], [-0.1,0.235], [0.16,0.39], [0.49,0.304], [0.82,0.22], [0.96,0]];
      const edge = (s: number, u: number): [number, number, number] => {
        const [x,y] = trace(rim, s);
        const [px,py] = warp(x, side*y, u);
        // The tail fork twists apart in depth, top lobe toward the viewer and bottom lobe away.
        const tail = Math.max(0, (-x - 0.58) / 0.4);
        return [px, py, ridgeZ(x, side*y, u) + r * side * 0.12 * tail * (y / 0.35)];
      };
      fx.ribbon({ name: 'outline', path: edge, head, segments: 50, width: u => weight(u)*1.65,
        taper: () => 1, color: 'secondary', glow: 0.08 });
      fx.ribbon({ name: 'outline', path: edge, head, segments: 50, width: weight, taper: () => 1,
        color: side > 0 ? ['accent', 'primary', 'accent', 'core'] : ['primary', 'accent', 'primary'], glow: 0.38 });
      // A narrow second image rolls away from the contour in the hottest bands.
      fx.ribbon({ name: 'refraction', head, segments: 26, color: ['primary', 'accent', 'secondary'], glow: 0.26,
        path: (s,u) => {
          const [x,y,z] = edge(0.39 + s*0.57,u);
          return [x, y + side*r*bend*(0.09 + 0.035*Math.sin(12*s - air(u))),
            z + r*bend*0.08*(0.6 + 0.4*Math.sin(11*s - air(u) + 1.1))];
        },
        width: u => weight(u)*0.59, taper: s => arch(s)*(0.6 + 0.4*Math.sin(14*s)),
      });
    }
    const detail = (name: 'fins' | 'face', points: Point[], line: number,
      base: (x: number, y: number, u: number) => number, fan: number) => {
      fx.ribbon({ name, head, segments: 16, path: (s,u) => {
        const [x,y] = trace(points,s);
        const [px,py] = warp(x,y,u);
        return [px, py, base(x,y,u) + r*fan*arch(s)];
      }, width: u => weight(u)*line*1.26, taper: s => 0.52 + 0.48*arch(s),
      color: ['secondary','accent','primary'], glow: 0.23 });
    };
    detail('fins', [[-0.1,0.235],[-0.1,0.37],[-0.22,0.5],[0.06,0.48],[0.31,0.326]], 0.9,
      ridgeZ, -0.18);
    detail('fins', [[-0.14,-0.21],[-0.16,-0.34],[-0.24,-0.42],[-0.03,-0.41],[0.14,-0.31]], 0.83,
      ridgeZ, 0.15);
    detail('fins', [[0.39,0],[0.17,-0.02],[0.03,-0.16],[0.23,-0.18],[0.36,-0.09]], 0.8, nearZ, 0.28);
    detail('face', [[0.52,0.216],[0.36,-0.035],[0.56,-0.249]], 0.93, nearZ, 0);
    fx.shape(disc, { name: 'face', pos: u => {
      const [x, y] = warp(0.69, 0.069, u);
      return [x, y, nearZ(0.69, 0.069, u) + r * 0.02];
    }, size: u => weight(u)*2.5*head(u),
      color: 'accent', color2: 'core', p: { radius: 0.5, hole: -0.3, bloom: 0 }, glow: 0.35 });
    fx.sound('hit', { at: 0.19, pitch: 0.74, volume: 0.07 });
  },
});
