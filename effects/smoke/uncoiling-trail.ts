import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';

const duration = 2.1;

function smooth(t: number) {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'smoke.uncoiling-trail',
  title: 'Uncoiling smoke trail',
  category: 'smoke', kind: 'vapour', objects: [],
  use: 'Place at the start of a jet wake that winds into a corkscrew and then pulls straight along the shot.',
  find: {
    en: ['smoke trail coils then straightens', 'uncoiling smoke trail', 'spiral exhaust unwinds', 'corkscrew contrail pulled taut', 'smoke helix turns into a line'],
    zh: ['烟迹盘旋后拉直', '螺旋尾烟展开', '烟雾卷曲后变直', '拉直的螺旋烟带'],
  },
  events: ['projectile.fire'], timing: 'once', duration,
  center: [2.5, 0], extent: 3.05, extentMax: 4.15,
  params: {
    length: { default: 5, min: 3.8, max: 6.1, about: 'Length of the straightened trail in units.' },
    radius: { default: 0.85, min: 0.55, max: 1.09, about: 'Radius of each turn before the wake pulls taut.' },
    turns: { default: 2.65, min: 1.7, max: 3.3, about: 'Number of turns written into the smoke.' },
    width: { default: 0.24, min: 0.17, max: 0.32, about: 'Radius of the rolling smoke along the strand.' },
    count: { default: 64, min: 48, max: 84, about: 'Number of billows tracing the coil.' },
    release: { default: 0.36, min: 0.25, max: 0.48, about: 'Fraction of the play before the first turn starts opening.' },
    rake: { default: 0.86, min: 0.48, max: 1.04, about: 'Tilt of the coiled cross sections toward the trail axis.' },
  },
  variants: {
    snap: { about: 'A fine jet of steam snaps straight almost as soon as it forms.', speed: 1.35,
      params: { release: 0.25, width: 0.18, turns: 2, length: 5.9, radius: 0.63 } },
    smokeSpring: { about: 'A short, densely wound spring hangs for a beat before it opens.',
      params: { turns: 3.25, length: 4.1, radius: 1.04, count: 83, release: 0.47, rake: 0.54 } },
    oilSmoke: { about: 'Broad oily loops stretch slowly into a heavy exhaust streak.', speed: 0.79,
      colors: ['#818498', '#37354b', '#d6c8bc'], params: { turns: 1.75, width: 0.32, radius: 1.07, rake: 0.88 } },
  },
  build(fx) {
    const { length, radius, turns, width, count, release, rake } = fx.p as Record<
      'length' | 'radius' | 'turns' | 'width' | 'count' | 'release' | 'rake', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(-0.46, 0.46);
    const n = Math.round(count);
    const w = width * Math.sqrt(fx.intensity);
    const traced = calm ? 0.08 : 0.27;
    // Tilt the helix so that its returning arcs cross the outgoing smoke in projection.
    const point = (s: number) => {
      const a = s * turns * TAU + phase;
      const r = radius * (calm ? 0.54 : 1) * smooth(s * 8) * smooth((1 - s) * 8);
      const z = r * Math.cos(a);
      return [s * length - z * Math.sin(rake), r * Math.sin(a), z * Math.cos(rake)] as const;
    };
    const tension = (s: number, u: number) => smooth((u - release - s * 0.12) / 0.23);
    const end = (s: number) => 0.84 + 0.12 * s;

    // A narrow continuous thread joins the billows even at low particle density.
    fx.ribbon({ name: 'thread', segments: 108, material: 'smoke', color: ['secondary', 'primary', 'accent'],
      head: u => clamp01(u / traced), tail: u => smooth((u - 0.81) / 0.15),
      path: (s, u) => {
        const [x, y] = point(s);
        const f = tension(s, u);
        return [x + (length * s - x) * f, y * (1 - f)];
      },
      width: u => w * (flat ? 0.85 : 0.79) * (1 - smooth((u - 0.71) / 0.24)),
      taper: s => (0.8 + 0.18 * Math.sin(s * 37 + phase)) * Math.pow(Math.sin(Math.PI * s), 0.36),
      alpha: flat ? 1 : 0.52, glow: 0,
    });

    // Wisps shed at the bends retain their momentum as the denser wake pulls away.
    for (let i = 0; i < 8; i++) {
      const s = (i + fx.rand.range(0.22, 0.78)) / 8;
      const [x, y, z] = point(s);
      const r = w * (flat ? 0.55 : 1.39);
      fx.field({ name: 'wisps', at: duration * (release + 0.12 * s - 0.05),
        count: count * 0.09 * fx.intensity, sprite: 'puff', material: 'smoke',
        from3d: { shape: 'sphere', at: [x, y, z], r: 0.42 * w }, emit: 0.08,
        life: [0.28, 0.65], speed: calm ? 0.07 : [0.12, 0.56], gravity: -0.62, drag: 1.4,
        color: ['primary', 'accent', 'accent'], size: [0.55 * r, r],
        sizeOver: keys([0, 0], [0.23, 1], [0.65, 0.8], [1, 0]),
        alpha: flat ? 1 : 0.38, alphaOver: flat ? 1 : u => 1 - u * u, glow: 0,
      });
    }

    // Release each cross section on its own clock. The ordinary projection and
    // spatial flight start at the same point along the helix.
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n;
      const [x, y, z] = point(s);
      const birth = traced * s;
      const life = end(s) - birth;
      const focus = duration * (release + s * 0.12 + 0.23 - birth);
      const size = w * fx.rand.range(0.67, 1.25) * (flat ? 0.68 : 1.52);
      const front = z > 0;
      const drift = calm ? 0.02 : fx.rand.range(0.06, 0.19);
      fx.sprites({ name: front ? 'folds' : 'soot', at: birth * duration, life: life * duration,
        count: 3 * fx.intensity, sprite: 'puff', material: 'smoke',
        from: { shape: 'disc', at: [x, y], r: w * 0.36 },
        flight: { from3d: { shape: 'sphere', at: [x, y, z], r: w * 0.39 },
          tilt: -Math.atan2(z, Math.hypot(length * s - x, y)), dragZ: 2 / focus, flowZ: drift },
        dir: Math.atan2(-y, length * s - x), spread: 0.52, speed: drift, drag: 1.2,
        wobble: { amp: drift * 0.36, freq: 1.16 },
        pull: { to: [s * length, 0], over: u => tension(s, birth + u * life) * 0.97 },
        size: [size * 0.79, size * 1.14], rot: [0, TAU], spin: calm ? 0 : [-1.8, 1.8],
        sizeOver: keys([0, 0.14], [0.09, 0.87], [0.34, 1], [0.72, 0.84], [0.86, 0.98], [1, 0]),
        color: front ? ['primary', 'accent', 'accent'] : ['secondary', 'secondary', 'primary'],
        alpha: flat ? 1 : 0.56, alphaOver: flat ? 1 : keys([0, 0.42], [0.12, 1], [0.66, 0.85], [1, 0]), glow: 0,
      });
    }
    fx.sound('whoosh', { pitch: 0.78, volume: 0.34 });
    fx.sound('whoosh', { at: release * duration, pitch: 1.22, volume: 0.21 });
  },
});
