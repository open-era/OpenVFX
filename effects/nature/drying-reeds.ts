import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Control = 'count' | 'spread' | 'height' | 'blade' | 'plume' | 'sway' | 'dryTime' | 'curl';

export default defineEffect({
  id: 'nature.drying-reeds', title: 'Reeds turning golden', category: 'nature',
  use: 'Place at the roots of a marsh clump as a dry season turns its green reeds to straw gold.',
  find: {
    en: ['drying reeds slowly turn golden', 'marsh reeds changing from green to straw', 'autumn reed bed',
      'wetland grass drying out', 'gold spreading down seed heads and curling leaves'],
    zh: ['芦苇慢慢干枯变金黄', '苇丛由绿转黄', '秋日芦苇荡', '湿地禾草枯黄', '芦花随风摇曳'],
  },
  events: ['pickup.item'], kind: 'strips', objects: [],
  timing: 'once', duration: 5, center: [0, 1.55], extent: 1.96, extentMax: 2.8,
  params: {
    count: { default: 7, min: 3, max: 10, about: 'Number of seed-bearing stems in the clump.' },
    spread: { default: 1.05, min: 0.58, max: 1.38, about: 'Half-width of the fan at the base of the plumes.' },
    height: { default: 2.55, min: 1.85, max: 3.05, about: 'Height of the tallest cane below its tassel.' },
    blade: { default: 0.8, min: 0.45, max: 1.12, about: 'Reach of the long folded leaves.' },
    plume: { default: 0.65, min: 0.38, max: 0.88, about: 'Length of the feathered seed heads.' },
    sway: { default: 0.12, min: 0.02, max: 0.32, about: 'Sideways movement of the tips in the breeze.' },
    dryTime: { default: 3.2, min: 1.6, max: 3.6, about: 'Seconds for the dry front to reach the roots.' },
    curl: { default: 0.56, min: 0.18, max: 0.85, about: 'How far the blades fold down as they lose moisture.' },
  },
  variants: {
    drought: { about: 'An exposed stand of short reeds curls sharply in a hot wind.',
      params: { count: 4, spread: 1.22, height: 1.95, dryTime: 1.7, curl: 0.83, sway: 0.26 } },
    riverbank: { about: 'A broad dense bank of tall reeds turns slowly in a light breeze.',
      params: { count: 10, height: 2.98, spread: 1.37, plume: 0.47, sway: 0.06, dryTime: 3.6 }, speed: 0.8 },
    featherGrass: { about: 'A narrow tuft carries oversized plumes above fine short leaves.',
      params: { count: 5, spread: 0.64, blade: 0.47, plume: 0.88, curl: 0.25 }, scale: 0.8 },
    heatCurl: { about: 'Tall still reeds fold and curl their leaf tips sharply in a dry heat wave.',
      params: { count: 6, spread: 0.95, height: 2.75, blade: 1.1, plume: 0.54, sway: 0.03, dryTime: 2.6, curl: 0.85 } },
  },
  build(fx) {
    const { count, spread, height, blade, plume, sway, dryTime, curl } = fx.p as Record<Control, number>;
    const scale = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const life = fx.duration;
    const envelope = (u: number) => ease.outCubic(clamp01(u / 0.075)) * (1 - ease.inOut(clamp01((u - 0.85) / 0.13)));
    const breeze = sway * (fx.reduced ? 0.15 : 1);
    const phase = fx.rand.angle();
    const canes = Array.from({ length: n }, (_, i) => {
      const side = (2 * i / (n - 1) - 1) + fx.rand.range(-0.055, 0.055);
      const depth = fx.rand.range(-0.24, 0.24);
      return { side, depth, index: i, root: side * spread * 0.51, lean: side * spread * 0.49,
        tall: height * (fx.rand.range(0.8, 1) - 0.16 * Math.abs(side)),
        tassel: plume * fx.rand.range(0.76, 1.08), twist: fx.rand.range(-0.9, 0.9),
        offset: 0.12 * (side + 1) + fx.rand.range(0, 0.095), facing: fx.rand.sign() };
    }).sort((a, b) => b.depth - a.depth);

    fx.shape(disc, { name: 'roots', space: 'ground', glow: 0,
      size: [u => scale * spread * 0.79 * envelope(u), u => scale * 0.19 * envelope(u)],
      color: fx.recoloured('roots') ? 'secondary' : 'dark', color2: fx.recoloured('roots') ? 'primary' : 'dark', alpha: 0.36,
      p: { radius: 0.86, bloom: 0, hole: -0.1 } });

    // The canes are fixed in the bed. Sample the same bent spine for every leaf joint and plume.
    for (const name of ['stalks', 'blades', 'plumes'] as const) {
      const styled = fx.recoloured(name);
      const green = styled ? 'secondary' : 'good';
      const straw = styled ? 'primary' : 'gold';
      const lit = styled ? 'accent' : 'core';
      fx.sim({ name, init: () => null, step() {},
        draw(_, pen, t, io) {
          const k = scale * envelope(t / life);
          if (k <= 0) return;
          const density = clamp01(io.density);
          // Thin whole stems, preserving all the joints of each remaining reed.
          const visible = density === 1 ? canes : canes.filter(({ index }) =>
            Math.ceil((index + 1) * density) !== Math.ceil(index * density));
          for (const cane of visible) {
            const { side, root, depth, lean, tall, tassel, twist, offset, facing } = cane;
            const dry = clamp01((t - 0.28) / dryTime);
            const front = 1.44 - dry * 1.87 + offset;
            const wave = breeze * (Math.sin(t * 2.34 + phase + side * 0.82) + 0.24 * Math.sin(t * 3.8 + twist));
            const bend = lean + wave + dry * 0.085 * side;
            const x = (s: number) => root + s * (bend * s + twist * 0.12 * (1 - s));
            const y = (s: number) => tall * s - 0.085 * s * s * dry;
            const z = (s: number) => depth + twist * 0.22 * s * s;
            if (name === 'stalks') {
              for (let j = 0; j < 10; j++) {
                const s = (j + 0.5) / 10;
                const dx = x(s + 0.05) - x(s - 0.05), dy = y(s + 0.05) - y(s - 0.05);
                const r = (0.032 - s * 0.013) * (j % 3 === 0 ? 1.13 : 1);
                pen.mark({ x: k * x(s), y: k * y(s), z: k * 0.01 * z(s), size: k * r, sprite: 'disc',
                  aspect: 0.62 * Math.hypot(dx, dy) / r, rot: Math.atan2(dy, dx), color: s > front ? straw : green });
              }
            } else if (name === 'blades') {
              for (let j = 0; j < 3; j++) {
                const joint = 0.085 + j * 0.205 + twist * 0.04;
                const dir = j === 1 ? -facing : facing;
                const reach = blade * (1 - 0.1 * j + twist * 0.12);
                const fold = curl * clamp01((joint + 0.51 - front) * 2.2);
                const bx = (s: number) => x(joint) + reach * dir * (0.4 * s + 0.49 * s * s) + wave * s * 0.5;
                const by = (s: number) => y(joint) + reach * s * (1.65 - s * (0.91 + fold));
                for (let l = 0; l < 4; l++) {
                  const s = (l + 0.5) / 4;
                  const dx = bx(s + 0.125) - bx(s - 0.125), dy = by(s + 0.125) - by(s - 0.125);
                  const r = (0.024 + 0.044 * Math.sin(Math.PI * s)) * (1 - 0.35 * s) * (1 - 0.36 * fold);
                  pen.mark({ x: k * bx(s), y: k * by(s), z: k * 0.01 * (z(joint) + s * dir * 0.32),
                    sprite: 'disc', size: k * r, aspect: 0.86 * Math.hypot(dx, dy) / r, rot: Math.atan2(dy, dx),
                    color: styled && j === 2 ? lit : joint + s * 0.49 > front ? straw : green });
                }
              }
            } else {
              const rake = 1.2 * bend / tall + wave * 0.35 + 0.17 * dry;
              const rows = 7;
              for (let j = 0; j < rows; j++) {
                const s = j / rows;
                for (const dir of [-1, 1]) {
                  const f = s + (dir + 1) * 0.025;
                  const w = tassel * (1 - 0.53 * f) * (1 + dry * 0.14);
                  const ripe = 1 + f * 0.46 > front;
                  pen.mark({ x: k * (x(1) + tassel * rake * f + dir * w * 0.063),
                    y: k * (y(1) + tassel * f * 0.91), z: k * 0.01 * (z(1) + w * dir * 0.05),
                    sprite: 'diamond', size: k * w * 0.071, aspect: 3.4, rot: Math.PI / 2 - rake - dir * (0.49 - 0.25 * f),
                    color: dir === -1 && (styled || (ripe && j % 2 === 0)) ? lit : ripe ? straw : green });
                }
              }
            }
          }
        },
      });
    }
    for (const cane of canes) {
      const { root, lean, tall, depth, tassel, twist, offset } = cane;
      fx.field({ name: 'chaff', at: 0.28 + (0.25 + offset) * dryTime, emit: 0.54,
        from3d: { shape: 'sphere', r: 0.1 * scale, at: [scale * (root + lean), scale * (tall + tassel * 0.42), scale * (depth + twist * 0.22)] },
        sprite: 'petal', count: 3 * fx.intensity, life: [0.63, 1.06], size: [0.024, 0.046], aspect: 1.75,
        color: ['core', 'gold', 'accent'], speed: [0.24, 0.62], dir: 0.3, spread: 1.1, tilt: twist * 0.5,
        gravity: 1.6, drag: 0.66, spin: [-5, 5], sizeOver: u => Math.sin(Math.PI * u), glow: 0 });
    }
    fx.sound('wind', { at: 0.24, volume: 0.18, pitch: 0.82 });
  },
});
