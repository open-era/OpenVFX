import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'columnHeight' | 'spin' | 'radius' | 'count' | 'grainSize' | 'turbulence' | 'pour';
const zFrac = (v: number): number => v - Math.floor(v);

function swirl(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const phase = fx.rand.range(-0.45, 0.45);
  const flat = fx.look.solid > 0;
  const height = p.columnHeight * (calm ? 0.66 : 1);
  const turns = p.spin * TAU * (calm ? 0.52 : 1);
  const radius = p.radius * (calm ? 0.78 : 1);
  const size = p.grainSize * Math.pow(fx.intensity, 0.22);

  // Fine flour stays in the column. Heavier flakes peel out as the air slows.
  for (const name of ['dust', 'grains', 'flakes'] as const) {
    const dust = name === 'dust';
    const flake = name === 'flakes';
    const count = Math.round(p.count * fx.intensity * (dust ? 0.46 : flake ? 0.25 : 1));
    const tint = fx.recoloured(name);
    fx.sim({
      name,
      facing: 'upright',
      init(rng) {
        return Array.from({ length: count }, () => {
          const r = rng.next();
          const life = rng.range(0.88, 1.08);
          const reach = rng.range(0.86, 1.04);
          return {
            birth: rng.next() * p.pour,
            life,
            offset: rng.range(-1, 1) * p.turbulence,
            drift: rng.range(-1, 1) * p.turbulence,
            reach,
            spin: rng.range(-5, 5),
            r,
            scale: rng.range(0.58, 1.24),
            x: 0, vx: 0, y: 0,
            vy: reach * height * (flake ? 1.68 : 1.32) / life,
          };
        });
      },
      step(particles, dt, t, _rng, io) {
        const n = Math.round(particles.length * io.density);
        for (let i = 0; i < n; ++i) {
          const g = particles[i];
          if (g && t >= g.birth && t <= g.birth + g.life) {
            g.vx += io.wind * dt;
            g.vy -= (flake ? 1.96 : 0.68) * g.reach * height / (g.life * g.life) * io.gravity * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            if (io.floor && g.y < io.floor.y && g.vy < 0) {
              g.y = io.floor.y;
              g.vy *= -io.floor.bounce;
              g.vx *= 1 - io.floor.friction;
            }
          }
        }
      },
      draw(particles, pen, t, io) {
        const n = Math.round(particles.length * io.density);
        const drawGrain = (g: typeof particles[number]) => {
          const u = (t - g.birth) / g.life;
          if (u <= 0 || u >= 1) return;
          const spread = (flake ? 0.88 : dust ? 0.23 : 0.45) + u * u;
          const angle = phase + turns * u + g.offset * spread - 1.3 * t;
          const depth = Math.sin(angle);
          const orbit = radius * (0.1 + 0.94 * ease.out(u)) * (flake ? 1.23 : 1);
          const width = g.reach * Math.cos(angle) + spread * g.drift;
          const driftZ = (zFrac(Math.sin(g.r * 127.1 + 311.7) * 43758.5453) * 2 - 1) * p.turbulence;
          const z = orbit * (g.reach * depth + spread * driftZ);
          const envelope = Math.min(1, u * 14, (1 - u) * 3.2);
          const pixel = fx.look.theme.pixel > 0;
          const scale = dust ? (pixel ? 1.05 : flat ? 1.75 : 3.2) * (0.7 + u) : flake ? 1.12 : 0.85;
          const y = g.y + orbit * depth * 0.18;
          pen.mark({
            x: g.x + orbit * width,
            y: io.floor ? Math.max(io.floor.y, y) : y,
            z,
            size: size * scale * g.scale * envelope * (1 + depth * 0.22) * (pixel ? 0.76 : 1),
            sprite: dust ? 'puff' : flake ? 'shard' : 'mote',
            color: !tint ? (!dust && !flake && g.r < 0.19 ? 'core' : 'gold')
              : dust ? 'secondary' : flake ? 'accent' : 'primary',
            alpha: flat ? 1 : (dust ? 0.5 : 1) * envelope,
            aspect: flake ? 1.34 : 1, rot: g.r * TAU + u * g.spin, glow: 0, rand: g.r,
          });
        };
        for (let i = 0; i < n; ++i) {
          const g = particles[i];
          if (g) drawGrain(g);
        }
      },
    });
  }
  fx.sound('whoosh', { volume: 0.26, pitch: 1.35 });
  fx.sound('sweep', { at: p.pour * 0.47, volume: 0.18, pitch: 0.82 });
}

export default defineEffect({
  id: 'smoke.spice-powder-swirl',
  title: 'Spice powder swirl',
  category: 'smoke',
  use: 'Play at the rim of a spice jar when collected to lift a twist of powder and loose flakes.',
  find: {
    en: ['amber spice powder rising swirl', 'spiral of seasoning dust', 'swirling turmeric powder', 'spice grains rising'],
    zh: ['琥珀色香料粉末旋升', '调料粉旋风', '姜黄粉飘起', '香料粉尘'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: 1.95,
  center: [0, 1.35],
  extent: 1.85,
  extentMax: 2.45,
  kind: 'vortex',
  objects: [],
  params: {
    columnHeight: { default: 2.75, min: 1.95, max: 3.25, about: 'Height reached by the lightest powder.' },
    spin: { default: 1.75, min: 1.15, max: 2.35, about: 'Turns the grains make in the rising air.' },
    radius: { default: 0.81, min: 0.45, max: 1.08, about: 'Width from the axis to the outer curl.' },
    count: { default: 146, min: 86, max: 214, about: 'Number of grains lifted with the fine dust.' },
    grainSize: { default: 0.064, min: 0.045, max: 0.084, about: 'Size of each speck and clump of spice.' },
    turbulence: { default: 0.42, min: 0.18, max: 0.64, about: 'How far the grains stray from the spiral.' },
    pour: { default: 0.71, min: 0.48, max: 0.84, about: 'Seconds that fresh powder feeds the swirl.' },
  },
  variants: {
    turmeric: {
      about: 'A dense golden plume of fine turmeric in a narrow rising twist.',
      colors: ['#ffb730', '#ce650b', '#ffe892'],
      params: { radius: 0.55, count: 202, grainSize: 0.052, spin: 2 },
    },
    paprika: {
      about: 'Coarse red paprika flakes scatter in a broad curl.',
      colors: ['#ff5823', '#b62e18', '#ffb755'],
      params: { radius: 1, grainSize: 0.08, turbulence: 0.57, spin: 1.35 },
    },
    cinnamon: {
      about: 'A short pinch of cinnamon drifts up in a loose brown coil.',
      colors: ['#c87940', '#884120', '#ffc28b'],
      params: { columnHeight: 2.1, count: 103, spin: 1.2, pour: 0.52 },
      speed: 0.8,
    },
    grainDust: {
      about: 'Fine pale dust rises above heavier grains of wheat as they settle.',
      colors: ['#d6b37c', '#dfcaa4', '#b57c36'],
      parts: { grains: { size: 0.55 }, flakes: { size: 1.65 }, dust: { size: 1.13 } },
      params: { columnHeight: 2.95, radius: 0.72, spin: 1.15, count: 208, grainSize: 0.058, turbulence: 0.63, pour: 0.48 },
      speed: 0.68,
    },
    sedimentTrail: {
      about: 'A trail of brown silt spirals upward as heavier grains drift out of the curl.',
      colors: ['#876242', '#906d4d', '#533a29'],
      parts: { dust: { size: 1.7 }, grains: { size: 0.52 }, flakes: { size: 0.82 } },
      params: { columnHeight: 3.1, radius: 0.72, spin: 1.65, count: 206, grainSize: 0.071, turbulence: 0.28, pour: 0.82 },
      speed: 0.62,
    },
    greenSmoke: {
      about: 'A soft spiral of green smoke rises and thins into wisps.',
      colors: ['#57df75', '#32bf69', '#bdff98'],
      parts: { grains: { off: true }, flakes: { off: true }, dust: { size: 1.48 } },
      params: { columnHeight: 3, radius: 0.72, spin: 2.1, count: 205, grainSize: 0.08, turbulence: 0.2, pour: 0.84 },
      speed: 0.65,
    },
    colorfulSpices: {
      about: 'A bright medley of golden turmeric, red chili and green herb powders curls upward together in one broad swirl.',
      colors: ['#ffd04a', '#e03a24', '#3ecf66'],
      parts: { dust: { size: 1 }, grains: { size: 1.1 }, flakes: { size: 1.95 } },
      params: { radius: 0.95, spin: 2, count: 200, grainSize: 0.068, turbulence: 0.5 },
    },
  },
  build(fx) { swirl(fx, false); },
  reduced(fx) { swirl(fx, true); },
});
