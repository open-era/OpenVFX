import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { brushLeaves, shrubEddy, shrubStream } from '../../shapes/smoke-shrub-wake.ts';

const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

const draw = (calm: boolean) => (fx: Fx) => {
  const { radius, clearance, thickness, curl, crossing, count, foliage } = fx.p as Record<
    'radius' | 'clearance' | 'thickness' | 'curl' | 'crossing' | 'count' | 'foliage', number>;
  const r = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.range(1, 12);
  const bend = clearance + thickness * 0.66;
  const envelope = (u: number) => smooth(u / 0.11) * (1 - smooth((u - 0.77) / 0.19));
  const front = (u: number) => calm ? 0.93 : -0.91 + 1.88 * Math.min(1, u / crossing);
  const tail = (u: number) => calm ? -0.93 : -0.97 + 1.92 * Math.max(0, (u - 0.94 + crossing) / crossing);

  // The far bank passes behind the foliage; the near bank skirts the roots.
  for (const side of [1, -1]) {
    fx.shape(shrubStream, {
      name: side > 0 ? 'farBank' : 'nearBank', space: 'ground', size: [r, r * 0.67],
      color: 'accent', color2: 'primary', color3: 'secondary', material: 'smoke', glow: 0,
      alpha: calm ? envelope : u => smooth(u / 0.045) * (1 - smooth((u - 0.87) / 0.08)),
      p: { phase: phase + 4 * side, side, bend, breadth: thickness, curl, front, tail,
        drift: u => u * (calm ? 0.09 : 1.72 / crossing) },
    });

    // Each loose roll travels in the lane, then breaks apart in the lee.
    const total = Math.max(4, Math.min(10, Math.round(count * Math.sqrt(fx.intensity))));
    const rolls = side > 0 ? Math.ceil(total / 2) : Math.floor(total / 2);
    for (let i = 0; i < rolls; i++) {
      const start = (i + fx.rand.range(0.08, 0.92)) / rolls;
      const delay = start * (0.94 - crossing);
      const seed = fx.rand.range(0, 16);
      const offset = fx.rand.range(-0.42, 0.94);
      const size = fx.rand.range(0.55, 1.06) * r * thickness;
      const age = (u: number) => calm ? start : (u - delay) / crossing;
      const scale = (u: number) => size * envelope(u) * smooth(age(u) / 0.17) * (1 - smooth((age(u) - 0.81) / 0.19));
      fx.shape(shrubEddy, {
        name: 'curls', space: 'ground', size: [u => 1.32 * scale(u), scale],
        color: 'core', color2: i % 3 === 0 ? 'accent' : 'primary', color3: 'secondary', material: 'smoke', glow: 0,
        pos: u => {
          const x = 1.64 * Math.max(0, Math.min(1, age(u))) - 0.82;
          const lane = x + 0.045 * side;
          const fork = 1 - smooth((Math.abs(lane) - 0.025) / (lane < 0 ? 0.575 : 0.695));
          const wave = curl * 0.21 * Math.sin(14 * age(u) + seed);
          return [r * x, r * side * (bend * fork + thickness * (offset + wave))];
        },
        p: { phase: seed, turn: u => side * age(u) * curl * 5.2 },
      });
    }
    const bushes = [[-0.025, 0.042, 1], [0.145, -0.025, 0.76], [-0.16, -0.05, 0.61]] as const;
    if (side > 0) for (const [x, y, h] of bushes) {
      const leafSeed = fx.rand.range(1, 19);
      const height = r * h * foliage;
      fx.shape(brushLeaves, {
        name: 'bushes', space: 'ground', pos: [r * x, r * y], size: u => height * envelope(u),
        color: 'core', color2: 'primary', color3: 'secondary', material: 'earth', glow: 0,
        p: { phase: leafSeed, lean: u => calm ? 0.03 : 0.14 * smooth((u - 0.13) / 0.17) * (1 - smooth((u - 0.63) / 0.23))
          + 0.039 * Math.sin(26 * u + leafSeed) },
      });
    }
  }
  fx.sound('whoosh', { at: 0.06, volume: 0.24, pitch: 0.56 });
};

export default defineEffect({
  id: 'smoke.shrub-wake', title: 'Ground smoke splitting around bushes', category: 'smoke',
  use: 'Place at the roots of a shrub patch to send low smoke around both sides and back together downwind.',
  find: {
    en: ['ground smoke splitting around bushes', 'low fog parting around shrubs', 'smoke streams rejoining behind a hedge', 'ground mist flowing around foliage'],
    zh: ['贴地烟雾绕过灌木丛', '低雾分流', '烟气绕过矮树后汇合', '地面烟雾绕流'],
  },
  events: ['level.start'], timing: 'once', duration: 3.2, extent: 3.4, extentMax: 4.6,
  kind: 'vapour', objects: ['bushes'], elemental: true,
  params: {
    radius: { default: 3.4, min: 2.4, max: 4.6, about: 'Half the reach of the passing smoke in ground units.' },
    clearance: { default: 0.235, min: 0.17, max: 0.325, about: 'Space left around the roots as a share of the reach.' },
    thickness: { default: 0.143, min: 0.095, max: 0.18, about: 'Half-width of the incoming smoke relative to its reach.' },
    curl: { default: 1, min: 0.35, max: 1.45, about: 'Strength of the rolling eddies at the edges of the smoke.' },
    crossing: { default: 0.44, min: 0.32, max: 0.55, about: 'Fraction of the play needed for a roll to cross the brush.' },
    count: { default: 8, min: 4, max: 10, about: 'Total loose curls shared by the two banks of smoke.' },
    foliage: { default: 0.225, min: 0.155, max: 0.275, about: 'Size of the tallest shrub relative to the smoke reach.' },
  },
  variants: {
    frost: { about: 'A thin, slow frost mist drifts past the leaves.', colors: ['#a1dbee', '#456990', '#e2ffff'], speed: 0.72, params: { thickness: 0.098, curl: 0.45, count: 4 } },
    brushFire: { about: 'A dense rush of hot ash rolls through dry brush.', colors: ['#c77c53', '#513844', '#ffd894'], speed: 1.28, params: { curl: 1.42, thickness: 0.179, count: 10, crossing: 0.33 } },
    wideDetour: { about: 'Two widely separated banks leave the centre free for existing scenery.', objects: false, params: { clearance: 0.32, crossing: 0.52, foliage: 0.26 } },
  },
  build: draw(false), reduced: draw(true),
});
