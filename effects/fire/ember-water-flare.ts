import { defineEffect } from '../../core/index.ts';

export default defineEffect({
  id: 'fire.ember-water-flare',
  title: 'Falling embers flare on water',
  category: 'fire',
  use: 'Place at the waterline below a fire for a shower of cinders that flare on contact and leave widening ripples.',
  find: {
    en: ['falling embers flare on water', 'cinders hitting a pond', 'sparks sizzling on water', 'ember rain with fiery splashes', 'hot coals flashing in ripples'],
    zh: ['余烬落水时闪燃', '火星落入水面', '炭火入水溅起火花', '火雨落水泛起涟漪'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 1.95,
  center: [0, 0.95], extent: 2.65, extentMax: 3.65,
  kind: 'spray', objects: [], elemental: true,
  params: {
    count: { default: 8, min: 4, max: 13, about: 'Number of coals falling into the water.' },
    spread: { default: 1.65, min: 0.8, max: 2.2, about: 'Half-width of the shower along the surface.' },
    height: { default: 2.85, min: 1.6, max: 3.7, about: 'Height of the highest cinders over the water.' },
    flight: { default: 0.56, min: 0.38, max: 0.7, about: 'Seconds for a coal to accelerate down to the water.' },
    size: { default: 0.125, min: 0.075, max: 0.17, about: 'Radius of the glowing tip of each cinder.' },
    flare: { default: 0.64, min: 0.36, max: 0.83, about: 'Reach of the star of fire at each contact.' },
    ripple: { default: 0.94, min: 0.55, max: 1.28, about: 'Outer radius of the expanding surface rings.' },
    depth: { default: 0.23, min: 0.13, max: 0.36, about: 'Front to back foreshortening of the ripple ellipses.' },
  },
  variants: {
    bonfire: { about: 'A thick shower of fine orange embers strikes a wide stretch of water.',
      colors: ['#ff7927', '#cc3925', '#ffd866'], params: { count: 13, spread: 2.2, flight: 0.44, size: 0.08, ripple: 0.67 } },
    coals: { about: 'A few heavy coals fall slowly and throw up tall incandescent fans.',
      params: { count: 4, size: 0.14, flare: 0.68, flight: 0.7, spread: 1.2 }, speed: 0.86 },
    moonPool: { about: 'Low blue sparks skim a still pool and send long silvery rings across it.',
      colors: ['#32bbfa', '#4850c7', '#89fff2'], params: { height: 1.65, ripple: 1.28, depth: 0.16, flare: 0.37, count: 6 } },
  },
  build(fx) {
    const { count, spread, height, flight, size, flare, ripple, depth } = fx.p as Record<
      'count' | 'spread' | 'height' | 'flight' | 'size' | 'flare' | 'ripple' | 'depth', number>;
    const calm = fx.reduced;
    const soft = fx.look.edge > 0.2;
    const heat = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(count * heat));
    const start = fx.rand.next();
    // Interleave the two sides of the pond instead of sweeping from left to right.
    const shower = Array.from({ length: n }, (_, i) => {
      const lane = (start + i * 0.618034) % 1;
      const water = fx.rand.range(-1.15, 1.15) * depth;
      const h = height * fx.rand.range(0.68, 1) * (calm ? 0.36 : 1);
      const travel = flight * (i === 0 ? 0.78 : fx.rand.range(0.84, 1));
      const lean = fx.rand.range(-0.34, 0.34) * (calm ? 0.3 : 1);
      return {
        birth: i === 0 ? 0 : Math.max(0, (i / (n - 1) - 0.23) * 0.79),
        x: (2 * lane - 1) * spread - lean, y: water + h, water,
        vx: lean / travel, vy: 0, gravity: 2 * h / (travel * travel),
        weight: fx.rand.range(0.74, 1.17) * heat, phase: fx.rand.angle(), hit: -1,
      };
    });
    // Fine cinders cool in flight, before the heavier coals strike the water.
    // Give their source a full cross-section and let the same fall time set their gravity.
    const loft = height * (calm ? 0.36 : 1);
    fx.field({
      name: 'embers', sprite: 'spark', count: n * 3, emit: 0.61, life: [flight * 0.48, flight * 0.79],
      from3d: { shape: 'box', at: [0, loft * 0.82, 0], w: spread * 1.84, h: loft * 0.3, d: spread * (0.8 + depth * 2) },
      speed: [0.08 * loft, 0.24 * loft], drag: 0.55, dragZ: 0.4, gravity: 2 * loft / (flight * flight),
      size: [size * 0.24, size * 0.52], sizeOver: u => Math.min(1, u * 9) * (1 - u * u),
      color: ['accent', 'primary', 'secondary'], glow: 0.75,
    });
    // Replay the same collisions independently for each part. Recolouring, delaying or
    // suppressing a reflection must never change the path chosen by its falling coal.
    for (const name of ['ripples', 'reflection', 'embers', 'flares', 'spray'] as const) {
      fx.sim({
        name,
        ...(name === 'ripples' || name === 'reflection' ? { space: 'ground' as const } : {}),
        init: () => shower.map(coal => ({ ...coal })),
        step(coals, dt, t, _rng, io) {
          for (const c of coals) if (c.hit < 0 && t >= c.birth) {
            const step = Math.min(dt, t - c.birth);
            c.x += (c.vx + 0.5 * io.wind * step) * step;
            c.vx += io.wind * step;
            c.y += (c.vy - 0.5 * c.gravity * io.gravity * step) * step;
            c.vy -= c.gravity * io.gravity * step;
            if (io.floor && io.floor.y > c.water && c.y < io.floor.y) {
              c.y = io.floor.y;
              c.vy = Math.abs(c.vy) * io.floor.bounce;
              c.vx *= 1 - io.floor.friction;
            } else if (c.y <= c.water) {
              c.y = c.water;
              c.hit = t;
            }
          }
        },
        draw(coals, pen, t, io) {
          const limit = Math.round(n * io.density);
          const end = Math.min(1, Math.max(0, (1.86 - t) / 0.2));
          if (!end || !limit) return;
          for (let i = 0; i < limit; i++) {
            // Thinning the shower should keep its last impact as well as its first.
            const index = Math.round(i * (n - 1) / Math.max(1, limit - 1));
            const c = coals[index]!;
            const age = t - c.birth;
            if (age < 0) return; // Birth times are sorted, including in the thinned shower.
            const { x, y, weight, phase } = c;
            const dt = c.hit < 0 ? fx.duration : t - c.hit;
            const fire = flare * weight * (calm ? 0.68 : 1);
            const tip = size * weight * Math.min(1, (age + 0.01) / 0.085) * end;
            if (c.hit < 0 && name === 'embers') {
              const rot = Math.atan2(c.vy, c.vx);
              const length = Math.min(0.46, Math.hypot(c.vx, c.vy) * 0.045);
              for (let j = 3; j >= 1; j--) {
                const d = length * j / 3;
                pen.mark({ x: x - d * Math.cos(rot), y: y - d * Math.sin(rot), rot,
                  size: tip * (0.95 - 0.19 * j), aspect: 2.7, sprite: 'spark',
                  color: j === 1 ? 'primary' : 'secondary', glow: 0.65 });
              }
              if (soft) pen.mark({ x, y, size: tip * 2.55, sprite: 'glow', color: 'accent', glow: 0.8, alpha: 0.6 });
              pen.mark({ x, y, size: tip, rot, aspect: 1.45, sprite: 'diamond', color: 'accent', glow: 0.65 });
              pen.mark({ x, y, size: tip * 0.56, sprite: 'disc', color: 'core', glow: 0.8 });
            } else if (c.hit >= 0 && name === 'ripples') {
              for (let j = 0; j < 2; j++) if (dt >= j * 0.085 && dt < 0.57 - j * 0.085) {
                const u = (dt - j * 0.085) / (0.57 - j * 0.17);
                const r = ripple * (1 - j * 0.36) * (0.12 + 0.88 * u * (2 - u)) * (calm ? 0.72 : 1);
                const fade = end * Math.min(1, 2.4 * (1 - u));
                // Foreshortened wavelets split into separate highlights as the crest thins.
                const pieces = j ? 10 : 16;
                for (let k = 0; k < pieces; k++) {
                  const a = phase + 2 * Math.PI * k / pieces;
                  const ca = Math.cos(a), sa = Math.sin(a);
                  const w = (0.035 + 0.014 * Math.sin(3 * a + phase)) * fade * (j ? 0.72 : 1);
                  const ratio = depth * 1.6;
                  const arc = r * Math.hypot(sa, ca * ratio) * Math.PI / pieces;
                  pen.mark({ x: x + r * ca, y: y + r * ratio * sa, sprite: 'streak',
                    rot: Math.atan2(ratio * ca, -sa), size: w, aspect: 1 + arc * 36 * fade,
                    color: j ? 'accent' : sa < -0.45 ? 'primary' : 'secondary', glow: 0.48 });
                }
              }
            } else if (name === 'reflection' && dt < 0.38) {
              for (let j = 0; j < 5; j++) {
                const wide = fire * (1 - dt / 0.38) * (1 - j * 0.14) * end;
                const dx = Math.sin(phase + 2.4 * j + dt * 16) * 0.18 * fire;
                pen.mark({ x: x + dx, y: y - (j + 0.6) * depth * fire * 0.77, size: wide * 0.085,
                  aspect: 5.2, sprite: 'streak', color: j < 2 ? 'primary' : 'secondary', glow: 0.6 });
              }
            } else if (name === 'flares' && dt < 0.24) {
              const r = fire * end * (1 - (dt / 0.24) ** 1.6);
              if (soft) pen.mark({ x, y, sprite: 'glow', size: r * 1.8, color: 'secondary', glow: 1, alpha: 0.75 });
              pen.mark({ x, y, sprite: 'star', size: r, color: 'primary', glow: 0.8, rot: 0.1 * Math.sin(phase) });
              pen.mark({ x, y, sprite: 'diamond', size: r * 0.135, aspect: 8.2, color: 'accent', glow: 0.9 });
              pen.mark({ x, y, sprite: 'flare', size: r * 0.56, color: 'core', glow: 1 });
            } else if (name === 'spray' && dt < 0.33) {
              const u = dt / 0.33;
              for (let j = 0; j < 5; j++) {
                const side = (j - 2) * 0.5 + 0.15 * Math.sin(phase + j);
                const high = (1.1 - 0.53 * Math.abs(side)) * (0.9 + 0.2 * Math.cos(phase + j * 4));
                const rise = fire * 5.5 * u * (high - u * io.gravity);
                if (rise >= 0) pen.mark({ x: x + fire * side * 1.45 * u + 0.5 * io.wind * dt * dt, y: y + rise,
                  sprite: 'spark', size: fire * 0.16 * (1 - u * u) * end, aspect: 1 + 2.5 * (1 - u) ** 3,
                  rot: Math.atan2(5.5 * (high - 2 * u * io.gravity), side * 1.45),
                  color: j % 2 ? 'accent' : 'primary', glow: 0.85 });
              }
            }
          }
        },
      });
    }
    fx.sound('whoosh', { volume: 0.14, pitch: 1.35 });
    fx.sound('hit', { at: flight * 0.78, volume: 0.18, pitch: 1.8 });
    fx.sound('rain', { at: flight * 0.78, volume: 0.28, pitch: 1.5 });
  },
});
