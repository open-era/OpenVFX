import { defineEffect } from '../../core/index.ts';

const tau = 2 * Math.PI;
const period = 4;
const release = 0.6;
const furl = (u: number) => Math.max(0, 1 - u * 1.35) ** 2;
const full = () => 1;
const lens = (s: number) => Math.sin(Math.PI * s);

export default defineEffect({
  id: 'light.sail-batten-glints', category: 'light', title: 'Starlight on sail battens',
  use: 'Centre on a night sailing rig to catch little stars along the curved battens as the sail fills.',
  find: {
    en: ['starlight twinkling on sail battens', 'stars glinting along sail ribs', 'moonlit mainsail', 'sparkling batten pockets', 'sailing rig at night'],
    zh: ['星光在帆骨上闪烁', '帆桁星光', '夜航船帆', '帆条上的闪光'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: period, release,
  kind: 'glow', objects: ['rigging', 'cloth', 'battens'], elemental: true,
  extent: 2.25, extentMax: 2.85,
  params: {
    span: { default: 3.4, min: 2.2, max: 4.3, about: 'Width of the sail at its foot.' },
    hoist: { default: 3.8, min: 2.6, max: 4.8, about: 'Height from the tack to the masthead.' },
    ribs: { default: 5, min: 3, max: 7, about: 'Number of stiff batten pockets across the cloth.' },
    draft: { default: 0.58, min: 0.18, max: 1, about: 'Depth of the belly that bows each rib toward the viewer.' },
    count: { default: 3, min: 2, max: 5, about: 'Star reflections across the longest batten.' },
    radius: { default: 0.23, min: 0.14, max: 0.34, about: 'Reach of the brightest star points.' },
    speed: { default: 3, min: 1, max: 5, about: 'Number of winks per star over one cycle.' },
    seam: { default: 0.055, min: 0.03, max: 0.09, about: 'Thickness of the stitched batten edges.' },
  },
  variants: {
    reefed: { about: 'A short sail with just three bright ribs for a small boat.', params: { hoist: 2.65, ribs: 3, span: 2.6, radius: 0.18 } },
    tradeWind: { about: 'A full belly and a dense run of quick reflections for a brisk crossing.', params: { draft: 1, span: 4.2, count: 5, speed: 5, ribs: 6 } },
    moonbeam: { about: 'Slow silver winks on bare batten edges to lay over an existing sail.', parts: { cloth: { off: true }, rigging: { off: true } }, params: { speed: 1, radius: 0.33, count: 2, seam: 0.075 }, colors: ['#91beff', '#4c6bbb', '#bbf5ff', '#ffffff'] },
  },
  build(fx) {
    const { span, hoist, ribs, draft, count, radius, speed, seam } = fx.p as Record<
      'span' | 'hoist' | 'ribs' | 'draft' | 'count' | 'radius' | 'speed' | 'seam', number>;
    const n = Math.round(ribs);
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const light = Math.sqrt(fx.intensity);
    const close = { size: furl, alpha: (u: number) => Math.max(0, 1 - u * u * 1.8) };

    // h runs up the mast, s across a batten. The tip twists away as the
    // leech rises; the centre of each pocket catches the breeze first.
    function surface(h: number, s: number, u: number) {
      const chord = (1 - h) * (1 + 0.64 * h);
      const breath = Math.sin(tau * u + phase - 2.4 * h);
      const belly = draft * chord * lens(s) * (1 + (calm ? 0.02 : 0.16) * breath);
      const z = belly - 0.44 * s * chord * (0.4 + h);
      const x = span * (-0.5 + 0.13 * h + chord * s) + 0.18 * z;
      const y = hoist * (h - 0.5 + 0.09 * chord * s) - 0.26 * z;
      return { x, y, z };
    }
    // The ribbon contract takes only the frontal projection of a path.
    function point(h: number, s: number, u: number): [number, number] {
      const { x, y } = surface(h, s, u);
      return [x, y];
    }
    const stars = [] as { h: number; s: number; offset: number; scale: number; tilt: number }[];
    for (let i = 0; i < n; i++) {
      const h = (i + 0.76) / (n + 0.53);
      const depth = hoist / (n + 1) * (1 - 0.45 * h);
      fx.ribbon({ name: 'cloth', path: (s, u) => point(h - 0.19 * depth * lens(s) / hoist, s, u),
        width: depth * 0.67, taper: lens, segments: 10, color: ['primary', 'secondary', 'secondary'], close });
      fx.ribbon({ name: 'battens', path: (s, u) => point(h, s, u), width: seam * 1.55,
        taper: full, segments: 10, color: ['secondary', 'primary', 'accent'], close });
      fx.ribbon({ name: 'battens', path: (s, u) => point(h + seam * 0.47 / hoist, s, u), width: seam * 0.52,
        taper: full, segments: 10, color: ['accent', 'core', 'primary'], glow: 0.28, close });
      const sites = Math.max(1, Math.round(count * (1 - 0.63 * h) * light));
      for (let j = 0; j < sites; j++) {
        stars.push({ h, s: (j + fx.rand.range(0.24, 0.79)) / sites,
          offset: fx.rand.next(), scale: fx.rand.range(0.75, 1.25), tilt: fx.rand.range(-0.24, 0.24) });
      }
    }
    fx.ribbon({ name: 'rigging', path: (h, u) => point(h, 0, u), width: seam * 1.8,
      color: ['secondary', 'primary', 'accent'], taper: s => 1 - s * 0.52, segments: 4, close });
    fx.ribbon({ name: 'rigging', path: (h, u) => point(h, 1, u), width: seam * 0.72,
      color: ['accent', 'primary', 'secondary'], taper: full, segments: 14, close });
    fx.ribbon({ name: 'rigging', path: (s, u) => point(0, s, u), width: seam * 1.5,
      color: ['secondary', 'primary', 'accent'], taper: full, segments: 10, close });

    // Tapered diffraction spikes track the projection even in a crosswind.
    // At each crest a brief spatial glimmer scatters off the actual pocket.
    const cycles = calm ? 1 : Math.round(speed);
    for (const { h, s, offset, scale, tilt } of stars) {
      const reach = (u: number) => {
        const pulse = 0.5 + 0.5 * Math.cos(tau * (u * cycles + offset));
        return radius * scale * (calm ? 0.51 + 0.22 * pulse : 0.15 + 1.1 * pulse ** 3);
      };
      for (let axis = 0; axis < 2; axis++) {
        const angle = tilt + axis * Math.PI / 2;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        fx.ribbon({ name: 'starlight', path: (v, u) => {
          const { x, y } = surface(h, s, u);
          const distance = (2 * v - 1) * reach(u) * (axis ? 1.25 : 0.93);
          return [x + distance * dx, y + distance * dy];
        }, width: u => reach(u) * (axis ? 0.46 : 0.55), segments: 4,
        taper: v => (1 - Math.abs(2 * v - 1)) ** 1.65,
        color: ['accent', 'core', 'core', 'core', 'accent'], glow: 0.78, close });
      }
      const peak = (1 - offset) / cycles;
      for (let k = 0; k < cycles; k++) {
        const u = peak + k / cycles;
        const { x, y, z } = surface(h, s, u);
        fx.sprites({ name: 'glints', at: (u * period + period - 0.08) % period, dur: period,
          from: { shape: 'disc', at: [x, y], r: radius * 0.13 },
          flight: { from3d: { shape: 'sphere', at: [x, y, z], r: radius * 0.13 } },
          count: 2, life: 0.18, speed: [0.06, 0.24], sprite: 'flare',
          size: radius * scale * (calm ? 0.26 : 0.54), sizeOver: lens,
          color: ['primary', 'core', 'accent'], glow: 0.85, close });
      }
    }
    fx.sound('sparkle', { volume: 0.18, pitch: 1.15 });
  },
});
