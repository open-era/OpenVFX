import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { tugHat } from '../../shapes/tug-hat.ts';

const smooth = (x: number) => ease.smooth(Math.min(1, Math.max(0, x)));

export default defineEffect({
  id: 'beam.hat-tug',
  title: 'Red hat tug of war',
  category: 'beam',
  use: 'Play at the midpoint between two tractor beams as they wrestle a red hat back and forth by its brim.',
  find: {
    en: ['opposing beams pulling red hat', 'hat tug of war', 'tractor beams fighting over a hat', 'two rays pulling a hat back and forth'],
    zh: ['两道光束争夺红帽子', '牵引光束拔河', '红帽子左右拉扯'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.4, extent: 3.5, extentMax: 4.55,
  kind: 'lightcast', objects: ['hat'],
  params: {
    span: { default: 3, min: 2.65, max: 4, about: 'Distance from the midpoint to each source.' },
    radius: { default: 0.98, min: 0.72, max: 1.16, about: 'Size of the hat and its grip points.' },
    travel: { default: 0.92, min: 0.36, max: 1.12, about: 'Distance each side can win from the centre.' },
    speed: { default: 2.15, min: 1.25, max: 2.8, about: 'Number of back and forth swings before release.' },
    width: { default: 0.23, min: 0.13, max: 0.34, about: 'Thickness of the two shafts of light.' },
    rings: { default: 2, min: 1, max: 3, about: 'Number of travelling hoops per beam.' },
    tilt: { default: 0.32, min: 0.09, max: 0.52, about: 'How far the hat rocks in radians.' },
    height: { default: 0.72, min: 0.15, max: 1.55, about: 'Height of both beam sources above the hat.' },
  },
  variants: {
    deadlock: { about: 'Two broad, low beams barely budge the big hat.', params: { travel: 0.38, radius: 1.15, width: 0.33, speed: 1.3, height: 0.17, tilt: 0.12 } },
    snatch: { about: 'High narrow rays jerk a small hat sharply from side to side.', speed: 1.2, params: { height: 1.5, width: 0.15, travel: 1.1, radius: 0.76, tilt: 0.5, speed: 2.7 } },
    moonlight: { about: 'A slow violet hat drifts between widely spaced silver and blue beams.', colors: ['#9362ef', '#4a74dd', '#99f2ff', '#ffecbd'], speed: 0.78, params: { span: 3.9, rings: 3, speed: 1.45 } },
  },
  build(fx) {
    const { span, radius, travel, speed, width, rings, tilt, height } = fx.p as Record<
      'span' | 'radius' | 'travel' | 'speed' | 'width' | 'rings' | 'tilt' | 'height', number>;
    const dur = fx.duration;
    const calm = !!fx.reduced;
    const phase = fx.rand.next() * TAU;
    const first = fx.rand.next() < 0.5 ? -1 : 1;
    const curl = 0.12 + 0.13 * fx.rand.next();
    const power = Math.sqrt(fx.intensity);
    const cloth = (u: number) => radius * ease.outBack(Math.min(1, u / 0.13)) * smooth((0.97 - u) / 0.14);
    const grip = (u: number) => smooth((u - 0.035) / 0.105) * smooth((0.90 - u) / 0.12);
    const sway = (u: number) => TAU * (u - 0.1) * (calm ? 0.95 : speed) / 0.76;
    const pull = (u: number) => first * Math.sin(sway(u)) * grip(u);
    const rock = (u: number) => tilt * (calm ? 0.16 : 1) * first * Math.sin(sway(u) - 0.48) * grip(u);
    // Build in space: the two emitter heads sit at opposite depths, ±0.42 span on either side of the hat,
    // so the beams are real 3D shafts crossing at the hat. The hat itself stands upright as a fixed vertical
    // card in space (facing the front camera at 0°) and is drawn toward the winning beam in depth as it is
    // tugged, while every x/y coordinate stays the exact 2D projection.
    const spread = 0.45 * span;
    const hatZ = (u: number): number => 0.34 * (calm ? 0.35 : 1) * Math.tanh(1.5 * pull(u));
    const pos = (u: number): [number, number, number] => [
      travel * (calm ? 0.18 : 1) * Math.tanh(1.5 * pull(u)),
      (calm ? 0.04 : 0.17) * grip(u) * (0.8 - Math.cos(2 * sway(u) + 0.4)),
      hatZ(u),
    ];

    for (const dir of [-1, 1]) {
      const name = dir < 0 ? 'leftBeam' : 'rightBeam';
      const hue = dir < 0 ? 'primary' : 'accent';
      const force = (u: number) => 1 + 0.26 * dir * pull(u);
      const thick = (u: number) => width * power * (1.14 + 0.24 * fx.look.solid) * force(u) * grip(u);
      // Rotate both contact points with the cloth, then measure the beams outwards from them.
      const ray = (s: number, u: number): [number, number, number] => {
        const [x, y, z] = pos(u);
        const a = rock(u);
        const dx = dir * 0.82;
        const dy = curl * dx * dx - 0.30;
        const bx = x + cloth(u) * (dx * Math.cos(a) - dy * Math.sin(a));
        const by = y + cloth(u) * (dx * Math.sin(a) + dy * Math.cos(a));
        return [bx + (dir * span - bx) * s, by + (height - by) * s, z + (dir * spread - z) * s];
      };
      const angle = (u: number) => {
        const [x, y] = ray(0, u);
        return Math.atan2(height - y, dir * span - x);
      };
      // The shafts snap back into their emitters, rather than leaving a long subpixel line.
      const reach = (u: number) => smooth((u - 0.04) / 0.07) * smooth((0.88 - u) / 0.075);
      const base = { name, dur, path: ray, segments: 8, head: 1, tail: (u: number) => 1 - reach(u), taper: (s: number) => 1.3 - 0.65 * s };
      fx.ribbon({ ...base, width: thick, color: ['secondary', hue, hue, 'secondary'], glow: 0.32 });
      fx.ribbon({ ...base, width: u => thick(u) * 0.34, color: ['core', hue, 'core'], glow: 0.8 });
      const count = Math.round(rings);
      for (let i = 0; i < count; i++) {
        const progress = (u: number) => ((i + phase / TAU + u * (calm ? 0.35 : 3.5 * speed)) / count) % 1;
        const hoop = (u: number) => thick(u) * reach(u) * (1.8 - 0.74 * progress(u)) * smooth(Math.sin(Math.PI * progress(u)) * 2.8);
        const axial = (u: number) => {
          const [x, y] = ray(0, u);
          const spacing = Math.hypot(dir * span - x, height - y) / count;
          return Math.min(hoop(u) * 0.49, spacing * 0.44 * reach(u));
        };
        fx.shape(ring, { name: 'hoops', dur, pos: u => ray(1 - reach(u) * (1 - progress(u)), u), rot: angle,
          facing: 'upright',
          size: [u => 1.27 * axial(u), u => 1.27 * hoop(u)], color: hue, color2: 'core', glow: 0.55,
          p: { radius: 0.59, width: 0.225, bloom: 0.25 } });
      }
      const source = (u: number) => (0.24 + width * 0.55) * power * force(u) * smooth(u / 0.08) * smooth((0.93 - u) / 0.13);
      const emitter: Vec3 = [dir * span, height, dir * spread];
      fx.shape(disc, { name: 'sources', dur, pos: emitter, size: source, color: hue,
        color2: 'core', glow: 0.66, p: { radius: 0.7, hole: -0.1 } });
      fx.shape(ring, { name: 'sources', dur, pos: emitter, size: u => 1.32 * source(u),
        color: 'secondary', color2: hue, glow: 0.42, p: { radius: 0.71, width: 0.18, bloom: 0.2 } });
      fx.shape(burst, { name: 'grips', dur, pos: u => ray(0, u), size: u => thick(u) * 1.57,
        rot: u => phase + dir * (calm ? 0.2 : 3) * u, color: 'core', color2: hue, glow: 0.7,
        p: { radius: 0.94, inner: 0.32, spikes: 7, sharp: 1.5 } });
    }
    fx.shape(tugHat, { name: 'hat', dur, pos, size: cloth, rot: rock, facing: 'upright',
      color: 'bad', color2: 'secondary', color3: 'core', p: { curl } });
    fx.sound('whoosh', { volume: 0.44, pitch: 0.87 });
    fx.sound('charge', { at: 0.23, volume: 0.3, pitch: 1.16 });
    fx.sound('sweep', { at: 1.92, volume: 0.36, pitch: 0.86 });
  },
});
