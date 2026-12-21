import { defineEffect, ease } from '../../core/index.ts';
import { fenceSnow } from '../../shapes/fence-snow.ts';

const duration = 1.84;
const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'ice.fence-snow-shake',
  title: 'Wooden fence shaking off snow',
  category: 'ice',
  use: 'Place at the centre of a snowy fence when a blow bends the rails and sends their snow flying.',
  find: {
    en: ['wooden fence bending shaking snow', 'snow shaken off fence rails', 'flexing wooden fence', 'snow falling from a railing'],
    zh: ['木栅栏弯曲抖落积雪', '木栏杆晃动', '篱笆落雪', '震落积雪'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.25, extentMax: 2.85,
  kind: 'spray', objects: ['fence'],
  params: {
    span: { default: 2.1, min: 1.55, max: 2.65, about: 'Half span of the loaded fence in world units.' },
    timber: { default: 0.64, min: 0, max: 1, about: 'Weight of the planks, or 0 for a single suspended wire.' },
    depth: { default: 0.1, min: 0.052, max: 0.14, about: 'Snow depth as a fraction of the half span.' },
    bend: { default: 0.23, min: 0.09, max: 0.32, about: 'Depth of the bow midway between the two fastenings.' },
    frequency: { default: 2.65, min: 1.7, max: 3.8, about: 'Rebounds per second after the fence is released.' },
    count: { default: 68, min: 24, max: 108, about: 'Number of loose clumps and powder flecks.' },
    toss: { default: 1.04, min: 0.48, max: 1.44, about: 'Launch speed of the snow in half spans per second.' },
  },
  variants: {
    wire: {
      about: 'A single taut wire twangs, scattering a thin line of snow from the centre out.',
      params: { timber: 0, frequency: 3.65, depth: 0.064, span: 2.54, bend: 0.3, count: 46 },
      colors: { primary: '#76b7de', secondary: '#30548a', accent: '#afdcf2', core: '#effaff' },
      parts: { fence: { colors: ['#8298ac', '#35425d', '#d4ecff'] } },
    },
    deepDrift: {
      about: 'Heavy drifts break apart in a slow shower over thick cedar planks.',
      params: { timber: 1, depth: 0.14, bend: 0.29, count: 105, frequency: 1.85, toss: 0.72 },
      speed: 0.82, parts: { fence: { colors: ['#b57242', '#552c26', '#ebad69'] } },
    },
    garden: {
      about: 'A short garden fence gives a light shiver and sheds a dusting of snow.',
      params: { span: 1.6, timber: 0.26, depth: 0.06, bend: 0.115, count: 28, toss: 0.55 },
      speed: 1.25, parts: { fence: { colors: ['#4a9b88', '#214d56', '#9ad0ae'] } },
    },
    roofSlide: {
      about: 'Packed snow breaks loose from an eave and tumbles past the window in one sudden shower.',
      params: { timber: 0, span: 2.2, depth: 0.14, bend: 0.09, frequency: 2.25, count: 60, toss: 0.48 },
      colors: { primary: '#4277a5', accent: '#77add2', core: '#c3dfef' },
      speed: 1.18, parts: { fence: { off: true }, clumps: { size: 1.8 }, powder: { size: 0.55 } },
    },
    railIce: {
      about: 'A thin crust of ice flakes off a rigid frosted rail in a crisp, quick patter.',
      params: { timber: 0, span: 2.02, depth: 0.095, bend: 0.09, frequency: 3.15, count: 108, toss: 0.48 },
      colors: { primary: '#2f8fc4', secondary: '#102c46', accent: '#55b6e2', core: '#c9ecfb' },
      parts: { fence: { colors: ['#587387', '#1e3042', '#9dc0d6'] }, clumps: { size: 1.5 }, powder: { size: 1.35 } },
    },
  },
  build(fx) {
    const { span, timber, depth, bend, frequency, count, toss } = fx.p as Record<
      'span' | 'timber' | 'depth' | 'bend' | 'frequency' | 'count' | 'toss', number>;
    const wire = timber === 0 ? 1 : 0;
    const width = wire ? 0.016 : 0.039 + 0.04 * timber;
    const k = span * Math.sqrt(fx.intensity);
    const salt = fx.rand.angle();
    const strike = 0.35;
    const rate = fx.reduced ? 1.45 : frequency;
    const amplitude = bend * (fx.reduced ? 0.32 : 1);
    const size = (u: number) => k * (0.82 + 0.18 * smooth(u / 0.09)) * (1 - smooth((u - 0.78) / 0.21));
    const bow = (u: number) => {
      const t = u * duration - strike;
      if (t < 0) return -amplitude * (0.13 + 0.87 * smooth((t + 0.21) / 0.21));
      return -amplitude * Math.cos(t * rate * 2 * Math.PI) * Math.exp(-3.3 * t);
    };
    const twist = (u: number) => {
      const t = Math.max(0, u * duration - strike);
      return amplitude * Math.sin(t * rate * 3 * Math.PI) * Math.exp(-3.6 * t) * 0.72;
    };
    const p = { wire, width, depth, salt, bow, twist };
    const wood = !wire && !fx.recoloured('fence');
    fx.shape(fenceSnow, {
      name: 'fence', dur: duration, size, p: { ...p, natural: wood ? 1 : 0 }, glow: 0,
      color: wood ? 'gold' : 'primary', color2: 'secondary', color3: wood ? 'gold' : 'accent',
    });
    fx.shape(fenceSnow, {
      name: 'snowpack', dur: duration, size, color: 'primary', color2: 'accent', color3: 'core', glow: 0,
      p: { ...p, snow: 1, shed: u => (u * duration - strike - 0.28 / rate) * rate * 0.72 },
    });

    // The second board unloads later. Sample each breaking patch at release,
    // then let the engine carry the fragments under the game's own forces.
    const patches = wire ? 10 : 7;
    for (let row = 0; row < (wire ? 1 : 2); row++) {
      for (let i = 0; i < patches; i++) {
        const x = 1.7 * ((i + fx.rand.range(0.26, 0.74)) / patches - 0.5);
        const at = strike + (0.28 + (0.19 * row + 0.17 * Math.abs(x) - 0.025 * Math.sin(21 * x + salt)) / 0.72) / rate;
        const u = at / duration;
        const y = (wire ? 0 : row === 0 ? 0.19 : -0.19) + width + 0.45 * depth
          + Math.max(0, 1 - x * x / 0.6724) * (bow(u) + x * twist(u));
        const speed = toss * k * (fx.reduced ? 0.38 : 1) * (1 - 0.42 * Math.abs(x));
        const n = count * fx.intensity / (wire ? patches : 2 * patches);
        const from = { shape: 'disc' as const, r: 0.052 * k, at: [x * k, y * k] as [number, number] };
        fx.sprites({
          name: 'clumps', at, from, count: n * 0.35, sprite: fx.look.solid ? 'puff' : 'disc', aspect: [1.04, 1.46],
          life: [0.48, 0.72], dir: 1.57 + x * 0.38, spread: 1.18, speed: [0.42 * speed, speed],
          gravity: 3.5 * k, size: [0.26 * depth * k, 0.54 * depth * k], sizeOver: t => 1 - smooth((t - 0.42) / 0.58),
          color: ['core', 'core', 'primary', 'accent'], glow: 0, rot: [0, 6.28], spin: [-4, 4],
        });
        fx.sprites({
          name: 'powder', at, from, count: n * 0.65, sprite: 'mote', emit: 0.055,
          life: [0.46, 0.83], dir: 1.57 + x * 0.36, spread: 1.85, speed: [0.58 * speed, 1.33 * speed],
          drag: 1.25, gravity: 2.55 * k, size: [0.018 * k, 0.036 * k], sizeOver: t => 1 - smooth((t - 0.38) / 0.62),
          color: ['core', 'core', 'accent'], glow: 0.14,
        });
      }
    }
    fx.sound('hit', { at: 0.16, volume: 0.44, pitch: wire ? 1.65 : 0.76 });
    fx.sound('sweep', { at: strike + 0.22 / rate, volume: 0.34, pitch: 1.22 });
    fx.feel({ at: strike, shake: 0.07 });
  },
});
