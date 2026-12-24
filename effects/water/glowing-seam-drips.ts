import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Params = 'count' | 'span' | 'radius' | 'lip' | 'reach' | 'fall' | 'fronds';

function seep(fx: Fx<Params>, calm: boolean) {
  const { span, radius, lip, reach, fall, fronds } = fx.p;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const sites = Math.max(2, Math.round(fx.p.count * Math.min(1.4, k)));
  const close = { size: keys([0, 1], [0.29, 0.72], [0.53, 0]), alpha: keys([0, 1], [0.35, 1], [0.55, 0]) };
  const growth = keys([0, 0.42], [0.08, 0.18], [0.62, 0.63], [0.94, 1], [1, 0.42]);
  const stretch = keys([0, 0.9], [0.065, 0.12], [0.63, 0.33], [0.95, 0.7], [1, 0.9]);
  const dry = { size: keys([0, 1], [0.35, 0]) };
  const skew = fx.rand.next() * 0.08 - 0.04;
  // Two chipped lips with a narrow wet channel running between them.
  const edge = (s: number) => skew * (s - 0.5) + lip * (0.32 * Math.sin(s * 17) + 0.16 * Math.sin(s * 43));
  const tip = (s: number) => Math.min(1, 10 * s, 10 * (1 - s));
  const beads: (() => void)[] = [];
  const drops: (() => void)[] = [];
  if (!flat) fx.shape(glow, {
    name: 'waterline', pos: [0, 0], size: [span * 0.57, u => radius * (3.6 + 0.4 * Math.sin(TAU * u))],
    p: { power: 1.45 }, color: 'secondary', color2: 'primary', alpha: 0.6, glow: 1, close,
  });
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'seam', segments: 32, width: u => lip * (side > 0 ? 1.16 : 0.8) * (1 + 0.15 * Math.sin(TAU * u + side)), close,
      path: s => [(s - 0.5) * span, edge(s) + side * lip * 0.56 * tip(s)],
      taper: s => tip(s) * (0.85 + 0.25 * Math.sin(32 * s + side * 2)),
      color: side > 0 ? ['secondary', 'primary', 'secondary'] : ['accent', 'secondary', 'accent'], glow: 0.14,
    });
  }
  fx.ribbon({
    name: 'waterline', segments: 38, width: lip * 0.52, close, taper: tip,
    path: (s, u) => [(s - 0.5) * span, edge(s) + 0.09 * lip * Math.sin(TAU * (s * 4 - u))],
    color: ['primary', 'core', 'primary', 'accent', 'core', 'primary'], glow: 0.76,
  });
  for (let i = 0; i < sites; i++) {
    const s = (i + 0.5 + (fx.rand.next() - 0.5) * 0.43) / sites;
    const x = (s - 0.5) * span;
    const y = edge(s);
    const r = radius * (0.76 + 0.38 * fx.rand.next()) * Math.min(1.24, k);
    const neck = reach * (0.5 + 0.5 * fx.rand.next());
    const at = 2 * ((0.12 + i * 0.618034 + 0.08 * fx.rand.next()) % 1);
    const fill = (u: number) => ((u + 1 - at / 2) % 1);
    const swell = (u: number) => calm ? 0.75 : growth(fill(u));
    const length = (u: number) => neck * (calm ? 0.62 : stretch(fill(u)));
    if (fronds > 0) {
      // Opposite, progressively shorter crystal leaflets meet on a bent midrib.
      const lean = (s - 0.5) * 0.52 + 0.09 * Math.sin(i * 4);
      const h = fronds * (0.72 + 0.21 * Math.cos(i * 2.4));
      const stem = (t: number) => x + h * lean * t * t;
      fx.ribbon({ name: 'seam', path: t => [stem(t), y + h * t], width: 0.065 * fronds,
        taper: t => 1 - 0.9 * t, color: ['primary', 'core'], segments: 8, glow: 0.55, close });
      for (let j = 1; j <= 5; j++) {
        const f = j * 0.15;
        for (const side of [-1, 1]) {
          const l = h * (0.31 - 0.21 * f);
          fx.ribbon({ name: 'seam', segments: 4, width: fronds * (0.088 - 0.044 * f), close,
            path: t => [stem(f + t * 0.1) + side * l * t, y + h * f + l * t * (0.56 + 0.52 * t)],
            taper: t => (1 - t) * (0.41 + 2.9 * t), color: ['secondary', 'accent', 'core'], glow: 0.58 });
        }
      }
    }
    fx.ribbon({
      name: 'beads', path: (t, u) => [x, y - length(u) * t], segments: 8, close,
      width: u => r * (0.45 + 0.86 * swell(u)), taper: t => 0.5 + 1.6 * (1 - t) ** 4 + 0.53 * t ** 3,
      color: ['primary', 'accent', 'primary'], glow: 0.42,
    });
    beads.push(() => fx.shape(disc, {
      name: 'beads', pos: u => [x, y - length(u)], size: [u => r * 1.7 * swell(u), u => r * 2.07 * swell(u)],
      p: { radius: 0.54, hole: -0.2, bloom: 0 }, color: 'primary', color2: 'core', glow: 0.48, close,
    }));
    const life = calm ? 1.1 : 0.81;
    const launch = { name: 'drops', at, from: { shape: 'point', at: [x, y - 0.9 * neck] }, count: 1,
      speed: 0, life, gravity: (calm ? 0.37 : 1) * fall, close: dry,
      sizeOver: keys([0, 0.52], [0.09, 1], [0.68, 0.97], [0.88, 0.72], [1, 0]), alphaOver: 1 } as const;
    if (!calm || i % 2 === 0) drops.push(() => {
      if (!flat) fx.sprites({ ...launch, sprite: 'glow', size: r * 3.3, color: 'primary', alpha: 0.64, glow: 1 });
      fx.sprites({ ...launch, sprite: 'drop', size: r * (flat ? 0.97 : 1.36), aspect: 1.32,
        rot: -Math.PI / 2, color: ['primary', 'accent', 'primary'], glow: 0.32 });
      fx.sprites({ ...launch, sprite: 'disc', size: r * (flat ? 0.24 : 0.36), color: 'core', glow: 0.76 });
    });
  }
  // Keep the ribbons together, then paint the attached beads and free drops in front.
  for (const draw of beads) draw();
  for (const draw of drops) draw();
  fx.sound('rain', { loop: true, volume: 0.13, pitch: 1.18 });
}

export default defineEffect({
  id: 'water.glowing-seam-drips', title: 'Glowing water dripping from a seam', category: 'water',
  use: 'Place the origin on a wet ceiling joint to let luminous beads gather along its lip and drip away.',
  find: {
    en: ['glowing water dripping from seam', 'luminous ceiling leak', 'glowing drips from a crack', 'water beading along a joint'],
    zh: ['缝隙滴落发光水珠', '天花板漏水', '裂缝渗出荧光水', '接缝水滴'],
  },
  events: ['weather.rain'], timing: 'loop', duration: 2, release: 0.48, elemental: true,
  kind: 'drops', objects: ['seam'], extent: 2.04, extentMax: 2.68, center: [0, -0.82],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of wet points along the seam.' },
    span: { default: 3.55, min: 2.3, max: 4.4, about: 'Length of the leaking joint.' },
    radius: { default: 0.13, min: 0.09, max: 0.17, about: 'Radius of a full bead before it breaks loose.' },
    lip: { default: 0.108, min: 0.065, max: 0.16, about: 'Thickness of the chipped edges and wet channel.' },
    reach: { default: 0.4, min: 0.21, max: 0.6, about: 'How far a thread stretches before releasing water.' },
    fall: { default: 7.1, min: 4.5, max: 8.5, about: 'Acceleration of detached water in units per second squared.' },
    fronds: { default: 0, min: 0, max: 1.24, about: 'Height of ice fern crystals on the seam, 0 for bare edges.' },
  },
  variants: {
    iceFerns: { about: 'Glowing ice ferns shed meltwater from the base of each frond.',
      colors: ['#58dcff', '#3561bd', '#a7fff9', '#f4ffff'], params: { fronds: 1.22, lip: 0.068, reach: 0.32 }, speed: 0.78 },
    honey: { about: 'A short golden joint weeps a few fat drops of slow syrup.',
      colors: ['#ffad22', '#bb4927', '#ffe166'], params: { count: 3, span: 2.5, radius: 0.17, reach: 0.6, fall: 4.7 }, speed: 0.64 },
    reactorLeak: { about: 'A split coolant pipe showers quick green drops from a wide glowing gap.',
      colors: ['#47fb93', '#197882', '#cdff39'], params: { count: 7, radius: 0.1, lip: 0.155, reach: 0.25, fall: 8.3 }, speed: 1.4 },
    tileCreep: { about: 'Thin slow threads of glowing water creep along a long tile seam and gather in small beads.',
      colors: ['#3de3e0', '#226d78', '#c7fff5', '#f4fffe'], speed: 0.42,
      params: { count: 7, span: 4.4, radius: 0.105, lip: 0.085, reach: 0.26, fall: 4.5 },
      parts: { drops: { off: true }, seam: { colors: '#5b6f76' } } },
    woodGlue: { about: 'Warm amber glue beads seep slowly along a brown timber seam without dripping loose.',
      colors: ['#e8b45e', '#8f5a24', '#ffe7a6', '#fff6dc'], speed: 0.5, glow: 0.65,
      params: { count: 7, span: 4.4, radius: 0.17, lip: 0.13, reach: 0.22, fall: 4.5 },
      parts: { drops: { off: true }, seam: { colors: '#8a5a33' }, beads: { size: 1.18 } } },
    iceFissure: { about: 'A jagged frosted ice crack sheds small bright droplets that bead along its bends and drift slowly down.',
      colors: ['#d8f7ff', '#3d86b8', '#9fe9ff', '#ffffff'], speed: 0.55, glow: 1.3, particleSize: 1.15,
      params: { count: 7, span: 4.2, radius: 0.11, lip: 0.158, reach: 0.46, fall: 4.7, fronds: 0.9 },
      parts: { seam: { colors: '#bfeeff' }, beads: { size: 1.2 } } },
    bagGlue: { about: 'Thick pale glue oozes in slow milky beads along a canvas sack seam without dripping loose.',
      colors: ['#f3e8cc', '#b08f5f', '#fff8e8', '#ffffff'], speed: 0.38, glow: 0.5,
      params: { count: 6, span: 3.25, radius: 0.17, lip: 0.128, reach: 0.21, fall: 4.5 },
      parts: { drops: { off: true }, seam: { colors: '#a58a5e' }, beads: { size: 1.16 } } },
  },
  build(fx) { seep(fx, false); },
  reduced(fx) { seep(fx, true); },
});
