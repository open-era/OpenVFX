import { defineEffect } from '../../core/index.ts';
import { suds } from '../../shapes/settling-suds.ts';

const duration = 5.6;

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.settling-suds',
  title: 'Bath foam slowly collapsing',
  category: 'ambient',
  use: 'Place at the waterline after a bath stops filling to let a heap of suds settle into a thin fringe of bubbles.',
  find: {
    en: ['bath foam mound slowly collapsing', 'soap suds settling', 'bubble bath foam popping', 'lather dying down', 'dissipating froth'],
    zh: ['浴缸泡沫慢慢塌下', '肥皂泡沫消散', '泡泡浴', '泡沫堆逐渐变平'],
  },
  events: ['water.splash'],
  timing: 'once', duration, extent: 1.72, extentMax: 2.32, center: [0, 0.6],
  kind: 'bubbles', objects: [], elemental: true,
  params: {
    width: { default: 1.16, min: 0.86, max: 1.48, about: 'Half span of the bottom row at the waterline.' },
    height: { default: 1.14, min: 0.72, max: 1.44, about: 'Height of the crown above the lowest cells.' },
    count: { default: 6, min: 4, max: 7, about: 'Number of large bubbles across the foot of the heap.' },
    radius: { default: 0.35, min: 0.28, max: 0.44, about: 'Size of the inflated soap films before they drain.' },
    drain: { default: 1, min: 0.65, max: 1.55, about: 'Higher values bring the crown down sooner.' },
    spread: { default: 0.13, min: 0.03, max: 0.27, about: 'Fraction the foot widens as the foam flattens.' },
    beads: { default: 0.89, min: 0.45, max: 1.24, about: 'Size of the little pearls on the lower edge of each film.' },
    gloss: { default: 0.96, min: 0.25, max: 1, about: 'Strength of the curved reflections on the bubbles.' },
  },
  variants: {
    milkBath: { about: 'A slow, deep cap of tightly packed creamy foam.', speed: 0.75, colors: ['#f6ece2', '#99a6ce', '#ffd8c2', '#fffdf6'], params: { count: 7, height: 1.4, width: 1.06, drain: 0.7, beads: 1.2 } },
    lastSuds: { about: 'A shallow strip of scattered bubbles clears quickly at the end of a wash.', speed: 1.36, params: { count: 5, height: 0.72, radius: 0.29, spread: 0.25, drain: 1.5 }, parts: { crown: { off: true } } },
    seaFoam: { about: 'A wide raft of turquoise froth spreads out on the shallows.', colors: ['#78d4cf', '#296b9f', '#b9f4da', '#f8ffff'], params: { width: 1.46, height: 0.84, spread: 0.26, count: 7, radius: 0.41 } },
    pastelTide: { about: 'Pale pastel suds fan out into a wide froth that rolls low and slowly recedes like a softening wave.', speed: 0.86, saturation: 0.88, colors: ['#ffb8d4', '#aeabf0', '#aee8d2', '#fff7ef'], params: { width: 1.48, height: 0.78, count: 7, radius: 0.35, drain: 0.9, spread: 0.27, beads: 0.8, gloss: 0.85 } },
  },
  build(fx) {
    const { width, height, count, radius, drain, spread, beads, gloss } = fx.p as Record<
      'width' | 'height' | 'count' | 'radius' | 'drain' | 'spread' | 'beads' | 'gloss', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(4, Math.min(7, Math.round(count * k)));
    const lean = fx.rand.range(-0.2, 0.2);
    // In a broad, sparse heap the bubbles expand into the space between neighbours.
    const pitch = Math.max(2 * width / (n - 1), height * 0.46);
    const base = radius * Math.sqrt(7 / n);
    const film = base + 0.58 * Math.max(0, pitch - 1.13 * base);
    const calm = fx.reduced;
    // Keep the pearls together in one sprite pass after the custom film shaders.
    const waterline: (() => void)[] = [];
    // Work from back to front. Each course compresses onto the one below it;
    // films drain gently, then rupture individually instead of scaling the pile away.
    for (let row = 2; row >= 0; row--) {
      const level = row / 2;
      const cells = Math.max(2, Math.round(n * (1 - 0.7 * level ** 1.5)));
      const name = row === 2 ? 'crown' : row === 0 ? 'fringe' : 'lather';
      for (let i = 0; i < cells; i++) {
        const lane = 2 * i / (cells - 1) - 1;
        const jitter = row === 0 && Math.abs(lane) < 1 ? 0.105 : 0.054;
        const x = width * (lane * (1 - 0.77 * level ** 1.6) + lean * level + fx.rand.range(-jitter, jitter));
        const high = height * level * (1 - 0.16 * lane * lane + fx.rand.range(-0.06, 0.06));
        const r = film * fx.rand.range(0.89, 1.22);
        const foot = fx.rand.range(0.04, 0.13) - 0.09 * (1 - lane * lane);
        const phase = fx.rand.range(0.79, 1.15);
        const end = 0.96 - level * 0.38 - fx.rand.range(0, 0.15) + 0.025 * (1 - lane * lane);
        const sink = (u: number) => 1 - (1 - Math.min(1, u / 0.91)) ** (drain * phase * 1.45);
        const pop = (u: number) => 1 - smooth(1 + (u - end) / (calm ? 0.23 : 0.095));
        const size = (u: number) => k * r * (1 - 0.26 * sink(u) ** 2) * pop(u);
        const tilt = fx.rand.range(-0.75, 0.68);
        const cluster = beads * fx.rand.range(0.56, 1.05);
        // Two curved banks of smaller soap pearls sit at the waterline, either side of the tall films.
        const depth = k * width * (row === 2 ? 0 : (row === 0 ? 0.47 : -0.42) * (1 - 0.68 * lane * lane) + 0.13 * tilt);
        const reach = (u: number) => 1 + spread * sink(u);
        const along = (u: number) => k * x * reach(u);
        const above = (u: number) => k * (foot + high * (calm ? 0.72 : 1) * (1 - sink(u)) + r * 0.33 * pop(u));
        fx.shape(suds, {
          name, dur: duration, glow: 0, rot: u => tilt * (1 - 0.3 * sink(u)),
          pos: u => [along(u), above(u)],
          size: [size, u => size(u) * (1 - 0.21 * sink(u))],
          color: row === 0 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
          p: { beads: cluster, gloss },
        });
        if (row < 2 && (!calm || i % 2 === 0)) {
          const pearl = k * r * (0.24 + cluster * 0.33);
          // Surface tension holds the banks just inside the spreading edge.
          const px = k * (x * (0.92 + 0.42 * spread) + tilt * r * 0.3);
          const py = pearl * 0.86;
          const life = duration * end;
          // The rim, interior and catchlight launch together so even a gust keeps them registered.
          const bead = (color: 'accent' | 'primary' | 'secondary' | 'core', scale: number, dx: number, dy: number) => {
            const bx = px + dx * pearl, by = py + dy * pearl;
            waterline.push(() => fx.sprites({
              name, sprite: 'disc', color, glow: 0, count: 1, life,
              alphaOver: 1, drag: 36, speed: 0,
              from: { shape: 'point', at: [bx, by] },
              flight: { from3d: { shape: 'sphere', at: [bx, by, depth], r: 0 }, tilt: 0 },
              size: pearl * scale, sizeOver: u => (1 - 0.22 * sink(u * end)) * pop(u * end),
            }));
          };
          bead('secondary', 1, 0, 0);
          bead(row === 0 ? 'accent' : 'primary', 0.85, -0.05, 0.08);
          bead('core', 0.26 * gloss, -0.33, 0.41);
        }
        if (!calm) {
          const burst = end - 0.06;
          const pearl = k * r * cluster;
          waterline.push(() => fx.sprites({
            name, sprite: 'mote', color: row === 0 ? 'accent' : 'primary', glow: 0,
            at: duration * burst, count: Math.ceil(4 * k), life: [0.18, 0.32],
            from: { shape: 'disc', at: [along(burst), above(burst)], r: pearl * 0.28 },
            flight: { from3d: { shape: 'sphere', at: [along(burst), above(burst), depth * reach(burst)], r: pearl * 0.28 } },
            size: pearl * 0.14, sizeOver: u => 1 - u * u,
            speed: [1.1 * pearl, 2.7 * pearl], drag: 2, gravity: 3 * k,
          }));
        }
        if (i === Math.floor(cells / 2)) {
          fx.sound('pop', { at: duration * (end - 0.06), volume: 0.16, pitch: 1.1 + 0.55 * level });
        }
      }
    }
    for (const draw of waterline) draw();
  },
});
