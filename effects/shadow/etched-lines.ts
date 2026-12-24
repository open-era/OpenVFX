import { clamp01, defineEffect, ease } from '../../core/index.ts';

export default defineEffect({
  id: 'shadow.etched-lines',
  title: 'Etched line shadows',
  category: 'shadow',
  use: 'Centre on an engraved surface when inspecting it to bring out the faint shadows along its cuts.',
  find: {
    en: ['faint shadows beside etched lines', 'engraved grooves', 'shadow along a cut', 'incised line shading', 'raking light on engraving'],
    zh: ['刻线旁的淡影', '雕刻凹槽', '刻痕阴影', '侧光下的刻纹'],
  },
  events: ['ui.select'],
  kind: 'shadow',
  objects: [],
  timing: 'once',
  duration: 1.6,
  extent: 1.85,
  extentMax: 2.45,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of parallel incisions.' },
    length: { default: 3.2, min: 2.2, max: 4.3, about: 'Length of the longest cut in units.' },
    spacing: { default: 0.33, min: 0.26, max: 0.46, about: 'Distance between neighbouring cuts in units.' },
    width: { default: 0.115, min: 0.075, max: 0.155, about: 'Full width across the bevels of each groove.' },
    bend: { default: 0.135, min: 0.02, max: 0.45, about: 'Depth of the S curve traced by the graver.' },
    offset: { default: 0.11, min: 0.05, max: 0.17, about: 'Reach of the shadow below each lip as the light passes.' },
    trace: { default: 0.38, min: 0.19, max: 0.56, about: 'Fraction of the play spent revealing the engraving.' },
  },
  variants: {
    copperplate: {
      about: 'Dense fine hatching for the warm copper face of a printing plate.',
      colors: ['#da8548', '#753f30', '#ffcb81'], params: { count: 7, width: 0.085, bend: 0.05, spacing: 0.26, offset: 0.07 },
    },
    chisel: {
      about: 'Three broad, deeply shaded cuts for a roughly carved stone tablet.',
      colors: ['#9dadaf', '#465464', '#dbdeda'], params: { count: 3, width: 0.155, length: 2.55, spacing: 0.45, offset: 0.17 },
    },
    filigree: {
      about: 'A long curling flourish picks up a slow glint along a gilt border.',
      colors: ['#f2b239', '#a76620', '#fff5ae'], params: { length: 4.1, bend: 0.44, count: 4, trace: 0.55 }, speed: 0.8,
    },
    scuffedRubber: {
      about: 'Tight rows of fine scratches across dark matte rubber as a bright glint sweeps along them.',
      colors: { primary: '#5b5f65', secondary: '#24272b', dark: '#121417', accent: '#cfe8ff', core: '#ffffff' },
      params: { count: 7, length: 2.8, spacing: 0.26, width: 0.08, bend: 0.24, offset: 0.09, trace: 0.22 },
      glow: 1.35, speed: 1.15, intensity: 1.15,
      parts: { lip: { size: 1.25 } },
    },
    graphite: {
      about: 'Straight parallel pencil strokes build a single direction of soft graphite shading.',
      colors: { primary: '#70757d', secondary: '#3b3e43', dark: '#15171a', accent: '#c2c6cb', core: '#f2f3f5' },
      params: { count: 7, length: 4.2, spacing: 0.26, width: 0.115, bend: 0.02, offset: 0.14, trace: 0.5 },
      glow: 0.85, speed: 1.05,
      parts: { lip: { size: 0.85 } },
    },
    whiteStress: {
      about: 'White stress lines whiten across dark rubber as it stretches, then fade away as it relaxes.',
      colors: { primary: '#ffffff', secondary: '#202225', dark: '#101214', accent: '#ffffff', core: '#ffffff' },
      params: { count: 6, length: 3.4, spacing: 0.3, width: 0.1, bend: 0.07, offset: 0.1, trace: 0.33 },
      glow: 1.75, speed: 0.8, intensity: 1.15,
      parts: { lip: { size: 1.45 }, bevel: { size: 1.15 } },
    },
  },
  build(fx) {
    const p = fx.p;
    const scale = Math.sqrt(fx.intensity);
    const count = Math.round(p.count);
    const flat = fx.look.solid > 0;
    for (let i = 0; i < count; i++) {
      const row = i / (count - 1);
      const y = (0.5 - row) * (count - 1) * p.spacing;
      const span = p.length * (1 - 0.29 * Math.abs(2 * row - 1)) * fx.rand.range(0.95, 1.03);
      const shift = fx.rand.range(-0.07, 0.07) + (row - 0.5) * 0.28;
      const width = p.width * fx.rand.range(0.9, 1.08);
      const head = (u: number) => ease.out(clamp01((u - row * 0.12) / p.trace));
      const tail = (u: number) => ease.smooth(clamp01((u - 0.63 - row * 0.08) / 0.24));
      const taper = (s: number) => Math.min(1, s * 8, (1 - s) * 11) * (0.91 + 0.09 * Math.sin(s * 13 + i));
      const edge = (bias: number, z = 0, cast = false) => (s: number, u: number): [number, number, number] => {
        const x = (s - 0.5) * span + shift;
        const cut = y + x * 0.18 + p.bend * Math.sin(x * 2.3 + row * 0.52);
        const shade = cast ? p.offset * (0.28 + 0.47 * Math.sin(Math.PI * u)) : 0;
        return [scale * x, scale * (cut + (bias * width - shade) * taper(s)), scale * z];
      };
      const band = { space: 'ground' as const, head, tail, taper, segments: 14, glow: 0 };
      const pixel = fx.look.theme.pixel > 0;
      fx.ribbon({ ...band, name: 'shadow', path: edge(-0.22, 0, true), width: scale * (pixel ? Math.max(0.065, width * 0.75) : width * (flat ? 1.55 : 1.3)),
        color: fx.recoloured('shadow', true) ? 'primary' : 'dark', alpha: pixel ? 1 : flat ? 0.32 : 0.36 });
      fx.ribbon({ ...band, name: 'groove', path: edge(0, 0.02), width: scale * width, color: 'secondary' });
      fx.ribbon({ ...band, name: 'bevel', path: edge(-0.16, 0.045), width: scale * width * 0.62, color: 'primary' });
      const light = (u: number) => Math.sin(Math.PI * clamp01((u - 0.08 * row) / 0.84));
      fx.ribbon({ ...band, name: 'lip', path: edge(-0.46, 0.075), width: u => scale * width * (0.32 + 0.18 * light(u)),
        color: ['accent', 'accent', 'accent', 'core', 'accent', 'accent', 'accent'] });
    }
    fx.sound('sweep', { volume: 0.15, pitch: 0.78 });
  },
});
