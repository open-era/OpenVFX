import { defineEffect, fade } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

const tau = 2 * Math.PI;
const sat = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => sat(x) ** 2 * (3 - 2 * sat(x));
const presence = (t: number) => smooth(t / 0.15) * smooth((2.93 - t) / 0.42);

export default defineEffect({
  id: 'light.shrine-vine-pulse',
  category: 'light',
  title: 'Light pulsing up shrine vines',
  use: 'Play at the roots of a shrine arch when an offering sends light up the vines to its hanging jewel.',
  find: {
    en: ['light pulsing up shrine vines', 'glow climbing ivy', 'sacred vine illumination', 'altar tendril pulse', 'light flowing along leaves'],
    zh: ['神龛藤蔓光脉上行', '光沿藤蔓向上流动', '祭坛常春藤发光', '神圣藤叶脉冲'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 3, center: [0, 1.5], extent: 2.03, extentMax: 2.56,
  kind: 'pathpulse', objects: ['stems', 'leaves', 'pendant'], elemental: true,
  params: {
    height: { default: 3, min: 2.35, max: 3.52, about: 'Height of the meeting point above the roots.' },
    span: { default: 0.91, min: 0.56, max: 1.24, about: 'Distance of each vine from the centre of the shrine.' },
    curl: { default: 0.19, min: 0.07, max: 0.32, about: 'Width and depth of the turns around the arch.' },
    leaves: { default: 9, min: 5, max: 13, about: 'Number of leaves along each vine.' },
    blade: { default: 0.2, min: 0.13, max: 0.28, about: 'Length of each leaf from base to point.' },
    width: { default: 0.043, min: 0.028, max: 0.064, about: 'Radius of the woody stems and their luminous channels.' },
    travel: { default: 1.46, min: 1.15, max: 1.65, about: 'Seconds for a wave to reach the jewel.' },
    wake: { default: 0.23, min: 0.13, max: 0.35, about: 'Fraction of each vine lit behind the pulse.' },
    jewel: { default: 0.19, min: 0.12, max: 0.26, about: 'Radius of the suspended shrine jewel.' },
  },
  variants: {
    moonwell: { about: 'Silver light washes slowly through long blue leaves on a wide arch.', colors: ['#52cfff', '#3646a4', '#a4ffeb'], params: { span: 1.2, blade: 0.26, leaves: 7, travel: 1.62, wake: 0.34 }, speed: 0.83 },
    spring: { about: 'A tightly curled green bower carries quick golden pulses.', colors: ['#6dde71', '#186454', '#ffcf4a'], params: { height: 2.55, leaves: 12, curl: 0.29, travel: 1.18, jewel: 0.25 } },
    votive: { about: 'Thin rose vines carry a narrow flame of light without a pendant.', colors: ['#ff805a', '#8c275d', '#ffce81'], parts: { pendant: { off: true } }, params: { width: 0.03, span: 0.65, leaves: 6, wake: 0.14, blade: 0.15 } },
  },
  build(fx) {
    const { height, span, curl, leaves, blade, width, travel, wake, jewel } = fx.p as Record<
      'height' | 'span' | 'curl' | 'leaves' | 'blade' | 'width' | 'travel' | 'wake' | 'jewel', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phases = [fx.rand.range(-0.6, 0.6), fx.rand.range(0.9, 1.9)];
    const starts = calm ? [0.27] : [0.16, 0.88];
    // The two vines coil in opposite directions and terminate at the same knot.
    const point = (side: number, s: number) => {
      const a = tau * 2.25 * s + phases[side < 0 ? 0 : 1]!;
      const arch = 1 - smooth((s - 0.71) / 0.29);
      return {
        x: side * (span * (0.78 + 0.22 * Math.sin(Math.PI * s)) + curl * Math.sin(a)) * arch,
        y: height * (s + 0.08 * Math.sin(Math.PI * s)),
        z: side * (0.16 + 1.2 * curl * Math.cos(a)) * arch * smooth(s * 5),
      };
    };
    const energy = (s: number, t: number) => {
      let peak = 0;
      for (const start of starts) {
        const lag = (t - start) / travel - s;
        peak = Math.max(peak, smooth(1 - Math.abs(lag) / (calm ? 0.48 : lag < 0 ? 0.055 : wake)));
      }
      return peak;
    };
    const foliage = [-1, 1].flatMap(side => Array.from({ length: Math.round(leaves) }, (_, i) => {
      const s = 0.055 + 0.84 * (i + fx.rand.range(0, 0.38)) / Math.round(leaves);
      const dir = side * (i % 2 ? -1 : 1);
      const angle = fx.rand.range(0.25, 1.06) + (s > 0.71 ? 0.38 : 0);
      const rot = dir > 0 ? angle : Math.PI - angle;
      const length = blade * fx.rand.range(1.06, 1.6);
      const p = point(side, s);
      const path = (v: number): [number, number] => [p.x + v * length * Math.cos(rot),
        p.y + length * (v * Math.sin(rot) + 0.13 * Math.sin(Math.PI * v))];
      return { path, length, s };
    }));
    // A small offering seal at the centre stays grounded as the camera turns.
    for (const start of starts) {
      fx.shape(ring, { name: 'roots', space: 'ground', at: start - 0.1, dur: 0.62,
        size: u => (span + curl) * (0.12 + 0.3 * (1 - (1 - u) ** 3)),
        color: 'accent', alpha: fx.look.solid ? 1 : fade(0.14, 0.65), glow: 0.5,
        p: { radius: 0.54, width: u => 0.15 * (1 - u) } });
    }
    // Use one continuous centreline for the bark, its vein and the moving pulse.
    for (const side of [-1, 1]) {
      const path = (s: number): [number, number] => {
        const p = point(side, s);
        return [p.x, p.y];
      };
      fx.ribbon({ name: 'stems', path, dur: 2.93, segments: 38, width: u => width * 2.2 * presence(u * 2.93),
        taper: s => 1.15 - 0.5 * s, color: 'secondary' });
      for (const start of starts) {
        const length = calm ? 0.48 : wake;
        const dur = travel * (1 + length);
        fx.ribbon({ name: 'current', path, at: start, dur, segments: 15,
          head: u => sat(u * (1 + length)), tail: u => sat(u * (1 + length) - length),
          width: u => width * 3.5 * k * presence(start + dur * u), taper: s => 0.15 + 0.85 * Math.sin(s * 2.3),
          color: 'accent', glow: 0.67 });
        fx.ribbon({ name: 'current', path, at: start, dur, segments: 10,
          head: u => sat(u * (1 + length)), tail: u => sat(u * (1 + length) - length * 0.52),
          width: u => width * 1.65 * k * presence(start + dur * u), taper: s => s, color: 'core', glow: 0.88 });
        for (const s of [0.22, 0.48, 0.73]) {
          const { x, y, z } = point(side, s);
          fx.sprites({ name: 'pollen', at: start + s * travel, count: 4 * fx.intensity, life: [0.26, 0.45],
            from: { shape: 'point', at: [x, y] }, flight: { from3d: { shape: 'sphere', at: [x, y, z], r: 0.06 }, dragZ: 1 },
            speed: [0.4, 1.15], gravity: -0.7, drag: 1.5, sprite: 'mote', size: [0.046, 0.085],
            sizeOver: fade(0.15, 0.75), color: ['core', 'accent', 'primary'], glow: 0.78 });
        }
      }
    }
    for (const { path, length, s } of foliage) {
      const taper = (v: number) => Math.sin(Math.PI * v) ** 0.76 * (1.25 - 0.5 * v);
      fx.ribbon({ name: 'leaves', path, dur: 2.93, segments: 5, taper, color: ['secondary', 'primary', 'primary'],
        width: u => length * 0.56 * presence(u * 2.93) });
      fx.ribbon({ name: 'current', path, dur: 2.93, segments: 5, taper, color: ['core', 'accent'], glow: 0.75,
        width: u => length * 0.72 * presence(u * 2.93) * energy(s, u * 2.93 - 0.055) });
    }
    for (const name of ['pendant', 'radiance'] as const) {
      fx.sim({ name, init: () => null, step() {},
        draw(_, pen, t) {
          const show = presence(t);
          if (show <= 0) return;
          const y = height - 1.65 * jewel;
          if (name === 'pendant') {
            const gem = jewel * show * (fx.look.solid ? 1 : 1.4);
            pen.mark({ x: 0, y, z: 0, sprite: 'diamond', size: gem, aspect: 1.56, rot: Math.PI / 2, color: 'secondary' });
            pen.mark({ x: 0, y, z: 0, sprite: 'diamond', size: gem * 0.67, aspect: 1.56, rot: Math.PI / 2, color: 'accent' });
          }
          if (name === 'radiance') {
            for (const start of starts) {
              const s = (t - start) / travel;
              if (s > 0 && s < 1) {
                for (const side of [-1, 1]) {
                  const pos = point(side, s);
                  const size = show * k * smooth(s * 16) * smooth((1 - s) * 12) * (calm ? 0.64 : 1);
                  if (!fx.look.solid) pen.mark({ ...pos, sprite: 'glow', size: size * 0.39, color: 'primary', alpha: 0.64, glow: 1 });
                  pen.mark({ ...pos, sprite: 'star', size: size * 0.155, color: 'core', glow: 0.85 });
                }
              }
              const hit = (t - start - travel + 0.06) / 0.5;
              if (hit > 0 && hit < 1) {
                const r = jewel * k * show * smooth(hit * 4) * smooth((1 - hit) * 1.35);
                if (!fx.look.solid) pen.mark({ x: 0, y, z: 0, sprite: 'glow', size: r * 2.7, glow: 1, color: 'accent' });
                pen.mark({ x: 0, y, z: 0, sprite: 'star', size: r * 1.48, glow: 0.85, color: 'core' });
              }
            }
          }
        },
      });
    }
    fx.sound('rise', { at: 0.12, volume: 0.29, pitch: 1.1 });
    for (const start of [0.16, 0.88]) fx.sound('sparkle', { at: start + travel, volume: 0.21, pitch: 1 + start * 0.32 });
  },
});
