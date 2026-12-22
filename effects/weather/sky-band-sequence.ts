import { clamp01, defineEffect } from '../../core/index.ts';

const duration = 3.2;

function smooth(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'weather.sky-band-sequence',
  title: 'Sky bands lighting up in sequence',
  category: 'weather',
  use: 'Place in the sky above a horizon to light up successive bands of an aurora from the bottom up.',
  find: {
    en: ['sky bands light up sequentially', 'aurora stripes turn on one by one', 'successive arcs of light in the sky', 'layered sky glow', 'ascending northern lights'],
    zh: ['天空光带依次亮起', '极光逐层点亮', '天幕弧光', '层层升起的北极光'],
  },
  events: ['level.start'],
  timing: 'once', duration, extent: 3.8, extentMax: 4.9,
  kind: 'sky', objects: [], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of sky bands that light in turn.' },
    span: { default: 3.55, min: 2.7, max: 4.6, about: 'Half span of the lowest band.' },
    spacing: { default: 0.65, min: 0.45, max: 0.84, about: 'Vertical separation between adjacent bands.' },
    width: { default: 0.46, min: 0.26, max: 0.66, about: 'Breadth of a luminous band relative to the spacing.' },
    arch: { default: 0.82, min: 0.24, max: 1.32, about: 'Height of the crown above the ends of each arc.' },
    climb: { default: 1.64, min: 1.08, max: 2.02, about: 'Seconds from the first ignition to the last.' },
    glints: { default: 12, min: 3, max: 24, about: 'Number of floating lights that catch on each crest.' },
  },
  variants: {
    dawn: {
      about: 'Three wide amber bands light quickly across a low dawn sky.',
      colors: ['#ff9952', '#ab4469', '#ffdc77', '#fff9d1'],
      params: { count: 3, arch: 0.32, width: 0.65, climb: 1.12, spacing: 0.8 },
    },
    polarVeil: {
      about: 'Six fine green ribbons climb slowly in a high vaulted aurora.',
      colors: ['#45e9a1', '#2967b9', '#adffce', '#edffff'],
      params: { count: 6, width: 0.31, arch: 1.28, climb: 2, glints: 22 },
    },
    distant: {
      about: 'A narrow stack of closely spaced lights glimmers over a distant ridge.',
      params: { spacing: 0.45, width: 0.55, span: 2.8, arch: 0.48, glints: 4 },
      scale: 0.78, speed: 0.85,
    },
    planetBands: {
      about: 'Six ochre, rust, pale blue and cream stripes curve like the bands of a giant planet and light up one after another.',
      colors: ['#e8a24c', '#a4482a', '#93b8cf', '#fff8e6'],
      params: { count: 6, span: 2.72, spacing: 0.5, width: 0.65, arch: 1.32, climb: 1.85, glints: 4 },
    },
  },
  build(fx) {
    const { count, span, spacing, width, arch, climb, glints } = fx.p as Record<
      'count' | 'span' | 'spacing' | 'width' | 'arch' | 'climb' | 'glints', number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(0, 2 * Math.PI);
    const power = Math.sqrt(fx.intensity);
    const breadth = spacing * width * power * (calm ? 0.72 : 1);

    for (let i = 0; i < n; ++i) {
      const level = i / (n - 1);
      const on = 0.08 + climb * level;
      const end = 2.86 + level * 0.26;
      const life = end - on;
      const y = (i - (n - 1) / 2) * spacing;
      const wave = phase + level * 1.5;
      const skew = fx.rand.range(-0.11, 0.11);
      // Each higher arc sits farther back on the vault. Ribbons take the xy projection.
      const crest = (s: number, t: number): [number, number, number] => {
        const x = s * 2 - 1;
        const z = 0.95 * level + 0.75 * x * x;
        const ripple = Math.sin(6 * x + wave + (calm ? 0 : 0.8 * t));
        return [x * span / (1 + 0.135 * z),
          y + arch * (0.4 - x * x) + spacing * (0.16 * ripple + x * skew), -z];
      };
      const path = (s: number, t: number, offset = 0): [number, number] => {
        const [x, h] = crest(s, t);
        return [x, h + offset];
      };
      const taper = (s: number) => Math.sin(Math.PI * s) ** 0.55 * (0.91 + 0.09 * Math.cos(17 * s + wave));
      const release = (t: number) => smooth((end - t) / 0.56);
      const trim = (t: number) => 0.5 * (1 - smooth((end - t - 0.1) / 0.42));
      const closing = {
        tail: (u: number) => trim(on + u * life),
        head: (u: number) => 1 - trim(on + u * life),
      };
      const light = (u: number) => smooth(u * life / (calm ? 0.48 : 0.24)) * release(on + u * life);
      const ignition = (u: number) => 1 - smooth(u * life / 0.54);

      const traceEnd = on + (calm ? 0.48 : 0.24);
      fx.ribbon({
        name: 'traces', dur: traceEnd, segments: 16, color: 'secondary', glow: 0.18,
        path: (s, u) => path(s, u * traceEnd), taper,
        width: u => breadth * 0.34 * smooth(u * traceEnd / 0.24) * smooth((traceEnd - u * traceEnd) / 0.16),
        alpha: flat ? 1 : 0.72,
      });
      // Light scatters upward into a pleated edge above the bright lower lip.
      const plume = (s: number) => taper(s) * (0.74 + 0.19 * Math.sin(s * 31 + wave) + 0.07 * Math.sin(s * 49 + phase));
      fx.ribbon({
        name: 'fringe', at: on, dur: life, ...closing, segments: 26,
        path: (s, u) => path(s, on + u * life, breadth * 0.54 * light(u) * plume(s)),
        width: u => breadth * light(u) * (flat ? 0.86 : 1.62), taper: plume,
        color: ['secondary', 'primary', 'secondary', 'accent', 'secondary'],
        alpha: flat ? 1 : 0.32, glow: 0.48,
      });
      fx.ribbon({
        name: 'bands', at: on, dur: life, ...closing, segments: 20,
        path: (s, u) => path(s, on + u * life), taper,
        color: i % 2 ? ['secondary', 'accent', 'primary', 'secondary'] : ['secondary', 'primary', 'accent', 'primary', 'secondary'],
        width: u => breadth * light(u) * (1 + (calm ? 0 : 0.48) * ignition(u)), glow: 0.65,
      });
      fx.ribbon({
        name: 'rims', at: on, dur: life, ...closing, segments: 20,
        path: (s, u) => path(s, on + u * life, -0.29 * breadth * light(u) * taper(s)), taper,
        color: ['primary', 'accent', 'core', 'accent', 'primary'], glow: 0.9,
        width: u => breadth * light(u) * (0.19 + (calm ? 0 : 0.22) * ignition(u)),
      });
      const lights = Math.round(glints * fx.intensity);
      for (let j = 0; j < 3; ++j) {
        const [x, h, z] = crest(0.2 + j * 0.3, on + 0.2);
        fx.field({
          name: 'glints', at: on + 0.1, count: Math.floor((lights + j) / 3),
          from3d: { shape: 'box', at: [x, h + 0.46 * spacing, z], w: 0.48 * span, h: spacing * 0.64, d: 0.58 },
          sprite: 'flare', emit: 0.12, life: [0.36, 0.7], speed: calm ? 0 : [0.04, 0.28], drag: 1.4,
          size: [0.064 * power, 0.155 * power], sizeOver: u => smooth(u / 0.27) * smooth((1 - u) / 0.73),
          color: ['core', 'accent', 'primary'], glow: 0.85,
        });
      }
      fx.sound('chime', { at: on, pitch: 0.74 + 0.65 * level, volume: 0.24 });
    }
  },
});
