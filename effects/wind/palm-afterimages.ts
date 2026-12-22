import { defineEffect } from '../../core/index.ts';

const turn = 2 * Math.PI;
const close = {
  size: (v: number) => Math.max(0, 1 - v * 1.25) ** 2,
  alpha: (v: number) => Math.max(0, 1 - v * v * 2),
};

// The bands take plane coordinates; project the swept spines from the grove's local space.
function project(x: number, y: number, z: number): [number, number] {
  return [x + 0.16 * z, y + 0.23 * z];
}

export default defineEffect({
  id: 'wind.palm-afterimages', title: 'Swaying palms with ghost trails', category: 'wind',
  use: 'Place between two palm roots on a dream shore to leave spectral copies behind each gust.',
  find: {
    en: ['swaying palm trees leaving ghosts', 'palm tree afterimages', 'ghost trails behind windblown palms', 'tropical mirage'],
    zh: ['摇曳的棕榈树留下残影', '椰树随风摆动', '幽灵棕榈树', '海岛幻影'],
  },
  events: ['ambient.fireflies'], kind: 'echo', objects: ['roots', 'trunks', 'fronds'],
  timing: 'loop', duration: 4, release: 0.65, center: [0, 1.9], extent: 3.35, extentMax: 4.45,
  params: {
    height: { default: 3.15, min: 2.6, max: 3.85, about: 'Height of the older palm above its roots.' },
    spacing: { default: 1.03, min: 0.82, max: 1.28, about: 'Distance from the anchor to each root.' },
    bend: { default: 0.78, min: 0.35, max: 1.12, about: 'Sideways travel of the taller crown in a gust.' },
    reach: { default: 1.12, min: 0.83, max: 1.38, about: 'Length of the widest arch of leaves.' },
    blade: { default: 0.19, min: 0.13, max: 0.26, about: 'Width of the palm blades at their shoulders.' },
    echoes: { default: 2, min: 1, max: 3, about: 'Number of earlier poses trailing each tree.' },
    lag: { default: 0.4, min: 0.18, max: 0.48, about: 'Seconds between successive ghost silhouettes.' },
    pollen: { default: 9, min: 4, max: 18, about: 'Loose points of light shed per second around each canopy.' },
  },
  variants: {
    tradeWinds: { about: 'Fast wide swings leave three long shadows across a stormy beach.', speed: 1.35, params: { bend: 1.1, echoes: 3, blade: 0.15, lag: 0.36 } },
    lagoon: { about: 'Short broad palms rock gently over a quiet lagoon.', colors: ['#38dba1', '#186798', '#b0eeef'], speed: 0.74, params: { height: 2.62, blade: 0.25, bend: 0.44, echoes: 1 } },
    heatHaze: { about: 'Tall narrow crowns trail copper and violet streaks in the heat.', colors: ['#ffbe61', '#a24b96', '#fa6543'], params: { height: 3.8, reach: 0.87, lag: 0.47, pollen: 16 } },
    pastelSilhouette: {
      about: 'Dark palm silhouettes sway slowly before pastel pink and lavender ghost trails.',
      speed: 0.84, glow: 0.9,
      params: { height: 3.3, spacing: 1.1, bend: 0.68, reach: 1.18, blade: 0.2, echoes: 3, lag: 0.46, pollen: 16 },
      parts: {
        roots: { colors: { secondary: '#150a28', accent: '#241040' }, glow: 0.4 },
        trunks: { colors: { secondary: '#150a28', accent: '#241040' }, glow: 0.4 },
        fronds: { colors: { primary: '#1a0b30', secondary: '#221040', accent: '#30164f' }, glow: 0.4 },
        ghosts: { colors: { secondary: '#ffb3d1', accent: '#d6b8ff' }, glow: 1.7, size: 1.14 },
        pollen: { colors: { core: '#fff2da', accent: '#ffb3d1' }, glow: 1.25 },
      },
    },
  },
  build(fx) {
    const { height, spacing, bend, reach, blade, echoes, lag, pollen } = fx.p as Record<
      'height' | 'spacing' | 'bend' | 'reach' | 'blade' | 'echoes' | 'lag' | 'pollen', number>;
    const calm = fx.reduced;
    const strength = Math.sqrt(fx.intensity);
    const start = fx.rand.angle();
    const flat = fx.look.solid > 0;
    const copies = calm ? 1 : Math.round(echoes);
    for (const side of [-1, 1]) {
      const scale = side < 0 ? 1 : 0.74;
      const h = height * scale;
      const x = side * spacing;
      const lean = side * fx.rand.range(0.15, 0.28);
      const phase = start + side * 0.24;
      const swing = bend * scale * (calm ? 0.26 : 1) * strength;
      const length = reach * (0.34 + 0.66 * scale);
      const leaves = [-1, 1].flatMap(sign => [0, 1, 2].map(tier => {
        const a = [0.54, -0.18, 0.94][tier]! + fx.rand.range(-0.13, 0.13);
        return {
          dx: sign * Math.cos(a) * length, dz: Math.sin(a) * length,
          tip: (tier * 0.52 - 0.57 + fx.rand.range(-0.09, 0.09)) * length,
          arch: (0.41 - 0.045 * tier) * length, sign, tier,
        };
      }));
      const wind = (a: number) => 0.89 * Math.sin(a) + 0.14 * Math.sin(2 * a + 0.65);
      fx.ribbon({ name: 'roots', space: 'ground',
        path: (s, u) => [x + (s - 0.5) * scale + 0.19 * swing * wind(turn * u + phase), 0],
        head: 1, tail: 0, segments: 6, width: 0.18 * scale, taper: s => 4 * s * (1 - s),
        color: ['secondary', 'accent', 'secondary'], close });

      for (let past = copies; past >= 0; past--) {
        const ghost = past > 0;
        const offset = phase - turn * past * lag / fx.duration;
        const t = (u: number) => turn * u + offset;
        const spine = (s: number, a: number): [number, number, number] => {
          const drift = wind(a + 0.31 * (1 - s));
          return [x + lean * s + swing * drift * s ** 2,
            h * s - 0.16 * swing * drift ** 2 * s ** 3,
            scale * (side * 0.24 * s + 0.32 * s * s * Math.cos(a))];
        };
        const shade = past === 1 ? 'accent' : 'secondary';
        const alpha = ghost && !flat ? 0.67 / past : 1;
        const weight = ghost ? (flat ? 0.72 : 0.95) / Math.sqrt(past) : 1;
        const band = { head: 1, tail: 0, close, alpha, glow: ghost ? 0.38 : 0.1 };
        fx.ribbon({ ...band, name: ghost ? 'ghosts' : 'trunks', segments: ghost ? 6 : 12,
          path: (s, u) => project(...spine(s, t(u))),
          width: 0.18 * scale * weight, taper: s => (1.26 - 0.75 * s) * (0.94 + 0.06 * Math.cos(11 * turn * s)),
          color: ghost ? shade : ['secondary', 'secondary', 'accent'],
        });
        for (const { dx, dz, tip, arch, sign, tier } of leaves) {
          const leaf = (s: number, u: number, tooth = 0) => {
            const a = t(u);
            const [cx, cy, cz] = spine(1, a);
            const gust = swing * wind(a - 0.56 * s - 0.1 * tier);
            return project(cx + dx * s + 0.19 * gust * s * s + sign * tooth * 0.28,
              cy + s * (tip + 4 * arch * (1 - s) - 0.21 * sign * gust) - tooth, cz + dz * s + tooth * 0.3);
          };
          if (!ghost && tier !== 2) {
            for (const knot of [0.33, 0.52, 0.71]) {
              fx.ribbon({ ...band, name: 'fronds', segments: 2, width: blade * 0.68,
                path: (s, u) => leaf(knot + s * 0.15, u, s * (0.37 - 0.14 * knot) * length),
                taper: s => 1 - s * s, color: tier === 0 ? 'secondary' : 'primary' });
            }
          }
          fx.ribbon({ ...band, name: ghost ? 'ghosts' : 'fronds', segments: ghost ? 5 : 8,
            path: (s, u) => leaf(s, u),
            width: blade * weight * Math.sqrt(scale),
            taper: s => (0.29 * (1 - s) + Math.sin(Math.PI * s) ** 0.74) * (0.9 + 0.1 * Math.cos(8 * turn * s)),
            color: ghost ? shade : tier === 0 ? ['secondary', 'primary'] : ['accent', 'primary', 'primary'],
          });
        }
      }
      fx.field({ name: 'pollen', sprite: 'mote', rate: pollen * fx.intensity, life: 1,
        from3d: { shape: 'box', at: [x + lean, h, 0], w: 1.6 * length, h: 0.82 * length, d: length },
        dir: 0, spread: 0.9, speed: calm ? 0.05 : [0.1, 0.5], drag: 1, gravity: 0.6,
        size: [0.035, 0.073], sizeOver: u => Math.sin(Math.PI * u), color: ['core', 'accent'], glow: 0.75,
        close: { size: v => Math.max(0, 1 - 3 * v), alpha: v => Math.max(0, 1 - 3 * v) } });
    }
    fx.sound('whoosh', { loop: true, volume: 0.12 });
  },
});
