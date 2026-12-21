import { defineEffect } from '../../core/index.ts';

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'ambient.spiderweb-tension',
  title: 'Spiderweb strands pulling taut',
  category: 'ambient',
  use: 'Place the hub at the point where a creature catches in an orb web and pulls the loose silk tight.',
  find: {
    en: ['spiderweb strands pulling taut', 'cobweb tightening', 'spider silk tension wave', 'web trap tug', 'snagged orb web'],
    zh: ['蜘蛛网绷紧', '蛛丝拉紧', '蛛网颤动', '蛛网陷阱'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.4, extent: 2.2, extentMax: 2.85,
  kind: 'cord', objects: [],
  params: {
    radius: { default: 2, min: 1.35, max: 2.55, about: 'Distance from the hub to the outer silk anchors.' },
    spokes: { default: 10, min: 7, max: 13, about: 'Number of load-bearing radial threads.' },
    turns: { default: 4, min: 2, max: 5, about: 'Turns of catching silk joining the radial threads.' },
    width: { default: 0.059, min: 0.042, max: 0.079, about: 'Thickness of the main silk strands.' },
    slack: { default: 0.34, min: 0.15, max: 0.46, about: 'Depth of the loose hanging pocket before the tug.' },
    pull: { default: 0.26, min: 0.12, max: 0.42, about: 'Share of the span the hub moves across under load.' },
    speed: { default: 1, min: 0.72, max: 1.5, about: 'Speed of the tightening wave from hub to rim.' },
    dew: { default: 14, min: 4, max: 28, about: 'Number of dew beads shaken free by the tug.' },
  },
  variants: {
    snare: { about: 'A coarse trap yanks sharply to one side under a heavy catch.', params: { spokes: 7, turns: 3, width: 0.076, speed: 1.45, pull: 0.4 } },
    gossamer: { about: 'Fine, closely spaced silk takes the strain slowly in a sheltered corner.', params: { spokes: 13, turns: 5, width: 0.044, speed: 0.74, pull: 0.16, dew: 5 } },
    rainHeavy: { about: 'A broad, rain-laden web throws a shower of beads as it lifts.', params: { radius: 2.45, slack: 0.45, dew: 28, turns: 3 }, colors: ['#86d5ff', '#5f85c6', '#cffcf8'] },
  },
  build(fx) {
    const { radius, spokes, turns, width, slack, pull, speed, dew } = fx.p as Record<
      'radius' | 'spokes' | 'turns' | 'width' | 'slack' | 'pull' | 'speed' | 'dew', number>;
    const n = Math.round(spokes), rows = Math.round(turns);
    const calm = fx.reduced;
    const scale = Math.sqrt(fx.intensity);
    const r = radius * scale;
    const thread = width * scale * (1 + 0.18 * fx.look.solid);
    const phase = fx.rand.range(-0.18, 0.18);
    const load = pull * (calm ? 0.32 : 1);
    const sag = slack * (calm ? 0.42 : 1);
    const travel = 0.29 / speed;
    const start = 0.13;
    const anchors = Array.from({ length: n }, (_, i) => {
      const a = phase + (i + fx.rand.range(-0.14, 0.14)) * 2 * Math.PI / n;
      const span = fx.rand.range(0.83, 1.04);
      return { x: span * Math.cos(a), y: 0.9 * span * Math.sin(a), z: fx.rand.range(-0.24, 0.24),
        bow: fx.rand.range(0.72, 1.14), delay: fx.rand.range(0, 0.045) };
    });

    // Shared knots keep the spiral attached to every spoke as the tension front passes.
    function knot(i: number, s: number, u: number) {
      const a = anchors[i % n]!;
      const t = (u - start - a.delay * s) / travel;
      const taut = smooth((t - 0.46 * s) / 0.54);
      const hub = smooth(t / 0.6);
      const age = Math.max(0, t - 0.54 - 0.46 * s);
      const recoil = calm ? 0 : Math.sin(age * 12) * Math.exp(-4 * age) * 0.065;
      const belly = 4 * s * (1 - s);
      const x = a.x * s + (1 - s) * load * (hub - 0.38) + belly * recoil * a.y;
      const drop = sag * 0.48 * a.bow * (1 - taut) * (1 + Math.min(0, a.y));
      const y = a.y * s + (1 - s) * (0.1 * hub - sag * (1 - hub))
        - belly * (drop + recoil * a.x);
      const z = a.z * s + (1 - s) * (load * 1.65 * hub - sag * (1 - hub)) + belly * recoil;
      return { x, y, z, taut };
    }
    // The ribbon API takes a plane, so project the loaded pocket and its staggered rim together.
    function view(x: number, y: number, z: number): [number, number] {
      const k = r / (1 - 0.14 * z);
      return [k * (x + 0.16 * z), k * (y - 0.14 * z)];
    }
    const silk = (u: number) => smooth(u / 0.09) * (1 - smooth((u - 0.72) / 0.245));
    const release = (u: number) => smooth((u - 0.79) / 0.17);
    for (let j = 0; j < rows; j++) {
      const at = 0.12 + 0.7 * j / rows;
      fx.ribbon({
        name: 'weave', segments: n * 4, tail: release, color: j % 2 ? ['secondary', 'primary', 'secondary'] : ['primary', 'accent', 'core', 'accent'],
        width: u => thread * 0.82 * silk(u), taper: () => 1,
        path(s, u) {
          const p = s * n, i = Math.floor(p), f = p - i;
          const a = knot(i, at + 0.7 * i / (rows * n), u);
          const b = knot(i + 1, at + 0.7 * (i + 1) / (rows * n), u);
          const bow = 4 * f * (1 - f) * (0.075 + 0.22 * (1 - a.taut)) * 10 / n;
          const hub = knot(0, 0, u);
          return view((a.x + (b.x - a.x) * f) * (1 - bow) + hub.x * bow,
            (a.y + (b.y - a.y) * f) * (1 - bow) + hub.y * bow,
            (a.z + (b.z - a.z) * f) * (1 - bow) + hub.z * bow);
        },
      });
    }
    for (let i = 0; i < n; i++) {
      const path = (s: number, u: number) => {
        const p = knot(i, s, u);
        return view(p.x, p.y, p.z);
      };
      fx.ribbon({ name: 'spokes', path, segments: 9, head: u => 1 - release(u), color: ['core', 'primary', 'accent', 'secondary'],
        width: u => thread * silk(u), taper: s => 1.12 - 0.48 * s });
      const front = (u: number) => (u - start - anchors[i]!.delay) / travel - 0.26;
      fx.ribbon({ name: 'glints', path, segments: 4, color: ['accent', 'core', 'primary'], glow: 0.48,
        width: u => thread * (calm ? 0.94 : 1.36) * silk(u), taper: s => 0.36 + 0.72 * Math.sin(Math.PI * s),
        head: u => smooth(front(u) + 0.11), tail: u => smooth(front(u) - 0.085) });
    }
    const snap = (start + travel * 0.6) * fx.duration;
    const [x, y] = view(load * 0.62, 0.1, load * 1.65);
    fx.field({ name: 'dew', at: snap, sprite: 'mote', count: Math.round(dew * fx.intensity),
      from3d: { shape: 'sphere', at: [x, y, r * load * 1.65], r: r * 0.09 },
      speed: [0.8 * r, (calm ? 1 : 1.95) * r], gravity: 2.6 * r, drag: 2.4, life: [0.22, 0.48],
      size: [0.035 * scale, 0.067 * scale], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], glow: 0.35 });
    fx.sound('hit', { at: snap, volume: 0.22, pitch: 1.75 });
  },
});
