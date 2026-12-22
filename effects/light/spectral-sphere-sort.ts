import { defineEffect } from '../../core/index.ts';
import { spectralMarble } from '../../shapes/spectral-marble.ts';

function sweep(t: number) {
  const a = Math.min(1, Math.max(0, t));
  return a * a * (3 - 2 * a);
}

export default defineEffect({
  id: 'light.spectral-sphere-sort',
  title: 'Ghostly ribbons sorting spheres',
  category: 'light',
  use: 'Play at the center of a puzzle when wisps of light sort floating glass spheres from smallest to largest.',
  find: {
    en: ['ghostly light ribbons sorting spheres', 'spectral silk arranging orbs', 'magic marble size sort', 'wisps ordering glass balls'],
    zh: ['幽灵光带分拣球体', '光丝排列玻璃球', '魔法弹珠按大小排序', '灵光飘带整理光球'],
  },
  events: ['ui.confirm', 'pickup.item'],
  timing: 'once', duration: 2.1, extent: 2.65, extentMax: 3.65,
  kind: 'sweep', objects: ['spheres'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of spheres to arrange.' },
    spacing: { default: 0.95, min: 0.82, max: 1.14, about: 'Distance between centers along the finished row.' },
    radius: { default: 0.41, min: 0.3, max: 0.46, about: 'Radius of the largest glass sphere.' },
    height: { default: 1.15, min: 0.72, max: 1.55, about: 'Height of the two opposing streams above and below the row.' },
    curl: { default: 0.42, min: 0.18, max: 0.65, about: 'Depth of the wave in each strand of light.' },
    width: { default: 0.24, min: 0.14, max: 0.36, about: 'Full width of the floating silk bands.' },
    travel: { default: 0.45, min: 0.32, max: 0.52, about: 'Fraction of the play each sphere spends crossing the board.' },
    wake: { default: 0.78, min: 0.45, max: 1, about: 'Length of the trailing silk as a fraction of the crossing.' },
  },
  variants: {
    moonstones: { about: 'Three large blue moonstones drift into place on broad, slow waves.',
      colors: ['#7de9fa', '#5851bd', '#ccb0ff'], speed: 0.8, params: { count: 3, spacing: 1.14, radius: 0.46, width: 0.35, travel: 0.52 } },
    quickThread: { about: 'Six small marbles snap into a tight row on short threads of light.',
      speed: 1.32, params: { count: 6, spacing: 0.82, radius: 0.31, height: 0.73, width: 0.15, travel: 0.33, wake: 0.48 } },
    aurora: { about: 'Long, high green and violet curtains curl behind each sphere.',
      colors: ['#62ffd1', '#7257f2', '#cff577'], params: { curl: 0.65, width: 0.36, height: 1.5, wake: 1 } },
  },
  build(fx) {
    const { count, spacing, radius, height, curl, width, travel, wake } = fx.p as
      Record<'count' | 'spacing' | 'radius' | 'height' | 'curl' | 'width' | 'travel' | 'wake', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const pitch = spacing * k;
    const half = (n - 1) * pitch / 2;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced ? 0.18 : 1;
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const veil = (u: number) => sweep(u / 0.11) * sweep((0.96 - u) / 0.15);
    const split = Math.ceil(n / 2);
    const beads = Array.from({ length: n }, (_, i) => {
      const rank = i / (n - 1);
      const lane = i < split ? 1 : -1;
      const sign = lane * side;
      const slot = i < split ? i + n - split : i - split;
      const x = i * pitch - half;
      const r = Math.min(radius * k, pitch * 0.49) * (0.46 + 0.54 * rank);
      const y = r - radius * k * 0.72;
      const z = (rank - 0.5) * 0.48 * pitch;
      const startX = slot * pitch - half + fx.rand.range(-0.09, 0.09) * pitch;
      const startY = sign * k * height * fx.rand.range(0.78, 1.08);
      const startZ = sign * k * height * (0.46 + 0.2 * rank);
      const phase = fx.rand.range(-0.55, 0.55);
      const start = lane > 0 ? 0.08 + 0.09 * rank : 0.23 - 0.08 * (rank - 0.5);
      const progress = (u: number) => sweep((u - start) / travel);
      const color = (['secondary', 'primary', 'accent'] as const)[Math.min(2, Math.floor(rank * 3))]!;
      const shade = i < split ? 'accent' as const : 'secondary' as const;
      // Keep the two streams apart in height and depth until they turn into their individual sockets.
      const route = (s: number): [number, number, number] => {
        const wave = curl * k * Math.sin(Math.PI * s) * (0.48 + 0.62 * Math.sin(Math.PI * 2 * s + phase));
        const zWave = curl * k * 0.62 * Math.sin(Math.PI * s) * Math.cos(Math.PI * 2 * s + phase);
        return [x + calm * (startX - x) * (1 - s),
          y + calm * ((startY - y) * (1 - s * s * s) + sign * wave),
          z + calm * ((startZ - z) * (1 - s * s) + sign * zWave)];
      };
      return { x, y, z, r, sign, lane, start, progress, color, shade, route };
    });

    for (const { progress, route, start, sign, lane, color } of beads) {
      const band = (u: number) => width * k * sweep((u - start + 0.08) / 0.14) * sweep((start + travel + 0.16 - u) / 0.18);
      // The free end extends behind the starting point and then catches the sphere.
      const path = (s: number, u: number, edge: number): [number, number, number] => {
        const p = progress(u);
        const length = (0.31 + 0.76 * p) * Math.sqrt(wake) * sweep((start + travel + 0.16 - u) / 0.23);
        const t = p - (1 - s) * length;
        const [x, y, z] = route(Math.max(0, t));
        const flutter = Math.sin(5 * s - u * 6 * calm) * (1 - s) * curl * k * 0.68 * calm;
        const zFlutter = Math.cos(4 * s - u * 5 * calm) * (1 - s) * curl * k * 0.55 * calm;
        return [x - lane * Math.min(0, t) * pitch * 1.5 * calm,
          y + sign * (flutter - Math.min(0, t) * k * height * 1.42 * calm + edge * band(u) * Math.sin(Math.PI * s) * Math.cos(5 * s + 2 * u)),
          z + sign * (zFlutter - Math.min(0, t) * k * height * 0.45 * calm + edge * band(u) * 0.28 * Math.sin(Math.PI * s))];
      };
      const release = (u: number) => sweep((start + travel + 0.16 - u) / 0.05);
      fx.ribbon({ name: 'silk', path: (s, u) => path(s, u, 0), segments: 24,
        width: u => band(u) * (flat ? 0.83 : 1.35), taper: s => Math.sin(Math.PI * s) ** 0.8,
        color: ['secondary', color, 'primary', 'accent'], alpha: u => (flat ? 1 : 0.44) * release(u), glow: 0.75 });
      fx.ribbon({ name: 'filaments', path: (s, u) => path(s, u, 0.64), segments: 24,
        width: u => band(u) * 0.27, taper: s => Math.sin(Math.PI * s) ** 0.55,
        color: [color, 'core', 'primary', 'core'], alpha: release, glow: 0.95 });
    }
    // Each seated marble catches a little 3D horizontal loop of the passing thread.
    for (const { x, y, z, r, color, start } of beads) {
      fx.ribbon({ name: 'loops', at: (start + travel - 0.035) * fx.duration, dur: 0.43, segments: 23,
        path: (s, u) => {
          const a = s * 5.6 + 0.37;
          const reach = r * (1.1 + 0.65 * sweep(u));
          return [x + reach * Math.cos(a), y - r * 0.84 + reach * 0.31 * Math.sin(a), z + reach * 0.9 * Math.sin(a)];
        },
        width: u => width * k * 0.37 * sweep(u / 0.22) * sweep((1 - u) / 0.58),
        taper: s => Math.sin(s * Math.PI), color: [color, 'core', 'primary'], glow: 0.76 });
    }
    for (const { r, route, progress, color, shade, lane } of beads) {
      fx.shape(spectralMarble, { name: 'spheres', pos: u => route(progress(u)),
        size: u => r / 0.72 * veil(u), color, color2: shade, color3: 'core',
        p: { roll: u => lane * calm * 0.22 * Math.sin(Math.PI * progress(u)) } });
    }
    fx.sound('sweep', { at: 0.13, volume: 0.31 });
    fx.sound('sparkle', { at: (travel + 0.2) * fx.duration, volume: 0.42 });
  },
});
