import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';

const duration = 1.72; // Active winding and recoil, followed by a short silent tail.
const pi = Math.PI;
const smooth = (x: number) => ease.smooth(clamp01(x));

function build(fx: Fx) {
  const { length, gauge, spread, turns, pinch, travel, kick, flecks } = fx.p as Record<
    'length' | 'gauge' | 'spread' | 'turns' | 'pinch' | 'travel' | 'kick' | 'flecks', number>;
  const phase = fx.rand.range(-0.34, 0.34);
  const hand = fx.rand.sign();
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const scale = (t: number) => k * smooth(t / 0.18) * smooth((duration - t) / 0.38);
  const progress = (t: number) => clamp01((t - 0.18) / travel);
  const front = (t: number) => calm ? 0.37 + 0.26 * progress(t) : 1.3 * progress(t) - 0.15;
  const pull = (t: number) => calm ? 0.65 : smooth(progress(t) * 1.7);
  const reach = (t: number) => length * (0.39 + 0.11 * pull(t));
  const eye = spread * 0.8;

  // Rotate opposite sides of a single loop about the pull axis. Behind the wave
  // each cross section retains its twist; ahead of it the sides are still slack.
  function section(s: number, t: number) {
    const delta = front(t) - s;
    const wound = smooth(0.5 + delta * 3.2);
    const crest = Math.exp(-55 * delta * delta);
    const belly = Math.sin(pi * s);
    const neck = smooth(Math.min(s, 1 - s) * 7);
    const radius = eye + neck * (spread * (1 - pinch * wound - 0.14 * crest) - eye);
    const angle = phase + hand * (calm ? 0.66 : 1) * 2 * pi * turns *
      (Math.max(0, delta + 0.12) ** 2 - Math.max(0, delta - 0.12) ** 2) / 0.48;
    const flex = kick * belly * (calm ? 0.1 : 1) * (crest - 0.45 * Math.exp(-48 * (delta - 0.19) ** 2));
    const y = flex - spread * 0.36 * belly * (1 - wound);
    return { x: (2 * s - 1) * reach(t), y, radius, angle, width: gauge * (1 - 0.23 * wound - 0.1 * crest) };
  }

  // Ribbons take xy only. Project the helix at a slight tilt and use the
  // depth of each side to select the overpass at every crossing.
  const project = (s: number, u: number, side: number, ends: boolean, lift: number) => {
    const t = u * duration, size = scale(t);
    const a = section(ends ? (side + 1) / 2 : s, t);
    const r = a.radius * (ends ? Math.cos(pi * s) : side);
    const z = r * Math.sin(a.angle);
    const arc = ends ? Math.sin(pi * s) : 0;
    const x = a.x + side * eye * arc;
    const y = a.y + r * Math.cos(a.angle) + side * eye * 0.32 * arc * Math.sin(a.angle);
    return [(x + z * 0.16) * size, (y + a.width * lift) * size] as const;
  };
  for (const ends of [true, false]) {
    for (const side of [-1, 1]) {
      const common = {
        name: ends ? 'eyes' : 'rubber', dur: duration, segments: ends ? 16 : 64, glow: 0,
        taper: () => 1, path: (s: number, u: number) => project(s, u, side, ends, 0),
      };
      const width = (u: number) => scale(u * duration) * gauge * (2 - 0.44 * pull(u * duration));
      fx.ribbon({ ...common, width, color: 'secondary' });
      fx.ribbon({ ...common, width: u => width(u) * 0.74,
        color: ends ? ['primary', 'accent', 'accent'] : side > 0 ? 'primary' : 'accent',
        path: (s, u) => project(s, u, side, ends, 0.12) });
    }
  }

  // Repaint only the near arc where the otherwise hidden side passes in front.
  // Invert the linear, already-wound portion of the twist to track each crossing.
  for (let i = 0; i < Math.ceil(turns + 0.5); i++) {
    const cycles = turns * (calm ? 0.66 : 1);
    const d = (i + (hand > 0 ? 0.75 : 0.25) - hand * phase / (2 * pi)) / cycles;
    const center = (u: number) => front(u * duration) - d;
    const half = 0.18 / cycles;
    const pass = {
      name: 'rubber', dur: duration, segments: 10, glow: 0,
      path: (s: number, u: number) => project(clamp01(center(u) + (2 * s - 1) * half), u, -1, false, 0),
      taper: (s: number) => smooth(6 * Math.min(s, 1 - s)),
    };
    const width = (u: number) => gauge * scale(u * duration) * (2 - 0.44 * pull(u * duration)) *
      smooth((center(u) + half) / half) * smooth((1 + half - center(u)) / half);
    fx.ribbon({ ...pass, width, color: 'secondary' });
    fx.ribbon({ ...pass, width: u => width(u) * 0.74, color: 'accent',
      path: (s, u) => project(clamp01(center(u) + (2 * s - 1) * half), u, -1, false, 0.12) });
  }

  // Follow the pinch with two short arcs, even when the game supplies the band.
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'strain', dur: duration, segments: 14, color: ['accent', 'core', 'primary'], glow: 0.25,
      taper: s => 4 * s * (1 - s),
      width: u => {
        const t = u * duration, f = front(t);
        return gauge * 0.7 * scale(t) * smooth(f * 6) * smooth((1 - f) * 6);
      },
      path: (s, u) => {
        const t = u * duration, a = section(clamp01(front(t)), t), v = s - 0.5;
        const theta = phase + hand * (v * 2.2 + 0.25);
        const r = side * (a.radius + gauge * 2 + kick * 0.48);
        const z = r * Math.sin(theta);
        return [(a.x - v * 0.63 + z * 0.15) * scale(t), (a.y + r * Math.cos(theta)) * scale(t)];
      },
    });
  }
  // Tiny points shed by the snapping coils can drift independently in space.
  for (const s of [0.24, 0.5, 0.76]) {
    const at = 0.18 + travel * (s + 0.15) / 1.3;
    const a = section(s, at);
    fx.field({ name: 'flecks', at, count: Math.ceil(flecks * fx.intensity), life: [0.15, 0.29],
      from3d: { shape: 'sphere', at: [a.x * k, a.y * k, 0], r: a.radius * k },
      size: [gauge * 0.28 * k, gauge * 0.53 * k], sizeOver: u => 1 - u * u, sprite: 'mote',
      speed: calm ? 0.35 : [1.6, 2.7], drag: 2.4, gravity: 1.3, color: ['core', 'primary', 'accent'] });
  }
  fx.sound('whoosh', { at: 0.18, pitch: 1.18, volume: 0.22 });
  fx.sound('hit', { at: 0.18 + travel * 0.88, pitch: 1.5, volume: 0.14 });
  fx.signal('taut', 0.18 + travel * 0.88);
}

export default defineEffect({
  id: 'ambient.rubber-twist-wave', category: 'ambient', title: 'Tightening rubber twist wave',
  use: 'Center on a rubber loop as a winding pull travels from left to right and draws the two sides tight.',
  find: {
    en: ['tightening rubber twist wave', 'rubber band winding up', 'elastic loop twisting taut', 'torsion pulse along a stretched band'],
    zh: ['橡皮筋扭紧波', '橡胶圈拧紧', '弹力带扭转波', '皮筋绞紧拉直'],
  },
  events: ['hit.heavy'], kind: 'cord', objects: [],
  timing: 'once', duration: 1.8, extent: 2.85, extentMax: 3.55,
  params: {
    length: { default: 4.2, min: 3.3, max: 5.3, about: 'Distance between the centers of the two end loops at full stretch.' },
    gauge: { default: 0.155, min: 0.12, max: 0.21, about: 'Radius of each relaxed rubber strand.' },
    spread: { default: 0.51, min: 0.37, max: 0.71, about: 'Half the gap across the loose loop.' },
    turns: { default: 2.4, min: 1.3, max: 3.3, about: 'Number of full turns left in the tightened span.' },
    pinch: { default: 0.58, min: 0.32, max: 0.69, about: 'Fraction of the gap squeezed out by the pull.' },
    travel: { default: 1.04, min: 0.72, max: 1.22, about: 'Seconds for the twist to run across the band.' },
    flecks: { default: 6, min: 2, max: 16, about: 'Specks shaken loose at each of three points along the loop.' },
    kick: { default: 0.32, min: 0.1, max: 0.56, about: 'Height of the elastic flick at the moving pinch.' },
  },
  variants: {
    hairTie: { about: 'A short thick fabric-covered tie winds into a broad twist.', colors: ['#fa6687', '#732c65', '#ffb566'],
      params: { length: 3.4, gauge: 0.21, turns: 1.4, spread: 0.64, pinch: 0.41 } },
    sling: { about: 'A thin slingshot band pulls tight with a pronounced snap.', colors: ['#f1b341', '#903c27', '#ffeb77'],
      params: { length: 5.2, travel: 0.73, gauge: 0.12, kick: 0.53, pinch: 0.67 }, speed: 1.2 },
    slowWind: { about: 'A wide loop slowly winds into many close coils with little recoil.',
      params: { spread: 0.68, turns: 3.2, kick: 0.11, travel: 1.21 }, speed: 0.74 },
    cottonKnots: { about: 'Pale cotton strands wind into tight knotted coils while loose lint drifts off.',
      colors: ['#f4e9d2', '#a87838', '#fffaf0'], saturation: 1.15,
      params: { length: 3.7, gauge: 0.19, spread: 0.58, turns: 3.3, pinch: 0.69, travel: 1.16, flecks: 14, kick: 0.2 },
      parts: { flecks: { size: 1.4 } } },
  },
  build, reduced: build,
});
