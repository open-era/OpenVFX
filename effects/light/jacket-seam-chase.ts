import { defineEffect } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { jacket, seamTip } from '../../shapes/light-jacket-seam-chase.ts';

const unit = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => unit(v) ** 2 * (3 - 2 * unit(v));

// The jacket is cloth, so its own drawing is kept and stood upright in space as four panels:
// the torso on the body plane, the two sleeves hanging slightly behind it and yawed outward
// around the chest, and the raised collar in front. All of them still sample the one jacket
// coordinates, so at 0 degrees the panels line up into the original flat drawing while turning
// the camera shows their different depths and yaw. These are the panels in jacket coordinates.
const SLEEVE_YAW = 0.20;
const SLEEVE_Z = -0.085;
const SLEEVE_X = 0.59;
const SLEEVE_Y = -0.05;
const SLEEVE_HX = 0.33;
const SLEEVE_HY = 0.63;
const COLLAR_Z = 0.06;
const RELIEF = 0.03;
const sinYaw = Math.sin(SLEEVE_YAW);
// Tiny breathing in depth: the cloth panels drift toward and away from the viewer a little
// out of phase with each other. The 2D projection stays exactly where it was.
const swayT = (u: number) => 0.016 * Math.sin(2.2 * Math.PI * u);
const swayS = (u: number) => 0.012 * Math.sin(2.2 * Math.PI * u + 0.7);
const swayC = (u: number) => 0.02 * Math.sin(2.2 * Math.PI * u - 0.5);

// Height of the seam's cloth surface in jacket units in front of the body plane: the chest
// bulges toward the viewer, then the cloth turns back onto the sleeve panel past the shoulder.
function surfaceZ(x: number, y: number, span: number, u: number): number {
  const chest = 0.055 * Math.max(0, 1 - (x / 0.46) ** 2) + 0.012 * Math.sin(6.0 * y + 1.0) + swayT(u);
  const sleeve = SLEEVE_Z - sinYaw * (x - SLEEVE_X) * span + swayS(u);
  const w = smooth((x - 0.34) / 0.22);
  return chest * (1 - w) + sleeve * w;
}

export default defineEffect({
  id: 'light.jacket-seam-chase', title: 'Jacket seam chase', category: 'light',
  use: 'Center on the torso when a powered jacket comes online and its piping lights from hem to cuffs.',
  find: {
    en: ['cyan highlights chase jacket seams', 'glowing jacket trim', 'light running down sleeves', 'illuminated suit piping', 'neon stitching'],
    zh: ['青色高光沿夹克接缝流动', '发光衣缝', '袖口流光', '霓虹夹克', '战衣通电'],
  },
  events: ['pickup.powerup', 'pickup.item'], timing: 'once', duration: 1.65,
  extent: 1.14, extentMax: 1.55, kind: 'sweep', objects: ['jacket'],
  params: {
    span: { default: 1.14, min: 0.84, max: 1.48, about: 'Width of the jacket and its matching light paths.' },
    drop: { default: 1.2, min: 0.92, max: 1.48, about: 'Length of the torso and sleeves.' },
    count: { default: 2, min: 1, max: 3, about: 'Light packets sent down each side.' },
    width: { default: 0.072, min: 0.04, max: 0.112, about: 'Thickness of the luminous thread.' },
    length: { default: 0.235, min: 0.12, max: 0.37, about: 'Fraction of the seam lit by one packet.' },
    pace: { default: 1, min: 0.75, max: 1.35, about: 'Travel rate relative to the middle of the sweep.' },
    collar: { default: 0.82, min: 0.66, max: 0.93, about: 'Height of the raised collar.' },
    flare: { default: 1, min: 0.6, max: 1.6, about: 'Size of the glint at each moving tip.' },
  },
  variants: {
    cyan: { about: 'A bright cyan wave traces a deep blue technical jacket.', colors: ['#00edff', '#2854b7', '#77fff3', '#edffff'], params: { count: 1, width: 0.095, length: 0.36 } },
    racing: { about: 'Three quick red and gold darts streak down a cropped racing jacket.', colors: ['#ff4028', '#602049', '#ffba43'], speed: 1.25, params: { count: 3, drop: 0.98, length: 0.14 } },
    stealth: { about: 'A narrow violet line travels slowly along a high collar and long sleeves.', colors: ['#b98aff', '#472781', '#e178ff'], speed: 0.78, params: { width: 0.044, flare: 0.68, collar: 0.93, drop: 1.39 } },
  },
  build(fx) {
    const { span, drop, count, width, length, pace, collar, flare } = fx.p as Record<'span' | 'drop' | 'count' | 'width' | 'length' | 'pace' | 'collar' | 'flare', number>;
    const calm = fx.reduced;
    const light = fx.look.backdrop === 'light';
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const fit = (u: number) => smooth(u / 0.105) * smooth((0.98 - u) / 0.19);
    const thread = width * k;
    const pleats = fx.rand.range(4.2, 6.9);
    const offset = fx.rand.range(-0.032, 0.032);

    // One cloth panel of the jacket: its piece of the drawing, its own place and facing in space.
    const panel = (pass: number, px: number, py: number, hx: number, hy: number, z: number,
      facing: 'upright' | Vec3, zOf: (u: number) => number) => fx.shape(jacket, {
      name: 'jacket', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      size: [u => hx * span * fit(u), u => hy * drop * fit(u)],
      pos: (u) => [px * span * fit(u), py * drop * fit(u), (z + zOf(u)) * fit(u)],
      facing,
      p: { collar, pleats, pivotX: px, pivotY: py, halfX: hx, halfY: hy, pass },
    });
    // Torso on the body plane, sleeves hanging behind it and yawed outward, raised collar in front.
    panel(1, 0, -0.0675, 0.49, 0.7525, 0, 'upright', swayT);
    panel(2, SLEEVE_X, SLEEVE_Y, SLEEVE_HX, SLEEVE_HY, SLEEVE_Z, [sinYaw, 0, Math.cos(SLEEVE_YAW)], swayS);
    panel(3, -SLEEVE_X, SLEEVE_Y, SLEEVE_HX, SLEEVE_HY, SLEEVE_Z, [-sinYaw, 0, Math.cos(SLEEVE_YAW)], swayS);
    panel(4, 0, 0.68, 0.28, 0.28, COLLAR_Z, 'upright', swayC);

    for (const side of [-1, 1]) {
      // Arc-length stops along the panel, around the yoke and along the sleeve. Depth runs along
      // the same cloth surface: raised piping over the chest, wrapping back onto each sleeve.
      const path = (t: number, u: number): Vec3 => {
        const a = unit(t) * 2.6;
        const f = fit(u);
        let x, y;
        if (a < 1.13) {
          y = a - 0.65;
          x = 0.27 + 0.034 * Math.sin(4.2 * y) - 0.54 * Math.max(y - 0.19, 0);
        } else if (a < 1.55) {
          const s = (a - 1.13) / 0.42;
          x = 0.144 + 0.386 * s;
          y = 0.48 + 0.052 * Math.sin(Math.PI * s) - 0.113 * s;
        } else {
          const s = (a - 1.55) / 1.05;
          y = 0.367 - 0.89 * s;
          x = 0.53 + 0.242 * s + 0.019 * Math.sin(Math.PI * s);
        }
        const z = (RELIEF + surfaceZ(x, y, span, u)) * f;
        return [x * side * span * f, y * drop * f, z];
      };
      fx.ribbon({ alpha: fit, name: 'piping', path, segments: 64, width: u => thread * 0.39 * fit(u),
        taper: () => 1, color: 'accent', glow: 0.2 });
      for (let i = 0; i < n; i++) {
        const lag = 0.275 * i;
        const size = (i === 0 ? 1 : 0.77) * fx.rand.range(0.91, 1.09);
        const tip = (u: number) => {
          if (calm) return (n - i - 0.35) / n + 0.035 * (u - 0.5);
          const t = unit((u - 0.072 - offset * side) / 0.745);
          return (t + (pace - 1) * t * (1 - t)) * (1 + length + (n - 1) * 0.275) - lag;
        };
        const strength = (u: number) => fit(u) * size * smooth(tip(u) / 0.08) * smooth((1 + length - tip(u)) / length);
        const band = (s: number, u: number): Vec3 => {
          const h = tip(u), a = unit(h - length), b = unit(h);
          return path(a + (b - a) * s, u);
        };
        fx.ribbon({ alpha: fit, name: 'chase', path: band, segments: 24, width: u => thread * 1.48 * strength(u),
          taper: s => 0.1 + 0.9 * Math.sqrt(s), color: ['secondary', 'accent', 'primary'], glow: 0.74 });
        fx.ribbon({ alpha: fit, name: 'filament', path: band, segments: 24, width: u => thread * 0.62 * strength(u),
          taper: s => s, color: light ? ['accent', 'primary', 'primary'] : ['primary', 'accent', 'core'], glow: 0.9 });
        const pos = (u: number): Vec3 => path(tip(u), u);
        const radius = (u: number) => Math.sqrt(thread * 0.064) * flare * strength(u) * smooth((1.09 - tip(u)) / 0.09);
        fx.shape(seamTip, { name: 'glints', pos, size: u => 3.6 * radius(u),
          color: 'primary', color2: light ? 'primary' : 'core', glow: 0.9 });
      }
    }
    fx.sound('hit', { at: 0.11, volume: 0.18 });
  },
});
