import { defineEffect, type Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

function smooth(x: number) {
  const v = Math.min(1, Math.max(0, x));
  return v * v * (3 - 2 * v);
}

function build(fx: Fx) {
  const { gap, gauge, height, beats, duty, reach, rays } = fx.p as Record<
    'gap' | 'gauge' | 'height' | 'beats' | 'duty' | 'reach' | 'rays', number>;
  const calm = fx.reduced;
  const scale = Math.sqrt(fx.intensity);
  const tip = 0.5;
  const start = fx.rand.range(0.015, 0.08);
  const size = (u: number) => scale * (0.8 + 0.2 * smooth(u / 0.08)) * smooth((0.93 - u) / 0.16);
  const release = (u: number) => smooth((0.93 - u) / 0.075);
  const phase = (u: number) => u * beats + start;
  const power = (u: number) => {
    if (calm) return 0.82 + 0.1 * Math.sin(2 * Math.PI * u);
    const t = phase(u) % 1;
    return smooth(t / 0.1) * smooth((duty - t) / 0.14) * smooth((0.9 - u) / 0.08);
  };
  const full = () => 1;
  const arm = height - gauge * 0.64;
  const bend = tip - height;
  // Lean the horseshoe gently forward and slightly open to the 45-degree view while keeping poles near level at 0 degrees.
  const zAt = (x: number, y: number) => 0.18 * (tip - y) - 0.12 * x;
  // The two straight limbs meet a semicircular yoke tangentially. Offset paths make the bevel.
  const yoke = (offset: number, s: number, u: number, zOff = 0): [number, number, number] => {
    const r = gap + offset;
    const k = size(u);
    let x: number, y: number;
    if (s < 0.25) { x = -r; y = bend + arm * (1 - 4 * s); }
    else if (s > 0.75) { x = r; y = bend + arm * (4 * s - 3); }
    else {
      const a = (s - 0.25) * 2 * Math.PI;
      x = -r * Math.cos(a); y = bend - r * Math.sin(a);
    }
    return [x * k, y * k, (zAt(x, y) + zOff) * k];
  };
  fx.ribbon({ alpha: release, name: 'magnet', segments: 48, path: (s, u) => yoke(0, s, u, 0),
    width: u => gauge * size(u), taper: full, color: ['primary', 'secondary', 'primary'] });
  fx.ribbon({ alpha: release, name: 'magnet', segments: 48, path: (s, u) => yoke(0.31 * gauge, s, u, 0.04 * gauge),
    width: u => gauge * 0.23 * size(u), taper: full, color: 'accent' });
  fx.ribbon({ alpha: release, name: 'magnet', segments: 48, path: (s, u) => yoke(-0.39 * gauge, s, u, 0.06 * gauge),
    width: u => gauge * 0.09 * size(u), taper: full, color: 'core' });

  for (const side of [-1, 1]) {
    const x = side * gap;
    const cap = (base: number, length: number, s: number, u: number, zOff = 0): [number, number, number] => {
      const y = tip + gauge * (base + s * length);
      const k = size(u);
      return [x * k, y * k, (zAt(x, y) + zOff) * k];
    };
    fx.ribbon({ alpha: release, name: 'magnet', segments: 2, path: (s, u) => cap(-0.66, 0.66, s, u, 0.01 * gauge),
      width: u => gauge * size(u), taper: full, color: ['secondary', 'core'] });
    fx.ribbon({ alpha: release, name: 'tips', segments: 2, path: (s, u) => cap(-0.57 * power(u), 0.61 * power(u), s, u, 0.04 * gauge),
      width: u => gauge * 1.04 * size(u) * smooth(power(u) * 6), taper: full, color: 'bad', glow: 0.18 });
    fx.ribbon({ alpha: release, name: 'tips', segments: 2, path: (s, u) => cap(-0.09, 0.08, s, u, 0.06 * gauge),
      width: u => gauge * 0.76 * size(u) * power(u), taper: full, color: 'core', glow: 0.45 });
    fx.shape(glow, { name: 'tips',
      pos: u => [x * size(u), (tip - 0.2 * gauge) * size(u), (zAt(x, tip - 0.2 * gauge) + 0.05 * gauge) * size(u)],
      size: u => gauge * 1.7 * power(u) * size(u), color: 'bad', glow: 0.75,
      alpha: fx.look.solid > 0 ? 0.22 : 0.85, p: { power: 2.4 } });

    const count = Math.max(2, Math.round(rays * Math.sqrt(fx.intensity)));
    for (let i = 0; i < count; i++) {
      const angle = 0.17 + 1.43 * i / (count - 1) + fx.rand.range(-0.06, 0.06);
      const length = fx.rand.range(0.52, 1) * reach;
      const dx = side * Math.sin(angle), dy = Math.cos(angle);
      const dz = (i % 2 === 0 ? 1 : -1) * 0.68 * Math.sin(angle);
      const y0 = tip - 0.2 * gauge;
      fx.ribbon({ alpha: release, name: 'rays', segments: 4, color: 'bad', glow: 0.32,
        path: (s, u) => {
          const d = 0.64 * gauge + length * (0.3 + 0.7 * power(u)) * s;
          const k = size(u);
          return [(x + dx * d) * k, (y0 + dy * d) * k, (zAt(x, y0) + dz * d) * k];
        }, width: u => 0.25 * gauge * size(u) * power(u), taper: s => 1 - 0.78 * s });
    }
  }
  for (let i = 0; i < 3; i++) {
    const rise = reach * (0.41 + 0.38 * i + fx.rand.range(-0.055, 0.055));
    const fanZ = (i - 1) * reach * 0.92;
    fx.ribbon({ alpha: release, name: 'field', segments: 24, color: ['accent', 'core', 'primary'], glow: 0.35,
      path: (s, u) => {
        const a = Math.PI * s;
        const k = size(u);
        const fx0 = -gap * (0.78 + 0.11 * i) * Math.cos(a);
        const fy0 = tip + 0.13 * gauge + rise * (0.85 + 0.15 * power(u)) * Math.sin(a);
        return [fx0 * k, fy0 * k, (zAt(fx0, fy0) + fanZ * Math.sin(a)) * k];
      }, width: u => gauge * (0.09 + 0.075 * power(u)) * size(u),
      taper: s => 0.4 + 0.6 * Math.sin(Math.PI * s) });
  }
  fx.sound('hit', { volume: 0.26, pitch: 1.5 });
}

export default defineEffect({
  id: 'light.magnet-pole-flicker', title: 'Magnet poles flicker red', category: 'light',
  use: 'Place at the center of a horseshoe magnet to warn of a magnetic discharge with blinking red pole tips.',
  find: {
    en: ['magnet poles flicker red', 'flashing magnet tips', 'horseshoe magnet warning', 'magnetic field pulse'],
    zh: ['磁铁两极闪红光', '马蹄形磁铁', '磁极闪烁', '磁场脉冲'],
  },
  events: ['attack.warning'], timing: 'once', duration: 2.25, extent: 1.55, extentMax: 2,
  kind: 'glow', objects: ['magnet'],
  params: {
    gap: { default: 0.56, min: 0.43, max: 0.75, about: 'Half the spacing between the two pole centers.' },
    gauge: { default: 0.38, min: 0.26, max: 0.49, about: 'Thickness of the bent magnet and its contact faces.' },
    height: { default: 0.78, min: 0.59, max: 1.01, about: 'Length of the straight limbs above the bend.' },
    beats: { default: 4, min: 2, max: 6, about: 'Number of light pulses over the warning.' },
    duty: { default: 0.6, min: 0.4, max: 0.82, about: 'Fraction of a pulse for which the pole faces light up.' },
    reach: { default: 0.55, min: 0.32, max: 0.78, about: 'Reach of the magnetic arcs and warning rays.' },
    rays: { default: 4, min: 2, max: 6, about: 'Number of short light rays around each tip.' },
  },
  variants: {
    overload: { about: 'Heavy pole shoes signal an imminent overload with short red bursts.',
      params: { beats: 6, gauge: 0.48, rays: 6, duty: 0.46, reach: 0.74 } },
    pickup: { about: 'A small green magnet pulses twice over a collectible.',
      scale: 0.7, colors: ['#5cffa4', '#125687', '#fcff7f'], params: { beats: 2, gap: 0.47, rays: 2 } },
    induction: { about: 'Wide blue poles sustain a tall field with no warning rays.',
      colors: ['#53deff', '#4933bf', '#99fff0'], parts: { rays: { off: true } },
      params: { gap: 0.73, gauge: 0.29, reach: 0.78, duty: 0.8 } },
  },
  build, reduced: build,
});
