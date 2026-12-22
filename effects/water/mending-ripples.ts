import { defineEffect, type Fx, type Vec2 } from '../../core/index.ts';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const point = (s: number) => Math.sin(Math.PI * s) ** 0.7;

function mend(fx: Fx, calm: boolean) {
  const { length, cut, tilt, radius, depth, count, crest, seal } = fx.p as Record<'length' | 'cut' | 'tilt' | 'radius' | 'depth' | 'count' | 'crest' | 'seal', number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const weight = (1 + 0.22 * fx.look.solid) * k;
  // Both lips and the meniscus use the same irregular centreline. Only the unhealed end remains.
  function seam(s: number): Vec2 {
    const x = (s - 0.5) * length;
    const nick = Math.sin(16 * s + phase) + 0.42 * Math.sin(37 * s + phase);
    return [x * k, (x * tilt + cut * 0.22 * nick * point(s)) * k];
  }
  const closed = (u: number) => smooth((u - 0.12) / 0.88);
  const wound = (u: number) => cut * weight * (1 - smooth((u - 0.25) / 0.75));
  fx.ribbon({
    name: 'scratch', space: 'ground', dur: seal, segments: 28, glow: 0,
    color: fx.recoloured('scratch') ? 'primary' : 'bad',
    path: s => {
      const [x, y] = seam(s);
      return [x, y, 0.025];
    }, tail: closed, head: 1, taper: point, width: wound,
  });
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'edges', space: 'ground', dur: seal, segments: 28, glow: 0,
      color: side < 0 ? 'secondary' : 'accent',
      path(s, u) {
        const [x, y] = seam(s);
        return [x, y + side * point(s) * wound(u) * 0.55, 0.038 + 0.025 * point(s)];
      },
      tail: closed, head: 1, width: u => 0.38 * wound(u), taper: point,
    });
  }

  // A raised bead bridges the edges at the moving end of the cut.
  fx.ribbon({
    name: 'bead', space: 'ground', dur: seal, glow: 0, segments: 18,
    color: ['primary', 'core', 'primary'], taper: point,
    width: u => 1.85 * cut * weight * point(u),
    path(s, u) {
      const [x, y] = seam(closed(u));
      return [x + (s - 0.5) * 2.6 * cut * k * point(u), y, 0.07 + 0.045 * point(s)];
    },
  });

  const waves = calm ? 2 : Math.round(count);
  for (let i = 0; i < waves; i++) {
    const f = i / (waves - 1);
    const t = 0.37 + 0.36 * f;
    const [x, y] = seam(closed(t));
    const at = t * seal;
    const reach = radius * k * (calm ? 0.56 : 1) * (1 - 0.3 * f);
    const dur = 0.96 - 0.16 * f;
    const drift = fx.rand.angle();
    if (i % 2 === 0) fx.ribbon({
      name: 'reflections', space: 'ground', at, dur, color: ['primary', 'accent', 'accent'], glow: 0, segments: 12,
      taper: point,
      width: u => 0.7 * crest * weight * smooth((u - 0.12) * 6) * (1 - smooth((u - 0.38) / 0.45)),
      path(s, u) {
        const a = 0.95 + 0.45 * Math.sin(drift) + s * (1.1 - 0.55 * u);
        const r = reach * 0.68 * u * (2 - u);
        return [x + r * Math.cos(a), y - depth * r * Math.sin(a), 0.055 + 0.02 * point(s)];
      },
    });
    // Stagger the gaps in the far and near banks so the water doesn't read as a rigid hoop.
    for (const side of [-1, 1]) {
      const front = side < 0;
      fx.ribbon({
        name: front ? 'crests' : 'troughs', space: 'ground', at, dur, segments: 24, glow: 0,
        color: front ? ['secondary', 'primary', 'primary', 'accent'] : ['primary', 'secondary', 'accent'],
        width: u => crest * weight * (front ? 1.18 : 1) * smooth(u * 10) * (1 - smooth((u - 0.34) / 0.66)),
        taper: s => point(s) * (1 + 0.12 * Math.sin(11 * s + drift)),
        path(s, u) {
          const span = 2.98 - 2.5 * smooth((u - 0.46) / 0.54);
          const a = side * (Math.PI / 2 + (s - 0.5) * span) + 0.14 * Math.sin(drift);
          const r = reach * (0.07 + 0.93 * u * (2 - u));
          const ripple = 1 + 0.026 * Math.sin(5 * a + drift + 2 * u);
          return [x + r * Math.cos(a) * ripple, y + r * depth * Math.sin(a) * ripple,
            0.03 + (front ? 0.068 : 0.032) * (1 - 0.55 * u) * point(s)];
        },
      });
    }
  }
  fx.sound('heal', { at: seal * 0.28, volume: 0.35 });
}

export default defineEffect({
  id: 'water.mending-ripples', title: 'Scratch healing in ripples', category: 'water',
  use: 'Place over a scratch on skin as a bead of water seals it from left to right and the ripples settle.',
  find: {
    en: ['skin scratch smoothing water ripples', 'water healing a cut', 'wound sealing', 'ripple stitch', 'liquid skin repair'],
    zh: ['水波抚平皮肤划痕', '水滴治愈伤口', '涟漪愈合', '划伤修复'],
  },
  events: ['water.splash'], timing: 'once', duration: 1.55, extent: 2.05, extentMax: 2.7,
  kind: 'rings', objects: [], elemental: true,
  params: {
    length: { default: 2.35, min: 1.3, max: 3.1, about: 'Length of the scratch along the surface.' },
    cut: { default: 0.145, min: 0.085, max: 0.24, about: 'Opening between the lips of the scratch.' },
    tilt: { default: 0.32, min: -0.48, max: 0.58, about: 'Slope of the cut across the skin.' },
    seal: { default: 0.76, min: 0.48, max: 0.95, about: 'Seconds for the bead to smooth the cut shut.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of ripples released along the healing line.' },
    radius: { default: 1.26, min: 0.8, max: 1.7, about: 'Reach of the first wave from its point of contact.' },
    depth: { default: 0.57, min: 0.32, max: 0.92, about: 'Height of the ripple compared with its width.' },
    crest: { default: 0.105, min: 0.07, max: 0.165, about: 'Thickness of each curved wave front.' },
  },
  variants: {
    darkWake: {
      about: 'A long dark wake flattens into still water without a bright bead or glow.',
      colors: ['#30536b', '#1e394d', '#52738a'], blend: 'normal', speed: 0.79,
      params: { tilt: 0, length: 3.05, cut: 0.21, depth: 0.4, radius: 1.55, count: 3, crest: 0.14, seal: 0.9 },
      parts: { bead: { off: true } },
    },
    pinprick: {
      about: 'A small nick closes quickly under two nearly circular drops.',
      params: { length: 1.55, radius: 1.06, depth: 0.88, count: 2, seal: 0.57, crest: 0.145, cut: 0.18 }, speed: 1.22,
      colors: ['#36bbb7', '#217190', '#b6ffe0'],
    },
    deepCut: {
      about: 'A wide descending gash slowly knits under a succession of gold ripples.',
      params: { tilt: -0.46, cut: 0.23, seal: 0.94, count: 5, crest: 0.13 },
      colors: ['#efa343', '#bb4254', '#ffdb74'], parts: { scratch: { colors: '#9e294c' } },
    },
    scabbingOver: {
      about: 'A thick matte rust-brown crust closes over the cut while pale dry skin rings spread and fade without wet shine, for scabbing wounds on skin.',
      colors: ['#8a3a20', '#c98a52', '#e8c08a'], blend: 'normal', glow: 0, speed: 0.85,
      params: { length: 2.75, cut: 0.235, tilt: 0.36, seal: 0.9, count: 3, radius: 1, depth: 0.36, crest: 0.09 },
      parts: {
        scratch: { colors: { primary: '#632616' }, size: 2.6 },
        edges: { colors: { secondary: '#b9743f', accent: '#e6c490' }, size: 1.5 },
        bead: { colors: { primary: '#7a341d', core: '#c08250' }, size: 1.4 },
        reflections: { colors: { primary: '#c98a52', accent: '#e4c494' }, size: 0.75, opacity: 0.6 },
        crests: { colors: { secondary: '#c98a52', primary: '#b9743f', accent: '#e4c494' }, size: 0.65, opacity: 0.6 },
        troughs: { colors: { primary: '#a8643c', secondary: '#d7a878', accent: '#e0b07a' }, size: 0.65, opacity: 0.6 },
      },
    },
  },
  build(fx) { mend(fx, false); },
  reduced(fx) { mend(fx, true); },
});
