import { defineEffect, keys, TAU } from '../../core/index.ts';
import { thermocline } from '../../shapes/sinking-heat-shimmer.ts';

export default defineEffect({
  id: 'water.sinking-heat-shimmer',
  title: 'Sinking underwater heat shimmer',
  category: 'water',
  use: 'Place at the upper edge of a submerged current to watch a warm pocket sink and refract the scenery behind it.',
  find: {
    en: ['slowly sinking underwater heat shimmer', 'descending thermocline', 'submerged mirage', 'wavering patch of refraction', 'sinking warm water distortion'],
    zh: ['水下缓慢下沉的热浪', '下沉的温跃层', '水下热流折射', '水中扭曲波纹'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3.6, center: [0, -1.05], extent: 1.95, extentMax: 2.95,
  kind: 'shimmer', objects: [], elemental: true, needs: ['scene-image'],
  params: {
    span: { default: 1.65, min: 1, max: 2.3, about: 'Half-width of the refracting pocket.' },
    depth: { default: 0.86, min: 0.56, max: 1.15, about: 'Vertical half-depth of the warm layer.' },
    descent: { default: 2.1, min: 1, max: 2.85, about: 'Distance the patch travels down through the water.' },
    folds: { default: 5, min: 3, max: 7, about: 'Number of wavering sheets across the pocket.' },
    bend: { default: 0.135, min: 0.065, max: 0.22, about: 'Wave height as a share of the pocket depth.' },
    speed: { default: 1.35, min: 0.55, max: 2.4, about: 'Cycles of sideways shear during the descent.' },
    strength: { default: 0.13, min: 0.055, max: 0.21, about: 'Displacement of the scene and thickness of the caustic folds.' },
  },
  variants: {
    brine: { about: 'A narrow twisting tongue of dense brine sinks deep into clear water.', colors: ['#29d7da', '#1562a3', '#86ffdf'], params: { descent: 2.82, span: 1.08, depth: 1.13, bend: 0.21 } },
    shallows: { about: 'A broad lazy sheet ripples just beneath the surface.', speed: 0.76, params: { span: 2.24, depth: 0.62, folds: 3, speed: 0.65, descent: 1.1 } },
    hotSpring: { about: 'Fine amber streaks mark a strong mixing layer at a hot spring.', colors: ['#ffa24d', '#ce4569', '#ffea95'], params: { folds: 7, speed: 2.28, strength: 0.18, depth: 1.1 } },
  },
  build(fx) {
    const { span, depth, descent, folds, bend, speed, strength } = fx.p as Record<
      'span' | 'depth' | 'descent' | 'folds' | 'bend' | 'speed' | 'strength', number>;
    const calm = fx.reduced;
    const count = Math.round(folds);
    const phase = fx.rand.range(0, TAU);
    const time = (u: number) => TAU * speed * u * (calm ? 0.12 : 1);
    const wave = bend * (calm ? 0.48 : 1);
    const drift = (u: number) => span * wave * 0.58 * Math.sin(phase + time(u) * 0.65);
    const drop = (u: number) => descent * (calm ? 0.42 + 0.16 * u : u * (0.75 + 0.25 * u));
    const life = keys([0, 0], [0.17, 1], [0.64, 1], [0.82, 0.64], [0.97, 0]);
    const power = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const weight = Math.sqrt(strength / 0.13) * power * depth * Math.sqrt(5 / count);

    if (!calm) fx.post(thermocline, {
      name: 'refraction', anchored: true, fallback: 'none',
      p: { span: u => span * (0.35 + 0.65 * Math.sqrt(life(u))), depth, drop, drift, phase, time,
        folds: count, bend: wave, strength: u => strength * power * life(u) ** 1.4 },
    });

    // Follow the same shear as the lens. Each fold catches light on only part of its length.
    for (let i = 0; i < count; i++) {
      const row = (2 * i + 1) / count - 1;
      const tilt = fx.rand.range(-0.09, 0.09);
      const reach = Math.sqrt(1 - row * row) * fx.rand.range(0.66, 1);
      const bias = fx.rand.range(-0.17, 0.17);
      const shift = fx.rand.range(0, TAU);
      const pulse = (u: number) => Math.sin(shift + time(u) * 1.2);
      const show = (u: number) => Math.min(1, Math.max(0, (life(u) - 0.18 * Math.abs(row)) * 1.15));
      const fold = (s: number, u: number, offset: number): [number, number] => {
        const t = time(u);
        const x = bias + reach * ((2 * s - 1) * Math.sqrt(show(u)) + 0.07 * pulse(u));
        const y = row + (tilt * x + 0.05 * pulse(u)) * Math.min(1, 4 / count);
        const crest = Math.sin(4.5 * x + phase + t + 1.7 * y) + 0.52 * Math.sin(8 * x - 0.67 * t + 2.4 * y);
        return [drift(u) + span * x, depth * (y + wave * crest) - drop(u) + offset];
      };
      const taper = (s: number) => Math.sin(Math.PI * s) ** 0.78;
      const width = (u: number) => weight * show(u) * (0.92 + 0.24 * pulse(u));
      const light = (u: number) => Math.min(1, show(u) * (soft ? 1.45 : 3));
      fx.ribbon({ name: 'refraction', segments: 24, path: (s, u) => fold(s, u, -0.045 * width(u)),
        width: u => (soft ? 0.29 : 0.17) * width(u), taper, color: ['secondary', 'primary', 'secondary'], alpha: u => (soft ? 0.5 : 1) * light(u), glow: 0.12 });
      fx.ribbon({ name: 'creases', segments: 24, path: (s, u) => fold(s, u, 0.025 * width(u)),
        width: u => 0.089 * width(u), taper, color: ['primary', 'accent', 'primary'], alpha: u => (soft ? 0.78 : 1) * light(u), glow: 0.45 });
      const glint = (u: number) => 0.33 + 0.21 * Math.cos(time(u) + shift);
      fx.ribbon({ name: 'glints', segments: 10, alpha: light, path: (s, u) => fold(glint(u) + s * 0.33, u, 0.065 * width(u)),
        width: u => 0.05 * width(u) * (1 - 0.45 * pulse(u)), taper, color: ['accent', 'core', 'accent'], glow: 0.62 });
    }
    fx.sound('sweep', { at: 0.16, pitch: 0.62, volume: 0.2 });
  },
});
