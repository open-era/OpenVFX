import { defineEffect } from '../../core/index.ts';
import { saltIce } from '../../shapes/salt-ice.ts';

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ice.salt-settling',
  title: 'Salt settling on ice blocks',
  category: 'ice',
  use: 'Play between two ice blocks as a pinch of loose salt scatters over their upper faces and settles.',
  find: {
    en: ['salt settling on ice blocks', 'sprinkle salt on ice', 'rock salt grains', 'salt crystals on ice cubes', 'deicing grit'],
    zh: ['盐粒落在冰块上', '冰面撒盐', '盐晶沉积', '粗盐颗粒', '除冰盐'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.25, center: [0, 0.43], extent: 1.95, extentMax: 2.75,
  kind: 'grains', objects: ['ice', 'facets'], elemental: true,
  params: {
    radius: { default: 1, min: 0.7, max: 1.28, about: 'Scale of the ice blocks and the surfaces that catch salt.' },
    companion: { default: 0.84, min: 0, max: 1, about: 'Relative size of the second block, 0 for just one block.' },
    drop: { default: 0, min: 0, max: 1.85, about: 'Height the ice falls before salting, 0 for stationary blocks.' },
    count: { default: 68, min: 18, max: 106, about: 'Number of crystals released in the pinch.' },
    grainSize: { default: 0.048, min: 0.032, max: 0.078, about: 'Half width of an average salt crystal.' },
    spread: { default: 0.81, min: 0.38, max: 0.97, about: 'Fraction of each top face covered by the scatter.' },
    height: { default: 1.48, min: 0.64, max: 2.08, about: 'Distance from the release to the ice surface.' },
    pour: { default: 0.85, min: 0.32, max: 1.06, about: 'Seconds to release the last grains when the ice starts at rest.' },
    bounce: { default: 0.23, min: 0.05, max: 0.38, about: 'Fraction of downward speed kept for a hop on the ice.' },
  },
  variants: {
    fallingBlock: {
      about: 'A single ice block drops intact and lands without shedding fragments.',
      params: { companion: 0, drop: 1.85, radius: 1.16 }, parts: { salt: { off: true } }, speed: 1.38,
    },
    rockSalt: {
      about: 'A short pinch of coarse crystals skips high across deep blue ice.',
      params: { count: 26, grainSize: 0.077, pour: 0.36, bounce: 0.37, spread: 0.94 },
      colors: ['#479bcf', '#244e93', '#94e4ff', '#fff6e5'],
    },
    fineDusting: {
      about: 'A slow stream of fine salt coats the middle of one broad ice cube.',
      params: { companion: 0, radius: 1.27, grainSize: 0.033, spread: 0.65, count: 102, height: 1, pour: 1.05, bounce: 0.08 },
      speed: 0.83,
    },
    popcornSprinkle: {
      about: 'Sparkling white salt sprinkles shower heavily over two warm golden popcorn pieces.',
      params: { count: 106, grainSize: 0.04, spread: 0.94, height: 1.76, pour: 1.02, bounce: 0.31, companion: 0.9, radius: 1.02 },
      colors: ['#ffd15c', '#d98a2b', '#fff2b8', '#fffdf0'],
      parts: { salt: { colors: ['#ffffff', '#fff6da', '#ffffff', '#ffffff'], brightness: 1.2, glow: 1.6, size: 1.12, blend: 'add' } },
      glow: 1.5,
    },
  },
  build(fx) {
    const { radius, companion, drop, count, grainSize, spread, height, pour, bounce } = fx.p as Record<
      'radius' | 'companion' | 'drop' | 'count' | 'grainSize' | 'spread' | 'height' | 'pour' | 'bounce', number>;
    const { gravity, wind, lift, floor } = fx.look;
    const motion = fx.reduced ? 0.32 : 1;
    const duration = fx.duration;
    const fall = Math.sqrt(drop * motion / 7);
    const start = fall + 0.04;
    const stream = pour * (1 - fall * 0.8);
    const exit = (t: number) => 1 - smooth((t - 1.87) / 0.32);
    const offset = (t: number) => {
      const elapsed = Math.min(fall, t);
      return drop * motion + (0.5 * lift - 7 * gravity) * elapsed * elapsed;
    };
    const blocks = [
      { x: -0.91 * companion * radius, y: -0.18 * radius, r: radius },
      { x: 0.91 * radius, y: -0.36 * radius, r: radius * companion },
    ];
    for (const { x, y, r } of blocks.filter(block => block.r > 0)) {
      const vein = fx.rand.range(-0.34, 0.23);
      const pos = (u: number): [number, number] => {
        const t = u * duration;
        const dy = y + offset(t);
        return [x + 0.5 * wind * Math.min(t, fall) ** 2, floor && y + drop * motion >= floor.y ? Math.max(floor.y, dy) : dy];
      };
      const size = (u: number) => r * (0.85 + 0.15 * smooth(u * 22)) * exit(u * duration);
      fx.shape(saltIce, {
        name: 'ice', pos, size, dur: duration, color: 'primary', color2: 'secondary', color3: 'accent',
        p: { vein }, glow: 0,
      });
      fx.shape(saltIce, {
        name: 'facets', pos, size, dur: duration, color: 'core', p: { polish: 1, vein }, glow: 0.09,
      });
    }

    // Each crystal keeps its depth on the oblique top plane. A tiny kick on
    // contact lets one grain roll away while its neighbours stay at rest.
    const n = Math.round(count * fx.intensity);
    const drift = fx.rand.range(-0.22, 0.22) * motion;
    const grainWidth = grainSize * (1 + 0.46 * fx.look.edge);
    const ownSalt = fx.recoloured('salt', true);
    fx.sim({
      name: 'salt',
      init(rng) {
        return Array.from({ length: n }, (_, i) => {
          const block = blocks[rng.next() < companion * companion / (1 + companion * companion) ? 1 : 0]!;
          const coverage = Math.min(0.99, spread * (1 + Math.max(0, grainSize - 0.048) * 6));
          const a = rng.range(-0.5, 0.5) * coverage;
          const b = rng.range(-0.5, 0.5) * coverage;
          const s = grainWidth * rng.range(0.65, 1.28);
          const top = block.y + offset(fall) + block.r * (0.39 + 0.35 * (a - b)) + s * 0.58;
          const travel = height * motion * rng.range(0.76, 1.04);
          const vx = rng.range(-0.29, 0.29) * motion + drift;
          const x = block.x + 0.5 * wind * fall * fall + block.r * (0.7 * a + 1.06 * b);
          return {
            at: start + stream * ((i % 7 + rng.next()) / 7),
            x: x - vx * Math.sqrt(travel / 8), y: top + travel, vx, vy: 0, top, s,
            angle: rng.angle(), spin: rng.range(-6, 6) * motion, kick: rng.range(-0.55, 0.55) * motion,
            resting: false, hops: 0,
          };
        });
      },
      step(grains, dt, t, _rng, io) {
        for (const g of grains) {
          if (t >= g.at && !g.resting) {
            g.vx += io.wind * dt;
            g.vy += (lift - 16 * io.gravity) * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            g.angle += g.spin * dt;
            const floorHit = io.floor && io.floor.y > g.top ? io.floor : null;
            const surface = floorHit ? floorHit.y : g.top;
            if (g.y <= surface && g.vy < 0) {
              g.y = surface;
              g.vy *= -(floorHit ? floorHit.bounce : bounce * motion);
              g.vx = floorHit ? g.vx * (1 - floorHit.friction) : g.kick / (1 + g.hops);
              g.spin *= -0.35;
              g.resting = g.vy < 0.38 || ++g.hops > 2;
            }
          }
        }
      },
      draw(grains, pen, t, io) {
        const limit = Math.round(grains.length * io.density);
        for (let i = 0; i < limit; i++) {
          const g = grains[i]!;
          const size = g.s * smooth((t - g.at) / 0.067) * (1 - smooth((t - 1.7 - 0.09 * (i % 4) / 3) / 0.2));
          if (size > 0) {
            const landed = g.hops > 0 || g.resting;
            pen.mark({ x: g.x + size * 0.22, y: (landed ? Math.max(g.top, io.floor?.y ?? g.top) : g.y) - size * 0.37,
              size: size * 1.12, aspect: landed ? 0.57 : 0.88, sprite: landed ? 'diamond' : 'square',
              color: 'secondary', rot: landed ? 0 : g.angle, glow: 0 });
            pen.mark({ x: g.x, y: g.y, size, sprite: 'square', color: ownSalt ? 'primary' : 'core', rot: g.angle, glow: 0 });
            if (landed && !fx.look.theme.pixel) {
              pen.mark({ x: g.x - size * 0.24, y: g.y + size * 0.26, size: size * 0.46,
                sprite: 'square', color: 'light', rot: g.angle, glow: 0.06 });
            }
          }
        }
      },
    });
    if (drop > 0) fx.sound('hit', { at: fall, pitch: 0.83, volume: 0.35 });
    for (let i = 0; i < 4; i++) {
      fx.sound('hit', { at: start + Math.sqrt(height * motion / 8) + stream * i / 4, pitch: 1.8 + i * 0.06, volume: 0.055 });
    }
  },
});
