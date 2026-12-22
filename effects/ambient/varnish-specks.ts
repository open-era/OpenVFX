import { clamp01, defineEffect, ease } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.varnish-specks',
  title: 'Glinting specks settling on varnish',
  category: 'ambient',
  use: 'Place at the centre of a freshly lacquered surface to catch falling dust and watch the grains sparkle in the finish.',
  find: {
    en: ['glinting specks settling on varnish', 'dust landing on glossy wood', 'glitter sticking to wet lacquer', 'sparkling flecks on a polished surface'],
    zh: ['落在清漆上的闪光微粒', '亮粉落在湿漆上', '抛光木面上的闪烁灰尘'],
  },
  events: ['item.drop'],
  timing: 'once', duration: 3, center: [0, 0.94], extent: 2.25, extentMax: 2.95,
  kind: 'motes', objects: ['varnish'],
  params: {
    radius: { default: 2.03, min: 1.3, max: 2.72, about: 'Half the width of the polished patch.' },
    depth: { default: 0.31, min: 0.2, max: 0.48, about: 'Apparent front to back depth on either side of the centre.' },
    height: { default: 2.65, min: 1.2, max: 3.45, about: 'Height of the highest specks above the finish.' },
    count: { default: 38, min: 14, max: 68, about: 'Number of grains descending onto the varnish.' },
    size: { default: 0.063, min: 0.043, max: 0.086, about: 'Radius of the larger dust grains.' },
    fallTime: { default: 1.42, min: 0.92, max: 1.7, about: 'Seconds for a speck at full height to land in still air.' },
    glint: { default: 0.21, min: 0.11, max: 0.32, about: 'Length of the rays reflected by a grain at contact.' },
    gloss: { default: 0.27, min: 0.12, max: 0.46, about: 'Width of the window reflection sliding across the varnish.' },
  },
  variants: {
    goldLeaf: { about: 'Large flakes light up on a narrow strip of amber lacquer.', colors: ['#da7826', '#732713', '#ffcf66', '#fff9d2'], params: { count: 16, radius: 1.55, size: 0.085, glint: 0.3, depth: 0.38 } },
    silverDust: { about: 'A fine shower of silver dust settles slowly on a broad blue gloss.', colors: ['#7baacc', '#28436d', '#beeaff'], params: { count: 64, radius: 2.6, size: 0.046, fallTime: 1.7, glint: 0.14 }, speed: 0.85 },
    freshPolish: { about: 'Low drifting flakes catch a wide reflection on a freshly polished surface.', params: { height: 1.3, fallTime: 1, gloss: 0.45, depth: 0.47, count: 25 }, speed: 1.25 },
    custardSpecks: {
      about: 'Creamy custard flecks sparkle as they settle on warm, grained wood.',
      colors: ['#b5743a', '#5e3216', '#ffe6a0', '#fffbe6'],
      params: { count: 32, radius: 2.3, depth: 0.46, height: 2.25, size: 0.086, fallTime: 1.6, glint: 0.29, gloss: 0.18 },
      parts: {
        varnish: { colors: { primary: '#a96833', secondary: '#57300f', accent: '#c98f4c', core: '#e3bc7a' } },
        sheen: { colors: { primary: '#d8a566', accent: '#f0cf96', core: '#fff0c4' }, size: 0.85 },
        specks: { colors: { primary: '#ffe7a6', accent: '#ffdf8e', core: '#fffbe8' }, size: 1.05 },
        glints: { colors: { primary: '#fff0b8', accent: '#ffe6a0', core: '#fffdf2' } },
      },
      speed: 0.95,
    },
    wetDimples: {
      about: 'Dust grains drop onto a deep wet varnish, each landing leaving a dark dimple under a bright glint.',
      params: { count: 26, radius: 2.2, depth: 0.44, height: 2.2, size: 0.086, fallTime: 1.3, glint: 0.32, gloss: 0.42 },
      parts: {
        varnish: { colors: { primary: '#7c4a1c', secondary: '#241208', accent: '#c08a3c', core: '#f6e3b8' } },
        sheen: { colors: { primary: '#a9d6ee', accent: '#e4f6ff', core: '#ffffff' }, size: 1.25 },
        specks: {
          colors: { primary: '#c9a878', accent: '#26130a', core: '#eedcb8' },
          size: 1.75,
          sprite: 'disc',
        },
        glints: { colors: { primary: '#fff2c4', accent: '#ffffff', core: '#ffffff' }, size: 0.95, glow: 0.82 },
      },
      speed: 0.9,
    },
  },
  build(fx) {
    const { radius, depth, height, count, size, fallTime, glint, gloss } = fx.p as Record<
      'radius' | 'depth' | 'height' | 'count' | 'size' | 'fallTime' | 'glint' | 'gloss', number>;
    const flat = fx.look.solid > 0;
    const calm = !!fx.reduced;
    const span = height * (calm ? 0.35 : 1);
    const finish = fx.duration * 0.96;
    const envelope = (u: number) => ease.smooth(clamp01(Math.min(u / 0.1, (1 - u) / 0.19)));
    const profile = (x: number) => Math.sqrt(Math.max(0, 1 - x ** 4));
    const sweep = (u: number) => (calm ? 0.22 : 0.79) * (2 * ease.smooth(clamp01((u - 0.24) / 0.61)) - 1);

    // Taper the ends of the lacquer stroke. Narrow streaks show grain below the clear coat.
    fx.ribbon({
      name: 'varnish', dur: finish, path: s => [(2 * s - 1) * radius, 0, 0], segments: 48,
      width: u => 2 * depth * envelope(u), taper: s => profile(2 * s - 1),
      color: ['secondary', 'primary', 'secondary', 'secondary', 'primary', 'secondary'], glow: 0.06,
    });
    for (const row of [-0.84, -0.52, 0.28, 0.76]) {
      const offset = fx.rand.range(-0.12, 0.12);
      const reach = fx.rand.range(0.61, 0.86);
      fx.ribbon({
        name: 'varnish', dur: finish, segments: 26,
        path: (s, u) => {
          const x = offset + reach * (2 * s - 1);
          return [radius * x, depth * envelope(u) * (row * profile(x) + 0.045 * Math.sin(8 * x + row * 9)), 0.015];
        },
        taper: s => Math.sin(Math.PI * s) ** 0.6, width: u => depth * (row < -0.8 ? 0.19 : 0.125) * envelope(u),
        color: row < -0.8 ? ['primary', 'accent', 'core', 'primary'] : ['secondary', 'accent', 'primary'],
      });
    }
    for (const pane of [0, 1]) {
      fx.ribbon({
        name: 'sheen', dur: finish, segments: 12,
        path: (s, u) => {
          const x = sweep(u) * (radius - 0.56 * gloss) + gloss * (pane - 0.38) + (s - 0.5) * depth * 0.9 * envelope(u);
          return [x, (2 * s - 1) * depth * 0.86 * profile(x / radius) * envelope(u), 0.03];
        },
        taper: s => Math.sin(s * Math.PI) ** 0.55, width: u => gloss * (pane ? 0.34 : 1) * envelope(u),
        color: ['primary', 'accent', 'core', 'accent'], glow: 0.28,
      });
    }

    // Both passes start with the same grains; the glints can be restyled independently.
    const grains = Array.from({ length: Math.ceil(count * fx.intensity) }, (_, i) => {
      const x = fx.rand.range(-0.8, 0.8);
      const bed = fx.rand.range(-0.65, 0.65) * depth * profile(x);
      return {
        x: x * radius, y: bed + span * fx.rand.range(0.14, 1), bed,
        vx: fx.rand.range(-0.1, 0.1) * radius * (calm ? 0.2 : 1), vy: 0,
        birth: fx.rand.range(0, 0.4), landed: -1, phase: fx.rand.angle(),
        weight: fx.rand.range(0.56, 1.16), color: (['accent', 'primary', 'core'] as const)[i % 3]!,
      };
    });
    for (const shine of [false, true]) {
      fx.sim({
        name: shine ? 'glints' : 'specks',
        facing: 'upright',
        init: () => grains.map(g => ({ ...g })),
        step(state, dt, t, rng, io) {
          const n = Math.round(state.length * io.density);
          state.forEach((g, i) => {
            if (i >= n || t < g.birth || g.landed >= 0) return;
            g.vx += (io.wind - 1.6 * g.vx + (calm ? 0 : 0.48 * Math.sin(g.phase + 5 * t))) * dt;
            g.vy -= 2 * span * io.gravity * dt / (fallTime * fallTime);
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            if (io.floor && io.floor.y > g.bed && g.y <= io.floor.y && g.vy < 0) {
              g.y = io.floor.y;
              g.vy *= -io.floor.bounce;
              g.vx *= 1 - io.floor.friction;
              if (g.vy < 0.08) g.landed = t;
            } else if (g.y <= g.bed && Math.abs(g.x) < radius && g.vy < 0) {
              g.y = g.bed;
              g.landed = t;
            }
          });
        },
        draw(state, pen, t, io) {
          const n = Math.round(state.length * io.density);
          const u = t / finish;
          state.forEach((g, i) => {
            const fade = ease.smooth(clamp01(Math.min((t - g.birth) / 0.17, (0.91 - u) / 0.14)));
            if (i >= n || fade <= 0 || (flat && fade < 0.18)) return;
            const { x, y, weight } = g;
            const stuck = g.landed >= 0;
            const zBase = (shine ? 0.065 : 0.045) + 0.015 * Math.sin(g.phase);
            const zAir = Math.sin(g.phase * 1.7 + weight * 5.1 + i * 2.399963) * radius * 0.42;
            const alt = stuck ? 0 : clamp01((y - g.bed) / Math.max(0.2, span));
            const z = zBase + zAir * alt;
            const hit = stuck ? Math.max(0, 1 - Math.abs(t - g.landed - 0.08) / 0.17) : 0;
            const reflected = stuck ? clamp01(1 - Math.abs(x - sweep(u) * (radius - 0.56 * gloss)) / (gloss * 1.25)) : 0;
            const flash = Math.max(hit, reflected * 0.82) * (calm ? 0.48 : 1);
            if (shine) {
              if (flash <= 0) return;
              const ray = glint * flash * weight * fade * (i % 3 === 0 ? 2.1 : 1.22);
              const tilt = 0.16 * Math.sin(g.phase);
              pen.mark({ x, y, z, sprite: 'star', size: ray, rot: tilt, color: 'core', glow: 0.85 });
              pen.mark({ x, y, z: z + 0.005, sprite: 'diamond', size: ray * 0.13, aspect: 6.8, rot: tilt + Math.PI / 2, color: 'core', glow: 0.72 });
              pen.mark({ x, y: y - size * 0.6, z: z - 0.005, sprite: 'diamond', size: ray * 0.14, aspect: 5, color: 'accent', glow: 0.62 });
            } else {
              const r = size * weight * fade * (stuck ? 0.78 : (flat ? 1.36 : 1.08) + 0.16 * Math.sin(g.phase + 6 * t));
              if (!flat) pen.mark({ x, y, z: z - 0.008, sprite: 'glow', size: r * 2.65, color: g.color, alpha: 0.5, glow: 0.72 });
              pen.mark({ x, y, z, sprite: 'diamond', size: r, aspect: stuck ? 1.45 : 0.85,
                rot: stuck ? 0 : g.phase + t * (calm ? 0.4 : 2.2), color: stuck ? 'accent' : g.color, glow: 0.34 });
            }
          });
        },
      });
    }
    fx.sound('chime', { at: fallTime * 0.64, volume: 0.12, pitch: 1.35 });
  },
});
