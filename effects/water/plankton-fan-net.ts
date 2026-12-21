import { clamp01, defineEffect, ease, keys, type Vec2, type Vec3, type Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'water.plankton-fan-net', title: 'Glowing plankton fans', category: 'water',
  use: 'Place at the base of an underwater barrier as three fans of plankton light up and weave a net between them.',
  find: {
    en: ['glowing plankton fans linking net', 'bioluminescent plankton mesh', 'sea fans joining into a luminous web', 'underwater light net'],
    zh: ['发光浮游生物扇形连网', '海底荧光网', '浮游生物光网', '海扇交织发光'],
  },
  kind: 'branch', objects: [], elemental: true, events: ['shield.hit'],
  timing: 'once', duration: 2.4, extent: 3.05, extentMax: 4.05, center: [0, 1.18],
  params: {
    radius: { default: 2.65, min: 2, max: 3.55, about: 'Reach of the middle fan from the source.' },
    count: { default: 5, min: 4, max: 7, about: 'Number of branching rays in each fan.' },
    spread: { default: 0.51, min: 0.34, max: 0.61, about: 'Half angle of each open fan in radians.' },
    width: { default: 0.088, min: 0.052, max: 0.115, about: 'Thickness of the glowing strands between colonies.' },
    bead: { default: 0.115, min: 0.078, max: 0.16, about: 'Radius of the brightest colonies at the growing tips.' },
    weave: { default: 0.45, min: 0.31, max: 0.55, about: 'Share of the play spent growing the fan rays.' },
    drift: { default: 0.085, min: 0.025, max: 0.15, about: 'Depth of the scallops pulled between neighboring strands.' },
    flecks: { default: 9, min: 4, max: 16, about: 'Loose plankton released from each ray.' },
  },
  variants: {
    tidePool: { about: 'A small, sparse fan of large green colonies for shallow water.', colors: ['#49f8ba', '#1379a0', '#dcff85'], params: { radius: 2, count: 4, bead: 0.16, spread: 0.38 } },
    deepSea: { about: 'Slow, fine violet lace with deep scallops for the open ocean.', colors: ['#56dcff', '#6140d6', '#ed83ff'], params: { width: 0.056, count: 7, drift: 0.15, weave: 0.55 }, speed: 0.78 },
    surge: { about: 'A fast broad sweep with heavy cords and a cloud of loose plankton.', params: { spread: 0.61, width: 0.11, weave: 0.31, flecks: 16, radius: 3.25 }, speed: 1.22 },
  },
  build(fx) {
    const { radius, count, spread, width, bead, weave, drift, flecks } = fx.p as Record<
      'radius' | 'count' | 'spread' | 'width' | 'bead' | 'weave' | 'drift' | 'flecks', number>;
    const k = Math.sqrt(fx.intensity), r = radius * k, n = Math.round(count);
    const calm = fx.reduced, flat = fx.look.solid > 0;
    const fanTime = 2.28;
    const phase = fx.rand.angle();
    const wave = (u: number) => (calm ? 0.01 : 0.052) * Math.sin(6.2 * u + phase);
    const weight = keys([0, 0], [0.09, 1], [0.49, 1], [0.74, 0.97], [0.88, 0.35], [0.96, 0]);
    type Path = (s: number, u: number) => Vec3;
    const branches: Path[] = [];
    const xy = ([x, y]: Vec3): Vec2 => [x, y];
    // Sample connected strands in world space. Each short spindle overlaps its neighbours;
    // the same xy curve is used by planar renderers.
    function strand(name: string, path: Path, samples: number, size: number, color: Role[], glow: number,
      head: (u: number) => number, tail: (u: number) => number, taper: (s: number, u: number) => number) {
      const tipZ = path(1, 0)[2];
      fx.sprites({ name, sprite: 'disc', count: samples, life: fanTime, size, color, glow, alphaOver: 1, drag: 4,
        // A spatial flight supplies the tip's depth; a flat renderer leaves z at zero.
        flight: { from3d: { shape: 'sphere', at: [0, 0, tipZ], r: 0 } },
        each(p) {
          const u = p.u, a = tail(u), b = head(u);
          const steps = Math.ceil(p.n * (b - a));
          if (p.i >= steps) { p.alpha = 0; return; }
          const ds = (b - a) / steps, s = a + p.i * ds;
          const [x, y, z] = path(s, u), [xx, yy, zz] = path(s + ds, u);
          p.x += (x + xx) / 2; p.y += (y + yy) / 2;
          if (p.z !== 0) p.z = (z + zz) / 2;
          p.size *= taper(s + ds / 2, u);
          if (p.size <= 0) { p.alpha = 0; return; }
          p.rot = Math.atan2(yy - y, xx - x);
          p.aspect = 0.82 + 0.56 * Math.hypot(xx - x, yy - y, zz - z) / Math.max(p.size, 0.001);
        },
      });
    }
    const clouds: (() => void)[] = [];
    const stroke = width * k * (flat ? 1.18 : 1);
    const lead = (u: number, delay: number) => calm ? 1 : 1 - (1 - clamp01((u - delay) / weave)) ** 1.65;
    const release = (u: number, start: number) => calm ? 0 : clamp01((u - start) / 0.12) ** 2;
    const fade = (u: number, start: number) => clamp01((u - start) / 0.065) * weight(u);

    for (let fan = -1; fan <= 1; fan++) {
      const axis = 1.075 * fan + 0.036 * Math.sin(phase + 4 * fan);
      const reach = fan === 0 ? 1 : 0.89 + 0.045 * Math.cos(phase + 2 * fan);
      const delay = calm ? 0 : 0.09 + 0.043 * Math.abs(fan) + 0.015 * fan;
      const bow = fan === 0 ? -0.15 : 0.16 - fan * 0.045;
      // Side fans swing forward and the centre fan sits back: each fan lives in its own
      // vertical plane turned around the source, so the net wraps through depth.
      const tilt = Math.tan(fan * 0.36);
      function stem(s: number, u: number): Vec3 {
        const a = axis * (0.58 + 0.42 * s) + wave(u) * s;
        const x = 0.29 * r * s * Math.sin(a);
        return [x, 0.29 * r * s * Math.cos(a), r * bow * 0.29 * s * s + x * tilt];
      }
      if (!flat && fan === 0) fx.shape(glow, {
        name: 'fans', dur: fanTime, pos: u => stem(0.79, u), size: u => r * (0.33 + 0.32 * lead(u, delay)),
        color: 'secondary', color2: 'primary', alpha: u => 0.49 * weight(u) * (1 - release(u, 0.7)), glow: 0.87,
      });
      strand('fans', stem, 12, stroke * 0.64, ['secondary', 'primary', 'core'], 0.71,
        u => calm ? 1 : ease.outCubic(clamp01(u / delay)), u => release(u, 0.69),
        (s, u) => weight(u) * (0.52 + 0.48 * Math.sin(2.7 * s)));
      for (let j = 0; j < n; j++) {
        const side = 2 * j / (n - 1) - 1;
        const seed = fx.rand.angle();
        const length = (0.72 - 0.055 * side * side + 0.041 * Math.sin(seed)) * reach;
        const start = delay + (calm ? 0 : 0.024 * Math.abs(side));
        const ray: Path = (s, u) => {
          const [x, y, z] = stem(1, u);
          const a = axis + spread * side * (0.71 + 0.29 * s) + wave(u) * (1 + s)
            + 0.047 * Math.sin(5 * s + fan + phase) + 0.018 * Math.cos(seed);
          const curl = bow + 0.09 * fan * side + 0.075 * side * side + 0.04 * Math.sin(seed) + wave(u) * s;
          const rx = r * length * s * Math.sin(a);
          return [x + rx, y + r * length * s * Math.cos(a),
            z + rx * tilt + r * length * s * curl + r * length * s * s * side * 0.075];
        };
        branches.push(ray);
        const head = (u: number) => lead(u, start);
        strand('fans', ray, 25, stroke * 0.56, ['primary', 'secondary', 'primary', 'accent'], 0.81,
          head, u => head(u) * release(u, 0.76 + 0.02 * Math.sin(seed)),
          (s, u) => fade(u, delay) * (1 - release(u, 0.78)) * (0.83 + 0.43 * Math.cos(3 * Math.PI * s) ** 8));
        fx.sprites({ name: 'colonies', sprite: 'disc', count: 1, life: fanTime, size: 0.84 * k * bead,
          color: j % 2 ? ['primary', 'core', 'accent', 'core'] : ['accent', 'core', 'primary', 'core', 'accent'],
          glow: 0.93, alphaOver: 1, drag: 4,
          flight: { from3d: { shape: 'sphere', at: [0, 0, ray(0, 0)[2]], r: 0 } },
          each(p) {
            const s = head(p.u), [x, y, z] = ray(s, p.u), [xx, yy] = ray(s + 0.01, p.u);
            p.x += x; p.y += y;
            if (p.z !== 0) p.z = z;
            p.rot = Math.atan2(yy - y, xx - x); p.aspect = 1.35;
            p.size *= fade(p.u, start) * (1 + 0.23 * Math.sin(seed));
          },
        });
        const born = start + weave * (0.4 + 0.36 * Math.abs(Math.sin(seed)));
        const origin = ray(head(born), born);
        const life = Math.min(0.92, (0.965 - born) * 2.4 - 0.26);
        clouds.push(() => fx.sprites({ name: 'plankton', at: born * fanTime, emit: 0.26, count: flecks * fx.intensity,
          from: { shape: 'disc', at: xy(origin), r: r * 0.087 }, sprite: 'mote',
          flight: { from3d: { shape: 'sphere', at: origin, r: r * 0.087 }, dragZ: 1.2 },
          depthOffset: p => (p.r[3] - 0.5) * r * 0.26 * p.u,
          speed: calm ? 0.04 : [0.14, 0.52], gravity: calm ? -0.02 : -0.38, drag: 1.7,
          life: [life * 0.56, life], size: [0.33 * bead * k, (flat ? 0.7 : 1.09) * bead * k],
          sizeOver: keys([0, 0], [0.18, 1], [0.45, 0.66], [0.59, 0.81], [1, 0]),
          color: j % 2 ? ['core', 'accent', 'primary'] : ['core', 'primary', 'secondary'], glow: 1 }));
      }
    }

    // Each scallop ends on a ray, including the longer spans between fans.
    for (let row = 1; row <= 3; row++) {
      const level = row / 3;
      const at = calm ? 0.05 : 0.15 + weave * (1 - (1 - level) ** (1 / 1.65));
      // Give each long span three times as many samples as a spoke-to-spoke scallop.
      const spans = branches.length + 3;
      const link: Path = (s, u) => {
        const t = s * spans, fan = Math.min(2, Math.floor(t / (n + 2)));
        const local = t - fan * (n + 2);
        const p = fan * n + Math.min(n - 1, local) + Math.max(0, local - n + 1) / 3;
        const i = Math.min(branches.length - 2, Math.floor(p));
        const f = p - i, sag = drift * Math.sin(Math.PI * f) * ((i + 1) % n === 0 ? 1.35 : 0.62);
        const depth = level * (1 - sag);
        const [x, y, z] = branches[i]!(depth, u), [xx, yy, zz] = branches[i + 1]!(depth, u);
        return [x + (xx - x) * f, y + (yy - y) * f, z + (zz - z) * f + r * sag * level];
      };
      for (const gap of [n + 0.5, 2 * n + 2.5]) {
        const s = gap / spans;
        const born = at + 0.16 * (1 - Math.cbrt(1 - s));
        const life = Math.min(0.78, (0.97 - born) * 2.4 - 0.12);
        const origin = link(s, born);
        clouds.push(() => fx.sprites({ name: 'plankton', sprite: 'mote', at: fanTime * born, emit: 0.12,
          from: { shape: 'disc', at: xy(origin), r: r * 0.058 }, count: 1.4 * flecks * fx.intensity,
          flight: { from3d: { shape: 'sphere', at: origin, r: r * 0.058 }, dragZ: 1.1 },
          depthOffset: p => (p.r[3] - 0.5) * r * 0.20 * p.u,
          life: [life * 0.6, life], speed: calm ? 0.06 : [0.15, 0.57], gravity: -0.24, drag: 1.6,
          size: [0.26 * bead * k, (flat ? 0.53 : 0.93) * bead * k], sizeOver: keys([0, 0], [0.18, 1], [0.57, 0.72], [1, 0]),
          color: ['core', 'accent', 'secondary'], glow: 0.98 }));
      }
      strand('links', link, spans * (4 + row), stroke * (row === 3 ? 0.54 : 0.45),
        ['accent', 'primary', 'accent', 'primary', 'accent'], 0.88,
        u => calm ? 1 : ease.outCubic(clamp01((u - at) / 0.16)), u => release(u, 0.7 + row * 0.019),
        (_, u) => fade(u, at));
    }
    for (const draw of clouds) draw();
    fx.sound('pop', { at: 0.13, pitch: 0.7, volume: 0.25 });
    fx.sound('pop', { at: (0.15 + weave) * fanTime, pitch: 1.42, volume: 0.19 });
  },
});
