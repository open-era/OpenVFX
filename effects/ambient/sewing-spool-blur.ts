import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { reelEnd, woundSilk } from '../../shapes/sewing-spool-blur.ts';

const tau = 2 * Math.PI;

function runReels(calm: boolean) {
  return function build(fx: Fx) {
    const { size, spacing, turns, wraps, fullness, blur, pitch, strands } = fx.p as Record<
      'size' | 'spacing' | 'turns' | 'wraps' | 'fullness' | 'blur' | 'pitch' | 'strands', number>;
    const unit = size * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.14, 0.96], [0.78, 0], [1, 0]) };
    const retract = keys([0, 1], [0.13, 0.7], [0.39, 0], [1, 0]);
    const strandClose = { size: retract, alpha: retract };
    const speed = Math.round(turns);
    const exposure = blur * (calm ? 0.28 : 0.52 + 0.22 * speed);
    const count = Math.round(strands);
    for (const side of [-1, 1]) {
      const start = fx.rand.range(0, tau);
      const angle = (u: number) => start + side * (calm ? 0.08 * Math.sin(tau*u) : speed*tau*u);
      const scale = unit * (side < 0 ? 1 : 0.87);
      const cx = side * unit * spacing;
      const cy = -side * 0.18 * unit;
      const rot = side * 0.105;
      const body = { pos: [cx, cy] as const, size: scale, rot, close };
      const flange = { ...body, name: 'bobbins', color: 'secondary', color2: 'primary', color3: 'core' } as const;
      const yarn = side < 0 ? 'primary' : 'accent';
      const trim = side < 0 ? 'accent' : 'primary';
      // Project a point on the reel axis, retaining the depth of each turn before tipping the spindle.
      const project = (x: number, height: number, z: number): [number, number] => {
        const y = height - z * pitch;
        return [cx + scale * (x*Math.cos(rot) - y*Math.sin(rot)), cy + scale * (y*Math.cos(rot) + x*Math.sin(rot))];
      };
      fx.shape(reelEnd, { ...flange, p: { side: -1, phase: angle, pitch } });
      fx.shape(woundSilk, { ...body, name: 'thread', color: yarn, color2: 'secondary', color3: 'core',
        p: { radius: fullness, phase: angle, shutter: side*exposure, pitch, wraps: Math.round(wraps) } });
      // Each coloured streak is the visible part of one strand swept over its exposure time.
      for (let i = 0; i < count; i++) {
        const offset = fx.rand.range(0, tau);
        const height = 0.68 * ((i+0.5)/count - 0.5);
        const radius = fullness + Math.sqrt(exposure) * fx.rand.range(0.105, 0.19);
        const sweep = (s: number, u: number) => {
          const a = angle(u) + offset - side * (1-s) * (0.82+exposure);
          const r = fullness + (radius-fullness)*(1-s*s);
          return project(r*Math.sin(a), height + 0.048*(1-s), r*Math.cos(a));
        };
        const streak = { name: 'spinBlur', path: sweep, segments: 12, close: strandClose,
          taper: (s: number) => Math.sin(Math.PI*s) ** 0.65 };
        if (fx.look.solid === 0) {
          fx.ribbon({ ...streak, width: 0.13*scale, color: trim, alpha: 0.34, glow: 0.18 });
        }
        fx.ribbon({ ...streak, width: (calm ? 0.03 : 0.063)*scale, color: [yarn, trim, 'core'], glow: 0.11 });
      }

      fx.shape(reelEnd, { ...flange, p: { side: 1, phase: angle, pitch } });

      // Flyaway lint leaves the outgoing side at different depths, then drifts free of the spindle.
      fx.field({ name: 'lint', sprite: 'spark', rate: 14*fx.intensity, life: 0.5,
        from3d: { shape: 'box', at: [cx+side*fullness*scale, cy, 0], w: 0.12*scale, h: 0.8*scale, d: 0.7*scale },
        dir: side < 0 ? Math.PI : 0, tilt: 0.18*side, spread: 0.42, speed: (calm ? 0.3 : 1.1)*scale,
        size: [0.013*scale, 0.024*scale], aspect: [2, 4], sizeOver: u => Math.sin(Math.PI*u),
        color: [trim, yarn, 'secondary'], gravity: 0.43, drag: 1.5, close: strandClose });
    }
    fx.sound('hit', { volume: 0.12, pitch: 1.34 });
  };
}

export default defineEffect({
  id: 'ambient.sewing-spool-blur',
  title: 'Spinning sewing spools blur',
  category: 'ambient',
  use: 'Place between two sewing machine bobbins while thread winds at speed, then stop as the feed disengages.',
  find: {
    en: ['spinning sewing spools blur', 'sewing machine thread motion blur', 'bobbin winder', 'whirling silk reels', 'thread streaks'],
    zh: ['缝纫线轴旋转模糊', '高速绕线', '缝纫机梭芯', '丝线拖影', '旋转线卷'],
  },
  events: ['slide'],
  timing: 'loop', duration: 2, release: 0.5,
  extent: 1.87, extentMax: 2.78,
  kind: 'orbit', objects: ['bobbins', 'thread'],
  params: {
    size: { default: 1.06, min: 0.78, max: 1.3, about: 'Scale of both reels and their flying threads.' },
    spacing: { default: 0.76, min: 0.67, max: 0.97, about: 'Distance of each spindle from the centre in reel units.' },
    turns: { default: 5, min: 1, max: 7, about: 'Full revolutions of each reel per two seconds.' },
    wraps: { default: 11, min: 6, max: 19, about: 'Rows of wound thread across each bobbin.' },
    fullness: { default: 0.46, min: 0.29, max: 0.55, about: 'Radius of silk wound under the flanges.' },
    blur: { default: 1, min: 0.3, max: 1.45, about: 'Shutter exposure stretching the travelling threads.' },
    pitch: { default: 0.34, min: 0.2, max: 0.46, about: 'Depth projected below each spindle rim.' },
    strands: { default: 5, min: 3, max: 8, about: 'Number of loose silk streaks on each spool.' },
  },
  variants: {
    overlock: { about: 'Full cones run at top speed with broad overlapping streaks.', colors: ['#ff486c', '#662343', '#ffc078'], params: { turns: 7, fullness: 0.54, blur: 1.37, strands: 7 } },
    handWound: { about: 'A few thick cotton wraps turn slowly on nearly empty bobbins.', colors: ['#e9bf74', '#663a32', '#e67b41'], params: { turns: 1, wraps: 6, fullness: 0.32, strands: 3, blur: 0.45 } },
    embroidery: { about: 'Small spaced reels of fine contrasting floss wind close parallel rows.', colors: ['#50e7cd', '#233e72', '#ea7eee'], params: { size: 0.83, spacing: 0.96, wraps: 18, pitch: 0.44, strands: 6 } },
  },
  build: runReels(false), reduced: runReels(true),
});
