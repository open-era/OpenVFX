import { defineEffect, ease, TAU } from '../../core/index.ts';
import { tidalScallop } from '../../shapes/tidal-scallop.ts';

const duration = 2.4;
const step = (v: number) => ease.smooth(Math.max(0, Math.min(1, v)));

export default defineEffect({
  id: 'water.shell-snag',
  title: 'Floating shell caught in grass',
  category: 'water',
  use: 'Place at the waterline where a drifting scallop shell should catch in a tuft of grass and rock to a stop.',
  find: {
    en: ['floating shell snagging grass', 'seashell caught in reeds', 'scallop drifting into seagrass', 'tidal grass snag', 'shell bobbing in shallows'],
    zh: ['漂浮的贝壳被水草缠住', '扇贝壳随波漂流', '贝壳卡在芦苇中', '浅滩水纹'],
  },
  events: ['hit.light'],
  timing: 'once', duration, elemental: true,
  center: [-0.55, 0], extent: 2.05, extentMax: 2.85,
  kind: 'liquid', objects: ['shell', 'grass', 'hook'],
  params: {
    radius: { default: 0.75, min: 0.52, max: 0.94, about: 'Half-size of the floating shell in units.' },
    ribs: { default: 9, min: 5, max: 13, about: 'Number of flutes across the shell fan.' },
    drift: { default: 1.38, min: 0.75, max: 1.82, about: 'Distance travelled on the current before catching.' },
    arrival: { default: 1.1, min: 0.8, max: 1.4, about: 'Seconds until the shell catches the first blade.' },
    blades: { default: 7, min: 4, max: 11, about: 'Number of blades behind the catching blade.' },
    height: { default: 1.48, min: 1.05, max: 1.95, about: 'Height of the tallest grass in units.' },
    flex: { default: 0.32, min: 0.14, max: 0.48, about: 'Distance the grass yields before pulling the shell back.' },
    ripple: { default: 1.12, min: 0.74, max: 1.46, about: 'Reach of the pair of waves at the snag.' },
  },
  variants: {
    lagoon: {
      about: 'A pink shell bobs against a thick stand of jade grass in a quiet lagoon.',
      colors: ['#52ece0', '#196787', '#7bdc74', '#fff6c0'], parts: { shell: { colors: ['#ffa38c', '#bb4762', '#fff5ce'] } },
      params: { blades: 10, arrival: 1.38, height: 1.8, flex: 0.17 },
    },
    springTide: {
      about: 'A broad shell in fast water bows the grass low and sends out wide waves.',
      params: { radius: 0.91, drift: 1.7, arrival: 0.82, flex: 0.48, ripple: 1.44, ribs: 11 }, speed: 1.15,
    },
    tidePool: {
      about: 'A tiny golden shell lodges in a sparse fringe of short blades in a sheltered pool.',
      colors: ['#ffc45b', '#955042', '#90c596', '#fff9de'],
      params: { radius: 0.54, ribs: 5, drift: 0.88, height: 1.08, blades: 4, ripple: 0.77 },
    },
  },
  build(fx) {
    const { radius, ribs, drift, arrival, blades, height, flex, ripple } = fx.p as Record<
      'radius' | 'ribs' | 'drift' | 'arrival' | 'blades' | 'height' | 'flex' | 'ripple', number>;
    const motion = fx.reduced ? 0.38 : 1;
    const weight = fx.look.theme.pixel > 0 ? 1.4 : 1;
    const phase = fx.rand.angle();
    const n = Math.round(blades);
    const hit = arrival / duration;
    const live = (u: number) => step(u / 0.085) * step((0.98 - u) / 0.19);
    // Retract each ribbon into its root as the final sliver disappears.
    const close = (u: number) => step((0.98 - u) / 0.1);
    const catchUp = (u: number) => step((u - hit) / 0.105);
    // The leading blade and the shell share the same spring after contact.
    const give = (u: number) => {
      const t = Math.max(0, (u - hit) * duration);
      return motion * flex * (0.38 * catchUp(u) + 1.12 * Math.sin(13 * t) * Math.exp(-4.9 * t));
    };
    const x = (u: number) => {
      const driftX = give(u) - radius * 0.62 - drift * motion * Math.max(0, 1 - u / hit);
      return driftX + (0.32 - driftX) * catchUp(u) * (1 - live(u));
    };
    const y = (u: number) => radius * 0.62 + motion * (0.076 - 0.054 * catchUp(u)) * Math.sin(phase + 16 * u);
    const bend = (u: number) => motion * 0.076 * Math.sin(phase + u * 8);

    // Short, broken waterlines follow the hinge; the other arcs stay at the snag.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'wake', space: 'ground', dur: duration, head: close, segments: 22, color: ['secondary', 'primary', 'core', 'primary'],
        width: u => 0.15 * weight * live(u) * (1 - 0.48 * catchUp(u)), taper: s => Math.sin(Math.PI * s) ** 0.48,
        path: (s, u) => {
          const a = Math.PI * (0.07 + 0.87 * s);
          // The long end trails the hinge; the wake tightens as the current lets go.
          const trail = motion * Math.max(0, 1 - u / hit);
          const span = radius * (1.1 + 0.08 * trail + 0.12 * Math.cos(16 * u + phase));
          return [x(u) + span * (Math.cos(a) - 0.08 * trail),
            side * 0.46 * span * Math.sin(a) - 0.065 * drift * trail];
        },
      });
    }
    for (let i = 0; i < 2; i++) {
      for (const side of [-1, 1]) {
        fx.ribbon({
          name: 'ripples', space: 'ground', at: arrival + 0.15 * i, dur: 0.74 - i * 0.1, segments: 22,
          width: u => weight * (0.142 + 0.032 * Math.sqrt(fx.intensity)) * (1 - u * u) * step(u / 0.1),
          color: ['primary', 'core', 'accent'], taper: s => Math.sin(Math.PI * s) ** 0.7,
          path: (s, u) => {
            const a = Math.PI * (0.035 + s * 0.89 + i * 0.045);
            const r = ripple * (0.13 + 0.87 * ease.out(u)) * (1 - 0.23 * i);
            return [r * Math.cos(a), side * r * 0.73 * Math.sin(a)];
          },
        });
      }
    }

    for (let i = 0; i < n; i++) {
      const lane = i / (n - 1);
      const lean = (lane - 0.43) * 1.02 + (fx.rand.next() - 0.5) * 0.19;
      const tall = height * (0.76 + 0.24 * fx.rand.next()) * (1 - 1.45 * (lane - 0.47) ** 2);
      const curl = 0.12 * Math.sin(i * 2.4 + phase);
      // Stagger the sheaths around the tuft, below the longer curling leaves.
      if (i % 2) {
        const row = i % 4 === 1 ? 1 : -1;
        fx.mesh({
          name: 'grass', geometry: 'spikes', dur: duration,
          pos: [0.18 + 0.39 * lane, row * (0.085 + Math.abs(curl) * 0.55), 0],
          size: u => tall * 0.38 * live(u), rot: row * 0.85,
          tilt: u => lean + bend(u) + give(u) * (1 - lane * 0.7) + curl,
          color: 'secondary', color2: 'accent', color3: 'core', fallback: 'none',
        });
      }
      const bladeZ = (i % 2 ? (i % 4 === 1 ? -1 : 1) : ((i % 3) - 1) * 0.72) * (0.12 + 0.16 * Math.abs(curl));
      const flareZ = (bladeZ >= 0 ? 1 : -1) * (0.24 + 0.36 * Math.abs(lean));
      fx.ribbon({
        name: 'grass', dur: duration, head: close, segments: 14,
        color: i % 2 ? ['secondary', 'accent', 'core'] : ['secondary', 'primary', 'accent'],
        width: u => (0.156 + 0.035 * Math.cos(i * 4)) * live(u), taper: s => (1 - s) ** 0.68 * (0.71 + 1.5 * s),
        path: (s, u) => {
          const sweep = lean + bend(u) + give(u) * (1 - lane * 0.7);
          const z = (bladeZ * s + flareZ * s * s + 0.06 * Math.sin(s * Math.PI + i)) * live(u);
          return [0.22 + 0.45 * lane + (sweep * s * s + curl * Math.sin(s * Math.PI)) * live(u),
            tall * s * live(u) - Math.abs(sweep) * s ** 3 * 0.24 * live(u), z];
        },
      });
    }
    fx.shape(tidalScallop, {
      name: 'shell', facing: 'upright', dur: duration, size: u => radius * live(u),
      pos: u => [x(u), y(u) * live(u), 0],
      rot: u => -0.14 + motion * 0.16 * Math.sin(phase + 13 * u) * (1 - catchUp(u)) - give(u) * 0.84 + 0.25 * catchUp(u),
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { ribs: Math.round(ribs), gleam: u => 0.45 * Math.sin(phase + u * 8) },
    });
    // The nearest blade reaches back across the flutes as the submerged root resists.
    fx.ribbon({
      name: 'hook', dur: duration, head: close, segments: 26, color: ['secondary', 'accent', 'accent', 'core'],
      width: u => 0.15 * live(u), taper: s => (1 - s) ** 0.6 * (0.8 + 1.25 * s),
      path: (s, u) => {
        const curl = catchUp(u);
        const reach = 0.34 + 0.55 * radius * curl;
        return [0.32 + live(u) * (give(u) * s - reach * s * s + 0.055 * Math.sin(s * TAU) + bend(u) * s),
          live(u) * (radius * (1.27 * s - 0.53 * curl * s ** 4)),
          live(u) * (0.045 * s + 0.075 * curl * Math.sin(s * Math.PI))];
      },
    });
    fx.sprites({
      name: 'ripples', at: arrival, dur: 0.5, sprite: 'disc', count: 10, life: [0.28, 0.43],
      from: { shape: 'disc', at: [0, 0.06], r: 0.12 * radius },
      flight: { from3d: { shape: 'sphere', at: [0, 0.06, 0], r: 0.23 * radius }, tilt: 0.36 },
      dir: Math.PI / 2, spread: 2.1, speed: [1.2 * motion, 2.4 * motion], gravity: 8 * motion,
      size: [0.035 * radius, 0.085 * radius], sizeOver: u => (1 - u * u) * step(u / 0.08),
      color: ['primary', 'core', 'accent'],
    });
    fx.signal('snag', arrival);
    fx.sound('hit', { at: arrival, volume: 0.16, pitch: 1.45 });
  },
});
