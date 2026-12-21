import { defineEffect } from '../../core/index.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'nature.fading-feather', category: 'nature', title: 'Fading feather silhouette',
  use: 'Place a translucent feather where a wing beat or flight spell leaves a fading impression in the air.',
  find: {
    en: ['translucent fading feather silhouette', 'ghost feather', 'vanishing plume', 'single feather afterimage', 'spectral quill'],
    zh: ['半透明羽毛剪影', '渐隐的羽毛', '羽毛残影', '消散的羽翎'],
  },
  events: ['jump', 'spell.cast'], timing: 'once', duration: 1.6,
  kind: 'echo', objects: [], elemental: true, extent: 1.55, extentMax: 2.15,
  params: {
    length: { default: 2.65, min: 1.8, max: 3.5, about: 'Length from the bare quill to the tip.' },
    breadth: { default: 0.42, min: 0.28, max: 0.55, about: 'Reach of the broader vane in units.' },
    bend: { default: 0.19, min: 0.05, max: 0.34, about: 'Arch of the central shaft in units.' },
    barbs: { default: 17, min: 12, max: 22, about: 'Number of swept barb groups per side.' },
    angle: { default: 0.84, min: 0.28, max: 1.35, about: 'Angle of the quill above horizontal in radians.' },
    roll: { default: 0.52, min: 0.12, max: 0.94, about: 'Amplitude of the feather rolling about its shaft in radians.' },
    linger: { default: 0.3, min: 0.14, max: 0.52, about: 'Fraction of the play before the base starts fading.' },
    down: { default: 9, min: 3, max: 18, about: 'Loose flecks of down released along the vanes.' },
  },
  variants: {
    pinion: { about: 'A long narrow flight feather for a swift leap.', params: { length: 3.4, breadth: 0.29, angle: 0.42, bend: 0.11 }, speed: 1.35 },
    downy: { about: 'A short soft plume that sheds extra down as it turns.', params: { length: 1.95, breadth: 0.5, barbs: 13, down: 18, roll: 0.85 }, speed: 0.78 },
    apparition: { about: 'A nearly upright quill that holds still before vanishing.', params: { angle: 1.32, linger: 0.51, roll: 0.14, bend: 0.08 }, parts: { down: { off: true } }, hue: 85 },
  },
  build(fx) {
    const { length, breadth, bend, barbs, angle, roll, linger, down } = fx.p as Record<
      'length' | 'breadth' | 'bend' | 'barbs' | 'angle' | 'roll' | 'linger' | 'down', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(barbs);
    const phase = fx.rand.range(-0.55, 0.55);
    const lean = angle + fx.rand.range(-0.09, 0.09);
    const motion = fx.reduced ? 0.12 : 1;
    const flat = fx.look.solid > 0;

    // One rolled surface, measured along and across the shaft. Ribbons take its xy
    // projection; released down keeps the third coordinate of its point of origin.
    function point(t: number, across: number, u: number): [number, number, number] {
      const wave = Math.sin(phase + 5.4 * u);
      const pitch = lean + motion * (0.14 * wave - 0.18 * u);
      const twist = 0.38 * (t - 0.5) + roll * motion * Math.sin(phase + 6 * u - 1.8 * t);
      const along = (t - 0.5) * length;
      const arch = bend * 4 * t * (1 - t);
      const normal = (arch + across) * Math.cos(twist);
      return [k * (along * Math.cos(pitch) - normal * Math.sin(pitch) + motion * 0.1 * wave),
        k * (along * Math.sin(pitch) + normal * Math.cos(pitch)),
        k * ((arch + across) * Math.sin(twist) + 0.17 * along * Math.cos(phase + u * 4) * motion)];
    }
    function projected(t: number, across: number, u: number): [number, number] {
      const [x, y] = point(t, across, u);
      return [x, y];
    }
    function veil(u: number, t: number) {
      const start = linger + 0.17 * t;
      return smooth((u - 0.045 * t) / 0.105) * (1 - smooth((u - start) / (0.79 + 0.15 * t - start)));
    }

    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const f = i / n;
        const base = 0.16 + 0.8 * f + (side > 0 ? 0.012 : 0);
        const split = i === Math.floor(n * (side > 0 ? 0.36 : 0.59)) || i === 2;
        const fan = Math.pow(Math.sin(Math.PI * (0.065 + 0.935 * f)), 0.72) * (1 - 0.35 * f) * (1 - 0.54 * smooth((f - 0.71) / 0.29));
        const reach = side * breadth * (side > 0 ? 0.76 : 1) * fan * fx.rand.range(0.93, 1.04) * (split ? 0.63 : 1);
        const sweep = Math.min(0.8 * (1 - base), 0.08 + 0.16 * fan);
        const width = k * length * (flat ? 1.05 : 1.18) / n * (1 - 0.28 * f);
        fx.ribbon({ name: side > 0 ? 'innerVane' : 'outerVane', segments: 9,
          path: (s, u) => projected(base + sweep * s * (0.58 + 0.42 * s), reach * s, u),
          head: u => flat ? Math.sqrt(veil(u, f)) : 1,
          width: u => width * (flat ? Math.sqrt(veil(u, f)) : 1), taper: s => (1 - s ** 4) * (1 - 0.24 * s),
          alpha: u => flat ? 1 : (0.63 - 0.08 * (i % 3)) * veil(u, f),
          color: side > 0 ? ['primary', 'accent'] : ['secondary', 'primary'], glow: 0.14,
        });
      }
    }
    fx.ribbon({ name: 'quill', segments: 32, path: (s, u) => projected(s, 0, u),
      width: u => k * length * 0.024 * (flat ? veil(u, 1) : 1), taper: s => (1 - s ** 1.3) * (0.6 + 0.4 * smooth(s / 0.12)),
      color: ['accent', 'core', 'primary'], alpha: u => flat ? 1 : 0.88 * veil(u, 1), glow: 0.28 });

    for (let j = 0; j < 3; j++) {
      const u = 0.16 + 0.17 * j;
      const at = point(0.32 + j * 0.22, (j === 1 ? 0.65 : -0.7) * breadth, u);
      fx.field({ name: 'down', sprite: 'mote', at: u * fx.duration, count: down * fx.intensity / 3,
        from3d: { shape: 'sphere', r: 0.085 * k, at }, speed: [0.18 * k, 0.62 * k], drag: 0.7,
        gravity: 0.23, life: [0.36, 0.65], size: [0.022 * k, 0.047 * k], aspect: [1.2, 2.4], spin: [-3, 3],
        color: ['accent', 'primary', 'secondary'], glow: 0.34,
        sizeOver: s => smooth(s / 0.23) * (1 - s * s), alphaOver: s => 0.75 * (1 - s) });
    }
    fx.sound('sweep', { volume: 0.13, pitch: 1.28 });
  },
});
