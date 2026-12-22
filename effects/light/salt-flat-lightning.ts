import { defineEffect, keys } from '../../core/index.ts';

type Point = [number, number];
type Point3 = [number, number, number];
type Control = 'height' | 'span' | 'depth' | 'width' | 'forks' | 'spread' | 'waveAmp' | 'afterglow';

// Index by distance down the drawing, preserving the same elbows on both sides of the horizon.
function sample(nodes: Point[], s: number): Point {
  const t = Math.min(1, Math.max(0, s)) * (nodes.length - 1);
  const i = Math.min(nodes.length - 2, Math.floor(t));
  const [x, y] = nodes[i]!;
  const [xx, yy] = nodes[i + 1]!;
  return [x + (xx - x) * (t - i), y + (yy - y) * (t - i)];
}

function sample3(nodes: Point3[], s: number): Point3 {
  const t = Math.min(1, Math.max(0, s)) * (nodes.length - 1);
  const i = Math.min(nodes.length - 2, Math.floor(t));
  const [x, y, z] = nodes[i]!;
  const [xx, yy, zz] = nodes[i + 1]!;
  return [x + (xx - x) * (t - i), y + (yy - y) * (t - i), z + (zz - z) * (t - i)];
}

export default defineEffect({
  id: 'light.salt-flat-lightning',
  title: 'Lightning reflected on a salt flat',
  category: 'light',
  use: 'Place at the horizon of a flooded salt pan when a distant strike lights the wet crust and its own mirror image.',
  find: {
    en: ['lightning reflection on salt flat', 'forked lightning mirrored in a salt lake', 'thunderstorm over flooded playa', 'lightning across wet salt crust'],
    zh: ['盐滩上的闪电倒影', '盐湖雷电反射', '雨后盐沼映出闪电', '盐壳上的雷光'],
  },
  events: ['weather.thunder', 'strike.lightning'],
  timing: 'once', duration: 1.08, extent: 3.25, extentMax: 4.25,
  kind: 'branch', objects: ['saltCrust', 'horizon'],
  params: {
    height: { default: 2.95, min: 2.1, max: 3.9, about: 'Height of the bolt above the horizon in units.' },
    span: { default: 3.1, min: 2.3, max: 4.1, about: 'Half the visible width of the salt pan.' },
    depth: { default: 0.85, min: 0.52, max: 1, about: 'Length of the mirror image relative to the strike.' },
    width: { default: 0.15, min: 0.1, max: 0.23, about: 'Width of the bright lightning channel in units.' },
    forks: { default: 3, min: 1, max: 5, about: 'Number of side channels and their reflected twins.' },
    spread: { default: 1, min: 0.6, max: 1.34, about: 'Sideways reach of the crooked leader and its forks.' },
    waveAmp: { default: 0.062, min: 0.008, max: 0.14, about: 'Lateral displacement of the reflection by shallow wavelets.' },
    afterglow: { default: 0.83, min: 0.58, max: 1, about: 'Time in seconds for the reflected light to drain from the crust.' },
  },
  variants: {
    glassLake: { about: 'Still, deep water preserves a long narrow double of the bolt.', params: { waveAmp: 0.008, depth: 1, width: 0.11, forks: 2 }, speed: 0.8 },
    drySeason: { about: 'A thin sheet of brine catches a brief amber flash across a wide pan.', params: { depth: 0.53, span: 4, afterglow: 0.6, height: 2.4 }, colors: ['#ffd882', '#b95e48', '#ffac52'] },
    squall: { about: 'A broad violet strike fans into five forks above rough water.', params: { forks: 5, spread: 1.26, width: 0.2, waveAmp: 0.13 }, hue: 62 },
    floodedTerraces: {
      about: 'Lightning mirrors in cool green water across wide stepped flooded terraces.',
      params: { height: 3.2, span: 3.7, depth: 0.95, width: 0.17, forks: 4, spread: 1.28, waveAmp: 0.03, afterglow: 0.95 },
      colors: ['#f2fff9', '#4fd6a4', '#a8ffe2', '#ffffff'],
      parts: { saltCrust: { brightness: 1.3 }, reflection: { brightness: 1.15 }, glints: { size: 1.2 } },
    },
  },
  build(fx) {
    const { height, span, depth, width, forks, spread, waveAmp, afterglow } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const h = height * k, w = span * k, d = h * depth;
    const pen = width * k * (fx.look.solid > 0 ? 1.55 : 1.45);
    const sign = fx.rand.next() < 0.5 ? -1 : 1;
    const phase = fx.rand.next() * 6.28;
    const strike = keys([0, 0.28], [0.11, 1], [0.29, 0.68], [0.46, 0.76], [0.94, 0]);
    const sheen = keys([0, 0.14], [0.12, 1], [0.38, 0.78], [0.72, 0.41], [0.95, 0]);
    const edge = (s: number) => Math.sin(Math.PI * s) ** 0.48;
    const airTime = afterglow * 0.78;
    const panZ = 0.48;
    const nodes: Point[] = [0, 0.1, 0.055, 0.33, 0.22, 0.39, 0.19, 0.29, -0.04, 0.04, -0.19, -0.11, -0.34].map((x, i) =>
      [(x + (i ? (fx.rand.next() - 0.5) * 0.15 : 0)) * sign * spread * k * 1.55, h * i / 12]);
    // Lift the main bolt into 3D space while anchoring its base on the horizon (z = 0) and preserving 2D RNG order.
    const nodes3: Point3[] = nodes.map(([x, y], i) => [
      x,
      y,
      i ? (Math.sin(i * 1.15 + phase) * 0.42 + (x / Math.max(k * spread * 1.55, 0.1)) * 0.35) * spread * k * Math.min(1, i / 2) : 0,
    ]);
    const mirror = (x: number, y: number, u: number): Point3 => {
      const ripple = Math.sin(42 * y / h - u * 4 + phase) + 0.48 * Math.sin(89 * y / h + u * 3);
      const ry = -y * depth;
      return [x + waveAmp * k * ripple * Math.min(1, 5 * y / h), ry, -ry * panZ + 0.02];
    };

    // Each row shares its zigzag rim with the next. The near plates slope forward toward the viewer on the wet salt pan.
    for (let row = 0; row < 3; row++) {
      const far = [0.045, 0.195, 0.49][row]!;
      const near = [0.195, 0.49, 0.94][row]!;
      const count = 4 - row;
      const rim: Point3[] = [];
      for (let j = -count; j < count; j++) {
        const a = j / count;
        const b = (j + 0.5) / count;
        const lower = far + (near - far) * (0.29 + fx.rand.next() * 0.15);
        rim.push([a * w, -far * d, far * d * panZ], [b * w, -lower * d, lower * d * panZ]);
        const weight = pen * (0.23 + row * 0.07) * (0.8 + fx.rand.next() * 0.4);
        const end = row === 2 ? b * 1.14 : Math.round(b * (count - 1)) / (count - 1);
        fx.ribbon({ name: 'saltCrust', at: 0.04, dur: afterglow, segments: 2,
          path: (s): Point3 => {
            const ry = -(lower + (near - lower) * s) * d;
            return [(b + (end - b) * s) * w, ry, -ry * panZ];
          },
          width: u => weight * sheen(u), color: ['accent', 'secondary'], glow: 0.12,
          taper: s => row === 2 ? 1 - s : 1 - s * 0.4 });
      }
      rim.push([w, -far * d, far * d * panZ]);
      fx.ribbon({ name: 'saltCrust', at: 0.04, dur: afterglow, segments: count * 8, path: s => sample3(rim, s),
        width: u => pen * (0.32 + 0.07 * row) * sheen(u), color: ['secondary', 'accent', 'secondary'], glow: 0.18,
        taper: s => edge(s) * (0.48 + 0.52 * Math.abs(Math.sin(s * 3 * Math.PI))) });
    }
    fx.ribbon({ name: 'horizon', dur: afterglow + 0.04, path: (s): Point3 => [(2 * s - 1) * w, 0, 0],
      width: u => pen * 0.7 * Math.sqrt(sheen(u)), color: ['secondary', 'primary', 'core', 'primary', 'secondary'], taper: edge, glow: 0.55 });

    const flare = keys([0, 0.12], [0.19, 1], [0.46, 0.6], [0.95, 0]);
    fx.ribbon({ name: 'horizon', at: 0.027, dur: airTime * 0.54,
      path: (s, u): Point3 => [(2 * s - 1) * w * (0.14 + 0.32 * u), 0, 0.02],
      width: u => pen * 1.65 * flare(u), taper: s => (1 - Math.abs(s * 2 - 1)) ** 3,
      color: ['accent', 'core', 'accent'], glow: 0.72 });
    for (let n = 0; n <= Math.round(forks); n++) {
      const branch: Point3[] = [];
      if (n) {
        const parentIdx = [9, 8, 6, 11, 3][n - 1]!;
        const [x, y, z0] = nodes3[parentIdx]!;
        const side = sign * (n === 1 || n === 3 ? 1 : -1);
        const zSide = n === 1 || n === 4 ? 1 : -1;
        const length = k * spread * (0.89 + fx.rand.next() * 0.45) * (n > 3 ? 0.63 : 1);
        for (let i = 0; i <= 6; i++) {
          const z = i / 6;
          branch.push([
            x + side * length * (z + (i % 2) * 0.13),
            y * (1 - 0.51 * z) + (i ? (fx.rand.next() - 0.5) * 0.14 * h : 0),
            z0 + zSide * 0.5 * length * z + (i ? Math.sin(i * 1.9 + n + phase) * 0.08 * k : 0),
          ]);
        }
      }
      const line = n ? branch : nodes3;
      const taper = (s: number) => n ? (1 - s) ** 0.68 : 1 - 0.64 * s ** 5;
      const gauge = pen * (n ? 0.52 : 1);
      const sky = (s: number) => sample3(line, s);
      const reflection = (s: number, u: number) => {
        const [x, y] = sky(s);
        return mirror(x, y, u);
      };
      fx.ribbon({ name: 'reflection', at: 0.04, dur: afterglow, path: reflection,
        width: u => gauge * 1.33 * sheen(u), taper: s => taper(s) * (0.76 + 0.24 * Math.cos(s * 48)),
        color: ['primary', 'accent', 'secondary'], glow: 0.38 });
      fx.ribbon({ name: 'bolt', dur: airTime, segments: n ? 12 : 24, path: sky, width: u => gauge * 1.38 * strike(u),
        taper, color: n ? ['primary', 'accent'] : ['primary', 'secondary', 'primary'], glow: 0.48 });
      if (!n) {
        fx.ribbon({ name: 'bolt', dur: airTime, segments: n ? 12 : 24, path: sky, width: u => gauge * 0.58 * strike(u), taper, color: 'core', glow: 0.75 });
        fx.ribbon({ name: 'reflection', at: 0.04, dur: afterglow, path: reflection,
          width: u => gauge * 0.45 * sheen(u), taper, color: ['core', 'primary'], glow: 0.48 });
      }
    }
    for (let i = 0; i < 8; i++) {
      const t = (i + 0.35 + fx.rand.next() * 0.4) / 9;
      const [x, y] = sample(nodes, t);
      const half = w * (0.06 + 0.11 * fx.rand.next()) * (1.22 - t * 0.56);
      fx.ribbon({ name: 'glints', segments: 8, at: 0.045 + t * 0.08, dur: afterglow * 0.9,
        path: (s, u): Point3 => {
          const [mx, my, mz] = mirror(x, y, u);
          return [mx + (s * 2 - 1) * half, my, mz + 0.015];
        },
        width: u => pen * 0.36 * sheen(u), taper: edge, color: ['accent', 'core', 'primary'], glow: 0.58 });
    }
    fx.feel({ shake: 0.055 });
    fx.sound('thunder', { at: 0.19, volume: 0.46, pitch: 0.79 });
  },
});
