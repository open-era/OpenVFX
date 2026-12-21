import { defineEffect, TAU, keys } from '../../core/index.ts';
import { paperCoil, paperSuspension } from '../../shapes/wind-cord-spinner.ts';

export default defineEffect({
  id: 'wind.cord-spinner',
  title: 'Paper ribbon spinning on a cord',
  category: 'wind',
  use: 'Place the top of the cord at a ceiling hook to keep a curled paper decoration spinning in the breeze.',
  find: {
    en: ['paper ribbon spinning on cord', 'hanging spiral streamer', 'twirling paper swirl decoration', 'suspended paper wind spinner'],
    zh: ['挂绳上旋转的纸带', '螺旋彩带吊饰', '随风转动的纸条'],
  },
  events: ['victory', 'level.complete'],
  timing: 'loop', duration: 4, release: 0.5,
  center: [0, -1.472], extent: 1.62,
  kind: 'strips', objects: ['cord', 'knot'],
  params: {
    cord: { default: 0.64, min: 0.32, max: 0.92, about: 'Length of bare cord above the paper in units.' },
    gauge: { default: 0.039, min: 0.023, max: 0.061, about: 'Half the thickness of the braided thread.' },
    radius: { default: 0.81, min: 0.46, max: 1.04, about: 'Reach of each spiral to either side of the cord.' },
    turns: { default: 2.35, min: 1.35, max: 3.2, about: 'Number of coils cut into the strip of paper.' },
    band: { default: 0.34, min: 0.2, max: 0.41, about: 'Width of the strip as a share of the spacing between coils.' },
    speed: { default: 3, min: 1, max: 5, about: 'Whole revolutions the ribbon makes in four seconds.' },
    sway: { default: 0.09, min: 0, max: 0.19, about: 'Sideways lean of the string; 0 holds the axis still.' },
  },
  variants: {
    corkscrew: { about: 'A narrow, tightly wound strip spins fast in a draught.', params: { radius: 0.5, turns: 3.2, speed: 5, cord: 0.4 } },
    mobile: { about: 'A broad, slow curl hangs on a long thread over a cradle.', params: { speed: 1, turns: 1.48, cord: 0.87, sway: 0.04, band: 0.41 } },
    fiesta: { about: 'A wide pink and gold party swirl swings out in a gust.', colors: ['#f52970', '#892279', '#ffdc64'], params: { radius: 1, sway: 0.18, cord: 0.36, speed: 4 } },
  },
  build(fx) {
    const { cord, gauge, radius, turns, band, speed, sway } = fx.p as Record<'cord' | 'gauge' | 'radius' | 'turns' | 'band' | 'speed' | 'sway', number>;
    const start = fx.rand.angle();
    const breeze = fx.rand.angle();
    const tilt = sway * (fx.reduced ? 0.13 : 1) * Math.min(1.25, Math.sqrt(fx.intensity));
    const lean = (u: number) => tilt * Math.sin(TAU * u + breeze);
    const phase = (u: number) => start + (fx.reduced ? 0.18 * Math.sin(TAU * u) :
      TAU * Math.round(speed) * u + 0.42 * Math.sin(TAU * u + breeze));
    const top = 0.92 - cord / 1.6;
    const shrink = keys([0, 1], [0.16, 0.94], [0.72, 0.08], [0.86, 0]);
    const close = { size: shrink };
    // The folded panels hold their drawn quads fixed so every strip stays inside its own quad at any shrink:
    // scaling the panel's card-space coordinates by 1 / shrink makes each strip collapse toward the axis exactly
    // as the original single card did, and alpha steps to 0 at the same moment the original size reached 0.
    const inv = (end: number): number => 1 / Math.max(1e-5, shrink(end));
    const panelClose = { size: 1, alpha: (end: number): number => (shrink(end) <= 0 ? 0 : 1), p: { xc: inv, hx: inv, sy: inv } };
    const common = { size: 1.6, pos: [0, -1.472] as const, close, glow: 0 };
    // 3D-first: the paper spiral hangs as five upright panels folded back around the cord's vertical axis like a
    // faceted paper lantern — a flat centre panel holds the heart of the spiral and two wings on each side turn
    // outward in yaw and back in depth, so the 0 and 45 degree views differ in the spiral itself. Each panel draws
    // one vertical strip of the original card in the card's own coordinates, so a 2D host rebuilds the exact spiral.
    const B0 = 0.34, B1 = 0.66, Y1 = (45 * Math.PI) / 180, Y2 = (62 * Math.PI) / 180;
    const c1 = Math.cos(Y1), s1 = Math.sin(Y1), c2 = Math.cos(Y2), s2 = Math.sin(Y2);
    const xcW = B0 + (B1 - B0) * c1;
    const xcO = (xcW - B1 * c2) / (1 - c2);
    const zO = -((B1 - B0) * s1 - (B1 - xcO) * s2);
    const PAD = B0 + 0.04;
    const panels: readonly { xc: number; hx: number; xa: number; xb: number; yaw: number; z: number }[] = [
      { xc: xcO, hx: 1 - xcO, xa: B1, xb: 1, yaw: Y2, z: zO },
      { xc: -xcO, hx: 1 - xcO, xa: -1, xb: -B1, yaw: -Y2, z: zO },
      { xc: B0, hx: PAD, xa: B0, xb: B1, yaw: Y1, z: 0 },
      { xc: -B0, hx: PAD, xa: -B1, xb: -B0, yaw: -Y1, z: 0 },
      { xc: 0, hx: PAD, xa: -B0, xb: B0, yaw: 0, z: 0 },
    ];
    fx.shape(paperSuspension, {
      ...common, pos: [0, -1.472, 0.02], facing: 'upright', name: 'cord', color: 'secondary', color2: 'accent',
      p: { top, lean, gauge: gauge / 1.6 },
    });
    for (const panel of panels) {
      fx.shape(paperCoil, {
        ...common, close: panelClose, pos: [panel.xc * 1.6, -1.472, panel.z * 1.6], size: [panel.hx * 1.6, 1.6],
        facing: [Math.sin(panel.yaw), 0, Math.cos(panel.yaw)],
        name: 'paper', color: 'primary', color2: 'secondary', color3: 'accent',
        p: { top, lean, drop: top + 0.74, radius: radius / 1.6, turns, band, phase,
          xc: panel.xc, hx: panel.hx, xa: panel.xa, xb: panel.xb, sy: 1 },
      });
    }
    fx.shape(paperSuspension, {
      ...common, pos: [0, -1.472, 0.06], facing: 'upright', name: 'knot', color: 'accent', color2: 'secondary',
      color3: 'primary', p: { top, lean, knot: 1 },
    });
    fx.sound('whoosh', { volume: 0.09, pitch: 1.48, loop: true });
  },
});
