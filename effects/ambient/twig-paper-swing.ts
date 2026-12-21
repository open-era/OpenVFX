import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';

type Point = [number, number, number];
type Knob = 'span' | 'leafSize' | 'cord' | 'length' | 'width' | 'swing' | 'curl' | 'seal';
const tau = 2 * Math.PI;
const close = {
  size: (u: number) => Math.max(0, 1 - u * 1.3) ** 1.6,
  alpha: (u: number) => Math.max(0, 1 - 2 * u * u),
};

function build(fx: Fx<Knob>) {
  const { span, leafSize, cord, length, width, swing, curl, seal } = fx.p as Record<Knob, number>;
  const phase = fx.rand.range(0, tau);
  const breeze = fx.rand.range(0, tau);
  const motion = fx.reduced ? 0.13 : Math.sqrt(fx.intensity);
  const beat = (u: number) => tau * u + phase;
  const wave = (u: number) => motion * Math.sin(2 * beat(u) + breeze);
  // Depth: the twig sways gently in z, and the cord and paper swing in a plane tilted
  // about the vertical so the hanging strip turns out of the flat view into space.
  const swayZ = (u: number) => motion * Math.sin(beat(u) + breeze * 0.5 + 0.8);
  const flexZ = (x: number, u: number) => 0.032 * x * Math.abs(x) * swayZ(u);
  const tiltZ = (u: number) => swing * motion * (0.62 * Math.sin(beat(u) + 0.85) + 0.13 * Math.sin(2 * beat(u) + breeze + 0.6));
  const band = { close, head: 1, tail: 0, glow: 0, taper: () => 1 };

  // The fork and its leaf stems share the same joints. The tie sits at the origin.
  // Each joint also carries a depth so the bough runs from the back left through the
  // tie and forks forward, the spur arm reaching back and the bud arm coming forward.
  const wood = (x: number, y: number, z: number): Point => [x * span, y * span, z * span];
  const flex = (x: number, u: number) => 0.044 * x * Math.abs(x) * wave(u);
  const limb = (a: Point, b: Point, thick: number, tip: number) => {
    fx.ribbon({ ...band, name: 'twig', segments: 5, width: thick * span,
      path: (s, u) => {
        const x = a[0] + s * (b[0] - a[0]);
        const y = a[1] + s * (b[1] - a[1]) + flex(x, u);
        const z = a[2] + s * (b[2] - a[2]) + flexZ(x, u);
        return [x, y, z];
      },
      taper: s => 1 - s * (1 - tip / thick), color: 'secondary' });
  };
  const base = wood(-0.94, -0.13, -0.3), joint = wood(-0.51, 0.035, -0.16), fork = wood(0.45, 0.145, 0.2);
  const tip = wood(0.87, 0.12, 0.44), bud = wood(0.66, 0.38, 0.34), spur = wood(-0.68, 0.28, -0.34);
  limb(base, joint, 0.112, 0.087);
  limb(joint, [0, 0, 0], 0.09, 0.074);
  limb([0, 0, 0], fork, 0.079, 0.051);
  limb(fork, tip, 0.058, 0.031);
  limb(fork, bud, 0.052, 0.032);
  limb(joint, spur, 0.064, 0.036);
  limb(wood(-0.35, 0.026, -0.1), wood(-0.23, 0.17, -0.24), 0.041, 0.014);

  const leaf = (root: Point, angle: number, scale: number, lean: number) => {
    const len = leafSize * scale;
    const blade = (s: number, u: number): Point => {
      const a = angle + 0.17 * wave(u) + 0.28 * s;
      const flutter = 0.24 * motion * Math.sin(2 * beat(u) + breeze + angle * 1.7) * s;
      return [
        root[0] + len * s * Math.cos(a),
        root[1] + flex(root[0], u) + len * s * Math.sin(a),
        root[2] + flexZ(root[0], u) + len * s * (lean + flutter) + 0.16 * len * s * s * lean,
      ];
    };
    fx.ribbon({ ...band, name: 'leaves', width: len * 0.44, segments: 12, path: blade,
      taper: s => Math.sin(Math.PI * s) ** 0.78, color: ['primary', 'accent', 'accent'] });
    fx.ribbon({ ...band, name: 'leaves', width: len * 0.062, segments: 6,
      path: (s, u) => blade(s * 0.84, u), taper: s => 1 - s, color: 'secondary' });
  };
  leaf(bud, 0.27, 1, 0.46);
  leaf(bud, 1.52, 0.71, -0.28);
  leaf(tip, -0.92, 0.83, 0.42);
  leaf(spur, 2.56, 0.9, -0.42);

  // Rotate the cord first; the sheet trails it on the return stroke. Distances
  // along the sheet and across its face keep the printed seal on the paper.
  const tilt = (u: number) => swing * motion * (0.81 * Math.sin(beat(u)) + 0.19 * Math.sin(2 * beat(u) + breeze));
  const tie = (s: number, u: number): Point => [
    cord * s * Math.sin(tilt(u)), -cord * s * Math.cos(tilt(u)),
    cord * s * Math.sin(tiltZ(u)) + 0.012 * s * motion * Math.sin(beat(u) + breeze),
  ];
  const face = (s: number, x: number, u: number): Point => {
    const [ox, oy] = tie(1, u);
    const a = tilt(u) - 0.26 * swing * motion * Math.cos(beat(u));
    const v = s - 0.07;
    const ripple = 2 * beat(u) - 2.5 * s + breeze;
    const bend = curl * motion * v * v * Math.sin(ripple);
    const slope = curl * motion * v * (2 * Math.sin(ripple) - 2.5 * v * Math.cos(ripple));
    const offset = x * width / Math.hypot(1, slope);
    const y = length * v - slope * offset;
    const across = offset + length * bend;
    // The sheet hangs from the eyelet in the cord's tilted plane, curls its free end
    // forward and back with the same ripple, and rides a slow billow along its length.
    const zSwing = (cord + length * v) * Math.sin(tiltZ(u));
    const zCurl = length * 1.35 * curl * motion * v * v * Math.sin(ripple + 0.7);
    const zBillow = 0.095 * motion * Math.sin(2 * beat(u) - 2.2 * s + breeze + 0.4) * (0.35 + s);
    return [ox + Math.sin(a) * y + Math.cos(a) * across, oy - Math.cos(a) * y + Math.sin(a) * across, zSwing + zCurl + zBillow];
  };
  fx.ribbon({ ...band, name: 'cord', segments: 6, path: tie, width: 0.065, color: 'secondary' });
  fx.ribbon({ ...band, name: 'cord', segments: 6, path: tie, width: 0.041, color: 'accent' });
  for (const sign of [-1, 1]) {
    fx.ribbon({ ...band, name: 'cord', segments: 6, width: 0.042, color: 'accent',
      path: s => [sign * (0.045 - 0.037 * s), span * (0.069 - 0.14 * s), sign * 0.05 * span * (1 - 2 * s)] });
  }
  fx.ribbon({ ...band, name: 'paper', segments: 24, path: (s, u) => face(s, 0, u),
    width: width * 1.09, color: 'secondary' });
  fx.ribbon({ ...band, name: 'paper', segments: 24, path: (s, u) => face(s, 0, u),
    width, color: ['primary', 'core', 'core', 'primary'] });
  // Transverse rules vanish before the shrinking sheet can leave their ends exposed.
  const ruleClose = { alpha: close.alpha, size: (u: number) => Math.max(0, 1 - 6 * u) ** 2 };
  for (const level of [0.16, 0.84, 0.9]) {
    fx.ribbon({ ...band, close: ruleClose, name: 'print', segments: 4, width: width * (level === 0.84 ? 0.13 : 0.058),
      path: (s, u) => face(level, (s - 0.5) * 0.94, u), color: 'secondary' });
  }
  const stamp = (s: number, u: number) => face(0.48 + (s - 0.5) * seal * width * 1.45 / length, 0, u);
  fx.ribbon({ ...band, name: 'print', segments: 8, width: seal * width, path: stamp,
    taper: s => 1 - Math.abs(2 * s - 1), color: 'accent' });
  fx.ribbon({ ...band, name: 'print', segments: 8, width: seal * width * 0.48,
    path: (s, u) => stamp(0.26 + 0.48 * s, u), taper: s => 1 - Math.abs(2 * s - 1), color: 'secondary' });
  fx.ribbon({ ...band, name: 'cord', segments: 16, width: width * 0.081, color: 'secondary',
    path: (s, u) => face(0.07 + 0.074 * width * Math.cos(tau * s) / length, 0.074 * Math.sin(tau * s), u) });
  fx.ribbon({ ...band, name: 'cord', segments: 4, width: 0.027, color: 'accent', path: (s, u) => tie(0.5 + 0.5 * s, u) });
  fx.sound('sweep', { pitch: 1.6, volume: 0.14 });
}

export default defineEffect({
  id: 'ambient.twig-paper-swing', title: 'Paper strip swinging on a twig', category: 'ambient',
  use: 'Place the knot at a branch tip to hang a paper wish that swings in the breeze.',
  find: {
    en: ['paper strip swinging on twig', 'paper wish on a branch', 'swaying prayer slip', 'hanging paper charm', 'wind blown wish tag'],
    zh: ['树枝上摇摆的纸条', '随风飘动的许愿签', '挂在枝头的祈福纸签', '树梢纸条'],
  },
  events: ['ambient.dust'], kind: 'strips', objects: ['twig', 'leaves'],
  timing: 'loop', duration: 3, release: 0.44, center: [0, -0.62], extent: 1.64, extentMax: 2.16,
  params: {
    span: { default: 1.28, min: 0.86, max: 1.6, about: 'Spread of the forked twig on either side of the tie.' },
    leafSize: { default: 0.39, min: 0.2, max: 0.56, about: 'Length of the largest leaf.' },
    cord: { default: 0.41, min: 0.26, max: 0.61, about: 'Distance from the branch to the eyelet.' },
    length: { default: 1.56, min: 1.08, max: 1.93, about: 'Length of the paper strip.' },
    width: { default: 0.4, min: 0.27, max: 0.52, about: 'Width of the paper across its face.' },
    swing: { default: 0.56, min: 0.16, max: 0.84, about: 'Angular excursion of the hanging string in radians.' },
    curl: { default: 0.095, min: 0.025, max: 0.17, about: 'Sideways bend of the free end as the breeze turns.' },
    seal: { default: 0.68, min: 0.38, max: 0.85, about: 'Width of the printed diamond relative to the paper.' },
  },
  variants: {
    festival: { about: 'A broad vermilion wish with a large gold seal among fresh leaves.', colors: ['#e74432', '#732333', '#ffcf58', '#ff8362'], params: { width: 0.51, seal: 0.84, leafSize: 0.52 }, parts: { leaves: { colors: '#68bb66' } } },
    gust: { about: 'A long narrow slip whips across a bare twig in a brisk wind.', speed: 1.42, params: { swing: 0.81, length: 1.83, curl: 0.16, width: 0.29 }, parts: { leaves: { off: true } } },
    quiet: { about: 'A short unprinted slip sways slowly on a long thread.', speed: 0.72, params: { cord: 0.59, swing: 0.21, length: 1.12, span: 0.98 }, parts: { print: { off: true } } },
    orderSlip: { about: 'A cream printed order slip with red ink swings close under a metal clip.', colors: ['#f6edda', '#3a3a40', '#d13b2e', '#fffbf2'], speed: 1.02, params: { cord: 0.3, length: 1.5, width: 0.44, swing: 0.46, curl: 0.075, seal: 0.6 }, parts: { twig: { off: true }, leaves: { off: true }, cord: { colors: '#939da8' } } },
  },
  build, reduced: build,
});
