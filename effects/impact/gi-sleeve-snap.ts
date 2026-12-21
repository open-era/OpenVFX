import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { giSleeve } from '../../shapes/gi-sleeve.ts';

type Control = 'reach' | 'opening' | 'windup' | 'flare' | 'rays' | 'weight' | 'lint';

function pose(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { reach, opening, windup, flare, rays, weight, lint } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const motion = calm ? 0.26 : 1;
    const snap = windup / 0.43;
    const reachOut = keys([0, 0.14], [snap * 0.43, 0], [snap, 1], [snap + 0.14, 0.88], [0.74, 0.86], [1, 0.51]);
    const clothSize = keys([0, 0.28], [0.15, 0.91], [snap, 1], [0.63, 1], [0.83, 0.62], [1, 0]);
    const tip = (u: number) => (reachOut(u) - 1) * motion * reach;
    const length = (u: number) => k * clothSize(u) * (1.06 + 0.53 * tip(u));
    const lift = (u: number) => motion * (0.12 * Math.sin(u * Math.PI * 2) - 0.07);
    // 3D-first: the sleeve is an upright cloth panel in space, yawed so the cuff and fist come toward the
    // viewer and the trailing hem recedes, then lunging toward the viewer on the snap. The pressure ribbons
    // follow that yawed plane and peel around it in depth, the crack fan cones into depth at the wrist, and
    // the fibres scatter through depth. Flat hosts ignore z and facing, so the 2D sheet stays the drawing.
    const PLANE_Z = 0.20;
    const centreX = (u: number) => k * tip(u) - 0.305 * length(u);
    const sleeveZ = (u: number) => k * (0.30 * (reachOut(u) - 0.42) * motion);
    const sleeveDepth = (x: number, u: number) => sleeveZ(u) + PLANE_Z * (x - centreX(u));

    // The pressure trails separate from the upper and lower edges as the cuff opens.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'slipstream', at: windup * 0.38, dur: 0.25, segments: 18,
        path: (s, u): [number, number, number] => {
          const x = k * (-1.44 + s * (1.42 + 0.34 * motion * u));
          return [x,
            k * side * (0.32 * opening + 0.17 * (1 - s) + flare * motion * u * 0.31 + 0.07 * Math.sin(s * 5 - u * 4)),
            sleeveDepth(x, u) + k * (side * 0.20 * s * motion + 0.18 * Math.sin(Math.PI * s) * motion)];
        },
        head: ramp(0.1, 1, ease.outCubic), tail: u => u * u,
        width: u => k * weight * 0.105 * (1 - u * u), taper: s => Math.sin(Math.PI * s),
        color: ['secondary', 'primary', 'core'], glow: 0.25,
      });
    }
    fx.shape(giSleeve, {
      name: 'sleeve', dur: 0.43,
      pos: (u): [number, number, number] => [centreX(u), -0.12 * k * clothSize(u) * lift(u), sleeveZ(u)],
      facing: [-0.198, 0.099, 0.975],
      size: [length, u => 0.74 * k * clothSize(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        slack: u => motion * (1 - reachOut(u) + 0.2 * Math.sin(19 * u)), bend: lift,
        opening: u => opening * (0.83 + motion * 0.29 * Math.exp(-85 * (u - snap - 0.05) ** 2)),
      },
    });

    for (const side of [-1, 1]) {
      const n = Math.round(rays);
      for (let i = 0; i < n; i++) {
        const a = (i + 0.5) / n;
        const dx = 1.91 * (a - 0.49);
        const dy = side * (0.94 - Math.abs(dx) * 0.28);
        const central = i === Math.floor(n / 2);
        const span = flare * fx.rand.range(0.78, 1.1) * (central ? 1.22 : 0.86);
        fx.ribbon({
          name: 'crack', at: windup + 0.008 * i, dur: 0.19, segments: 8,
          path: (s, u): [number, number, number] => {
            const d = span * (s + motion * 0.18 * u * u) * (calm ? 0.68 : 1);
            const kink = s < 0.375 ? 0.105 * s : -0.063 * (1 - s);
            return [k * (0.04 + dx * d + kink), k * (side * 0.26 * opening + dy * d),
              sleeveDepth(k * 0.04, u) + k * (dx * d * 1.25 * motion + side * 0.16 * d * motion)];
          },
          head: ramp(0.32, 1, ease.outCubic), tail: u => u * u * u,
          width: u => weight * k * (central ? 0.163 : 0.132) * (1 - u * u),
          taper: s => Math.min(s * 6, 1.34 * (1 - s)),
          color: central ? ['secondary', 'accent'] : ['secondary', 'primary'], glow: 0.16,
        });
      }
      fx.sprites({
        name: 'fibres', at: windup + 0.015, emit: 0.035, sprite: 'spark', count: Math.round(lint * fx.intensity),
        from: { shape: 'point', at: [0, side * k * 0.32 * opening] },
        life: [0.18, 0.32], dir: side * 1.26, spread: 1.04, speed: [2 * motion, 5.2 * motion],
        drag: 4.8, gravity: 3.5, size: [0.024 * k, 0.049 * k], aspect: [1.5, 3.4], sizeOver: fall(0.15),
        depthOffset: p => k * (0.12 + (p.r[3] - 0.5) * 1.35 * p.u),
        color: ['core', 'accent', 'secondary'], glow: 0.35,
      });
    }
    fx.feel({ at: windup, shake: 0.085, hitstop: 21 });
    fx.sound('hit', { at: windup, volume: 0.56, pitch: 1.48 });
  };
}

export default defineEffect({
  id: 'impact.gi-sleeve-snap', title: 'Gi sleeve snap', category: 'impact',
  use: 'Place at the extended wrist facing along a punch to show a loose martial arts sleeve snapping taut.',
  find: {
    en: ['martial arts sleeve snapping', 'karate gi cuff snap', 'uniform sleeve whip', 'punch cloth crack', 'fabric flick'],
    zh: ['武术甩袖', '空手道道服袖口炸响', '出拳抖袖', '衣袖破风', '拳风'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 0.56, kind: 'strips', objects: ['sleeve'],
  extent: 1.58, extentMax: 1.95, center: [-0.25, 0],
  params: {
    reach: { default: 0.79, min: 0.38, max: 1.13, about: 'How far the wrist pulls back before the punch.' },
    opening: { default: 1, min: 0.78, max: 1.2, about: 'Width of the sleeve and its cuff.' },
    windup: { default: 0.14, min: 0.105, max: 0.18, about: 'Seconds until the cloth pulls tight.' },
    flare: { default: 0.72, min: 0.42, max: 1.04, about: 'Length of the pressure marks off the hem.' },
    rays: { default: 3, min: 2, max: 5, about: 'Number of snap marks on each side of the wrist.' },
    weight: { default: 1, min: 0.58, max: 1.65, about: 'Thickness of the slipstream and crack marks.' },
    lint: { default: 6, min: 2, max: 13, about: 'Loose cotton fibres cast off each edge.' },
  },
  variants: {
    quickJab: { about: 'A short, neat cuff flick for a fast probing jab.', speed: 1.35, params: { reach: 0.42, opening: 0.8, flare: 0.45, lint: 2, rays: 2 } },
    heavyCanvas: { about: 'A broad, stiff training sleeve cracks after a long windup.', params: { windup: 0.18, opening: 1.18, reach: 1.1, weight: 1.54, flare: 0.97, lint: 12 } },
    silk: { about: 'Fine gold lines fan from a flowing red demonstration sleeve.', colors: ['#d33642', '#501d44', '#ffcc66'], params: { rays: 5, weight: 0.61, opening: 1.14 }, parts: { fibres: { off: true } } },
  },
  build: pose(false), reduced: pose(true),
});
