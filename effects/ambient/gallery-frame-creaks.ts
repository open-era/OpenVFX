import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { exhibition, strainedWire } from '../../shapes/gallery-frame-creaks.ts';

const duration = 2.8;

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

// Two slips separated by a sticking point, then a much smaller return swing.
function strain(t: number) {
  return 0.57 * smooth(t / 0.11) + 0.43 * smooth((t - 0.16) / 0.09)
    - 1.29 * smooth((t - 0.31) / 0.32) + 0.36 * smooth((t - 0.63) / 0.24)
    - 0.07 * smooth((t - 0.87) / 0.23);
}

export default defineEffect({
  id: 'ambient.gallery-frame-creaks',
  title: 'Gallery frames creak in sequence',
  category: 'ambient',
  use: 'Place at the centre of a gallery wall when an unseen visitor sets off a row of creaking pictures from left to right.',
  find: {
    en: ['gallery frames creak sequentially', 'paintings tilt one by one', 'haunted gallery wall', 'picture hooks creaking in sequence', 'rattling framed prints'],
    zh: ['画廊画框依次吱呀作响', '墙上的挂画逐个晃动', '闹鬼的画廊', '相框接连倾斜'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration,
  extent: 2.7, extentMax: 4.3,
  kind: 'figure', objects: ['wires', 'prints', 'frames'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of framed prints along the wall.' },
    spacing: { default: 1.65, min: 1.5, max: 2, about: 'Distance between neighbouring nails.' },
    tilt: { default: 0.32, min: 0.1, max: 0.39, about: 'Peak angle in radians when a wire slips.' },
    passage: { default: 1.12, min: 0.72, max: 1.34, about: 'Seconds from the first creak to the last.' },
    rail: { default: 0.1, min: 0.065, max: 0.15, about: 'Thickness of the mitred wooden moulding.' },
    width: { default: 0.49, min: 0.36, max: 0.55, about: 'Half width of each picture before its individual framing.' },
    vibration: { default: 0.48, min: 0.28, max: 0.67, about: 'Reach of the little creak marks above the nails.' },
  },
  variants: {
    diptych: { about: 'Two broad pictures in heavy gilt frames answer each other slowly.', speed: 0.78, colors: ['#bc813c', '#42223c', '#ffe29b'], params: { count: 2, width: 0.55, rail: 0.15, passage: 1.3 } },
    poltergeist: { about: 'A fast rattle races along four narrow prints.', speed: 1.3, params: { count: 4, width: 0.38, tilt: 0.39, passage: 0.76, vibration: 0.64 } },
    uneasy: { about: 'A faint shudder catches each wire in a quiet moonlit hall.', colors: ['#74abc7', '#2a315b', '#c5ffe6'], params: { spacing: 1.9, tilt: 0.14, vibration: 0.3, rail: 0.07 } },
  },
  build(fx) {
    const { count, spacing, tilt, passage, rail, width, vibration } = fx.p as Record<'count' | 'spacing' | 'tilt' | 'passage' | 'rail' | 'width' | 'vibration', number>;
    const n = Math.round(count);
    const force = Math.min(1.1, Math.sqrt(fx.intensity));
    // Leave room for a lower corner to swing past the previous print on its rebound.
    const fit = Math.min(1, spacing / (2 * width + 2.1 * tilt * force + 0.06));
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * spacing;
      const at = 0.24 + passage * i / (n - 1);
      const sign = i % 2 ? -1 : 1;
      const height = i % 2 ? 0.16 : -0.08;
      const scale = fit * (i % 2 ? 1.06 : 0.93);
      const span = width * (i % 2 ? 0.9 : 1.04);
      const moon = sign * fx.rand.range(0.26, 0.53);
      const tree = -sign * fx.rand.range(0.36, 0.63);
      const shift = fx.rand.range(-3, 3);
      const arc = sign * tilt * force * (fx.reduced ? 0.12 : 1);
      const rot = (u: number) => arc * strain(u * duration - at);
      const size = (u: number) => scale * smooth(u * duration / 0.21) * smooth((duration * (1-u) - 0.05) / 0.36);
      // The prints hang in space along a wall that recedes in depth: each picture stands on its own plane, the
      // wire sits just behind the moulding and the creak marks float just in front of the nail. Flat hosts
      // ignore z, so the 2D picture stays exactly where it was.
      const z = (i - (n - 1) / 2) * spacing * 0.28;
      // Rotate the whole assembly about the nail, not the centre of the canvas.
      const art = (depth: number) => ({
        pos: (u: number): Vec3 => [x + 0.86 * size(u) * Math.sin(rot(u)), height + 0.86 * size(u) * (1 - Math.cos(rot(u))), depth],
        size, rot, dur: duration, glow: 0, facing: 'upright' as const,
      });
      fx.shape(exhibition, { ...art(z - 0.05), name: 'wires', color: 'primary', color2: 'secondary', color3: 'core', p: { pass: 0, span } });
      fx.shape(exhibition, { ...art(z), name: 'prints', color: 'primary', color2: 'secondary', color3: 'accent', p: { pass: 2, rail, span, moon, tree, shift } });
      fx.shape(exhibition, { ...art(z), name: 'frames', color: 'accent', color2: 'secondary', color3: 'core', p: { pass: 1, rail, span } });
      for (const slip of [0, 0.16]) {
        fx.shape(strainedWire, { name: 'creaks', pos: [x, height + 0.86 * scale, z + 0.06] as Vec3, facing: 'upright', at: at + slip, dur: 0.32,
          size: u => vibration * (slip ? 1 : 0.72) * smooth(u * 4) * smooth((1-u) * 1.7),
          color: 'accent', color2: 'core', glow: 0.2, p: { spread: u => u * 0.21 } });
        fx.sound('hit', { at: at + slip, pitch: (slip ? 0.77 : 0.58) + i * 0.055, volume: slip ? 0.12 : 0.19 });
      }
    }
  },
});
