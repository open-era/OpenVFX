import { defineEffect, type Fx } from '../../core/index.ts';

type Controls = 'ropes' | 'slant' | 'length' | 'thickness' | 'scatter' | 'pellets' | 'pace';

function streams(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { ropes, slant, length, thickness, scatter, pellets, pace } = fx.p as Record<Controls, number>;
    const count = Math.round(ropes);
    const flat = fx.look.solid;
    const chunk = fx.look.chunk;
    const up = fx.look.gravity < 0 ? -1 : 1;
    const pull = Math.abs(fx.look.gravity);
    const close = { size: (u: number) => Math.max(0, 1 - u * 2.8) ** 2 };
    const life = calm ? 2 : 0.5;
    const weight = Math.sqrt(fx.intensity) / chunk;
    const coarse = fx.look.theme.pixel > 0;
    const width = thickness * weight * (coarse ? 0.85 : 1.25);
    const angle = Math.atan2(-up, slant);
    const span = Math.hypot(1, slant);
    // Place the emitters by their intercept at mid-height. Small alternating gaps
    // separate the tight cords from the much looser veil behind them.
    for (let i = 0; i < count; i++) {
      const jitter = fx.rand.int(1000) / 1000 - 0.5;
      const x = 7.6 * ((i + 0.5 + jitter * 0.65) / count - 0.5);
      const depth = 0.82 + fx.rand.int(400) / 1000;
      // Depth: stagger the cords across the scene and fan each cord's strands into a narrow
      // band, so the squall is a deep volume of ropes rather than one camera-facing card.
      const zRope = (((i * 0.61803398875) % 1) - 0.5) * 2.6 + (depth - 1.02) * 1.6;
      const cord = (spread: number) => (p: import('../../core/index.ts').Particle) =>
        zRope + ((p.r[3] - 0.5) + (p.r[2] - 0.5) * 0.4) * spread + (p.r[1] - 0.5) * spread * 0.35 * p.u;
      const travel = 7.2 * pace * (0.95 + depth * 0.05);
      const distance = travel * Math.min(1, pull);
      const speed = travel / life;
      // Terminal velocity follows the same vector as the pull. At zero gravity
      // distribute the hanging ice over the whole cord instead of at its top.
      const run = Math.max(0, 7.2 - distance);
      const motion = {
        life, dir: angle, speed: speed * pull * span, spread: 0, drag: 3,
        gravity: [3 * speed * slant * up, -3 * speed] as const, rot: 'velocity' as const,
        close,
      };
      const origin = (offset: number, looseness: number) => ({
        shape: 'box' as const, w: scatter * looseness, h: run + 0.12,
        at: [x + offset - slant * distance / 2, up * distance / 2] as const,
      });
      const density = fx.intensity * (0.7 + depth * 0.3) / life;
      const strand = width * depth * (calm ? 1.12 : 1);
      fx.sprites({ ...motion, name: 'ropes', sprite: coarse ? 'streak' : 'disc', rate: 6 * density,
        from: origin(0, 0.42), size: [strand * 0.054, strand * 0.076],
        aspect: [7 * length, 11 * length], color: ['secondary', 'primary', 'primary', 'secondary'],
        glow: 0.24, alpha: 0.9, each: trim, depthOffset: cord(0.42),
      });
      fx.sprites({ ...motion, name: 'filaments', sprite: coarse ? 'streak' : 'diamond', rate: 8 * density,
        from: origin((i % 2 ? -1 : 1) * scatter * 0.46, 0.6),
        size: [strand * 0.039, strand * 0.06], aspect: [7 * length, 13 * length],
        color: ['primary', 'accent', 'core', 'accent'], glow: 0.35, each: trim, depthOffset: cord(0.62),
      });
      fx.sprites({ ...motion, name: 'ice', sprite: 'diamond', rate: pellets * density,
        from: origin(0, 2.3), size: [strand * 0.058, strand * 0.103], aspect: [1, 1.55],
        color: ['accent', 'core', 'primary'], glow: 0.18, each: trim, depthOffset: cord(0.9),
      });
    }
    const drift = 7.2 * pace;
    const farLife = life * 2;
    fx.sprites({ name: 'spindrift', sprite: 'streak', rate: 8 * count * fx.intensity / farLife,
      life: farLife, from: { shape: 'box', w: 7.6, h: 0.5, at: [-slant * drift / 2, up * drift / 2] },
      dir: angle, spread: 0.06, speed: drift * pull * span / farLife, drag: 2,
      gravity: [2 * slant * drift * up / farLife, -2 * drift / farLife], rot: 'velocity',
      size: [0.035 * width, 0.066 * width], aspect: [3 * length, 6 * length],
      color: 'secondary', alpha: 0.55 + 0.23 * flat, glow: 0.1, close, each: trim,
      depthOffset: p => (p.r[3] - 0.5) * 3.2 + (p.r[1] - 0.5) * 0.8 * p.u,
    });
    fx.sound('rain', { loop: true, volume: 0.18 + count * 0.035 });
  };
}

// Shorten a passing strand before its tip leaves the weather patch.
function trim(p: import('../../core/index.ts').Particle) {
  const room = 3.85 - Math.max(Math.abs(p.x), Math.abs(p.y));
  p.size *= Math.max(0, Math.min(1, room / (0.4 + p.size * p.aspect), 8 * p.u, 8 * (1 - p.u)));
}

export default defineEffect({
  id: 'weather.sleet-ropes',
  title: 'Windblown sleet ropes',
  category: 'weather',
  use: 'Centre this looping curtain of diagonal ice streaks over an exposed crossing during a freezing squall.',
  find: {
    en: ['slanted sleet streaking ropes', 'windblown ice pellets', 'diagonal freezing rain', 'ropes of sleet', 'driving winter squall'],
    zh: ['斜飞的雨夹雪', '成束的冰粒', '斜向冻雨', '风吹冰霰', '冰雨如绳'],
  },
  events: ['weather.rain', 'weather.storm'],
  kind: 'drops', objects: [], elemental: true,
  timing: 'loop', duration: 4, release: 0.6, extent: 4.1, extentMax: 4.3,
  params: {
    ropes: { default: 7, min: 4, max: 11, about: 'Number of separate cords across the squall.' },
    slant: { default: 0.62, min: 0.24, max: 1.05, about: 'Sideways travel for every unit of fall.' },
    length: { default: 1, min: 0.52, max: 1.45, about: 'Length of the icy tails behind the pellets.' },
    thickness: { default: 1, min: 0.68, max: 1.32, about: 'Width of the individual strands and ice grains.' },
    scatter: { default: 0.32, min: 0.13, max: 0.62, about: 'How far filaments and pellets spread from their cord.' },
    pellets: { default: 9, min: 4, max: 18, about: 'Loose ice grains accompanying each rope.' },
    pace: { default: 1, min: 0.8, max: 1.25, about: 'Fall speed through the weather patch.' },
  },
  variants: {
    crosswind: { about: 'A fast gale pulls long, tight cords nearly sideways.', params: { slant: 1.05, length: 1.4, scatter: 0.15, pace: 1.22 } },
    iceShower: { about: 'Heavy blue pellets break away from short steep streaks.', colors: ['#85c5ee', '#477faf', '#e2ffff'], params: { pellets: 18, slant: 0.27, thickness: 1.25, length: 0.55, scatter: 0.58 } },
    flurry: { about: 'Five loose cords drift slowly through a lull in the storm.', speed: 0.64, params: { ropes: 5, thickness: 1.08, scatter: 0.48, pellets: 7, pace: 0.86 } },
  },
  build: streams(false),
  reduced: streams(true),
});
