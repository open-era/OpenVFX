import { defineEffect } from '../../core/index.ts';

const duration = 3.2;

function smooth(x: number) {
  const f = Math.max(0, Math.min(1, x));
  return f * f * (3 - 2 * f);
}

// The flexible shoot carries the scales and flowers with it, even in a gust.
function bend(state: { lean: number; velocity: number }, dt: number, t: number, wind: number) {
  const force = 5 * Math.tanh(wind / 12) + 1.9 * Math.sin(t * 4.6);
  state.velocity += dt * (force - 32 * state.lean - 6 * state.velocity);
  state.lean += dt * state.velocity;
}

export default defineEffect({
  id: 'nature.willow-catkins', title: 'Willow buds unfolding into gold', category: 'nature',
  use: 'Place at the base of a willow cutting to open its buds in a wave of gold and release spring pollen.',
  find: {
    en: ['willow buds unfolding into gold', 'golden pussy willow catkins', 'budding willow twig', 'spring blossom pollen', 'willow branch blooming'],
    zh: ['柳芽绽金', '金色柳絮', '柳枝发芽', '银柳开花', '柳树柔荑花序'],
  },
  events: ['spawn', 'spell.cast', 'pickup.health'], timing: 'once', duration,
  kind: 'growth', objects: ['twig'], center: [0.57, 1.65], extent: 1.96, extentMax: 2.45,
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Number of alternating buds including the tip.' },
    height: { default: 2.85, min: 2.4, max: 3.24, about: 'Height of the bare twig before the tip opens.' },
    bow: { default: 1.16, min: 0.48, max: 1.63, about: 'Sideways reach of the arching shoot.' },
    radius: { default: 0.155, min: 0.11, max: 0.2, about: 'Thickness of a flowering catkin.' },
    spread: { default: 0.93, min: 0.58, max: 1.29, about: 'Angle in radians that side buds peel away from the twig.' },
    stagger: { default: 1.12, min: 0.64, max: 1.46, about: 'Seconds between the first and last buds opening.' },
    pollen: { default: 11, min: 3, max: 24, about: 'Pollen grains released from each flower.' },
  },
  variants: {
    silver: { about: 'A sparse, slow opening of large silvery catkins on a winter cutting.', colors: ['#c8e4ee', '#526586', '#738eae', '#ffffff'], speed: 0.82, params: { count: 4, radius: 0.2, pollen: 3 } },
    harvest: { about: 'A low, wide bough sheds a thick shower of pollen all at once.', params: { bow: 1.6, height: 2.42, spread: 1.24, pollen: 24, stagger: 0.64 }, speed: 1.24 },
    upright: { about: 'A slender upright wand opens a close row of small buds from base to tip.', params: { count: 8, radius: 0.115, bow: 0.5, height: 3.2, spread: 0.62, stagger: 1.45 } },
  },
  build(fx) {
    const { count, height, bow, radius, spread, stagger, pollen } = fx.p as Record<'count' | 'height' | 'bow' | 'radius' | 'spread' | 'stagger' | 'pollen', number>;
    const n = Math.round(count);
    const curve = fx.rand.range(0.14, 0.25);
    const turn = fx.rand.sign();
    const response = fx.reduced ? 0.2 : 1;
    const stem = (s: number, lean: number) => ({
      x: bow * s + curve * Math.sin(5.9 * s) + lean * s * s * response,
      y: height * s,
      z: 0,
    });
    const buds = Array.from({ length: n }, (_, i) => {
      const tip = i === n - 1;
      const along = i / (n - 1);
      const s = tip ? 1 : 0.14 + 0.86 * along + fx.rand.range(-0.013, 0.013);
      const side = i % 2 ? 1 : -1;
      const angle = tip ? 0.46 : side * spread + 0.15 + fx.rand.range(-0.14, 0.14);
      const depth = turn * (i % 4 < 2 ? 1 : -1) * fx.rand.range(0.36, 0.68);
      const r = radius * fx.rand.range(0.88, 1.1) * (tip ? 0.91 : 1);
      return { s, angle, depth, r, start: 0.38 + along * stagger, phase: fx.rand.angle() };
    });
    const spring = {
      init: () => ({ lean: 0, velocity: 0 }),
      step(state: { lean: number; velocity: number }, dt: number, t: number, _rng: unknown, io: { wind: number }) {
        bend(state, dt, t, io.wind);
      },
    };
    const fade = (t: number, s: number) => smooth((t - 0.29 * s) / 0.16) * smooth((2.96 - t - 0.24 * s) / 0.35);
    fx.sim({ ...spring, name: 'twig', draw(state, pen, t, io) {
      // Spend the extra detail on the narrow tip and bark highlight.
      const steps = Math.round(55 + 50 * io.density);
      for (let j = 0; j <= steps; j++) {
        const s = j / steps;
        const size = (0.073 - 0.044 * s) * smooth((t - 0.29 * s) / 0.085) * smooth((3.09 - t - 0.36 * s) / 0.12);
        if (size > 0) {
          const p = stem(s, state.lean);
          pen.mark({ ...p, size, sprite: 'disc', color: 'secondary' });
          if (io.density > 0.6) {
            pen.mark({ ...p, x: p.x - size * 0.3, size: size * 0.44, sprite: 'disc', color: 'primary' });
          }
        }
      }
    } });

    // Bracts pivot on their node. The flower spine lengthens between them, carrying
    // a spiral of anthers out from its axis rather than scaling one flower picture.
    for (const name of ['scales', 'catkins', 'anthers'] as const) {
      fx.sim({ ...spring, name, draw(state, pen, t, io) {
        buds.forEach(b => {
          const show = fade(t, b.s);
          if (show <= 0) return;
          const p = stem(b.s, state.lean);
          const open = smooth((t - b.start) / 0.55);
          const r = b.r * show;
          const a = b.angle * (0.58 + 0.42 * open);
          const dx = Math.sin(a) * Math.cos(b.depth), dy = Math.cos(a) * Math.cos(b.depth), dz = Math.sin(b.depth);
          const point = (h: number, side: number, front: number) => ({
            x: p.x + r * (h * dx + side * Math.cos(a) - front * Math.sin(a) * dz),
            y: p.y + r * (h * dy - side * Math.sin(a) - front * Math.cos(a) * dz),
            z: r * front * Math.cos(b.depth),
          });
          if (name === 'scales') {
            for (const sign of [-1, 1]) {
              const arc = 0.16 + open * 0.92;
              const segments = Math.round(3 + 3 * io.density);
              for (let j = 0; j <= segments; j++) {
                const v = j / segments;
                const w = 0.19 + 0.29 * Math.sin(v * Math.PI);
                pen.mark({ ...point(1.75 * v * Math.cos(arc), sign * v * Math.sin(arc) * 1.46, 0),
                  size: r * w, sprite: 'disc', color: sign === 1 || v > 0.45 ? 'accent' : 'secondary' });
              }
            }
          } else if (name === 'catkins') {
            for (let j = 0; j < 5; j++) {
              const v = j / 4;
              const size = r * (0.35 + 0.42 * open) * (0.69 + 0.31 * Math.sin(v * Math.PI));
              const h = 0.55 + (0.86 + 1.51 * open) * v;
              pen.mark({ ...point(h, 0, 0), size, aspect: 1.48, rot: Math.PI / 2 - a,
                sprite: 'disc', color: j === 0 ? 'secondary' : 'gold', glow: 0.12 });
              // The far and near lobes stretch away from the spine as the bud splits.
              for (const side of [-1, 1]) {
                const offset = h * dz * 0.68 + side * (0.22 + 0.42 * open) * Math.sin(v * Math.PI);
                pen.mark({ ...point(h, side * 0.14 * open, offset), size: size * 0.79,
                  sprite: 'disc', color: j % 4 === 0 ? 'core' : 'gold', glow: 0.13 });
              }
            }
          } else {
            const grains = Math.max(9, Math.round(26 * io.density));
            for (let j = 0; j < grains; j++) {
              const v = (j + 0.5) / grains;
              const spreadOut = smooth((t - b.start - 0.14 - 0.23 * v) / 0.34);
              if (spreadOut > 0) {
                const phase = j % 2 === 0 ? (j % 4 === 0 ? 0 : Math.PI) : b.phase + 2.4 * j;
                const reach = (0.46 + 0.42 * Math.sin(v * Math.PI)) * spreadOut;
                pen.mark({ ...point(0.6 + v * 2.64, reach * Math.cos(phase), j % 2 ? reach * Math.sin(phase) : 0),
                  size: r * spreadOut * (j % 3 === 0 ? 0.22 : 0.17), sprite: 'disc',
                  color: j % 3 === 0 ? 'core' : 'gold', glow: 0.27 });
              }
            }
          }
        });
      } });
    }
    for (const b of buds) {
      const p = stem(b.s, 0);
      const length = b.r * 2.36;
      fx.field({ name: 'pollen', at: b.start + 0.41, emit: 0.12, count: Math.round(pollen * fx.intensity),
        from3d: { shape: 'sphere', r: b.r * 0.82, at: [p.x + length * Math.sin(b.angle) * Math.cos(b.depth),
          p.y + length * Math.cos(b.angle) * Math.cos(b.depth), p.z + length * Math.sin(b.depth)] },
        sprite: 'mote', life: [0.38, 0.69], speed: [0.4, 1.36], drag: 1.7, dragZ: 1.1, gravity: 0.68,
        size: [0.024, 0.052], sizeOver: u => smooth(u / 0.13) * (1 - u * u), color: ['core', 'gold', 'accent'], glow: 0.56 });
    }
    fx.sound('whoosh', { at: 0.06, volume: 0.11, pitch: 1.4 });
    fx.sound('sparkle', { at: 0.76, volume: 0.16, pitch: 1.13 });
    fx.sound('sparkle', { at: 0.76 + stagger, volume: 0.12, pitch: 1.58 });
  },
});
