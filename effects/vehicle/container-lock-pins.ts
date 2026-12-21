import { defineEffect } from '../../core/index.ts';

type Paint = 'primary' | 'secondary' | 'accent' | 'core' | 'good' | 'gold' | 'ink';

function smooth(t: number) {
  const f = Math.min(1, Math.max(0, t));
  return f * f * (3 - 2 * f);
}

/** A closed box in mesh-local axes (right, away, up), faces wound outward. */
function boxSolid(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  const positions = [
    x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0,
    x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1,
  ];
  const indices = [
    0, 3, 2, 0, 2, 1, // bottom (-z)
    4, 5, 6, 4, 6, 7, // top (+z)
    0, 1, 5, 0, 5, 4, // back (-y)
    3, 7, 6, 3, 6, 2, // front (+y)
    0, 4, 7, 0, 7, 3, // left (-x)
    1, 2, 6, 1, 6, 5, // right (+x)
  ];
  return { kind: 'custom' as const, positions, indices };
}

export default defineEffect({
  id: 'vehicle.container-lock-pins',
  title: 'Container lock pins turning green',
  category: 'vehicle',
  use: 'Centre on a cargo container as the four twistlocks engage and their indicators turn green for lifting.',
  find: {
    en: ['container lock pins turning green', 'spreader twistlocks engaged', 'shipping container secured', 'cargo crane lock confirmation', 'four corner pin lights'],
    zh: ['集装箱锁销变绿', '吊具旋锁锁定', '货柜四角锁紧', '起重机锁定指示灯'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 1.65,
  extent: 2.25,
  extentMax: 2.85,
  center: [0, 1],
  kind: 'glow',
  objects: ['container', 'ribs', 'sockets'],
  params: {
    span: { default: 1.48, min: 1.12, max: 1.92, about: 'Horizontal distance from the centre to either pair of pins.' },
    rise: { default: 0.87, min: 0.66, max: 1.16, about: 'Height of the top pins above the centre of the container.' },
    ribs: { default: 9, min: 5, max: 14, about: 'Number of raised corrugations in the steel panel.' },
    pinSize: { default: 0.32, min: 0.24, max: 0.42, about: 'Half length of each twistlock head.' },
    stagger: { default: 0.105, min: 0.04, max: 0.16, about: 'Seconds between consecutive locks seating around the frame.' },
    travel: { default: 0.24, min: 0.14, max: 0.36, about: 'Seconds each pin takes to rotate into its keeper.' },
    pulse: { default: 1.7, min: 1.3, max: 2.05, about: 'Reach of the confirmation rays in pin lengths.' },
  },
  variants: {
    freight: { about: 'A long ribbed box with small locks that seat in quick succession.', params: { span: 1.91, rise: 0.72, ribs: 14, pinSize: 0.25, stagger: 0.05 }, speed: 1.2 },
    heavyLift: { about: 'Oversized fittings turn slowly on a tall, reinforced container.', params: { rise: 1.14, pinSize: 0.41, ribs: 6, travel: 0.35, pulse: 2 }, speed: 0.85 },
    overlay: { about: 'Show only the four locking pins and confirmation over existing cargo art.', objects: false, params: { stagger: 0.045, pinSize: 0.39 } },
  },
  build(fx) {
    const { span, rise, ribs, pinSize, stagger, travel, pulse } = fx.p as Record<'span' | 'rise' | 'ribs' | 'pinSize' | 'stagger' | 'travel' | 'pulse', number>;
    const k = Math.sqrt(fx.intensity);
    const size = (u: number) => k * smooth(u / 0.1) * smooth((0.975 - u) / 0.23);
    const finish = 0.16 + 3 * stagger + travel;
    const opacity = (u: number) => smooth((0.95 - u) / 0.105);
    const n = Math.round(ribs);
    const pitch = 2 * (span - 0.24) / n;
    const sheen = fx.rand.range(0.22, 0.42);
    // 3D-first: the container is a solid ribbed-steel box resting on the floor through the effect origin, its
    // painted panel on the front face. Four solid corner castings wrap its front corners and the sockets, lock
    // heads, confirmation rays and check sit at successive depths over that face. The 2D view is the front
    // projection of the same design, and the shift up by GROUND with centre [0, 1] keeps its framing unchanged.
    const GROUND = 1;
    const depth = 0.78 * span;
    const zFace = depth / 2 + 0.012;
    const zBlock = depth / 2 + 0.13;
    const zSock = zBlock + 0.01;
    const zPin = zSock + 0.014;
    const zCore = zPin + 0.008;
    const zRay = zSock + 0.03;
    const zCheck = zSock + 0.05;
    const bodyW = span * 2 + 0.26;
    const bodyH = rise * 2 + 0.26;

    // Solid container body: the box the painted panel wraps.
    fx.mesh({
      name: 'container', size: (u: number) => size(u), pos: [0, 0, GROUND],
      color: 'secondary', color2: 'primary', color3: 'accent', alpha: opacity, variation: 0, rim: 0.32, emissive: 0.04,
      geometry: {
        kind: 'extrude', depth, bevel: 0.025,
        outline: [
          [-bodyW / 2 + 0.02, -bodyH / 2 + 0.02], [bodyW / 2 - 0.02, -bodyH / 2 + 0.02],
          [bodyW / 2 - 0.02, bodyH / 2 - 0.02], [-bodyW / 2 + 0.02, bodyH / 2 - 0.02],
        ],
      },
      fallback: 'none',
    });
    // Four solid corner castings on the container's front corners; each is its own silhouette so the flat view
    // stays under its painted socket square.
    for (let i = 0; i < 4; i++) {
      const sx = i === 0 || i === 3 ? -1 : 1;
      const sy = i < 2 ? 1 : -1;
      const s = pinSize * 2.42;
      const bx = sx * span, by = sy * rise;
      const front = depth / 2 + 0.13, back = depth / 2 - 0.22;
      fx.mesh({
        name: 'sockets', size: (u: number) => size(u), pos: [0, 0, GROUND],
        color: 'accent', color2: 'ink', color3: 'core', alpha: opacity, variation: 0, rim: 0.55, emissive: 0.08,
        geometry: boxSolid(bx - s / 2, bx + s / 2, -front, -back, by - s / 2, by + s / 2),
        fallback: 'none',
      });
    }

    // Solid bands share the same entrance and exit transform, including the corner fittings.
    function band(name: string, color: Paint, x: number, y: number, w: number, h: number, z = zFace) {
      fx.ribbon({ alpha: opacity, name, color, taper: () => 1, segments: 2, glow: 0,
        path: (s, u) => [(x + (s - 0.5) * w) * size(u), GROUND + y * size(u), z * size(u)], width: u => h * size(u) });
    }
    band('container', 'ink', 0, 0, bodyW, bodyH);
    band('container', 'secondary', 0, 0, span * 2 + 0.15, rise * 2 + 0.15, zFace + 0.002);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * pitch;
      fx.ribbon({ alpha: opacity, name: 'ribs', color: 'primary', taper: () => 1, segments: 2, glow: 0,
        path: (s, u) => [x * size(u), GROUND + (s - 0.5) * (2 * rise - 0.18) * size(u), (zFace + 0.004) * size(u)],
        width: u => pitch * 0.64 * size(u) });
      fx.ribbon({ alpha: opacity, name: 'ribs', color: 'accent', taper: () => 1, segments: 2, glow: 0,
        path: (s, u) => [(x - pitch * 0.23) * size(u), GROUND + (s - 0.5) * (2 * rise - 0.18) * size(u), (zFace + 0.006) * size(u)],
        width: u => pitch * 0.17 * size(u) });
    }
    for (const side of [-1, 1]) {
      band('container', 'primary', 0, side * rise, span * 2, 0.16, zFace + 0.004);
      band('container', 'core', 0, side * rise + 0.06, span * 2, 0.035, zFace + 0.006);
      band('container', 'accent', side * (span - 0.07), 0, 0.13, rise * 2 - 0.16, zFace + 0.006);
    }
    band('container', 'core', -span * sheen, rise * 0.57, 0.37, 0.12, zFace + 0.008);

    for (let i = 0; i < 4; i++) {
      const sx = i === 0 || i === 3 ? -1 : 1;
      const sy = i < 2 ? 1 : -1;
      const x = sx * span, y = sy * rise, r = pinSize;
      const seat = 0.16 + i * stagger + travel;
      const turn = (u: number) => smooth(1 + (u * 1.65 - seat) / travel);
      const phase = (u: number) => (u * 1.65 - seat) / 0.32;
      const angle = (u: number) => sx * sy * Math.PI * 0.5 * (1 - turn(u));
      band('sockets', 'ink', x, y, r * 2.54, r * 2.54, zSock);
      band('sockets', 'accent', x, y, r * 2.28, r * 2.28, zSock + 0.002);
      band('sockets', 'ink', x, y, r * 1.22, r * 2.18, zSock + 0.004);
      // A sliding colour front travels down the T-head when its quarter turn ends.
      for (const locked of [false, true]) {
        const fill = (u: number) => smooth((phase(u) + 0.12) * 4);
        fx.ribbon({ alpha: opacity, name: 'pins', color: locked ? 'good' : 'gold', glow: locked ? 0.18 : 0, taper: () => 1, segments: 3,
          path: (s, u) => {
            const q = fill(u);
            const t = (2 * (locked ? s * q : q + s * (1 - q)) - 1) * r;
            return [(x + Math.cos(angle(u)) * t) * size(u), GROUND + (y + Math.sin(angle(u)) * t) * size(u), zPin * size(u)];
          }, width: u => (locked ? fill(u) > 0 : fill(u) < 1) ? r * size(u) * 1.12 : 0 });
      }
      band('pins', 'core', x, y, r * 0.4, r * 0.4, zCore);
      for (let j = -1; j <= 1; j++) {
        const a = Math.atan2(sy, sx) + j * 0.66 + fx.rand.range(-0.08, 0.08);
        fx.ribbon({ alpha: opacity, name: 'rays', color: 'good', taper: () => 1, segments: 2, glow: 0.6,
          path: (s, u) => {
            const t = smooth(phase(u));
            const d = r * (1.27 + (pulse - 1.27 + 0.34) * (t + s * (1 - t)));
            return [(x + d * Math.cos(a)) * size(u), GROUND + (y + d * Math.sin(a)) * size(u), zRay * size(u)];
          }, width: u => r * 0.24 * size(u) * Math.sin(Math.PI * smooth(phase(u))) });
      }
      fx.sound('hit', { at: seat, volume: 0.24, pitch: 0.85 + i * 0.12 });
    }
    // One continuous check strokes across the panel only after the last pin seats.
    for (const outline of [true, false]) {
      fx.ribbon({ alpha: opacity, name: 'confirmation', color: outline ? 'ink' : 'good', taper: () => 1, segments: 12, glow: 0,
        path: (s, u) => {
          const f = s * smooth((u * 1.65 - finish) / 0.16);
          const t = Math.min(1, f * 3), v = Math.max(0, (f * 3 - 1) / 2);
          return [(-0.51 + 0.34 * t + 0.7 * v) * size(u), GROUND + (0.01 - 0.34 * t + 0.74 * v) * size(u), (zCheck + (outline ? 0 : 0.002)) * size(u)];
        }, width: u => (outline ? 0.27 : 0.17) * size(u) * smooth((u * 1.65 - finish) / 0.065) });
    }
    fx.signal('locked', finish);
  },
});
