import { clamp01, defineEffect, fall } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';

export default defineEffect({
  id: 'impact.pipette-tip-toss',
  title: 'Pipette tips tumbling in an arc',
  category: 'impact',
  use: 'Play at the lip of a tipped lab tray to send loose pipette tips spinning out to the right.',
  find: {
    en: ['pipette tips tumbling in arc', 'loose pipette tips', 'plastic tips tossed into the air', 'spill of micropipette tips', 'lab tray knocked over'],
    zh: ['移液枪头翻滚着划出弧线', '移液器吸头散落', '实验室枪头飞出', '打翻吸头盒'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.46,
  center: [2, 0.85], extent: 2.65, extentMax: 4,
  kind: 'spray', objects: [],
  params: {
    count: { default: 10, min: 5, max: 16, about: 'Number of loose tips ejected from the tray.' },
    length: { default: 1.03, min: 0.78, max: 1.25, about: 'Length of each tip from socket to nozzle.' },
    reach: { default: 3.65, min: 2.6, max: 4.7, about: 'Horizontal travel of the middle of the spray in one second.' },
    height: { default: 1.65, min: 1, max: 2.3, about: 'Height of the middle arc above the tray.' },
    spread: { default: 0.24, min: 0.1, max: 0.34, about: 'Separation between the near, far and outer paths.' },
    tumble: { default: 1.7, min: 0.5, max: 2.6, about: 'Typical end-over-end turns per second.' },
    stagger: { default: 0.38, min: 0.16, max: 0.43, about: 'Seconds between the first and last releases.' },
    beads: { default: 14, min: 5, max: 25, about: 'Number of tiny beads thrown free of the tips.' },
  },
  variants: {
    micro: { about: 'A quick, dense spill of small blue tips.', colors: ['#48caff', '#3261cc', '#99faff'], speed: 1.22, params: { count: 16, length: 0.78, stagger: 0.28, tumble: 2.3 } },
    slowToss: { about: 'A few long tips cartwheel slowly over a high arc.', speed: 0.75, params: { height: 2.3, count: 7, length: 1.25, tumble: 0.8, beads: 6 } },
    skimming: { about: 'Yellow tips scatter in a low, wide fan across the bench.', colors: ['#ffdb51', '#c77026', '#fff398'], params: { reach: 4.6, height: 1, spread: 0.32, length: 1.07, stagger: 0.23 } },
  },
  build(fx) {
    const { count, length, reach, height, spread, tumble, stagger, beads } = fx.p as Record<
      'count' | 'length' | 'reach' | 'height' | 'spread' | 'tumble' | 'stagger' | 'beads', number>;
    const calm = fx.reduced;
    const up = height * (calm ? 2.25 : 4);
    const across = reach * (calm ? 0.68 : 1);
    const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
    const phase = fx.rand.angle();

    fx.sprites({
      name: 'flicks', sprite: 'spark', count: 7 * fx.intensity, life: [0.13, 0.26],
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.055 }, tilt: -spread },
      from: { shape: 'disc', r: 0.055 }, dir: 0.94, spread: 1.8, speed: [up * 0.45, up], drag: 5,
      gravity: up, size: [0.036, 0.062], aspect: [2.2, 4.2], sizeOver: fall(0.16),
      color: ['core', 'accent', 'primary'], glow: 0.5,
    });
    fx.sprites({
      name: 'beads', sprite: 'disc', count: beads * fx.intensity, emit: stagger, life: [0.35, 0.81],
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.08 }, tilt: spread, flowZ: spread },
      from: { shape: 'disc', r: 0.08 }, dir: Math.atan2(up, across), spread: spread * 2.7,
      speed: [0.55 * Math.hypot(up, across), 0.96 * Math.hypot(up, across)], gravity: up * 1.85,
      size: [0.035, 0.077], sizeOver: fall(0.42), color: ['accent', 'primary', 'secondary'], glow: 0.18,
    });

    // Each hollow tip is one rigid body. All its sections share a flight, a spin axis and floor response.
    fx.sim({
      name: 'tips',
      init(rng) {
        return Array.from({ length: n }, (_, i) => {
          const lane = ((i * 0.618 + 0.5) % 1) * 2 - 1;
          const lift = 1 + spread * rng.range(-0.58, 0.58);
          return {
            start: stagger * i / (n - 1), life: Math.min(0.99, 0.97 * lift),
            x: rng.range(-0.055, 0.055), y: 0, z: rng.range(-0.008, 0.008),
            vx: across * (1 + spread * lane), vy: up * lift, vz: spread * rng.range(-0.1, 0.1),
            angle: phase + i * 2.4, roll: rng.angle(), depth: rng.range(0.35, 0.8),
            turn: rng.sign() * (calm ? 0.8 : 2 * Math.PI) * tumble * rng.range(0.72, 1.18),
            size: length * rng.range(0.88, 1.12) * (calm ? 1.32 : 1),
          };
        });
      },
      step(tips, dt, t, rng, io) {
        tips.forEach(tip => {
          if (t < tip.start || t > tip.start + tip.life) return;
          tip.vx += io.wind * dt;
          tip.vy -= 2 * up * io.gravity * dt;
          tip.x += tip.vx * dt;
          tip.y += tip.vy * dt;
          tip.z += tip.vz * dt;
          tip.angle += tip.turn * dt;
          if (io.floor && tip.y < io.floor.y && tip.vy < 0) {
            tip.y = io.floor.y;
            tip.vy *= -io.floor.bounce;
            tip.vx *= 1 - io.floor.friction;
            tip.vz *= 1 - io.floor.friction;
            tip.turn *= 0.65;
          }
        });
      },
      draw(tips, pen, t, io) {
        const visible = Math.round(io.density * tips.length);
        for (let i = 0; i < visible; i++) {
          const tip = tips[Math.floor(i * tips.length / visible)]!;
          const age = (t - tip.start) / tip.life;
          if (age > 0 && age < 1) {
            const size = tip.size * clamp01(age * 13) * clamp01((1 - age) * 5.5);
            const dz = tip.depth * Math.sin(tip.angle + tip.roll);
            const plane = Math.sqrt(1 - dz * dz);
            const dx = Math.cos(tip.angle), dy = Math.sin(tip.angle);
            // A single billboard depth keeps the socket and stem together as the tip turns.
            const section = (along: number, half: number, radius: number, color: Role, side = 0, round = false) => {
              pen.mark({
                x: tip.x + size * (along * plane * dx - side * dy),
                y: tip.y + size * (along * plane * dy + side * dx), z: tip.z,
                sprite: round ? 'disc' : 'square', color, rot: tip.angle,
                size: size * radius, aspect: half * plane / radius, alpha: 1, glow: 0,
              });
            };
            section(0, 0.5, 0.045, 'primary');
            section(0.08, 0.18, 0.071, 'accent');
            section(-0.09, 0.16, 0.09, 'primary');
            section(-0.31, 0.15, 0.117, 'secondary');
            section(-0.31, 0.115, 0.088, 'accent', 0.022);
            section(-0.46, 0.05, 0.15, 'primary');
            section(-0.476, 0.04, 0.105, 'secondary', 0, true);
            section(-0.15, 0.23, 0.021, 'core', 0.054);
          }
        }
      },
    });
    fx.sound('hit', { pitch: 1.65, volume: 0.38 });
    fx.sound('hit', { at: stagger * 0.47, pitch: 1.9, volume: 0.18 });
  },
});
