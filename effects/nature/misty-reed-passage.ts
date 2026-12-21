import { defineEffect, ease } from '../../core/index.ts';
import { reedMist } from '../../shapes/reed-mist.ts';

function step(t: number): number {
  return ease.smooth(Math.max(0, Math.min(1, t)));
}

export default defineEffect({
  id: 'nature.misty-reed-passage',
  title: 'Misty reed passage',
  category: 'nature',
  use: 'Play at the entrance to a hidden marsh trail when the reeds part to reveal the way forward.',
  find: {
    en: ['misty hallway opens between stalks', 'reeds part', 'foggy corridor', 'hidden path through cattails', 'marsh passage opens'],
    zh: ['芦苇分开露出雾中小径', '薄雾长廊', '苇丛让路', '沼泽秘径'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'once', duration: 3.2, extent: 2.65, extentMax: 3.25,
  kind: 'fog', objects: ['stalks', 'blades', 'seedHeads'],
  params: {
    rows: { default: 5, min: 3, max: 7, about: 'Pairs of reeds receding into the mist.' },
    aisle: { default: 1.42, min: 0.98, max: 1.72, about: 'Distance from the trail centre to the nearest roots.' },
    height: { default: 3.35, min: 2.7, max: 3.85, about: 'Height of the foreground reeds in units.' },
    blade: { default: 0.83, min: 0.48, max: 1.02, about: 'Reach of the curling reed leaves.' },
    opening: { default: 1.06, min: 0.58, max: 1.55, about: 'Seconds for each pair of stalks to bow apart.' },
    haze: { default: 1, min: 0.65, max: 1.3, about: 'Breadth of the fog bank around the vanishing point.' },
    drift: { default: 1.4, min: 0.45, max: 2.6, about: 'Travel of the crossing currents in the ground mist.' },
  },
  variants: {
    moonlit: { about: 'Pale mist curls between tall blue reeds on a narrow night trail.', colors: ['#77b8da', '#393481', '#a7ffeb'], params: { aisle: 1.04, height: 3.8, haze: 1.22 } },
    harvest: { about: 'Short ochre stalks sweep aside quickly for a wide field crossing.', colors: ['#ecac45', '#974732', '#ffed93'], params: { height: 2.78, rows: 4, opening: 0.62, aisle: 1.68 } },
    wetland: { about: 'Dense green rushes slowly reveal a trail under thick silver fog.', colors: ['#60c496', '#176361', '#d4ef86'], params: { rows: 7, blade: 1, opening: 1.5, haze: 1.3 } },
  },
  build(fx) {
    const { rows, aisle, height, blade, opening, haze, drift } = fx.p as Record<'rows' | 'aisle' | 'height' | 'blade' | 'opening' | 'haze' | 'drift', number>;
    const pairs = Math.round(rows);
    const calm = fx.reduced;
    const weight = Math.sqrt(fx.intensity);
    const open = (u: number, depth: number) => {
      const t = step((u * fx.duration - 0.24 - 0.39 * (1 - depth)) / opening);
      return calm ? 0.76 + 0.24 * t : t;
    };
    const ribbonFade = (u: number) => step((0.96 - u) / 0.1);
    const veil = (u: number) => step(u / 0.15) * step((0.96 - u) / 0.24);
    fx.shape(reedMist, {
      name: 'mist', dur: fx.duration, size: [u => (1.05 + open(u, 0.6) * aisle * 0.89) * veil(u), u => 2.38 * veil(u)],
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0.12,
      p: { drift: u => u * drift * (calm ? 0.15 : 1), haze, spread: u => 0.3 + open(u, 0.5) * 0.45 },
    });

    // Pairs nearer the viewer part first. A stem and all its offshoots share
    // the same bending centreline, even while the tips spring back.
    for (let i = 0; i < pairs; i++) {
      const z = (i / (pairs - 1)) ** 1.35;
      for (const side of [-1, 1]) {
        const phase = fx.rand.int(1000) * 0.01;
        const scale = 0.31 + z * 0.69;
        const h = height * scale * (0.93 + 0.065 * Math.sin(phase));
        const base = 0.31 - 2.02 * z + 0.06 * Math.cos(phase);
        const w = (0.056 + 0.059 * z) * weight;
        const show = (u: number) => step((u - 0.036 * z) / 0.12) * step((0.925 - u - 0.035 * (1 - z)) / 0.18);
        const x = (s: number, u: number) => {
          const a = open(u, z);
          const wind = calm ? 0 : 0.07 * Math.sin(phase + u * 8) * s;
          const bend = a * (0.25 + 0.18 * Math.cos(phase)) - (1 - a) * 0.88;
          return side * (0.23 + z * (aisle - 0.23) * (0.34 + 0.66 * a) + scale * (bend * s * s + wind));
        };
        const y = (s: number) => base + s * h;
        fx.ribbon({
          name: 'stalks', dur: fx.duration, segments: 7, alpha: ribbonFade, width: u => w * show(u),
          path: (s, u) => [x(s, u), y(s)], taper: s => 1.22 - 0.78 * s,
          color: ['secondary', 'primary', 'secondary'], glow: 0,
        });
        fx.ribbon({
          name: 'seedHeads', dur: fx.duration, segments: 5, alpha: ribbonFade, width: u => w * 1.7 * show(u),
          path: (s, u) => [x(0.79 + s * 0.18, u), y(0.79 + s * 0.18)],
          taper: s => Math.pow(Math.sin(Math.PI * s), 0.32), color: ['secondary', 'accent', 'accent'], glow: 0,
        });
        for (const dir of [-1, 1]) {
          const joint = (dir < 0 ? 0.12 : 0.32) + 0.05 * Math.sin(phase);
          const reach = scale * blade * (0.92 + 0.11 * Math.cos(phase + dir));
          fx.ribbon({
            name: 'blades', dur: fx.duration, segments: 7, alpha: ribbonFade, width: u => w * 1.5 * show(u),
            path: (s, u) => [x(joint, u) + side * dir * reach * s * s, y(joint) + h * (0.72 * s - 0.43 * s * s)],
            taper: s => Math.sin(Math.PI * s) * (1.4 - 0.7 * s),
            color: dir < 0 ? ['secondary', 'accent', 'accent'] : ['secondary', 'secondary', 'primary'], glow: 0,
          });
        }
      }
    }

    // Wisps cross from opposite banks, progressively wider in the foreground.
    for (let i = 0; i < 5; i++) {
      const z = i / 4;
      const side = i % 2 ? 1 : -1;
      const phase = fx.rand.int(500) * 0.01;
      fx.ribbon({
        name: 'wisps', dur: fx.duration, segments: 10, width: u => (0.07 + z * 0.13) * weight * veil(u) * (0.3 + 0.7 * open(u, z)),
        path: (s, u) => {
          const t = (calm ? 0.08 : 1) * drift * u + phase;
          return [side * (0.38 + z * aisle) * (s * 1.5 - 0.88 + 0.25 * Math.cos(t)),
            0.28 - 1.84 * z + (0.042 + z * 0.053) * Math.sin(6 * s + t * 2)];
        },
        taper: s => Math.sin(Math.PI * s) ** 1.3, color: ['primary', 'accent', 'core'],
        alpha: u => (fx.look.solid ? 1 : 0.46) * ribbonFade(u), glow: 0.16,
      });
    }
    fx.sound('sweep', { at: 0.24, pitch: 0.74, volume: 0.42 });
    fx.signal('open', 0.63 + opening);
  },
});
