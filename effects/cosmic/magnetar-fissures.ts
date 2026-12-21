import { defineEffect, keys } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

const duration = 2.4;
const height = 1.44;
type Point = readonly [number, number];
type Seam = { x: number; y: number; z: number; angle: number; length: number; gauge: number; loss: number };

// Map a fault chart onto the near hemisphere. Subdivide the segments close to the limb,
// where even a short stroke can span a considerable distance in depth.
function fracture(out: Seam[], nodes: Point[], gauge: number, loss: number): void {
  for (let i = 1; i < nodes.length; i++) {
    const [x, y] = nodes[i - 1]!;
    const [endX, endY] = nodes[i]!;
    const dx = endX - x, dy = endY - y;
    const length = Math.hypot(dx, dy);
    const count = Math.ceil(length / 0.085);
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count;
      const a = x + dx * t, b = y + dy * t;
      const s = (i - 1 + t) / (nodes.length - 1);
      out.push({ x: a, y: b, z: Math.sqrt(Math.max(0, 1 - a * a - b * b)),
        angle: Math.atan2(dy, dx), length: length / count,
        gauge: gauge * (1 - 0.55 * s), loss: loss * (1 + 0.6 * s) });
    }
  }
}

export default defineEffect({
  id: 'cosmic.magnetar-fissures', category: 'cosmic', title: 'Fading cracks on a magnetar',
  use: 'Place at the base of a magnetar after a starquake to show its fractured crust cooling without breaking apart.',
  find: {
    en: ['fading glowing cracks across magnetar', 'magnetar fissures', 'neutron star crust cooling', 'starquake afterglow', 'dimming stellar fractures'],
    zh: ['磁星表面发光裂缝渐暗', '中子星星壳冷却', '星震余辉', '磁星裂纹'],
  },
  timing: 'once', duration, center: [0, 1.3], extent: 2.3, extentMax: 3,
  kind: 'branch', objects: ['star'], events: ['hit.heavy'], elemental: true,
  params: {
    radius: { default: 1.16, min: 0.85, max: 1.38, about: 'Radius of the intact neutron star.' },
    faults: { default: 6, min: 4, max: 8, about: 'Number of major faults running out to the limb.' },
    width: { default: 1, min: 0.65, max: 1.5, about: 'Width of the incandescent seams and their hot borders.' },
    roughness: { default: 0.085, min: 0.03, max: 0.14, about: 'Sideways displacement of the fractured plates in stellar radii.' },
    cooling: { default: 1, min: 0.65, max: 1.65, about: 'Rate of heat loss through the exposed crust.' },
    tilt: { default: 0.43, min: -0.65, max: 0.85, about: 'Lean of the magnetic axis from vertical in radians.' },
    reach: { default: 1.76, min: 1.35, max: 2, about: 'Reach of the twin polar beams in stellar radii.' },
  },
  variants: {
    aftershock: { about: 'A broad web of hot orange seams lingers after a severe starquake.', colors: ['#ff7728', '#6d244c', '#ffc446', '#fff9cf'], params: { faults: 8, width: 1.4, cooling: 0.68 } },
    quiet: { about: 'A small, nearly upright star with a few fine cracks cools quickly.', params: { radius: 0.88, faults: 4, tilt: 0.05, reach: 1.4, cooling: 1.55 }, speed: 1.2 },
    polar: { about: 'Long icy beams cross a tilted violet star with crooked blue fissures.', colors: ['#6fbbff', '#41269c', '#6cffe6', '#efffff'], params: { tilt: -0.61, reach: 2, roughness: 0.13, width: 0.8 } },
  },
  build(fx) {
    const { radius, faults, width, roughness, cooling, tilt, reach } = fx.p as Record<'radius' | 'faults' | 'width' | 'roughness' | 'cooling' | 'tilt' | 'reach', number>;
    const flat = fx.look.solid > 0;
    const power = Math.sqrt(fx.intensity);
    const bodyLife = duration * 0.93;
    const close = keys([0, 1], [0.76, 1], [0.86, 0.79], [0.99, 0]);
    const radiusAt = (u: number) => radius * close(u);
    const cx = Math.cos(tilt), sy = Math.sin(tilt);
    const pole = (x: number, y: number, u: number): Point => [radiusAt(u) * (cx * x + sy * y), height + radiusAt(u) * (cx * y - sy * x)];
    const phase = fx.rand.angle();
    if (!flat) fx.shape(glow, { name: 'corona', pos: [0, height], color: 'secondary', color2: 'primary',
      size: u => 1.82 * radiusAt(u), p: { power: 1.25 }, alpha: u => 0.85 * (1 - u), glow: 0.75 });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        fx.ribbon({ dur: bodyLife, name: 'corona', segments: 18,
          path: (s, u) => {
            const a = Math.PI * s;
            const span = 1.21 + 0.22 * i + 0.06 * Math.sin(phase + u * 4 + side);
            return pole(side * (0.2 + span * Math.sin(a)), (0.76 + i * 0.15) * Math.sin(2 * a) + 0.75 * Math.cos(a), u);
          },
          color: i ? ['secondary', 'primary', 'secondary'] : ['primary', 'accent', 'primary'],
          width: u => radiusAt(u) * (i ? 0.027 : 0.046) * (1 - 0.66 * u), taper: s => 0.4 + 0.6 * Math.sin(Math.PI * s),
          alpha: flat ? 1 : u => 0.88 * (1 - 0.68 * u), glow: 0.56 });
      }
      for (let i = 0; i < 2; i++) {
        fx.ribbon({ dur: bodyLife, name: 'poles', segments: 4, path: (s, u) => pole(0, side * (0.74 + s * (reach - 0.74)), u),
          width: u => radiusAt(u) * (i ? 0.065 : 0.2) * (1 - 0.78 * u) * power,
          taper: s => (1 - s) ** 1.3, color: i ? 'core' : ['accent', 'primary', 'secondary'], glow: 0.85 });
      }
    }
    for (const turn of [Math.PI, 0]) {
      fx.mesh({ name: 'star', dur: bodyLife, geometry: 'dome', pos: [0, 0, height], tilt: turn, size: radiusAt,
        color: 'secondary', color2: 'accent', color3: 'primary', rim: 0.55, emissive: 0.12,
        fallback: turn ? 'none' : { shape: disc, spec: { dur: bodyLife, pos: [0, height], size: u => radiusAt(u) / 0.8,
          color: 'primary', color2: 'secondary', p: { hole: -0.1 } } } });
    }

    const seams: Seam[] = [];
    const surfaceFault = (nodes: Point[], gauge: number, loss: number) => {
      fracture(seams, nodes, gauge, loss);
      const steps = nodes.length - 1;
      const heat = (u: number) => Math.max(0, 1 - u * cooling * loss * 1.35 - (u / 0.79) ** 5);
      for (const edge of [true, false]) {
        fx.ribbon({ dur: bodyLife, name: 'fissures', segments: steps,
          path: (s, u) => {
            const j = Math.min(steps - 1, Math.floor(s * steps)), f = s * steps - j;
            const [x, y] = nodes[j]!, [x1, y1] = nodes[j + 1]!;
            return [radiusAt(u) * (x + f * (x1 - x)), height + radiusAt(u) * (y + f * (y1 - y))];
          },
          width: u => radiusAt(u) * power * gauge * width * (edge ? 0.142 : 0.077) * Math.sqrt(heat(u)),
          taper: s => 1 - 0.58 * s, head: u => Math.min(1, heat(u) * 2),
          alpha: flat ? 1 : u => Math.sqrt(heat(u)) * (edge ? 0.78 : 1),
          glow: edge ? 0.52 : 0.88, color: edge ? 'primary' : 'core' });
      }
    };
    const n = Math.round(faults);
    const origin: Point = [fx.rand.range(-0.23, 0.18), fx.rand.range(-0.16, 0.19)];
    for (let i = 0; i < n; i++) {
      const a = phase + (i + fx.rand.range(-0.19, 0.19)) * 2 * Math.PI / n;
      const node = (s: number, cross: number): Point => [origin[0] * (1 - s) + Math.cos(a) * s - Math.sin(a) * cross,
        origin[1] * (1 - s) + Math.sin(a) * s + Math.cos(a) * cross];
      const path: Point[] = [origin];
      for (let j = 1; j <= 8; j++) path.push(node(j * 0.122, fx.rand.range(-roughness, roughness)));
      surfaceFault(path, fx.rand.range(0.84, 1.16), fx.rand.range(0.75, 1.15));
      const branch = fx.rand.sign();
      const root = 2 + fx.rand.int(3);
      const fork = [path[root]!];
      for (let j = 1; j <= 4; j++) fork.push(node(root * 0.122 + 0.076 * j, branch * 0.105 * j + fx.rand.range(-0.05, 0.05)));
      surfaceFault(fork, 0.62, 1.48);
    }
    // A narrow branch loses its heat faster. Diffusion along a seam keeps the junctions hot
    // after both ends have cooled, without detaching the drawing from the surface.
    fx.sim({ name: 'fissures', init: () => seams.map(() => 1),
      step(heat, dt) {
        for (let i = 0; i < seams.length; i++) {
          const seam = seams[i]!;
          const prev = i > 0 ? seams[i - 1]! : seam;
          const feed = i > 0 && Math.hypot(prev.x - seam.x, prev.y - seam.y) < 0.11 ? heat[i - 1]! - heat[i]! : 0;
          heat[i] = Math.max(0, heat[i]! + dt * (2.8 * feed - cooling * seam.loss * 0.53));
        }
      },
      draw(heat, pen, t, io) {
        const u = t / bodyLife, r = radiusAt(u);
        for (const halo of [true, false]) {
          const density = Math.min(1, 2 * io.density - (halo ? 1 : 0));
          for (let i = 0; i < seams.length; i++) {
            const q = seams[i]!, h = heat[i]! * Math.max(0, 1 - (u / 0.8) ** 4);
            if (h > 0 && r > 0 && (i * 0.618034) % 1 < density) {
              const w = r * width * q.gauge * power * (halo ? (flat ? 0.038 : 0.084) : 0.018) * Math.sqrt(h);
              pen.mark({ x: r * q.x, y: height + r * q.y, z: r * (q.z + 0.025), rot: q.angle,
                sprite: halo && !flat ? 'glow' : 'disc', size: w, aspect: (r * q.length * 0.8 + w * 0.65) / w,
                color: halo ? 'accent' : h > 0.36 ? 'core' : 'primary', alpha: flat ? 1 : h * (halo ? 0.7 : 1), glow: 0.9 });
            }
          }
        }
      },
    });
    fx.sound('hit', { pitch: 0.55, volume: 0.36 });
  },
});
