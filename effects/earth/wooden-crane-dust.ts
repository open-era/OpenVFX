import { defineEffect, keys } from '../../core/index.ts';

type Point = [number, number];
type Beam = (s: number, u: number) => Point;
type Paint = 'primary' | 'secondary' | 'accent' | 'core';

export default defineEffect({
  id: 'earth.wooden-crane-dust', category: 'earth', title: 'Wooden crane shaking off dust',
  use: 'Place at the foot of a timber crane when a sudden load jolts its jib and shakes dust from the joints.',
  find: {
    en: ['wooden crane shaking off dust', 'timber hoist shudder', 'dust falling from a crane boom', 'old dock crane rattling'],
    zh: ['木制起重机抖落灰尘', '木吊车震动扬尘', '码头吊臂落灰', '吊钩摇摆'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.95,
  center: [0.75, 2], extent: 2.85, extentMax: 3.5,
  kind: 'grains', objects: ['footing', 'timbers', 'rigging', 'hook'],
  params: {
    reach: { default: 2.85, min: 2.2, max: 3.35, about: 'Length of the jib forward of the mast.' },
    timber: { default: 0.25, min: 0.18, max: 0.34, about: 'Thickness of the squared beams.' },
    jolt: { default: 0.22, min: 0.07, max: 0.36, about: 'Sideways travel of the mast at its crown.' },
    drop: { default: 1.62, min: 1, max: 2.1, about: 'Length of free rope below the end pulley.' },
    swing: { default: 0.32, min: 0.1, max: 0.48, about: 'Initial swing angle of the suspended hook in radians.' },
    count: { default: 96, min: 42, max: 168, about: 'Amount of grit dislodged along the boom.' },
    radius: { default: 0.23, min: 0.13, max: 0.33, about: 'Size of the rolling powder tufts.' },
    speed: { default: 1.65, min: 0.85, max: 2.3, about: 'Speed of dust leaving the joints.' },
    settle: { default: 6, min: 3, max: 8.5, about: 'Downward acceleration of the loose grains.' },
  },
  variants: {
    dockside: { about: 'Sunlit oak, tarred rope and a long chain for a working quay.',
      colors: ['#c08246', '#653a26', '#efd190', '#fff2ce'], params: { drop: 2.05, reach: 3.2, timber: 0.29 } },
    seized: { about: 'A jammed winch kicks hard and releases thick clouds of old powder.',
      params: { jolt: 0.35, swing: 0.46, count: 160, radius: 0.31, speed: 2.1 }, speed: 1.14 },
    handHoist: { about: 'A small, short-armed hoist gives a gentle shake and sheds a few crumbs.',
      scale: 0.78, params: { reach: 2.22, timber: 0.2, jolt: 0.1, drop: 1.12, count: 48, radius: 0.14 } },
  },
  build(fx) {
    const { reach, timber, jolt, drop, swing, count, radius, speed, settle } = fx.p as
      Record<'reach' | 'timber' | 'jolt' | 'drop' | 'swing' | 'count' | 'radius' | 'speed' | 'settle', number>;
    const calm = fx.reduced ? 0.22 : 1;
    const kick = calm * Math.sqrt(fx.intensity);
    const rate = fx.rand.range(27, 32);
    const sign = fx.rand.next() < 0.5 ? -1 : 1;
    const frameLife = 1.82;
    const body = keys([0, 0.12], [0.05, 1], [0.74, 1], [0.87, 0.78], [1, 0]);
    const coverage = keys([0, 0.6], [0.05, 1], [0.88, 1], [1, 0]);
    const tremor = (t: number) => {
      const a = Math.max(0, t - 0.12), b = Math.max(0, t - 0.45);
      return sign * kick * jolt * (Math.sin(rate * a) * Math.exp(-3.6 * a) - 0.63 * Math.sin(rate * b) * Math.exp(-5 * b));
    };
    // All mortises follow the same shearing frame. The boom also rocks around its pin.
    const frame = (x: number, y: number, u: number): Point => {
      const t = u * frameLife;
      return [x + y * 0.25 * tremor(t), y + 0.32 * x * tremor(t - 0.035)];
    };
    const level = (x: number) => 2.74 + 0.15 * x;
    const beam = (x: number, y: number, X: number, Y: number): Beam =>
      (s, u) => frame(x + (X - x) * s, y + (Y - y) * s, u);
    const band = (name: string, path: Beam, width: number, color: Paint, segments = 3, ground = false) => {
      fx.ribbon({ dur: frameLife, alpha: coverage,name, path, width: u => width * body(u), color, taper: () => 1, segments, glow: 0,
        ...(ground ? { space: 'ground' as const } : {}) });
    };
    // Two runners and transverse sleepers put the frame on a footprint, not a single pivot.
    for (const side of [-1, 1]) {
      band('footing', s => [side * 0.86, 1.06 * (s - 0.5)], timber, 'secondary', 3, true);
      band('footing', s => [2.24 * (s - 0.5), side * 0.38], timber * 0.63, 'primary', 3, true);
    }
    const wood = (x: number, y: number, X: number, Y: number, w: number) => {
      const length = Math.hypot(Y - y, X - x);
      const dx = -(Y - y) * w / length, dy = (X - x) * w / length;
      const path = beam(x, y, X, Y);
      band('timbers', path, w, 'secondary');
      band('timbers', beam(x + dx * 0.11, y + dy * 0.11, X + dx * 0.11, Y + dy * 0.11), w * 0.72, 'primary');
      const knot = fx.rand.range(0.24, 0.76);
      band('timbers', (s, u) => {
        const f = 0.05 + s * 0.89, grain = 0.19 - 0.16 * Math.exp(-170 * (f - knot) ** 2);
        return frame(x + (X - x) * f + dx * grain, y + (Y - y) * f + dy * grain, u);
      }, w * 0.105, 'accent', 12);
    };
    const tip = reach - 0.12;
    band('rigging', beam(-1.13, level(-1.13), 0, 3.93), 0.052, 'accent');
    band('rigging', beam(0, 3.93, tip, level(tip)), 0.058, 'accent');
    wood(-0.89, 0.08, 0, 1.39, timber * 0.69);
    wood(0, 1.39, 0.89, 0.08, timber * 0.69);
    wood(0, 1.47, reach * 0.61, level(reach * 0.61), timber * 0.76);
    wood(0, 0, 0, 4.1, timber * 1.24);
    wood(-1.23, level(-1.23), reach, level(reach), timber);
    wood(-1.13, 0.09, 1.13, 0.09, timber * 0.84);
    // Rope lashings at the heel and crown, and a sheave around each axle.
    for (const y of [0.34, 1.36, 3.88]) {
      for (const offset of [-0.05, 0.05]) band('rigging', beam(-timber * 0.7, y + offset, timber * 0.7, y + offset + 0.025), 0.066, 'accent');
    }
    for (const x of [0, tip]) {
      const wheel = (r: number): Beam => (s, u) => frame(x + r * Math.cos(s * 2 * Math.PI), level(x) + r * Math.sin(s * 2 * Math.PI), u);
      band('rigging', wheel(0.117), 0.16, 'secondary', 18);
      band('rigging', wheel(0.126), 0.054, 'accent', 18);
      band('rigging', wheel(0.035), 0.07, 'core', 12);
    }
    // The line lags the first kick; the hook turns with the line rather than sliding under it.
    const hanging = (x: number, down: number, u: number): Point => {
      const t = Math.max(0, u * frameLife - 0.15);
      const theta = sign * swing * kick * Math.sin(9 * t / Math.sqrt(drop)) * Math.exp(-1.6 * t);
      const [px, py] = frame(tip, level(tip), u);
      return [px + x * Math.cos(theta) + down * Math.sin(theta), py + x * Math.sin(theta) - down * Math.cos(theta)];
    };
    band('hook', (s, u) => hanging(0, 0.12 + (drop - 0.12) * s, u), 0.056, 'accent');
    band('hook', (s, u) => hanging(0, drop - 0.1 + 0.23 * s, u), 0.21, 'secondary');
    band('hook', (s, u) => hanging(0, drop - 0.06 + 0.09 * s, u), 0.23, 'accent');
    fx.ribbon({ dur: frameLife, alpha: coverage,name: 'hook', color: 'core', glow: 0, segments: 24,
      width: u => 0.105 * body(u), taper: s => 1 - 0.79 * s ** 6,
      path: (s, u) => {
        if (s < 0.25) return hanging(0, drop + 0.09 + 0.88 * s, u);
        const a = (s - 0.25) * 4.95;
        return hanging(0.15 * (Math.cos(a) - 1), drop + 0.31 + 0.15 * Math.sin(a), u);
      },
    });

    // A travelling shock lifts powder from the upper edge, then heavier grit rains through it.
    const softness = fx.look.edge;
    const tuft = radius * (1 + 0.68 * softness);
    const joints = [-1.04, -0.16, reach * fx.rand.range(0.19, 0.39), reach * 0.6, tip, 0];
    for (let i = 0; i < joints.length; i++) {
      const x = joints[i]!;
      const at = (i === 5 ? 0.49 : 0.15 + i * 0.048) + fx.rand.range(0, 0.025);
      const [px, py] = frame(x, i === 5 ? 1.45 : level(x) + timber * 0.4, at / frameLife);
      const side = i % 2 ? -1 : 1;
      const v = speed * (fx.reduced ? 0.54 : 1) * fx.rand.range(0.84, 1.08);
      const source = { shape: 'box' as const, at: [px, py, 0] as const, w: i === 5 ? 0.36 : 0.67, h: 0.15, d: timber * 1.6 };
      fx.field({ name: 'powder', at, from3d: source, sprite: 'puff', count: count * fx.intensity / 15,
        emit: 0.14, life: [0.64, 1.16], dir: 1.57 + side * 0.77, spread: 2.14, tilt: 0.36 * side,
        speed: [0.54 * v, v], drag: 2.25, gravity: settle * 0.51, flow: { strength: 0.17 * calm, scale: 0.48, z: 0.21 },
        size: [tuft * 0.58, tuft * 1.35], sizeOver: keys([0, 0.16], [0.38, 1], [0.67, 0.88], [1, 0]),
        alpha: 0.57 + 0.27 * softness, alphaOver: u => 1 - u * u, color: ['core', 'accent', 'primary', 'secondary'], glow: 0 });
      fx.field({ name: 'grit', at: at + 0.045, from3d: source, sprite: 'mote', count: count * fx.intensity / 6,
        emit: 0.17, life: [0.42, i === 5 ? 0.62 : 0.94], dir: 1.57 - side * 0.6, spread: 3.1, tilt: -0.29 * side,
        speed: [0.36 * v, v * 1.32], gravity: settle, drag: 0.92, spin: [-4, 4],
        size: [0.032, 0.074], sizeOver: keys([0, 0.4], [0.12, 1], [0.61, 0.9], [1, 0]),
        color: ['core', 'accent', 'secondary'], glow: 0.08 });
    }
    fx.feel({ at: 0.12, shake: jolt * 0.38 });
    fx.sound('hit', { at: 0.12, pitch: 0.72, volume: 0.53 });
    fx.sound('hit', { at: 0.45, pitch: 1.12, volume: 0.26 });
  },
});
