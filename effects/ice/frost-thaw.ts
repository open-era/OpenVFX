import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { thawFern } from '../../shapes/frost-thaw.ts';

type Param = 'count' | 'spread' | 'radius' | 'thickness' | 'meltTime' | 'dropSize' | 'slide';

function thaw(fx: Fx<Param>, calm: boolean) {
  const { count, spread, radius, thickness, meltTime, dropSize, slide } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.min(12, Math.max(3, Math.round(count * k)));
  const sites = Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1);
    const x = (2 * u - 1) * spread * k;
    const y = (0.32 + fx.rand.range(-0.14, 0.14) + (i % 2) * 0.24) * k;
    const size = fx.rand.range(0.72, 1.06) * k * (i % 2 ? 0.8 : 1);
    const release = meltTime + 0.33 * u + fx.rand.range(-0.06, 0.08);
    const run = fx.rand.range(0.72, 1.13) * k * slide * (calm ? 0.2 : 1);
    const z = 0.02 + fx.rand.range(0, 0.06) * k;
    return { x, y, z, size, release, run, rot: fx.rand.angle() };
  });

  for (const [index, { x, y, z, size, release, rot }] of sites.entries()) {
    fx.shape(thawFern, {
      name: 'frost', space: 'ground', pos: [x, y, z], dur: release + 0.12, size: size * radius, rot,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.16,
      p: { weight: thickness, thaw: keys([0, 0], [0.26, 0.04], [0.78, 0.6], [1, 1]) },
    });
    if (index % 4 === 1) fx.shape(thawFern, {
      name: 'filigree', space: 'ground', pos: [x + 0.28 * radius * size, y + 0.33 * radius * size, z + 0.05 * k],
      dur: release, size: 0.52 * size * radius, rot: rot + 0.43,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.22,
      p: { weight: thickness, thaw: ease.inOut },
    });
  }

  // Surface tension pins each bead until its crystal recedes. Keep a few past
  // positions so the wet streak follows the same path even in a crosswind.
  fx.sim({
    name: 'droplets',
    space: 'ground',
    init: () => sites.map(site => ({
      ...site, vx: 0, vy: 0, trace: [] as { x: number; y: number }[],
    })),
    step(beads, dt, t, rng, io) {
      for (const b of beads) {
        const age = t - b.release;
        if (age >= 0 && age <= 0.94) {
          b.trace.unshift({ x: b.x, y: b.y });
          if (b.trace.length > 14) b.trace.pop();
          b.vx += (io.wind + Math.sin(age * 12 + b.rot) * b.run - b.vx * 4) * dt;
          b.vy -= (7.6 * b.run * io.gravity + b.vy * 3.1) * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (io.floor && b.y < io.floor.y && b.vy < 0) {
            b.y = io.floor.y;
            b.vy *= -io.floor.bounce;
            b.vx *= 1 - io.floor.friction;
          }
        }
      }
    },
    draw(beads, pen, t, io) {
      const stride = 1 / Math.max(io.density, 0.001);
      for (let i = 0; i < beads.length && io.density > 0; i += stride) {
        const b = beads[Math.floor(i)]!;
        const age = t - b.release;
        const fade = clamp01((0.94 - age) / 0.29);
        const r = dropSize * b.size * ease.out(clamp01(1 + age / 0.35)) * fade;
        if (r > 0) {
          for (let j = 0; j < b.trace.length * fade * fade; j++) {
            const p = b.trace[j]!;
            pen.mark({ ...p, sprite: 'disc', size: r * (0.54 - 0.022 * j), color: 'primary' });
          }
          const { x, y } = b;
          const aspect = 1 + Math.min(0.45, Math.abs(b.vy) * 0.21);
          pen.mark({ x, y, size: r, aspect, rot: 1.571, sprite: 'disc', color: 'secondary' });
          pen.mark({ x, y: y + r * 0.09, size: r * 0.78, aspect, rot: 1.571, sprite: 'disc', color: 'primary' });
          pen.mark({ x: x - 0.29 * r, y: y + r * 0.39, size: r * 0.32, sprite: 'disc', color: 'core' });
          pen.mark({ x: x + 0.22 * r, y: y - r * 0.49, size: r * 0.19, sprite: 'disc', color: 'accent' });
        }
      }
    },
  });
  fx.sound('sparkle', { at: 0.11, volume: 0.22, pitch: 1.36 });
  fx.sound('rain', { at: meltTime, volume: 0.32, pitch: 1.15 });
}

export default defineEffect({
  id: 'ice.frost-thaw',
  title: 'Melting frost with sliding droplets',
  category: 'ice',
  use: 'Centre on a frozen surface when the ice clears and meltwater runs down it.',
  find: {
    en: ['melting frost with sliding droplets', 'ice thaw', 'frost on glass', 'dripping meltwater'],
    zh: ['霜花融化', '水珠滑落', '玻璃化霜', '冰雪消融'],
  },
  events: ['debuff.clear'],
  timing: 'once',
  duration: 2.45,
  extent: 1.6,
  extentMax: 2.4,
  kind: 'creep',
  objects: [],
  elemental: true,
  params: {
    count: { default: 7, min: 4, max: 11, about: 'Number of frost clusters that turn into droplets.' },
    spread: { default: 1.08, min: 0.7, max: 1.45, about: 'Half the width of the frozen patch.' },
    radius: { default: 0.56, min: 0.38, max: 0.79, about: 'Reach of each crystal from its centre.' },
    thickness: { default: 1.18, min: 0.78, max: 1.85, about: 'Width of the icy branches.' },
    meltTime: { default: 0.78, min: 0.5, max: 1, about: 'Seconds until the first beads start sliding.' },
    dropSize: { default: 0.18, min: 0.11, max: 0.24, about: 'Size of the beads and their wet trails.' },
    slide: { default: 1, min: 0.46, max: 1.35, about: 'How freely the water runs down the surface.' },
  },
  variants: {
    whiteFrost: {
      about: 'Thick white frost melts into pale blue droplets on a winter window.',
      colors: ['#8fdcff', '#3173b1', '#f5ffff'],
      parts: {
        frost: { colors: ['#ffffff', '#bcdbeb', '#efffff'] },
        filigree: { colors: ['#e4f6ff', '#ffffff', '#ffffff'] },
      },
      params: { thickness: 1.75, count: 9, meltTime: 0.96 },
    },
    quickDefrost: {
      about: 'A thin freeze clears quickly and sheds a few heavy drops.',
      params: { count: 4, meltTime: 0.51, dropSize: 0.21, slide: 1.26 }, speed: 1.23,
    },
    morningDew: {
      about: 'Fine rime leaves tiny slow beads clinging to a leaf.',
      colors: ['#a4ffe6', '#318a85', '#e8ffad'],
      params: { count: 11, radius: 0.4, slide: 0.48, dropSize: 0.11 },
    },
    crackBeads: {
      about: 'Small condensation beads gather in a jagged line along cracks in cool stone.',
      colors: ['#d9eef8', '#43657a', '#f6fdff'],
      parts: {
        frost: { off: true },
        filigree: { off: true },
      },
      intensity: 0.72,
      params: { count: 11, spread: 1.45, dropSize: 0.17, meltTime: 1, slide: 0.46 },
    },
    frondSlide: {
      about: 'A heavy meltwater bead slides down a few large frosted fern fronds and drips off.',
      colors: ['#e8fbff', '#267fbe', '#bdf6ff'],
      params: { count: 4, spread: 1.05, radius: 0.79, thickness: 1.5, meltTime: 0.82, dropSize: 0.24, slide: 0.86 },
    },
    wireDrip: {
      about: 'Thin white rime stretches along a bare wire and its heavy beads run off and drip.',
      colors: ['#e6f6ff', '#3c8fc4', '#ffffff'],
      parts: {
        frost: { colors: ['#f4fbff', '#a8d2e6', '#ffffff'], stretch: [1.2, 0.25], size: 0.78 },
        filigree: { off: true },
        droplets: { colors: ['#8fd2f2', '#ffffff', '#e8fbff'] },
      },
      params: { count: 11, spread: 1.4, radius: 0.48, thickness: 0.96, meltTime: 0.95, dropSize: 0.24, slide: 1.32 },
    },
  },
  build(fx) { thaw(fx, false); },
  reduced(fx) { thaw(fx, true); },
});
