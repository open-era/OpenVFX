import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { reachingSails, skiffRig, windCatsPaws } from '../../shapes/sail-ripples.ts';

type Control = 'height' | 'beam' | 'camber' | 'fillTime' | 'radius' | 'rows' | 'chop' | 'count' | 'depth';

function sail(fx: Fx<Control>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.int(1000) * TAU / 1000;
  const h = p.height * 0.5 * k;
  const r = p.radius * k;
  const depth = p.depth * k;
  const shrink = (u: number) => Math.max(0, 1 - u / 0.8) ** 2;
  const fadeOut = (u: number) => Math.min(1, Math.max(0, (0.8 - u) / 0.36));
  const close = { size: shrink, alpha: fadeOut };
  const gust = (u: number) => {
    const rise = Math.min(1, u / p.fillTime);
    const lull = Math.max(0, (u - 0.49) / 0.51);
    const fill = ease.outCubic(rise) * (1 - lull*lull*(3 - 2*lull));
    return calm ? 0.72 + 0.15*fill : 0.07 + 0.93*fill;
  };
  const flutter = (u: number) => phase - TAU*u*(calm ? 1 : 4);
  const bob = (u: number) => h * (calm ? 0.008 : 0.031) * Math.sin(TAU*u*2 + phase);
  const pos = (u: number): [number, number] => [0, 0.81*h + bob(u)];
  const size: [number, number] = [p.beam*k, h];
  const sailClose = { p: { open: shrink }, alpha: fadeOut };

  fx.shape(windCatsPaws, {
    name: 'wavelets', space: 'ground', size: [r, depth], color: 'secondary', color2: 'primary', color3: 'core',
    p: { rows: Math.round(p.rows), chop: p.chop, drift: u => TAU*u*(calm ? 1 : 2) + phase,
      pressure: u => 0.52 + 0.48*gust((u + 0.08) % 1) }, close,
  });

  // Waves leave the keel in pairs. Gaps at the ends keep the arcs from reading as a solid disc.
  const n = Math.max(1, Math.round(p.count*k));
  for (let i = 0; i < n; i++) {
    const age = (u: number) => (u + i/n + 0.94) % 1;
    const spread = (u: number) => calm ? 0.5 + 0.38*i/n + 0.025*Math.sin(TAU*u) : 0.29 + 0.69*age(u);
    for (const side of [-1, 1]) {
      const offset = phase + i*2.4 + side;
      fx.ribbon({
        name: 'ripples', space: 'ground', segments: 28,
        path: (s, u) => {
          const a = (s-0.5)*2.72 + 0.13*Math.sin(offset+TAU*u);
          const radius = spread(u);
          return [r*radius*Math.sin(a), side*depth*radius*(0.89*Math.cos(a)+0.035*Math.sin(a*6+offset+TAU*u))];
        },
        width: u => k*(0.091+0.12*p.chop)*(calm ? 0.75 : Math.sin(Math.PI*age(u)))*(0.72+0.28*gust(u)),
        taper: s => Math.sin(Math.PI*s)**0.6, color: ['accent', 'secondary', 'primary'], glow: 0.12, close,
      });
    }
  }
  fx.shape(skiffRig, {
    name: 'boat', pos, size, color: 'secondary', color2: 'primary', color3: 'accent',
    p: { air: gust, flutter }, close: sailClose,
  });
  fx.shape(reachingSails, {
    name: 'sails', pos, size, color: 'primary', color2: 'core', color3: 'accent',
    p: { air: gust, flutter, camber: p.camber }, close: sailClose,
  });
  fx.sound('whoosh', { volume: 0.36, pitch: 0.84 });
  fx.sound('sweep', { when: 'stop', volume: 0.22 });
}

export default defineEffect({
  id: 'wind.sail-ripples', title: 'Wind filling sails over rippling water', category: 'wind',
  use: 'Place at the waterline as a skiff catches a gust and sends ripples across the surface; stop when the breeze dies.',
  find: {
    en: ['wind filling sail water ripples', 'sailboat catching a breeze', 'billowing mainsail and jib', 'gust on water', 'sailing dinghy wake'],
    zh: ['风吹鼓船帆水面涟漪', '帆船乘风', '鼓帆起航', '水面风纹', '船尾波纹'],
  },
  kind: 'rings', objects: ['boat', 'sails'], events: ['buff.speed'],
  timing: 'sustained', duration: 3, release: 0.7, center: [0, 1.16], extent: 2.65, extentMax: 3.55,
  params: {
    height: { default: 3.65, min: 2.8, max: 4.35, about: 'Height of the rig from the waterline to its pennant in units.' },
    beam: { default: 1.74, min: 1.28, max: 2.14, about: 'Half-width of the boat and spread of its sails.' },
    camber: { default: 0.22, min: 0.05, max: 0.34, about: 'How far each sail bows out under full pressure.' },
    fillTime: { default: 0.23, min: 0.1, max: 0.47, about: 'Share of a gust spent unfurling the cloth before it holds taut.' },
    radius: { default: 2.52, min: 1.8, max: 3.4, about: 'Horizontal reach of the wind patch in units.' },
    depth: { default: 1.03, min: 0.68, max: 1.44, about: 'Front to back radius of the rippling water.' },
    rows: { default: 9, min: 5, max: 15, about: 'Number of broken rows of wavelets across the wind patch.' },
    chop: { default: 0.39, min: 0.22, max: 0.59, about: 'Thickness of the small crests and the wake.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of expanding pairs of ripples leaving the hull.' },
  },
  variants: {
    darkWindPatches: {
      about: 'Dark, close wind ripples sweep over open water without a boat or its wake.',
      parts: { boat: { off: true }, sails: { off: true }, ripples: { off: true } },
      colors: { primary: '#12344d', secondary: '#406b80', core: '#286079' },
      params: { rows: 12, chop: 0.59, radius: 3.2, depth: 1.4 },
    },
    lightAir: {
      about: 'A small, slow ivory day sail leaves two fine rings on a quiet pond.',
      colors: ['#fcd48b', '#348eae', '#ed7647', '#fff9e2'], speed: 0.68,
      params: { height: 2.85, beam: 1.3, camber: 0.07, count: 2, rows: 5, fillTime: 0.44, chop: 0.24 },
    },
    squall: {
      about: 'A scarlet racing sail snaps full over a broad, choppy wake in a squall.',
      colors: ['#f34138', '#25295a', '#ffac30', '#fee0a3'], speed: 1.35,
      params: { beam: 2, height: 4.1, camber: 0.32, fillTime: 0.12, count: 5, rows: 13, radius: 3, chop: 0.54 },
    },
    rainbowSlick: {
      about: 'A wide boat wake ripples through a shifting rainbow oil sheen across the water.',
      colors: [
        { at: 0, color: '#ff4fa8' },
        { at: 0.28, color: '#ffb23c' },
        { at: 0.52, color: '#48e6b0' },
        { at: 0.76, color: '#4fa8ff' },
        { at: 1, color: '#b366ff' },
      ],
      glow: 1.4, speed: 0.8,
      params: { count: 5, rows: 11, chop: 0.5, radius: 3.2, depth: 1.4, camber: 0.3, beam: 1.6 },
      parts: {
        boat: { colors: ['#d9c7a4', '#26374a', '#e0a84a'] },
        sails: { colors: ['#f2ead6', '#8fc6d8', '#d9a45b'] },
      },
    },
  },
  build(fx) { sail(fx, false); },
  reduced(fx) { sail(fx, true); },
});
