import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Pen, Role, SimIo, Sprite } from '../../core/types.ts';

export default defineEffect({
  id: 'light.falling-lantern-shadow',
  title: 'Falling lantern with swinging shadow',
  category: 'light',
  use: 'Place at the landing spot when a lantern comes loose and its shadow swings across the floor.',
  find: {
    en: ['falling lantern casts swinging shadow', 'dropped lamp', 'lantern falls and bounces', 'swinging cast shadow', 'lantern hits the ground'],
    zh: ['坠落的提灯投下摆动的影子', '灯笼掉落', '摇曳的灯影', '提灯落地反弹'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2,
  extent: 2.65, extentMax: 3.45, center: [0, 1.42],
  kind: 'shadow', objects: ['lantern'], elemental: true,
  params: {
    height: { default: 2.35, min: 1.3, max: 2.95, about: 'Distance from the foot of the lamp to the floor at release.' },
    fallTime: { default: 1.14, min: 0.84, max: 1.26, about: 'Seconds to first contact at normal gravity.' },
    size: { default: 0.78, min: 0.56, max: 0.94, about: 'Scale of the lantern, its bail and its reflected silhouette.' },
    sway: { default: 0.63, min: 0.24, max: 0.86, about: 'Maximum tilt in radians as the lamp swings free.' },
    swings: { default: 1.35, min: 0.8, max: 1.85, about: 'Pendulum cycles before the lamp strikes the floor.' },
    radius: { default: 2.12, min: 1.55, max: 2.65, about: 'Radius of the illuminated footprint.' },
    reach: { default: 1, min: 0.65, max: 1.22, about: 'Length of the swinging silhouette relative to the pool.' },
    bounce: { default: 0.27, min: 0.1, max: 0.37, about: 'Share of downward speed retained on the first rebound.' },
    sparks: { default: 10, min: 4, max: 18, about: 'Number of bright flecks kicked out by first contact.' },
  },
  variants: {
    watchman: { about: 'A heavy brass lamp drops quickly and barely bounces.', colors: ['#ffb547', '#864124', '#ffdf79'], params: { size: 0.92, fallTime: 0.87, bounce: 0.12, sway: 0.32, sparks: 16 } },
    ghostLight: { about: 'A small spectral light throws a long shadow in a wide blue pool.', colors: ['#57f9ed', '#3658aa', '#b0ffda'], params: { size: 0.58, radius: 2.6, reach: 1.21, height: 2.83, fallTime: 1.26 }, speed: 0.82 },
    looseHandle: { about: 'A low release sends the lamp rocking wildly from side to side.', params: { height: 1.48, sway: 0.85, swings: 1.75, radius: 1.68, bounce: 0.36 } },
  },
  build(fx) {
    const { height, fallTime, size, sway, swings, radius, reach, bounce, sparks } = fx.p as Record<
      'height' | 'fallTime' | 'size' | 'sway' | 'swings' | 'radius' | 'reach' | 'bounce' | 'sparks', number>;
    const calm = !!fx.reduced;
    const soft = fx.look.edge > 0.2;
    const k = Math.sqrt(fx.intensity);
    const h = height * (calm ? 0.38 : 1);
    const g = 2 * h / (fallTime * fallTime);
    const phase = fx.rand.range(-0.65, 0.65);
    const hand = fx.rand.sign();
    const lightPhase = fx.rand.angle();
    const flecks = Array.from({ length: Math.ceil(sparks * fx.intensity) }, (_, i) => ({
      side: i % 2 ? 1 : -1, speed: fx.rand.range(1.5, 4.2), up: fx.rand.range(1.3, 3.1),
      life: fx.rand.range(0.24, 0.46), width: fx.rand.range(0.035, 0.077),
    }));
    const shadow: Role = fx.recoloured('shadow', true) ? 'primary' : 'dark';
    const vanishing = (t: number) => 1 - ease.smooth(clamp01((t - 1.54) / 0.38));

    // The floor and the suspended cage are separate styleable parts. Replay the same
    // integration for each, so a seek or disabling one part never changes another.
    const init = () => ({ x: 0, y: h, vx: 0, vy: 0, contact: -1, landX: 0, landY: 0 });
    type Flight = ReturnType<typeof init>;
    const step = (s: Flight, dt: number, t: number, _rng: unknown, io: SimIo) => {
      const floor = io.floor?.y ?? 0;
      s.vx += (io.wind - 3.7 * s.vx) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt - 0.5 * g * io.gravity * dt * dt;
      s.vy -= g * io.gravity * dt;
      if (s.y <= floor && s.vy < 0) {
        if (s.contact < 0) { s.contact = t; s.landX = s.x; s.landY = floor; }
        s.y = floor;
        s.vy = -s.vy * (io.floor?.bounce ?? bounce) * (calm ? 0.15 : 1);
        s.vx *= 1 - (io.floor?.friction ?? 0.6);
      }
    };
    const pose = (s: Flight, t: number, floor: number) => {
      const age = s.contact < 0 ? 0 : Math.max(0, t - s.contact);
      const wave = hand * Math.sin(phase + TAU * (swings * t / fallTime * (calm ? 0.5 : 1) + age * 0.64));
      const lean = sway * wave * Math.exp(-5.4 * age) * (calm ? 0.22 : 1);
      const air = clamp01((s.y - floor) / h);
      const r = size * k * vanishing(t);
      const x = s.x + r * lean * 0.84 * air;
      const y = s.y + r * (0.61 * Math.cos(lean) + 0.38 * Math.abs(Math.sin(lean)));
      const light = 1 + (calm ? 0 : 0.045) * Math.sin(lightPhase + 12 * t) + (s.contact < 0 ? 0 : 0.16 * Math.exp(-11 * age));
      return { x, y, lean, air, r, light };
    };

    fx.sim({ name: 'pool', space: 'ground', init, step, draw(s, pen, t, io) {
      const floor = io.floor?.y ?? 0;
      const { x, air, light, lean } = pose(s, t, floor);
      const rad = radius * k * vanishing(t) * (0.83 + 0.17 * air) * light;
      if (rad <= 0) return;
      const pool = (width: number, color: Role, alpha: number, haze = false, shift = 0) => pen.mark({
        x: x + shift * rad, y: floor, sprite: haze ? 'glow' : 'disc', size: rad * width * 0.38, aspect: 1 / 0.38,
        color, alpha: soft ? alpha : 1, glow: haze ? 0.35 : 0 });
      const bias = Math.sin(lean) * (soft ? 0.13 : 0.29);
      pool(soft ? 1.18 : 0.86, 'secondary', 0.94, soft);
      pool(soft ? 0.9 : 0.63, 'primary', 0.8, false, bias);
      pool(soft ? 0.82 : 0.43, 'accent', 0.7, soft, bias * 1.6);
    } });

    fx.sim({ name: 'shadow', space: 'ground', init, step, draw(s, pen, t, io) {
      const floor = io.floor?.y ?? 0;
      const { x, air, lean, r } = pose(s, t, floor);
      if (r <= 0) return;
      const theta = -Math.PI / 2 - 1.78 * lean;
      const len = radius * reach * k * vanishing(t) * (0.41 + 0.26 * air);
      const thick = r * (0.25 + 0.12 * air);
      const dx = Math.cos(theta), dy = Math.sin(theta) * 0.38;
      const angle = Math.atan2(dy, dx), scale = Math.hypot(dx, dy);
      const cast = (sprite: Sprite, d: number, width: number, half: number) => pen.mark({ sprite,
        x: x + dx * len * d, y: floor + dy * len * d, size: width, aspect: half * scale / width,
        rot: angle, color: shadow, glow: 0, alpha: soft ? 0.92 : 1 });
      cast('disc', 0.18, thick * 0.88, len * 0.46);
      cast('square', 0.51, thick, len * 0.265);
      cast('square', 0.76, thick * 1.27, len * 0.07);
      cast('ring', 0.92, thick * 0.64, len * 0.16);
    } });

    fx.sim({ name: 'lantern', init, step, draw(s, pen, t, io) {
      const { x, y, lean, r, light } = pose(s, t, io.floor?.y ?? 0);
      if (r <= 0) return;
      const c = Math.cos(lean), sn = Math.sin(lean);
      const piece = (sprite: Sprite, a: number, b: number, w: number, h: number, color: Role, turn = 0, glow = 0) => {
        pen.mark({ sprite, x: x + r * (a * c - b * sn), y: y + r * (b * c + a * sn),
          size: r * h, aspect: w / h, color, rot: lean + turn, glow });
      };
      if (calm) {
        piece('ring', 0, 0.72, 0.26, 0.27, 'accent');
        piece('square', 0, 0, 0.4, 0.6, 'secondary');
        piece('square', 0, -0.04, 0.3, 0.39, 'primary');
        piece('drop', 0, -0.06, 0.27, 0.16, 'core', Math.PI / 2, 0.25);
        piece('square', 0, 0.4, 0.46, 0.075, 'accent');
        return;
      }
      if (soft) piece('glow', 0, 0, 0.79 * light, 0.86 * light, 'secondary', 0, 0.3);
      piece('ring', 0, 0.73, 0.265, 0.267, 'accent');
      piece('square', 0, 0, 0.37, 0.5, 'secondary');
      piece('square', 0, -0.04, 0.305, 0.36, 'primary');
      piece('square', 0, -0.04, 0.204, 0.36, 'accent');
      piece('drop', 0.035 * Math.sin(lightPhase + 9 * t), -0.09, 0.27 * light, 0.145, 'core', Math.PI / 2 - lean * 0.6, 0.18);
      for (const side of [-1, 1]) {
        piece('square', 0.312 * side, -0.035, 0.415, 0.055, soft ? 'primary' : 'secondary', Math.PI / 2 + side * 0.1);
      }
      piece('square', 0, -0.51, 0.436, 0.105, 'secondary');
      piece('square', 0, -0.475, 0.35, 0.026, 'accent');
      piece('square', 0, 0.363, 0.468, 0.073, 'secondary');
      piece('square', 0, 0.485, 0.324, 0.066, 'primary');
      piece('square', 0, 0.59, 0.19, 0.069, 'secondary');
    } });

    fx.sim({ name: 'sparks', init, step, draw(s, pen: Pen, t, io) {
      if (s.contact < 0 || t < s.contact) return;
      const a = t - s.contact;
      for (let i = 0; i < Math.round(flecks.length * io.density); i++) {
        const f = flecks[i]!;
        const y = s.landY + a * (f.up - 5 * io.gravity * a);
        if (a < f.life && y >= s.landY) {
          const vx = f.side * f.speed * (calm ? 0.42 : 1);
          pen.mark({ sprite: 'spark', x: s.landX + vx * a + io.wind * a * a * 0.5, y,
            size: k * f.width * (1 - (a / f.life) ** 2) * vanishing(t), aspect: 2.4,
            color: i % 2 ? 'accent' : 'core', rot: Math.atan2(f.up - 10 * io.gravity * a, vx), glow: 0.6 });
        }
      }
    } });
    fx.sound('hit', { at: fallTime, volume: 0.52, pitch: 1.36 });
  },
});
