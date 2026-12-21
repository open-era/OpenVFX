import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { lowWick, sootLantern } from '../../shapes/ash-on-lanterns.ts';

export default defineEffect({
  id: 'ambient.ash-on-lanterns', title: 'Ash settling on dim lanterns', category: 'ambient',
  use: 'Place between two wayside lanterns as a shower of ash coats their hoods and the wicks burn low.',
  find: {
    en: ['ash settling on dim lanterns', 'falling ash on lamps', 'soot collecting on lantern roofs', 'cinders drifting over fading lights'],
    zh: ['灰烬落在昏暗的提灯上', '灯罩积灰', '飘落的火山灰', '微弱的灯火'],
  },
  events: ['checkpoint'], kind: 'grains', objects: ['lanterns'], elemental: true,
  timing: 'once', duration: 4.6, extent: 2.45, extentMax: 3.05,
  params: {
    count: { default: 134, min: 46, max: 230, about: 'Number of flakes in the passing cloud.' },
    grain: { default: 0.054, min: 0.034, max: 0.081, about: 'Half width of the larger flakes.' },
    speed: { default: 1.48, min: 0.88, max: 2.3, about: 'Settling speed of the ash in units per second.' },
    curl: { default: 0.44, min: 0.1, max: 0.92, about: 'Sideways flutter of the ash in still air.' },
    radius: { default: 1.46, min: 1.06, max: 1.72, about: 'Size of the nearer lantern including its carrying ring.' },
    spacing: { default: 1.03, min: 0.84, max: 1.35, about: 'Distance from the centre to either lamp.' },
    pane: { default: 0.4, min: 0.32, max: 0.48, about: 'Width of the glass relative to the hood.' },
    wick: { default: 0.68, min: 0.34, max: 0.94, about: 'Initial flame height and illumination of the glass.' },
  },
  variants: {
    fallout: { about: 'Thick, fast flakes blanket a pair of nearly spent lamps.', params: { count: 226, grain: 0.074, speed: 2.08, wick: 0.38 }, colors: ['#dc803e', '#615064', '#a39ca1', '#ffe2aa'] },
    vigil: { about: 'A few fine specks drift slowly over tall steady candle flames.', params: { count: 55, speed: 0.94, curl: 0.15, pane: 0.34, wick: 0.9 }, colors: ['#ebb554', '#543546', '#c7a98d', '#fff1c0'] },
    coldFront: { about: 'Blue lamps stand wide apart under tumbling silver ash.', params: { spacing: 1.31, radius: 1.22, curl: 0.9, grain: 0.064 }, colors: ['#8fc9f8', '#394376', '#a3b5c9', '#eeffff'] },
  },
  build(fx) {
    const { count, grain, speed, curl, radius, spacing, pane, wick } = fx.p as Record<
      'count' | 'grain' | 'speed' | 'curl' | 'radius' | 'spacing' | 'pane' | 'wick', number>;
    const calm = fx.reduced;
    const dur = fx.duration;
    const flat = fx.look.solid > 0;
    const flakeScale = fx.look.theme.pixel > 0 ? 0.84 : flat ? 1.17 : 1.84;
    const phase = fx.rand.angle();
    const envelope = keys([0, 0], [0.075, 1], [0.82, 1], [0.91, 0.74], [0.98, 0]);
    const lamps = [
      { x: spacing, y: -0.04, r: radius * 0.76, phase },
      { x: -spacing, y: -0.64, r: radius, phase: phase + 2.4 },
    ];
    for (const lamp of lamps) {
      const { x, y, r } = lamp;
      const size = (u: number) => r * envelope(u);
      const heat = (u: number) => wick * (1 - 0.57 * ease.smooth(clamp01((u - 0.19) / 0.63)))
        * (1 + (calm ? 0 : 0.08) * Math.sin(lamp.phase + 23 * u));
      const flameY = (u: number) => y + size(u) * (-0.47 + 0.26 * heat(u));
      fx.shape(glow, {
        name: 'haze', dur, pos: u => [x, flameY(u)], size: u => size(u) * (0.68 + heat(u) * 0.35),
        color: 'primary', color2: 'accent', glow: 0.48, alpha: flat ? 0.46 : u => 0.57 * heat(u), p: { power: 2.8 },
      });
      fx.shape(sootLantern, {
        name: 'lanterns', dur, pos: [x, y], size, color: 'primary', color2: 'secondary', color3: 'accent',
        glow: 0, p: { heat, pane },
      });
      fx.shape(lowWick, {
        name: 'flames', dur, pos: u => [x, flameY(u)],
        size: [u => size(u) * (0.07 + heat(u) * 0.124), u => size(u) * 0.32 * heat(u)],
        color: 'accent', color2: 'core', glow: 0.55,
        p: { lean: u => (calm ? 0.05 : 0.33) * Math.sin(37 * u + lamp.phase) },
      });
    }

    // Let the same flake tumble, touch a pitched roof, then lie flat on it until the lamps withdraw.
    const n = Math.round(count * fx.intensity);
    const edgeY = 2.35;
    fx.sim({
      name: 'ash',
      init: rng => Array.from({ length: n }, (_, i) => {
        const lamp = lamps[i % 2]!;
        const x = i % 3 === 0 ? rng.range(-2.14, 2.14) : lamp.x + lamp.r * rng.range(-0.61, 0.61);
        return { x, y: rng.range(1.19, 2.21), vx: 0, vy: 0, delay: rng.range(0, 2.55),
          phase: rng.angle(), drag: rng.range(2.2, 4.6), size: grain * rng.range(0.48, 1.1),
          roof: -1, through: false, shade: rng.next(), angle: rng.angle() };
      }),
      step(flakes, dt, t, _rng, io) {
        // Switching the lanterns off replays the shower to this age without a roof to catch it.
        const hidden = io.partOff('lanterns');
        const roofs = t >= 0.075 * dur && t <= 0.82 * dur ? lamps.length : 0;
        for (let i = 0; i < Math.round(io.density * flakes.length); i++) {
          const f = flakes[i]!;
          if (f.roof < 0 && t >= f.delay) {
            const flutter = Math.sin(f.phase + t * 4) * curl * (calm ? 0.13 : 1);
            f.vx += ((flutter - f.vx) * f.drag + io.wind) * dt;
            f.vy -= (speed * io.gravity * (calm ? 0.65 : 1) + f.vy) * f.drag * dt;
            const oldY = f.y;
            f.x += dt * f.vx;
            f.y += dt * f.vy;
            f.angle += dt * flutter * 7;
            if (io.floor && f.y < io.floor.y) {
              f.y = io.floor.y;
              f.vy = Math.abs(f.vy) * io.floor.bounce;
              f.vx *= 1 - io.floor.friction;
            }
            // Keep the same shower density: flakes that would have collected on a lamp
            // instead return at the top after fading through the lower edge.
            if (f.through && f.y < -edgeY) f.y += 2 * edgeY;
            for (let j = 0; j < roofs && !f.through && f.roof < 0; j++) {
              const lamp = lamps[j]!;
              const dx = Math.abs(f.x - lamp.x);
              const top = lamp.y + Math.max(0.66 * lamp.r - 0.48 * dx, dx < 0.16 * lamp.r ? 0.712 * lamp.r : 0);
              if (dx < 0.59 * lamp.r && oldY >= top && f.y <= top) {
                if (hidden) f.through = true;
                else {
                  f.y = top + f.size * 0.28;
                  f.roof = j;
                  f.angle = Math.PI / 2 - (dx < 0.16 * lamp.r ? 0 : Math.sign(f.x - lamp.x) * 0.45);
                }
              }
            }
          }
        }
      },
      draw(flakes, pen, t, io) {
        const scale = envelope(t / dur);
        for (let i = 0; i < Math.round(io.density * flakes.length); i++) {
          const f = flakes[i]!;
          const lamp = lamps[f.roof];
          const x = lamp ? lamp.x + scale * (f.x - lamp.x) : f.x;
          const y = lamp ? lamp.y + scale * (f.y - lamp.y) : f.y;
          const edge = clamp01((edgeY - Math.max(Math.abs(x), Math.abs(y))) * 3.5);
          const size = flakeScale * f.size * scale * edge * clamp01((t - f.delay) * 6);
          if (size > 0) pen.mark({ x, y, size: size * (lamp ? 1.46 : 1), sprite: 'square', rot: f.angle,
            aspect: lamp ? 0.52 : 0.54 + 0.23 * Math.sin(f.angle), glow: 0,
            color: f.shade < 0.38 ? (fx.look.backdrop === 'light' ? 'accent' : 'secondary') : 'core' });
        }
      },
    });
    fx.sound('wind', { volume: 0.17, pitch: 0.73 });
  },
});
