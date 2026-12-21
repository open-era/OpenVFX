import { defineEffect, keys } from '../../core/index.ts';

const tau = Math.PI * 2;
const smooth = (t: number) => t * t * (3 - 2 * t);

export default defineEffect({
  id: 'ambient.swinging-coil-glints',
  title: 'Highlights on a swinging coiled cord',
  category: 'ambient',
  use: 'Place at the fixed socket of a loose handset cord to catch the light as the free plug swings back and forth.',
  find: {
    en: ['swinging coiled cord highlights', 'swaying telephone cord reflections', 'glints on a dangling spiral cable', 'shiny spring lead swinging', 'pendulum curly wire'],
    zh: ['摆动的螺旋线高光', '晃动的电话卷线反光', '悬挂的弹簧线来回摆动', '卷曲电缆闪光'],
  },
  events: ['charge.gather'], kind: 'cord', objects: ['jacket', 'fittings'],
  timing: 'loop', duration: 3, release: 0.42, center: [0, -1.6], extent: 1.94, extentMax: 2.85,
  params: {
    turns: { default: 5, min: 3, max: 7, about: 'Full turns of the coiled section.' },
    radius: { default: 0.48, min: 0.32, max: 0.62, about: 'Radius of a turn around the hanging axis.' },
    length: { default: 2.68, min: 2.32, max: 3.1, about: 'Length of the winding between the two straight leads.' },
    gauge: { default: 0.145, min: 0.105, max: 0.18, about: 'Diameter of the insulated wire.' },
    swing: { default: 0.5, min: 0.18, max: 0.76, about: 'Peak angle from vertical in radians.' },
    lag: { default: 0.54, min: 0.12, max: 0.95, about: 'Phase lag in radians at the free end of the cord.' },
    tilt: { default: 0.47, min: 0.32, max: 0.62, about: 'Angle in radians that reveals the inside of each loop.' },
    shine: { default: 1, min: 0.55, max: 1.5, about: 'Width and flare of the moving reflections.' },
  },
  variants: {
    handset: { about: 'A tightly wound blue handset lead for a quiet idle swing.', colors: ['#5596cf', '#253968', '#97f2ff'], params: { turns: 7, gauge: 0.11, radius: 0.34, swing: 0.29, length: 3.05 }, speed: 0.8 },
    copper: { about: 'A heavy copper spiral catches broad warm reflections as it rocks.', colors: ['#d5723c', '#722736', '#ffc568'], params: { turns: 3, radius: 0.61, gauge: 0.18, shine: 1.38, tilt: 0.59 } },
    tossed: { about: 'A short lime cord whips through a wide arc after a sudden tug.', colors: ['#7bd343', '#175761', '#dcff86'], params: { length: 2.39, turns: 4, swing: 0.75, lag: 0.92 }, speed: 1.42 },
  },
  build(fx) {
    const { turns, radius, length, gauge, swing, lag, tilt, shine } = fx.p as Record<
      'turns' | 'radius' | 'length' | 'gauge' | 'swing' | 'lag' | 'tilt' | 'shine', number>;
    const n = Math.round(turns);
    const phase = fx.rand.range(-0.28, 0.28);
    const glintPhase = fx.rand.angle();
    const motion = fx.reduced ? 0.16 : 1;
    const lead = 0.46;
    const span = length + 2 * lead;
    // A stretched, narrow helix needs a steeper viewing angle to keep the
    // returning strand visible instead of collapsing into a single wavy line.
    const viewingAngle = tilt + Math.max(0, Math.atan(0.38 * length / (n * radius)) - 0.41);
    const wire = gauge * Math.min(1, 2.1 * length / n) * Math.sqrt(fx.intensity);
    const close = {
      size: keys([0, 1], [0.25, 0.82], [0.72, 0], [1, 0]),
      alpha: keys([0, 1], [0.36, 1], [0.67, 0], [1, 0]),
    };
    const band = { dur: fx.duration, head: 1, tail: 0, taper: () => 1, glow: 0, close };
    const clock = (u: number) => tau * u + phase;
    // Tilt a circular winding into depth, then swing it about its socket. The
    // free end trails the mount. The winding is a real helix in space: x, y
    // and depth travel together so the cord opens up as the camera turns, and
    // the xy projection stays the same for flat views.
    function project(d: number, x: number, z: number, u: number): [number, number, number] {
      const t = clock(u);
      const pitch = viewingAngle + motion * 0.065 * Math.sin(t * 2 + glintPhase);
      const depth = z * Math.cos(pitch) - d * Math.sin(pitch);
      const down = d * Math.cos(pitch) + z * Math.sin(pitch);
      const a = motion * swing * Math.cos(t - lag * d / span);
      const zoom = 1 / (1 - 0.046 * depth);
      return [
        zoom * (down * Math.sin(a) + x * Math.cos(a)),
        zoom * (x * Math.sin(a) - down * Math.cos(a)),
        zoom * depth,
      ];
    }
    const coil = (j: number, a: number, u: number) => project(lead + length * (j + a / tau) / n,
      radius * Math.cos(a), radius * Math.sin(a), u);
    for (const end of [0, 1]) {
      const path = (s: number, u: number) => project(end ? span - s * lead : s * lead, radius * smooth(Math.max(0, (s - 0.32) / 0.68)), 0, u);
      const fitting = { ...band, name: 'fittings', path, segments: 14 };
      fx.ribbon({ ...fitting, width: wire, color: ['secondary', 'primary', 'accent'] });
      fx.ribbon({ ...fitting, segments: 4, head: 0.38, width: wire * 1.8, color: 'secondary' });
      fx.ribbon({ ...fitting, segments: 2, tail: 0.1, head: 0.24, width: wire * 1.9, color: 'accent' });
    }
    for (const front of [false, true]) {
      for (let j = 0; j < n; j++) {
        const path = (s: number, u: number) => coil(j, Math.PI * (s + (front ? 0 : 1)), u);
        fx.ribbon({ ...band, name: 'jacket', path, segments: 16, width: wire,
          color: front ? ['accent', 'primary', 'primary', 'accent'] : ['accent', 'secondary', 'secondary', 'secondary', 'accent'] });
      }
    }
    for (let j = 0; j < n; j++) {
      const center = (u: number) => Math.PI / 2 + motion * 0.94 * Math.cos(clock(u) - lag * (j + 0.5) / n);
      const catchLight = (u: number) => (0.5 + 0.5 * Math.cos(2 * clock(u) + glintPhase - tau * (j + 0.5) / n)) ** 5;
      fx.ribbon({ ...band, name: 'reflections', segments: 10, glow: 0.32,
        path: (s, u) => coil(j, center(u) + (s - 0.5) * (0.7 + 0.24 * catchLight(u)) * shine, u),
        width: wire * (0.29 + 0.23 * shine), taper: s => Math.sin(Math.PI * s) ** 0.5,
        color: ['accent', 'core', 'core', 'accent'] });
      for (const slope of [0.24, 0.24 + Math.PI / 2]) {
        const reach = (u: number) => wire * shine * (0.22 + (fx.reduced ? 0.32 : 1.54) * catchLight(u));
        fx.ribbon({ ...band, name: 'glints', color: 'core', glow: 0.8, segments: 6,
          path: (s, u) => {
            const [x, y, z] = coil(j, center(u), u);
            const r = (2 * s - 1) * reach(u);
            return [x + r * Math.cos(slope), y + r * Math.sin(slope), z];
          }, width: u => 0.41 * reach(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 2 });
      }
    }
    fx.sound('sweep', { at: 0.64, volume: 0.1, pitch: 0.74 });
    fx.sound('sweep', { at: 2.14, volume: 0.1, pitch: 0.68 });
  },
});
