import { defineEffect } from '../../core/index.ts';

export default defineEffect({
  id: 'death.cube-drift',
  title: 'Drifting cube breakup',
  category: 'death',
  use: 'Play at the centre of a defeated enemy in its colours and hide the enemy on the gone signal.',
  find: {
    en: ['enemy breaking apart into drifting cubes of its own colour', 'voxel death', 'disintegrate into floating blocks', 'pixel cube dissolve'],
    zh: ['敌人碎成自身颜色的小方块飘散', '体素死亡', '方块解体', '像素消散'],
  },
  events: ['death.enemy'],
  timing: 'once',
  duration: 1.12,
  extent: 2.35,
  extentMax: 3.6,
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 20, min: 9, max: 36, about: 'Number of solid cubes in the body.' },
    radius: { default: 0.57, min: 0.32, max: 0.86, about: 'Half-width of the enemy before the blocks separate.' },
    cubeSize: { default: 0.27, min: 0.17, max: 0.38, about: 'Radius of the largest cubes.' },
    speed: { default: 3.3, min: 1.5, max: 5.2, about: 'Initial outward speed of the outer blocks in units per second.' },
    buoyancy: { default: 2.5, min: 0.4, max: 4.5, about: 'Upward acceleration as the cubes lose momentum.' },
    tumble: { default: 0.85, min: 0.15, max: 3.8, about: 'How far the blocks roll during their flight, in radians.' },
    stagger: { default: 0.16, min: 0.05, max: 0.28, about: 'Seconds from the first loose block to the last.' },
  },
  variants: {
    rubble: { about: 'A few heavy blocks roll away close to the body.', params: { count: 10, cubeSize: 0.32, buoyancy: 0.5, speed: 2, tumble: 3.6 } },
    scatter: { about: 'A quick hit scatters a wide fan of small cubes.', speed: 1.25, params: { count: 34, cubeSize: 0.17, speed: 5, stagger: 0.06 } },
    levitate: { about: 'A slow unravelling lifts the blocks almost straight up.', speed: 0.73, params: { speed: 1.5, buoyancy: 4.4, tumble: 0.35, stagger: 0.27 } },
  },
  build(fx) {
    const { count, radius, cubeSize, speed, buoyancy, tumble, stagger } = fx.p;
    const turn = Math.PI / 3;
    const phase = fx.rand.angle();
    const calm = fx.reduced ? 0.52 : 1;
    // Draw the outer shell first. The centre holds together a beat longer.
    for (const shell of [true, false]) {
      const n = Math.max(1, Math.round(count * fx.intensity * (shell ? 0.62 : 0.38)));
      fx.sim({
        name: shell ? 'outerBlocks' : 'innerBlocks',
        init(rng) {
          return Array.from({ length: n }, (_, i) => {
            const a = phase + i * 2.4 + rng.range(-0.16, 0.16) + (shell ? 0 : 1.2);
            const d = shell ? rng.range(0.68, 1) : rng.range(0.06, 0.6);
            const delay = stagger * (1 - d);
            const v = speed * calm * (0.44 + 0.56 * d) * rng.range(0.76, 1.12);
            return {
              x: radius * d * Math.cos(a), y: radius * d * 1.23 * Math.sin(a),
              vx: v * Math.cos(a), vy: v * 0.74 * Math.sin(a),
              delay, life: (fx.duration - delay) * rng.range(0.76, 1),
              size: cubeSize * rng.range(shell ? 0.61 : 0.79, 1),
              tilt: rng.range(-0.12, 0.12), spin: rng.sign() * rng.range(0.42, 1) * tumble * calm,
            };
          });
        },
        step(blocks, dt, t, _rng, io) {
          const drag = Math.exp(-2.45 * dt);
          for (const b of blocks) {
            if (t >= b.delay) {
              b.vx = b.vx * drag + io.wind * dt;
              b.vy = b.vy * drag + buoyancy * calm * io.gravity * dt;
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
        draw(blocks, pen, t, io) {
          const visible = Math.round(blocks.length * io.density);
          for (let i = 0; i < visible; i++) {
            const b = blocks[i]!;
            const u = Math.max(0, (t - b.delay) / b.life);
            if (u < 1) {
              const r = b.size * (1 - u ** 3) * Math.min(1, (1 - u) * 5);
              const roll = b.tilt + b.spin * u * (2 - u);
              // Three lozenges meet at one corner. Rotate their centres and long axes together.
              for (const face of [-1, 1, 0]) {
                const rot = roll + face * turn;
                const arm = face === 0 ? r * 0.5 : -r * 0.5;
                pen.mark({
                  x: b.x - arm * Math.sin(rot), y: b.y + arm * Math.cos(rot),
                  sprite: 'diamond', size: r * (0.64 + 0.58 * fx.look.edge), aspect: Math.sqrt(3), rot,
                  color: face === 0 ? 'accent' : face < 0 ? 'primary' : 'secondary', glow: 0,
                });
              }
            }
          }
        },
      });
    }
    fx.sprites({
      name: 'chips', sprite: 'square', count: count * fx.intensity, emit: stagger,
      from: { shape: 'disc', r: radius }, life: [0.34, 0.67], speed: [speed * 0.55, speed * 1.22],
      gravity: -buoyancy, drag: 2.3, size: [cubeSize * 0.09, cubeSize * 0.23],
      sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.26,
    });
    fx.signal('gone', 0.045);
    fx.sound('pop', { at: 0.045, pitch: 0.78, volume: 0.48 });
  },
});
