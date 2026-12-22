import { defineEffect, keys, TAU } from '../../core/index.ts';
import { fishShadow, pebbleBed } from '../../shapes/fish-shadow-darts-over-pebbles.ts';

type Control = 'radius' | 'count' | 'pebbleSize' | 'length' | 'darts' | 'sway' | 'pause' | 'bend' | 'fork' | 'softness' | 'depth' | 'caustics' | 'silt';

export default defineEffect({
  id: 'shadow.fish-shadow-darts-over-pebbles',
  title: 'Darting fish shadow over pebbles',
  category: 'shadow',
  kind: 'shadow',
  objects: ['pebbles'],
  use: 'Place over a pebbled riverbed in shallow water when a single fish darts across and casts its wavering shadow over the stones.',
  find: {
    en: ['fish shadow darts over pebbles', 'darting fish shadow on river stones', 'single fish shadow crossing pebble bed', 'underwater fish shadow over pebbles', 'fast fish silhouette over riverbed stones'],
    zh: ['鱼影掠过卵石', '卵石上窜动的鱼影', '水下鱼影投在石头上', '河床鱼影飞快游过', '单条鱼影掠过石子'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 3,
  release: 0.65,
  extent: 3.1,
  extentMax: 4.2,
  params: {
    radius: { default: 2.6, min: 1.9, max: 3.4, about: 'Half-width of the pebble bed in world units.' },
    count: { default: 26, min: 12, max: 44, about: 'Number of river pebbles across the bed.' },
    pebbleSize: { default: 1, min: 0.72, max: 1.25, about: 'Size of each pebble relative to its grid cell.' },
    length: { default: 0.92, min: 0.62, max: 1.2, about: 'Half-size of the fish shadow; nose to tail runs about one and a third times this.' },
    darts: { default: 3, min: 2, max: 5, about: 'Number of zigzag darts the fish makes across the bed.' },
    sway: { default: 0.55, min: 0.25, max: 0.75, about: 'Sideways reach of each dart across the bed, in bed half-widths.' },
    pause: { default: 0.36, min: 0.15, max: 0.55, about: 'Share of each stride the fish hangs at a turn before the next dart.' },
    bend: { default: 0.17, min: 0.06, max: 0.30, about: 'Sideways flex of the fish body and tail with each stroke.' },
    fork: { default: 0.32, min: 0.18, max: 0.42, about: 'Spread of the two lobes of the forked tail.' },
    softness: { default: 0.1, min: 0.03, max: 0.24, about: 'Width of the soft penumbra around the shadow.' },
    depth: { default: 0.8, min: 0.55, max: 0.95, about: 'Darkness of the cast shadow over the stones.' },
    caustics: { default: 0.7, min: 0, max: 1.1, about: 'Brightness of the drifting caustic light net over the pebbles; 0 for none.' },
    silt: { default: 22, min: 0, max: 56, about: 'Silt motes drifting in the water above the bed per second; 0 for none.' },
  },
  variants: {
    sunlit: {
      about: 'Bright turquoise shallows with pale warm stones, strong caustics and a quick small shadow.',
      colors: ['#7fe3d4', '#1e7f8c', '#ffe9a8'],
      speed: 1.15,
      params: { count: 34, pebbleSize: 0.92, length: 0.72, caustics: 1, silt: 34, darts: 4, sway: 0.6, depth: 0.74 },
    },
    murky: {
      about: 'A dim deep pool with sparse large stones, a faint slow shadow and still water.',
      colors: ['#5b86b8', '#1b2f58', '#a9c7e8'],
      speed: 0.7,
      params: { count: 14, pebbleSize: 1.18, length: 1.08, depth: 0.6, caustics: 0.35, silt: 0, darts: 2, sway: 0.4, pause: 0.5 },
      parts: { silt: { off: true } },
    },
    strike: {
      about: 'A fast sharp dash of a big dark predator with tight turns and a hard edge.',
      colors: ['#c9d6c2', '#3a4e3f', '#fff3b0'],
      speed: 1.5,
      params: { length: 1.16, darts: 5, sway: 0.72, bend: 0.28, fork: 0.4, depth: 0.93, softness: 0.05, caustics: 0.45, silt: 12, pause: 0.2 },
    },
    night: {
      about: 'Cool moonlit stones under a soft violet shadow with drifting silt and gentle light.',
      colors: ['#8f8ad8', '#2a2550', '#cbb8ff'],
      speed: 0.85,
      params: { depth: 0.68, softness: 0.18, caustics: 0.5, silt: 40, sway: 0.42, bend: 0.12, pause: 0.46 },
    },
  },
  build(fx) {
    const { radius, count, pebbleSize, length, darts, sway, pause, bend, fork, softness, depth, caustics, silt } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const S = length * 1.55 * k;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const tide = fx.rand.angle();
    const flip = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
    const close = { size: keys([0, 1], [0.42, 0]) };

    // The pebble bed the shadow crosses.
    fx.shape(pebbleBed, {
      name: 'pebbles', space: 'ground', size: [R, R * 1.03],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close,
      p: {
        cells: Math.sqrt(Math.max(count, 1)) * 0.47,
        stone: pebbleSize, phase, caustics, speed: calm ? 0.35 : 1,
      },
    });

    // The fish's darting path: a zigzag of quick launches with a short hang at each turn.
    const nSeg = Math.max(2, Math.min(5, Math.round(darts)));
    const U0 = 0.05, U1 = 0.96;
    const span = U1 - U0;
    const run = Math.max(0.28, Math.min(0.86, 1 - pause));
    const xs: number[] = [], ys: number[] = [];
    for (let i = 0; i <= nSeg; i += 1) {
      const side = (i % 2 === 0 ? 1 : -1) * flip;
      xs.push(-0.58 + (1.16 * i) / nSeg + fx.rand.range(-0.035, 0.035));
      ys.push(side * sway * 0.36 + fx.rand.range(-0.04, 0.04));
    }
    const angs: number[] = [];
    for (let i = 0; i < nSeg; i += 1) {
      angs.push(Math.atan2((ys[i + 1] ?? 0) - (ys[i] ?? 0), (xs[i + 1] ?? 0) - (xs[i] ?? 0)));
    }
    const state = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - U0) / span));
      const seg = Math.min(nSeg - 1, Math.floor(t * nSeg));
      const local = t * nSeg - seg;
      const r = Math.min(1, local / run);
      const e = 1 - Math.pow(1 - r, 1.9);
      const ax = xs[seg] ?? 0, ay = ys[seg] ?? 0;
      const bx = xs[seg + 1] ?? ax, by = ys[seg + 1] ?? ay;
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const bow = Math.sin(Math.PI * e) * 0.085 * (seg % 2 === 0 ? 1 : -1) * flip;
      let ang = angs[seg] ?? 0;
      if (local > run && seg < nSeg - 1) {
        const p = (local - run) / Math.max(1 - run, 0.001);
        const s = p * p * (3 - 2 * p);
        let delta = (angs[seg + 1] ?? ang) - ang;
        while (delta > Math.PI) delta -= TAU;
        while (delta < -Math.PI) delta += TAU;
        ang += delta * s;
      }
      return { wx: (ax + dx * e + nx * bow) * R, wy: (ay + dy * e + ny * bow) * R, ang, dart: Math.sin(Math.PI * r) };
    };
    const show = keys([0, 0], [0.055, 1], [0.945, 1], [1, 0]);
    const calmAng = 0.17 * flip;
    const calmPos: [number, number] = [0.02 * R * flip, 0.08 * R * flip];

    fx.shape(fishShadow, {
      name: 'shadow', space: 'ground',
      size: u => S * (calm ? 1 : show(u)),
      pos: u => {
        if (calm) return calmPos;
        const s = state(u);
        return [s.wx, s.wy];
      },
      rot: u => (calm ? calmAng : state(u).ang),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close,
      p: {
        bend: u => bend * (0.62 + 0.38 * (calm ? 0.3 : state(u).dart)),
        beat: u => tide + TAU * (calm ? 1 : 9) * u,
        girth: fx.rand.range(0.92, 1.1),
        fork, softness,
        shade: fx.recoloured('shadow', true) ? 1 : 1 - depth,
        ripple: calm ? 0.28 : 0.55,
        phase: phase * 0.5, speed: 1.1,
      },
    });

    // Silt motes disturbed in a thin slab of water above the bed.
    const motes = Math.round(silt * fx.intensity);
    if (motes > 0) {
      fx.field({
        name: 'silt', space: 'ground', sprite: 'mote',
        rate: motes, life: [0.5, 1],
        from: { shape: 'disc', r: 0.86 * R },
        from3d: { shape: 'box', w: 1.7 * R, h: 1.7 * R, d: 0.36 * k, at: [0, 0, 0.16 * k] },
        tilt: 0.9, spread: TAU, speed: calm ? [0.03, 0.16] : [0.07, 0.34], drag: 1.0, gravity: 0,
        flow: { strength: calm ? 0.06 : 0.15, z: 0.1, scale: 0.7, scroll: 0.8 },
        size: [0.03 * k, 0.068 * k], sizeOver: u => 0.6 + 0.4 * Math.sin(Math.PI * u),
        aspect: [1, 1.5], spin: [-1.2, 1.2],
        color: ['core', 'accent', 'primary'], alphaOver: u => Math.sin(Math.PI * u), glow: 0.7,
        close: { size: keys([0, 1], [0.4, 0]) },
      });
    }

    fx.sound('water', { loop: true, volume: 0.16 });
    fx.sound('whoosh', { volume: 0.06, pitch: 1.3 });
  },
});
