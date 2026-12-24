import { defineEffect, keys } from '../../core/index.ts';

type Brush = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 1.2;
const pi = Math.PI;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const bell = (v: number) => Math.exp(-v * v);

function flick(fx: Brush, calm: boolean) {
  const { span, width, lift, ripples, speed, strands, spread, curl } = fx.p as Record<
    'span' | 'width' | 'lift' | 'ripples' | 'speed' | 'strands' | 'spread' | 'curl', number
  >;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const bands = Math.round(strands);
  const drift = fx.rand.range(-0.3, 0.3);
  const open = keys([0, 0], [0.1, 0.86], [0.23, 1], [0.64, 1], [0.8, 0.64], [0.95, 0], [1, 0]);
  const head = (u: number) => calm ? 1 : 1 - Math.pow(1 - clamp(u / 0.23), 3);
  const tail = (u: number) => calm ? 0 : Math.pow(clamp((u - 0.62) / 0.34), 1.6);
  const travel = (u: number) => calm ? 0.38 + u * 0.36 : (u - 0.1) * speed * 1.84;

  for (let i = 0; i < bands; i++) {
    const lane = i - (bands - 1) / 2;
    const phase = drift + lane * 0.58;
    const weight = width * k / Math.sqrt(bands);
    // A short compression wave runs down the silk. The free end overshoots, then recoils.
    const path = (s: number, u: number): [number, number] => {
      const front = travel(u) - lane * 0.065;
      const d = s - front;
      const wave = Math.sin(2 * pi * (s * ripples - front * 0.76) + phase);
      const kick = bell(d / 0.19) - 0.72 * bell((d + 0.23) / 0.18);
      const tension = 0.24 + 0.76 * s;
      const y = lane * spread * (0.74 + 0.26 * s) + lift * (
        0.23 * Math.sin(1.8 * pi * s + phase) + tension * (calm ? 0.18 : 0.33) * wave +
        tension * (calm ? 0.25 : 1) * kick + 0.25 * (s - 0.5));
      return [span * (s - 0.5) - (calm ? 0.05 : 0.29) * tension * bell(d / 0.25), y];
    };
    const taper = (s: number) => (0.28 + 0.72 * Math.pow(Math.sin(pi * clamp(s)), 0.42)) *
      (0.22 + 0.78 * Math.abs(Math.cos(pi * (s * 1.7 + 0.1) + phase)));
    const silk = { dur: duration, path, head, tail, taper };
    fx.ribbon({ ...silk, name: 'silk', width: u => weight * open(u),
      color: ['secondary', 'primary', 'accent', 'secondary', 'primary'], glow: 0.16 });
    fx.ribbon({ ...silk, name: 'selvedge', path: (s, u) => {
      const [x, y] = path(s, u);
      return [x, y + 0.31 * weight * open(u) * taper(s) * Math.cos(1.7 * pi * s + phase)];
    }, width: u => weight * 0.26 * open(u), color: ['accent', 'core', 'primary', 'core'], glow: 0.85 });
    fx.ribbon({ ...silk, name: 'gleam', head: u => Math.min(head(u), clamp(travel(u) + 0.18)),
      tail: u => Math.max(tail(u), clamp(travel(u) - 0.22)),
      width: u => weight * (flat ? 0.38 : 1.8) * open(u), alpha: flat ? 1 : 0.34,
      color: ['primary', 'core', 'accent'], glow: 1 });
  }

  // A curling gust arrives a beat before the free end snaps up.
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? 1 : -1;
    const reach = i === 0 ? 0.79 : 0.54;
    const size = curl * (i === 0 ? 1 : 0.69);
    const fly = (u: number) => clamp((u - 0.04 - i * 0.1) * speed * 2.18);
    fx.ribbon({ name: 'gust', dur: duration, color: ['secondary', 'accent', 'primary', 'core'], glow: 0.52,
      head: u => calm ? 1 : fly(u), tail: u => calm ? 0 : fly(u - 0.37),
      width: u => k * (0.093 + width * 0.14) * open(u) * (1 - clamp((u - 0.6) / 0.25)),
      taper: s => Math.pow(Math.sin(pi * clamp(s)), 0.48) * (1 - 0.4 * s),
      path: (s, u) => {
        const arc = Math.max(0, (s - 0.64) / 0.36) * pi * 1.67;
        const x = span * (reach * Math.min(s, 0.64) - 0.45 + 0.22 * (calm ? 0.5 : u)) + size * Math.sin(arc);
        const y = side * ((i === 0 ? 0.72 : 0.47) * lift + (0.48 + Math.abs(bands - 1) * 0.38) * spread
          + 0.14 * Math.sin(2 * pi * Math.min(s, 0.64) + drift)
          + size * (1 - Math.cos(arc)));
        return [x, y];
      } });
  }
  fx.sound('whoosh');
}

export default defineEffect({
  id: 'wind.ribbon-flick', title: 'Gust flicks a glowing ribbon', category: 'wind',
  use: 'Place the middle of the ribbon across a breeze or dash, with its loose end pointing downwind.',
  find: {
    en: ['gust flicks glowing ribbon', 'wind snaps luminous streamer', 'fluttering silk', 'ripple of light'],
    zh: ['阵风吹动发光飘带', '风中光带', '丝带甩动', '风卷流光'],
  },
  events: ['dash'], timing: 'once', duration, elemental: true, extent: 2.55, extentMax: 3.25,
  kind: 'strips', objects: [],
  params: {
    span: { default: 4.6, min: 3.4, max: 5.8, about: 'Length of the unfurled band.' },
    width: { default: 0.43, min: 0.25, max: 0.64, about: 'Width of the broad face of the silk.' },
    lift: { default: 1.05, min: 0.55, max: 1.38, about: 'Height of the kick at the loose tip.' },
    ripples: { default: 1.35, min: 0.7, max: 2.4, about: 'Number of ripples along the ribbon.' },
    speed: { default: 1, min: 0.82, max: 1.3, about: 'Speed of the gust along the silk.' },
    strands: { default: 1, min: 1, max: 3, about: 'Number of separately rippling bands.' },
    spread: { default: 0.54, min: 0.3, max: 0.82, about: 'Clearance between wind curls and spacing of the bands.' },
    curl: { default: 0.31, min: 0.16, max: 0.52, about: 'Radius of the hooked ends of the gust.' },
  },
  variants: {
    waterRibbons: { about: 'Three blue ribbons ripple in a gust like windblown streams of water.',
      colors: ['#28caff', '#1455bc', '#63f2dd', '#e8ffff'], params: { strands: 3, ripples: 2.1, lift: 0.8, speed: 0.9, width: 0.49, spread: 0.63 } },
    pennant: { about: 'A short broad strip of red silk snaps sharply in a hot gust.',
      colors: ['#ff493a', '#9b1839', '#ffb339'], params: { span: 3.6, width: 0.62, speed: 1.27, lift: 1.31 }, speed: 1.2 },
    moonVeil: { about: 'Two fine lavender bands drift slowly through a wide curl of night air.',
      colors: ['#be86ff', '#585bc8', '#fca9f4'], params: { strands: 2, spread: 0.75, width: 0.29, ripples: 0.8, curl: 0.5 }, speed: 0.72 },
    gustCape: { about: 'A broad slate cloak with a gold hem snaps out sharply in a heavy gust.',
      colors: ['#4a5d73', '#1b2735', '#8fa5ba', '#e9f0f5'], glow: 0.45, speed: 1.15, intensity: 1.05,
      params: { span: 3.4, width: 0.64, lift: 1.38, ripples: 0.7, speed: 1.3, spread: 0.55, curl: 0.38 },
      parts: {
        silk: { size: 1.8 },
        selvedge: { size: 1.15, colors: { primary: '#d9b25c', secondary: '#8c6a2f', accent: '#e8c877', core: '#fff1c9' } },
        gleam: { off: true },
        gust: { colors: { primary: '#dfe9f2', secondary: '#9fb4c4', accent: '#f2f8fc', core: '#ffffff' }, opacity: 0.5, size: 0.78 },
      } },
    clearFilm: { about: 'A sheer, near-transparent film ribbon flutters with crisp glassy shine instead of solid colour.',
      colors: ['#93dfff', '#e9fbff', '#5fc6ff', '#dcf8ff'], glow: 0.76, brightness: 1.08, saturation: 0.9,
      params: { width: 0.4, ripples: 1.75, speed: 1.1, lift: 1.1 },
      parts: {
        silk: { opacity: 0.28 },
        selvedge: { opacity: 1, size: 1.08, glow: 1.35,
          colors: { primary: '#6ec8ff', secondary: '#a8e4ff', accent: '#8fdcff', core: '#ffffff' } },
        gleam: { opacity: 1, size: 1.75, glow: 1.45, colors: ['#ffffff', '#ffffff', '#dff7ff'] },
        gust: { opacity: 0.3 },
      } },
    cautionTape: { about: 'A yellow and black hazard tape ripples in a gust with warm light glowing through it.',
      colors: { primary: '#ffd21a', secondary: '#b8890c', accent: '#ffe27a', core: '#fff8dc' },
      brightness: 1.12, saturation: 1.05, glow: 1.35,
      params: { span: 4.7, width: 0.62, lift: 1, ripples: 1.55, speed: 1.06, curl: 0.27, spread: 0.52 },
      parts: {
        silk: { opacity: 0.82, glow: 2, size: 1.08,
          colors: [
            { at: 0, color: '#ffd21a' }, { at: 0.12, color: '#ffd21a' },
            { at: 0.125, color: '#14110b' }, { at: 0.245, color: '#14110b' },
            { at: 0.25, color: '#ffd21a' }, { at: 0.37, color: '#ffd21a' },
            { at: 0.375, color: '#14110b' }, { at: 0.495, color: '#14110b' },
            { at: 0.5, color: '#ffd21a' }, { at: 0.62, color: '#ffd21a' },
            { at: 0.625, color: '#14110b' }, { at: 0.745, color: '#14110b' },
            { at: 0.75, color: '#ffd21a' }, { at: 0.87, color: '#ffd21a' },
            { at: 0.875, color: '#14110b' }, { at: 1, color: '#14110b' },
          ] },
        selvedge: { size: 1.08, opacity: 0.95, glow: 1.15,
          colors: { primary: '#ffbf00', secondary: '#d99a00', accent: '#fff0a8', core: '#fffbe8' } },
        gleam: { size: 2, opacity: 0.72, glow: 1.3,
          colors: { primary: '#ffe6a0', secondary: '#ffc44d', accent: '#fff3c4', core: '#fffbe8' } },
        gust: { opacity: 0.45, size: 0.85,
          colors: { primary: '#e9c26a', secondary: '#8f7433', accent: '#ffe6a8', core: '#fff7e0' } },
      } },
    staticStreamers: { about: 'Three pale paper streamers hang and twitch in short sharp jolts of static charge.',
      colors: ['#efe2c2', '#b99d6d', '#4cc0f5', '#f2fbff'],
      glow: 1, saturation: 0.95, brightness: 1.05, speed: 1.3,
      params: { span: 5, width: 0.32, lift: 1.12, ripples: 2.4, speed: 1.3, strands: 3, spread: 0.62 },
      parts: {
        silk: { rotation: -Math.PI / 2, opacity: 1, glow: 0.8 },
        selvedge: { rotation: -Math.PI / 2, size: 1.05, glow: 1.8,
          colors: { primary: '#3fb6f2', secondary: '#2380cc', accent: '#a7e8ff', core: '#ffffff' } },
        gleam: { rotation: -Math.PI / 2, size: 1.3, opacity: 0.85, glow: 1.6,
          colors: ['#ffffff', '#dff6ff', '#7fdcff'] },
        gust: { off: true },
      } },
  },
  build(fx) { flick(fx, false); },
  reduced(fx) { flick(fx, true); },
});
