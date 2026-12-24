import { defineEffect, ease } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { disc } from '../../shapes/basic.ts';

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

export default defineEffect({
  id: 'smoke.parting-vapor-thread',
  title: 'Glowing thread parting vapor',
  category: 'smoke', kind: 'fog', objects: [], elemental: true,
  use: 'Center on a strike through fog to send a luminous thread from left to right and roll the mist away on both sides.',
  find: {
    en: ['parting vapor glowing thread', 'filament slicing through mist', 'fog splitting around a strand of light', 'light thread cutting steam'],
    zh: ['发光丝线分开雾气', '光丝划破薄雾', '蒸汽向两侧散开', '光线穿雾'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.4, extent: 2.65, extentMax: 3.5,
  params: {
    length: { default: 4.3, min: 3, max: 5.6, about: 'Full distance the luminous strand crosses.' },
    count: { default: 5, min: 4, max: 6, about: 'Number of rolling folds along each bank of mist.' },
    radius: { default: 0.76, min: 0.55, max: 0.91, about: 'Size of each vapor billow.' },
    gap: { default: 0.84, min: 0.54, max: 1.3, about: 'Distance each bank peels away from the thread.' },
    width: { default: 0.078, min: 0.035, max: 0.12, about: 'Thickness of the bright strand inside its halo.' },
    bend: { default: 0.13, min: 0.02, max: 0.29, about: 'Height of the ripple running down the strand.' },
    sweep: { default: 0.46, min: 0.29, max: 0.64, about: 'Seconds for the bright point to draw out the thread.' },
  },
  variants: {
    whisper: { about: 'A fine slow strand opens a narrow channel in sparse haze.', params: { width: 0.036, count: 4, radius: 0.58, sweep: 0.62 }, speed: 0.82 },
    cleave: { about: 'A taut, hot filament tears dense vapor wide apart.', params: { bend: 0.025, width: 0.094, sweep: 0.3, gap: 1.25, count: 6 }, colors: ['#ff8545', '#7a3059', '#ffda82'] },
    seaSilk: { about: 'A short undulating blue strand stirs a thick bank of sea mist.', params: { length: 3.2, radius: 0.81, bend: 0.27, gap: 0.67 }, colors: ['#3bbacc', '#4755a4', '#a5ffe7'] },
    rotorSlice: {
      about: 'A broad cold steel blade spins fast through thick pale fog, shearing a wide gap like a ceiling propeller cutting mist.',
      spin: 11,
      glow: 0.45,
      colors: ['#c9d6e2', '#546878', '#f2f9ff'],
      params: { length: 4.6, count: 6, radius: 0.88, gap: 1.28, width: 0.12, bend: 0.02, sweep: 0.29 },
      parts: {
        thread: { size: 4, glow: 0.35, colors: ['#eef5fa', '#c2d2de', '#ffffff'] },
        aura: { size: 2, opacity: 0.55, colors: ['#8fa6b8', '#4f6377', '#dcebf5'] },
        vapor: { density: 1.2, saturation: 0.4, colors: ['#e4edf4', '#93a6b7', '#fbfdff'] },
        needle: { off: true },
      },
    },
  },
  build(fx) {
    const { length, count, radius, gap, width, bend, sweep } = fx.p as Record<'length' | 'count' | 'radius' | 'gap' | 'width' | 'bend' | 'sweep', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(-0.8, 0.8);
    const wave = (s: number, t: number) => k * bend * Math.sin(Math.PI * s) * Math.sin(s * 7.6 - t * 3.8 + phase);
    const x = (s: number) => k * length * (s - 0.5);
    const start = 0.11;
    const n = Math.round(count);
    // Each fold waits for the point of light to reach its own position before peeling back.
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const s = 0.09 + 0.82 * (i + fx.rand.range(-0.18, 0.18)) / (n - 1);
        const arrival = start + s * sweep;
        const r = radius * k * fx.rand.range(0.88, 1.15) * (0.65 + 0.45 * Math.sin(Math.PI * s));
        const reach = gap * k * fx.rand.range(0.77, 1.06);
        const drift = k * fx.rand.range(-0.19, 0.19);
        const end = 0.66 + 0.71 * arrival + fx.rand.range(0.025, 0.135);
        const open = (u: number) => ease.outCubic(clamp((u * end - arrival) / 0.56));
        const dissolve = arrival + 0.18;
        const thin = (u: number) => ease.outCubic(clamp(u * end / 0.12)) * (1 - smooth((u * end - dissolve) / (end - dissolve)));
        const flash = (u: number) => Math.exp(-((u * end - arrival) ** 2) / 0.018);
        fx.volume({
          material: 'smoke', fallback: billow,
          thickness: u => 0.8 + 0.52 * open(u),
          density: u => 1.1 + 0.48 * flash(u), turbulence: 1.1, flow: 0.5,
          name: 'vapor', dur: end, color: 'secondary', color2: 'primary', color3: 'accent',
          size: u => r * thin(u) * (1 + 0.24 * open(u)),
          pos: u => [x(s) + drift * open(u), wave(s, arrival) + side * (r * 0.12 + reach * open(u))],
          rot: u => side * (0.4 + open(u) * 1.25) + 5 * s,
          alpha: flat ? 1 : 0.64, glow: 0.08,
          p: { age: u => 0.08 + 0.74 * u, light: u => 0.18 + 1.4 * flash(u) },
        });
      }
    }
    const life = sweep + 0.53;
    const head = (u: number) => clamp(u * life / sweep);
    const tail = (u: number) => smooth((u * life - sweep - 0.05) / 0.46);
    const path = (s: number, u: number): [number, number] => [x(s), wave(s, start + u * life)];
    const taper = (s: number) => 0.32 + 0.68 * Math.sin(Math.PI * s) ** 0.5;
    const strand = (u: number) => k * width * (1 - smooth((u * life - sweep) / 0.52));
    fx.ribbon({ name: 'aura', at: start, dur: life, path, head, tail, taper,
      width: u => strand(u) * (flat ? 2.9 : 4.8), color: ['secondary', 'primary', 'accent'], alpha: flat ? 1 : 0.48, glow: 0.75 });
    fx.ribbon({ name: 'thread', at: start, dur: life, path, head, tail, taper,
      width: u => strand(u) * 1.42, color: ['accent', 'core', 'core'], glow: 0.72 });
    const tip = (u: number): [number, number] => [x(u), wave(u, start + u * sweep)];
    const bead = (u: number) => k * (width + 0.14) * 1.5 * Math.sin(Math.PI * u) ** 0.4;
    fx.shape(disc, { name: 'needle', at: start, dur: sweep, color: 'secondary', glow: 0.18,
      size: bead, pos: tip, p: { radius: 0.62, hole: -0.1 } });
    fx.shape(disc, { name: 'needle', at: start, dur: sweep, color: 'core', glow: 0.7,
      size: u => 0.68 * bead(u), pos: tip, p: { radius: 0.62, hole: -0.1 } });
    fx.sound('hit', { at: start, volume: 0.24 });
  },
});
