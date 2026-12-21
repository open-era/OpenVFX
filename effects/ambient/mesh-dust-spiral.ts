import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.mesh-dust-spiral',
  title: 'Yellow dust spiraling through mesh',
  category: 'ambient', kind: 'vortex', objects: ['mesh'],
  use: 'Centre on a wire screen as a gust draws yellow powder up through the weave in a corkscrew.',
  find: {
    en: ['yellow dust spiraling through mesh', 'powder vortex through a sieve', 'pollen swirling up through wire mesh', 'dust corkscrew through a filter'],
    zh: ['黄尘螺旋穿过筛网', '花粉旋转穿过铁丝网', '滤网扬尘', '粉末旋风'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.2,
  extent: 2.12, extentMax: 2.68, center: [0, 0.22],
  params: {
    count: { default: 290, min: 165, max: 420, about: 'Number of grains drawn into the current.' },
    grain: { default: 0.046, min: 0.033, max: 0.067, about: 'Typical radius of a dust grain.' },
    radius: { default: 0.79, min: 0.48, max: 1.06, about: 'Radius of the coils away from the wire.' },
    turns: { default: 2.6, min: 1.7, max: 3.5, about: 'Turns along the full height of the dust column.' },
    height: { default: 3.65, min: 2.8, max: 4.52, about: 'Distance from the intake to the top of the plume.' },
    travel: { default: 1.04, min: 0.82, max: 1.31, about: 'Seconds a grain spends travelling through the sieve.' },
    scatter: { default: 0.14, min: 0.06, max: 0.24, about: 'Spread of loose powder around each coil.' },
    span: { default: 1.53, min: 1.18, max: 1.94, about: 'Half width of the mesh panel.' },
    wire: { default: 0.028, min: 0.018, max: 0.047, about: 'Thickness of the woven strands.' },
  },
  variants: {
    pollen: { about: 'A slow, broad spiral of golden pollen drifts through a fine screen.', colors: ['#ffdb35', '#996421', '#ffed83'], speed: 0.8, params: { turns: 1.8, radius: 1, scatter: 0.22, wire: 0.02 } },
    mill: { about: 'A narrow white flour vortex races through a coarse mill sieve.', colors: ['#fff2d1', '#876957', '#e5b996'], params: { count: 410, turns: 3.4, radius: 0.52, travel: 0.83, wire: 0.041 } },
    filings: { about: 'Large copper flecks wind in a short, loose column over a small grate.', colors: ['#eb853c', '#633d42', '#ffcb84'], params: { count: 180, grain: 0.066, span: 1.2, height: 2.88, turns: 2, scatter: 0.19 } },
  },
  build(fx) {
    const { count, grain, radius, turns, height, travel, scatter, span, wire } = fx.p as Record<
      'count' | 'grain' | 'radius' | 'turns' | 'height' | 'travel' | 'scatter' | 'span' | 'wire', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const lean = fx.rand.range(-0.12, 0.12);
    const soft = fx.look.edge > 0.2;
    const size = grain * (soft ? 1.94 : 1.06);
    const lifetime = calm ? 1.82 : travel;
    const feed = 2.12 - lifetime;
    const tint = fx.recoloured('dust');
    const grains = Array.from({ length: Math.ceil(count * fx.intensity) }, (_, i) => {
      const loose = i % 5 === 0;
      const spread = scatter * (loose ? 2.3 : 1);
      return {
        birth: fx.rand.next() * feed, offset: fx.rand.range(-spread, spread),
        angle: fx.rand.range(-spread, spread) * 1.8, wobble: fx.rand.angle(),
        size: size * fx.rand.range(0.53, loose ? 0.96 : 1.32),
        color: i % 8 === 0 ? 'core' as const : !tint ? 'gold' as const :
          i % 3 === 0 ? 'accent' as const : 'primary' as const,
      };
    });

    // Draw the incoming coil behind the weave, the emerging coil in front.
    // The same grain crosses the waist once, with continuous position and velocity.
    const coil = (above: boolean) => fx.sim({
      name: 'dust',
      init: () => ({ x: 0, vx: 0, y: 0, vy: 0 }),
      step(state, dt, _t, _rng, io) {
        state.vx += (io.wind - 38 * state.x - 10 * state.vx) * dt;
        state.x += state.vx * dt;
        state.vy += (1.6 * (1 - io.gravity) - 4 * state.vy) * dt;
        state.y += state.vy * dt;
      },
      draw(state, pen, t, io) {
        const n = Math.floor(grains.length * io.density);
        for (let i = 0; i < n; i++) {
          const g = grains[i]!;
          const u = (t - g.birth) / lifetime;
          if (u > 0 && u < 1) {
            const h = u - 0.44;
            const neck = 1 - Math.exp(-23 * h * h);
            const angle = phase + TAU * (turns * h - (calm ? 0 : t * 0.21)) + g.angle;
            const r = radius * (0.13 + 0.87 * neck) + g.offset * (0.26 + neck);
            const z = r * Math.sin(angle);
            const y = h * height + state.y * u + z * 0.16 + scatter * 0.38 * Math.sin(g.wobble + 6 * u);
            if ((y >= 0) === above && (!io.floor || y >= io.floor.y)) {
              const edge = clamp01(Math.min(u * 10, (1 - u) * 6));
              pen.mark({ x: r * Math.cos(angle) + lean * h + state.x * u, y, z,
                sprite: 'mote', size: g.size * edge * (1 + 0.24 * z), color: g.color,
                alpha: soft ? 0.86 * edge : 1, glow: 0.16, rot: g.wobble });
            }
          }
        }
      },
    });
    // Short streaks bridge the finest grains in the projected current. Their
    // tips follow the leading and trailing grains rather than fading in place.
    const streaks = (start: number, end: number) => {
      for (let j = 0; j < 3; j++) {
        const offset = (j - 1) * scatter * 0.71;
        const sweep = (t: number) => clamp01((t / lifetime - start) / (end - start));
        fx.ribbon({ name: 'streaks', segments: 52, dur: 2.04,
          head: u => sweep(u * 2.2 - Math.abs(offset)),
          tail: u => sweep(u * 2.2 - feed + Math.abs(offset)),
          path: (s, u) => {
            const h = start + s * (end - start) - 0.44;
            const neck = 1 - Math.exp(-23 * h * h);
            const a = phase + TAU * (turns * h - (calm ? 0 : u * 2.2 * 0.21)) + offset;
            const r = radius * (0.13 + 0.87 * neck) + offset * neck;
            return [r * Math.cos(a) + lean * h, h * height + 0.16 * r * Math.sin(a) + offset * neck];
          },
          taper: s => Math.sin(Math.PI * s) ** 0.48 * (0.74 + 0.26 * Math.sin(31 * s + j)),
          width: u => grain * (j === 1 ? 1.9 : 0.8) * clamp01(Math.min(u, 0.96 - u) * 7),
          color: j === 1 ? (fx.recoloured('streaks') ? 'primary' : 'gold') : ['secondary', 'accent', 'secondary'], glow: 0.15,
        });
      }
    };
    // Each bend sheds a pocket of suspended fines. Sample the moving helix
    // at release, then let the powder drift freely in all three dimensions.
    const fines = (start: number, end: number) => {
      for (let j = 0; j < 4; j++) {
        const u = start + (end - start) * (j + fx.rand.range(0.35, 0.65)) / 4;
        const h = u - 0.44;
        const at = lifetime * u + feed * 0.09;
        const emit = feed * 0.54;
        const life = Math.min(0.57, 2.1 - at - emit);
        const a = phase + TAU * (turns * h - (calm ? 0 : (at + emit * 0.5) * 0.21));
        const r = radius * (1 - 0.87 * Math.exp(-23 * h * h));
        const x = r * Math.cos(a) + lean * h;
        const z = r * Math.sin(a);
        fx.field({ name: 'powder', sprite: 'mote', at, emit, life: [life * 0.64, life],
          count: count * fx.intensity * fx.rand.range(0.21, 0.34),
          from3d: { shape: 'sphere', at: [x, h * height + z * 0.16, z], r: scatter * (1.1 + r) },
          speed: [0.04, calm ? 0.15 : 0.49], gravity: -0.54, drag: 2.5,
          size: [size * 0.39, size * 0.94], sizeOver: keys([0, 0.3], [0.25, 1], [0.65, 0.84], [1, 0]),
          color: fx.recoloured('powder') ? ['accent', 'primary', 'secondary'] : ['core', 'gold', 'gold'],
          alphaOver: fade(0.1, 0.35), glow: 0.13,
        });
      }
    };
    fines(0, 0.44);
    streaks(0, 0.44);
    coil(false);

    // A foreshortened parallelogram with alternating warp and weft highlights.
    const tension = keys([0, 0.12], [0.09, 1], [0.75, 1], [0.94, 0]);
    const plane = (a: number, b: number): [number, number] => [span * (a + b * 0.19), span * (b * 0.3 - a * 0.08)];
    for (const warp of [true, false]) {
      const cells = warp ? 11 : 5;
      for (let i = 0; i <= cells; i++) {
        const v = 2 * i / cells - 1;
        const rim = i === 0 || i === cells;
        fx.ribbon({ name: 'mesh', space: 'ground', segments: 4, dur: 2.04,
          path: s => warp ? plane(v, s * 2 - 1) : plane(s * 2 - 1, v),
          width: u => wire * (rim ? 1.85 : 1) * tension(u), taper: () => 1,
          color: rim ? ['secondary', 'accent', 'secondary'] : warp ? 'secondary' : 'primary', glow: 0,
        });
      }
    }
    fines(0.44, 1);
    streaks(0.44, 1);
    coil(true);

    // Powder stripped from the main current by neighbouring apertures.
    for (const side of [-1, 1]) {
      const x = side * span * 2 / 11;
      fx.field({ name: 'sift', sprite: 'mote', at: 0.43 * lifetime, emit: feed * 0.84,
        count: count * 0.17 * fx.intensity, life: [0.29, 0.55],
        from3d: { shape: 'sphere', at: [x, -0.08 * x, 0], r: span * 0.057 },
        speed: calm ? [0.1, 0.35] : [0.22, 0.76], gravity: -2.3, drag: 1.4,
        flow: { strength: scatter, scale: 0.29, z: scatter },
        size: [size * 0.38, size * 0.89], sizeOver: u => 1 - u * u,
        alphaOver: fade(0.08, 0.35), color: fx.recoloured('sift') ? ['primary', 'accent'] : ['gold', 'core'], glow: 0.08,
      });
    }
    fx.sound('wind', { volume: 0.32 });
  },
});
