import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Role } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';

// Each knot is a point on one side of the bear, measured up from the seat.
// The third coordinate bows the line around the cheek, shoulder or paw.
type Knot = [number, number, number];
const turn = 2 * Math.PI;
function spline(a: number, b: number, c: number, d: number, s: number) {
  return b + 0.5 * s * ((c - a) + s * ((2*a - 5*b + 4*c - d) + s * (3*(b-c) + d-a)));
}

export default defineEffect({
  id: 'light.starlight-bear', category: 'light', title: 'Breathing bear outlined in starlight',
  use: 'Place at the seat of a sleeping guardian to trace a bear in stars that swell and settle with each breath.',
  find: {
    en: ['breathing bear outlined in starlight', 'sleeping star bear', 'bear constellation breathing', 'twinkling bear spirit'],
    zh: ['星光勾勒的呼吸小熊', '沉睡的星熊', '会呼吸的熊星座', '星光熊灵'],
  },
  events: ['debuff.sleep'], timing: 'loop', duration: 4, release: 0.65,
  kind: 'figure', objects: ['bear', 'face', 'paws'], elemental: true,
  center: [0, 1.62], extent: 1.98, extentMax: 2.4,
  params: {
    breadth: { default: 1, min: 0.86, max: 1.15, about: 'Width of the seated bear and its paws.' },
    breath: { default: 0.26, min: 0.09, max: 0.42, about: 'Chest expansion and rise of the head on the in-breath.' },
    inhale: { default: 0.42, min: 0.28, max: 0.68, about: 'Share of each breath spent drawing air in.' },
    ears: { default: 1, min: 0.78, max: 1.23, about: 'Size of the round ears above the cheeks.' },
    stroke: { default: 0.038, min: 0.03, max: 0.06, about: 'Thickness of the luminous contour.' },
    starSize: { default: 0.14, min: 0.08, max: 0.2, about: 'Span of the bright stars set into the outline.' },
    dust: { default: 26, min: 8, max: 55, about: 'Number of loose sparks around the constellation per second.' },
  },
  variants: {
    cub: { about: 'A small round cub with oversized ears and a quick breath.', scale: 0.74, speed: 1.32, params: { ears: 1.23, breadth: 1.13, stroke: 0.053 } },
    polar: { about: 'An icy white and blue guardian breathing deeply in a cloud of stars.', colors: ['#81deff', '#4278f7', '#ccfff8'], params: { breath: 0.42, starSize: 0.19, dust: 52 } },
    slumber: { about: 'Dim golden threads and few sparks for a quiet resting place.', colors: ['#ffd078', '#c36b43', '#fff3b2'], speed: 0.72, params: { dust: 9, breath: 0.13, stroke: 0.031, inhale: 0.58 } },
  },
  build(fx) {
    const { breadth, breath, inhale, ears, stroke, starSize, dust } = fx.p as Record<'breadth' | 'breath' | 'inhale' | 'ears' | 'stroke' | 'starSize' | 'dust', number>;
    const phase = fx.rand.angle();
    const soft = fx.look.edge > 0.2;
    const weight = stroke * (0.8 + 0.2 * Math.sqrt(fx.intensity));
    const calm = fx.reduced ? 0.3 : 1;
    const period = fx.duration;
    // One breath envelope over a cycle, shared by the contours and the pool on the floor.
    const swell = (u: number) => {
      const s = u - Math.floor(u);
      return 0.5 - 0.5 * Math.cos(Math.PI * (s < inhale ? s / inhale : (1 - s) / (1 - inhale)));
    };
    // The stars are joints on the same moving contours, not wind-driven particles.
    for (const name of ['bear', 'face', 'paws', 'stars'] as const) {
      fx.sim({
        name, space: 'ground', init: () => ({ phase }), step() {},
        draw(state, pen, t, io) {
          // Ground space lays the constellation across the floor of the seat; the small third
          // coordinate only sets paint order, since flat 2D hosts clip marks far off their plane.
          // Real depth comes from the floor it lies on and the 3D stardust cloud beneath it.
          const mark = ({ x, y, z = 0, ...style }: Parameters<typeof pen.mark>[0]) =>
            pen.mark({ x, y, z: (z + 0.17) * 0.002, ...style });
          const u = (t / period) % 1;
          const air = swell(u);
          const lift = breath * calm * air;
          const end = io.stopped ? Math.max(0, 1 - (io.sinceStop / 0.52) ** 2) : 1;
          if (!end) return;
          const h = 2.23 + lift;
          const chest = 1 + lift * 0.64;
          const width = breadth * (1 + 0.12 * lift);
          let serial = 0;
          for (const side of [-1, 1]) {
            function line(part: 'bear' | 'face' | 'paws', color: Role, thickness: number, knots: Knot[], lights: number[] = []) {
              if (name !== part && name !== 'stars') return;
              for (let j = 0; j < knots.length - 1; ++j) {
                const a = knots[Math.max(0, j-1)]!, b = knots[j]!, c = knots[j+1]!, d = knots[Math.min(knots.length-1, j+2)]!;
                if (name === 'stars' && lights.includes(j) && (side > 0 || b[0] !== 0)) {
                  const wave = 0.5 + 0.5 * Math.sin(state.phase + (++serial)*2.4 + turn*u*2 + side);
                  const r = starSize * end * (0.63 + 0.26*air + 0.55*calm*wave**3);
                  const point = { x: side*width*b[0], y: b[1], z: b[2] };
                  if (soft) mark({ ...point, sprite: 'glow', color: 'primary', size: r*1.86, alpha: 0.54, glow: 1 });
                  mark({ ...point, sprite: 'star', color: serial % 3 ? 'core' : 'accent', size: r, rot: 0.12*side, glow: 0.9 });
                }
                const spacing = weight * thickness * 1.28 / Math.max(0.38, io.density);
                const steps = name === 'stars' ? 0 : Math.ceil(Math.hypot((b[0]-c[0])*width, b[1]-c[1], b[2]-c[2]) / spacing);
                for (let k = 0; k < steps; ++k) {
                  const s = k/steps;
                  const x = side * width * spline(a[0],b[0],c[0],d[0],s);
                  const y = spline(a[1],b[1],c[1],d[1],s);
                  const z = spline(a[2],b[2],c[2],d[2],s);
                  mark({ x, y, z, sprite: 'disc', color, size: weight * thickness * end, glow: 0.56, alpha: soft ? 0.82 : 1 });
                }
              }
            }
            // Ears sit behind the cranium. The short jaw line curls forward under the snout.
            const e = 0.27 * ears;
            line('bear', 'primary', 1.1, [[0,h+0.63,0.08],[0.32,h+0.59,0.04],[0.59-e*0.88,h+0.49,-0.06],
              [0.59-e*0.65,h+0.47+e*0.8,-0.12],[0.62,h+0.47+e,-0.16],[0.62+e,h+0.47,-0.13],
              [0.74,h+0.24,-0.05],[0.83,h-0.04,0.08],[0.76,h-0.35,0.19],[0.54,h-0.53,0.36],[0.25,h-0.60,0.51],[0,h-0.62,0.55]], [1,4,7,9]);
            line('bear', 'secondary', 0.95, [[0.51,h+0.47,-0.04],[0.61,h+0.47+e*0.46,-0.05],[0.61+e*0.48,h+0.46,-0.04],[0.66,h+0.36,0]]);
            line('bear', 'primary', 1.12, [[0.73,h-0.38,0.21],[0.95*chest,1.48+lift*0.7,0.04],[1.13*chest,1.03+lift*0.38,-0.08],[1.16*chest,0.68,-0.03],[1.08,0.4,0.12]], [1,3]);
            line('bear', 'secondary', 1.15, [[0,0.12,0.18],[0.34,0.14,0.22],[0.58,0.21,0.29]], [0]);
            line('face', 'accent', 0.93, [[0.23,h+0.01,0.59],[0.34,h-0.045,0.56],[0.46,h+0.025,0.49]]);
            line('face', 'secondary', 1.02, [[0,h-0.13,0.68],[0.19,h-0.16,0.65],[0.30,h-0.32,0.62],[0.22,h-0.46,0.66],[0,h-0.49,0.69]]);
            line('face', 'accent', 0.74, [[0,h-0.25,0.8],[0,h-0.34,0.79],[0.08,h-0.38,0.76],[0.16,h-0.34,0.73]]);
            if (name === 'face' && side > 0) mark({ x: 0, y: h-0.22, z: 0.81, sprite: 'disc', size: 0.075*end, aspect: 1.48, rot: 0, color: 'core', glow: 0.52 });
            // Forelegs fold over the belly, hind paws tilt out and toward the viewer.
            line('paws', 'secondary', 1.22, [[0.59*chest,1.42+lift*0.7,0.48],[0.48*chest,1.13+lift*0.5,0.62],[0.33,0.8+lift*0.25,0.71],[0.42,0.64,0.73],[0.62,0.68,0.63]], [2]);
            line('paws', 'secondary', 1.05, [[0.53,0.22,0.61],[0.51,0.52,0.65],[0.69,0.76,0.59],[0.95,0.76,0.47],[1.12,0.54,0.39],[1.05,0.22,0.46],[0.82,0.09,0.55],[0.62,0.11,0.58],[0.53,0.22,0.61],[0.51,0.52,0.65]], [2,5]);
            if (name === 'paws') {
              for (const [x,y,r] of [[0.79,0.34,0.113],[0.69,0.53,0.048],[0.83,0.59,0.052],[0.96,0.51,0.047]] as Knot[]) {
                mark({ x: side*width*x, y, z: 0.77-(x-0.7)*0.4, size: r*end, sprite: 'disc', color: 'accent', glow: 0.45 });
              }
            }
            line('bear', 'accent', 0.81, [[0,1.03+lift*0.56,0.77+lift*0.36],[0.21*chest,1.23+lift*0.7,0.7+lift*0.36],[0.36*chest,1.34+lift*0.75,0.59+lift*0.36]], [0,1]);
          }
        },
      });
    }
    // A soft pool of starlight on the floor under the seated bear: it swells with each breath and
    // anchors the constellation to the ground of the seat (space: 'ground', so it lies in the world).
    fx.shape(disc, {
      name: 'pool', space: 'ground', pos: [0, 0.95],
      size: [
        u => 1.5 * breadth * (1 + 0.09 * breath * calm * swell(u)),
        u => 0.92 * (1 + 0.12 * breath * calm * swell(u)),
      ],
      color: 'secondary', color2: 'accent', glow: 0,
      alpha: u => 0.24 + 0.1 * calm * swell(u),
      // On a stop the pool closes down to nothing rather than fading out as a ghost in flat themes.
      close: { size: keys([0, 1], [0.4, 0.9], [0.85, 0], [1, 0]) },
      p: { radius: 0.86, hole: -0.12, bloom: 0 },
    });
    fx.sprites({ name: 'stardust', sprite: 'mote', rate: dust * fx.intensity, life: 0.95,
      from: { shape: 'disc', at: [0,1.52], r: 1 },
      flight: { from3d: { shape: 'sphere', at: [0,1.52,0], r: 1 }, dragZ: 0.8 }, speed: [0.02,0.12], drag: 0.8,
      color: ['secondary','accent','core'], size: [0.026,0.068], sizeOver: fade(0.3,0.58), glow: 0.88,
      close: { size: keys([0,1],[0.45,0]) } });
    fx.sound('hum', { loop: true, volume: 0.075, pitch: 0.78 });
  },
});
