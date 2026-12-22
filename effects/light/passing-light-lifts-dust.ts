import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { lightPool } from '../../shapes/passing-light.ts';

const DURATION = 2.8;
const SWEEP = DURATION * 0.68;

export default defineEffect({
  id: 'light.passing-light-lifts-dust',
  title: 'Passing light lifts tabletop dust',
  category: 'light',
  use: 'Play along a dusty tabletop when a beam of light sweeps past and lifts the settled dust into the air.',
  find: {
    en: ['passing light lifts tabletop dust', 'light sweeping dust off a table', 'beam lifting dust from a surface', 'tabletop dust rising in moving light', 'sweeping light kicks up dust'],
    zh: ['掠过的光扬起桌面灰尘', '光束扫过桌面浮尘', '灯光扬起桌上尘埃', '移动的光照亮并扬起尘埃'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.95],
  extent: 2.1,
  extentMax: 3.3,
  kind: 'motes',
  objects: [],
  params: {
    travel: { default: 2.6, min: 1.6, max: 3.6, about: 'How far the passing light travels across the tabletop in units.' },
    beamHeight: { default: 1.7, min: 1.15, max: 2.2, about: 'Height of the light shaft above the tabletop.' },
    lean: { default: 0.45, min: 0.15, max: 0.7, about: 'Sideways slant of the shaft per unit of height.' },
    beamWidth: { default: 0.42, min: 0.26, max: 0.6, about: 'Half-width of the pool and shaft where it meets the table.' },
    rise: { default: 1, min: 0.45, max: 1.4, about: 'How strongly the lifted dust rises into the air.' },
    count: { default: 220, min: 80, max: 360, about: 'How many grains of dust lift off the tabletop.' },
    grain: { default: 0.065, min: 0.04, max: 0.09, about: 'Size of the largest lifted dust grains.' },
    swirl: { default: 0.8, min: 0.35, max: 1.3, about: 'How briskly the lifted dust fans out and wanders.' },
  },
  variants: {
    sunbeam: { about: 'A wide warm morning shaft slowly lifts a soft haze of dust across the table.', colors: ['#ffcf7a', '#c07a35', '#ffe6ad', '#fff7dd'], speed: 0.85, params: { beamWidth: 0.58, beamHeight: 2.1, lean: 0.3, rise: 1.1, swirl: 0.65 } },
    moonlit: { about: 'A narrow silver scan picks a few cool glinting grains from the dark tabletop.', colors: ['#9fc6ff', '#4c5b9c', '#bfe4ff', '#f2f8ff'], speed: 0.9, params: { beamWidth: 0.3, count: 110, grain: 0.055, rise: 0.7, swirl: 0.5, lean: 0.68 } },
    brisk: { about: 'A quick slim beam darts across the table and kicks up fine dust in its wake.', speed: 1.35, params: { travel: 3.6, beamWidth: 0.28, count: 260, grain: 0.05, rise: 0.62, swirl: 0.5 } },
    flurry: { about: 'A broad slow beam swirls a dense flurry of coarse grains high above the table.', speed: 0.8, params: { count: 340, grain: 0.085, rise: 1.35, swirl: 1.25, beamWidth: 0.55 } },
  },
  build(fx) {
    const { travel, beamHeight, lean, beamWidth, rise, count, grain, swirl } = fx.p;
    const flat = fx.look.solid > 0;
    const soft = !flat;
    const darkBg = fx.look.backdrop !== 'light';
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const sweepX = (t: number) => -travel / 2 + travel * clamp01(t / SWEEP);
    const env = (u: number) => ease.smooth(clamp01(u / 0.06)) * ease.smooth(clamp01((0.96 - u) / 0.12));
    const beamAlive = (t: number) =>
      t <= 0 || t >= SWEEP ? 0 : clamp01(t / 0.04) * clamp01((SWEEP - t) / (SWEEP * 0.14));

    // Three nested shafts at different depths form a volumetric cone of light sweeping the tabletop.
    const lanes = [
      { w: 1.16, z: 0.46, a: 0.32, soft: ['secondary', 'primary', 'accent'], flatC: 'secondary' },
      { w: 0.82, z: 0, a: 0.3, soft: ['primary', 'accent', 'core'], flatC: 'accent' },
      { w: 0.46, z: -0.46, a: 0.36, soft: ['accent', 'core', 'accent'], flatC: 'primary' },
    ] as const;
    for (const lane of lanes) {
      fx.ribbon({
        name: 'beam', dur: SWEEP, segments: 24,
        path(s, u) {
          const px = -travel / 2 + travel * u;
          const topX = px - lean * beamHeight;
          const bow = 0.06 * beamWidth * Math.sin(Math.PI * s);
          return [
            topX + (px - topX) * s + bow,
            beamHeight * (1 - s) + 0.03 * s,
            lane.z * (0.6 + 0.55 * s),
          ];
        },
        width: u => beamWidth * lane.w * env(u) * 1.85,
        taper: s => (0.12 + 0.95 * s) * Math.min(1, 0.3 + 8 * (1 - s)),
        color: flat ? lane.flatC : lane.soft,
        alpha: flat ? 1 : lane.a,
        glow: darkBg ? 0.55 : 0.28,
      });
    }

    // Pool of light on the tabletop, kept on the floor plane so it reads as contact in both views.
    fx.shape(lightPool, {
      name: 'pool', space: 'ground', dur: SWEEP,
      pos: u => [-travel / 2 + travel * u, 0, 0.012],
      size: [u => beamWidth * 1.55 * env(u), u => beamWidth * 1.05 * env(u)],
      color: 'secondary', color2: 'primary', color3: 'core', glow: darkBg ? 0.5 : 0.26,
    });
    for (let i = 0; i < 6; i++) {
      const f = (i + 0.5) / 6;
      const x = -travel / 2 + travel * f;
      fx.light({
        name: 'pool', color: 'primary', pos: [x, 0.35, 0], radius: beamWidth * 4.2,
        at: Math.max(0, f * SWEEP - 0.06), dur: 0.36,
        intensity: keys([0, 0], [0.3, 0.85], [1, 0]),
      });
    }

    // Dust lying on the tabletop catches the beam just before it is lifted away.
    fx.sim({
      name: 'settled', space: 'ground',
      init(rng) {
        const n = Math.round(230 * fx.intensity);
        const list = [];
        for (let i = 0; i < n; i++) {
          const x = rng.range(-travel / 2 - beamWidth * 1.1, travel / 2 + beamWidth * 1.1);
          list.push({
            x, y: rng.range(-0.66, 0.66), s: rng.range(0.014, 0.03) * k,
            tone: rng.next(), spark: rng.next(), delay: rng.range(0, 0.24),
            arrive: clamp01((x + travel / 2) / travel) * SWEEP,
          });
        }
        return list;
      },
      step() {},
      draw(state, pen, t, io) {
        const px = sweepX(t);
        const reach = beamWidth * 0.95;
        const n = Math.round(state.length * io.density);
        for (let i = 0; i < n; i++) {
          const g = state[i]!;
          const dx = g.x - px;
          const lit = Math.exp(-(dx * dx) / (2 * reach * reach));
          const after = t - (g.arrive + 0.06 + g.delay);
          const gone = after <= 0 ? 1 : Math.max(0, 1 - after / 0.3);
          if (lit >= 0.04 && gone > 0) {
            pen.mark({
              x: g.x, y: g.y, z: 0.012,
              sprite: g.spark > 0.76 ? 'flare' : 'mote',
              size: g.s * (0.55 + 0.75 * lit) * gone * (flat ? 1.75 : 1),
              color: g.tone < 0.46 ? 'primary' : g.tone < 0.76 ? 'secondary' : 'accent',
              alpha: flat ? 1 : 0.3 + 0.7 * lit,
              glow: soft ? (darkBg ? 0.45 : 0.22) : 0,
            });
          }
        }
      },
    });

    // Lifted dust: clusters staggered along the sweep lift as the light reaches each patch of table.
    const clusters = 9;
    for (let i = 0; i < clusters; i++) {
      const f = (i + 0.5) / clusters;
      const x = -travel / 2 + travel * f + fx.rand.range(-0.05, 0.05);
      const at = Math.max(0, f * SWEEP);
      const emit = Math.min(0.2, SWEEP * 0.1);
      const wobbleFreq = phase + 2 + i * 0.2;

      fx.sprites({
        name: 'lift', sprite: 'mote', count: Math.max(1, Math.round(count * fx.intensity / clusters)),
        at, emit, life: [0.58, 1.02],
        from: { shape: 'box', w: beamWidth * 1.3, h: 0.05, at: [x, 0.03] },
        flight: { from3d: { shape: 'sphere', at: [x, 0.08, 0], r: beamWidth * 0.9 }, dragZ: 1.5, flowZ: 0.12 },
        dir: Math.PI / 2, spread: 1.15,
        speed: [0.5, 1.4 * swirl], gravity: -rise * 3, drag: 1.2,
        size: [grain * 0.6 * k, grain * 1.35 * k],
        sizeOver: keys([0, 0.18], [0.22, 1], [0.72, 0.88], [1, 0.04]),
        color: ['secondary', 'primary', 'core'],
        alphaOver: fade(0.1, 0.32), glow: soft ? (darkBg ? 0.8 : 0.3) : 0,
        wobble: { amp: 0.05, freq: wobbleFreq },
        each(p) {
          const t = at + p.age;
          const dx = p.x - (sweepX(t) - lean * p.y);
          const wake = dx < 0 ? beamWidth * 2.4 : beamWidth * 1.15;
          const lit = 0.5 + 0.5 * Math.exp(-(dx * dx) / (2 * wake * wake));
          const over = p.y < beamHeight ? Math.min(1, (beamHeight - p.y) * 4) : 0;
          p.alpha *= lit * over * beamAlive(t);
        },
      });

      fx.sprites({
        name: 'glints', sprite: 'flare', count: Math.max(1, Math.round(count * 0.14 * fx.intensity / clusters)),
        at, emit, life: [0.3, 0.62],
        from: { shape: 'box', w: beamWidth * 1.15, h: 0.06, at: [x, 0.05] },
        flight: { from3d: { shape: 'sphere', at: [x, 0.1, 0], r: beamWidth * 0.85 }, dragZ: 1.4 },
        dir: Math.PI / 2, spread: 1.12, speed: [0.55, 1.55 * swirl], gravity: -rise * 3.1, drag: 1.2,
        size: [grain * 0.55 * k, grain * 1.0 * k],
        sizeOver: keys([0, 0], [0.26, 1], [0.62, 0.52], [1, 0]),
        color: ['primary', 'core', 'primary'], alphaOver: fade(0.1, 0.4), glow: darkBg ? 0.85 : 0.45,
        each(p) {
          const t = at + p.age;
          const dx = p.x - (sweepX(t) - lean * p.y);
          const wake = dx < 0 ? beamWidth * 2.2 : beamWidth * 1.2;
          const over = p.y < beamHeight ? Math.min(1, (beamHeight - p.y) * 4) : 0;
          p.alpha *= (0.4 + 0.6 * Math.exp(-(dx * dx) / (2 * wake * wake))) * over * beamAlive(t);
        },
      });

      fx.sprites({
        name: 'motes', sprite: 'mote', count: Math.max(1, Math.round(count * 0.42 * fx.intensity / clusters)),
        at, emit: emit * 1.6, life: [0.52, 0.84],
        from: { shape: 'box', w: beamWidth * 1.9, h: beamHeight * 0.5, at: [x, beamHeight * 0.44] },
        flight: { from3d: { shape: 'sphere', at: [x, beamHeight * 0.42, 0], r: beamWidth * 0.8 }, dragZ: 0.9, flowZ: 0.14 },
        speed: [0.02, 0.16], gravity: -0.3, drag: 0.7,
        size: [grain * 0.42 * k, grain * 0.85 * k], sizeOver: fade(0.2, 0.4),
        color: ['primary', 'core', 'primary'], alphaOver: fade(0.14, 0.42), glow: soft ? (darkBg ? 0.85 : 0.32) : 0,
        wobble: { amp: 0.07, freq: wobbleFreq + 0.4 },
        each(p) {
          const t = at + p.age;
          const dx = p.x - (sweepX(t) - lean * p.y);
          const wake = dx < 0 ? beamWidth * 2.2 : beamWidth * 1.5;
          const lit = Math.exp(-(dx * dx) / (2 * wake * wake));
          const under = p.y < beamHeight * 1.05 ? Math.min(1, (beamHeight * 1.05 - p.y) * 3) : 0;
          p.alpha *= lit * under * beamAlive(t);
        },
      });
    }

    fx.sound('shimmer', { volume: 0.16, pitch: 1.15 });
    fx.sound('whoosh', { at: 0.05, volume: 0.18, pitch: 0.85 });
  },
});
