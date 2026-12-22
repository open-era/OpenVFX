import { defineEffect, TAU, type Fx, type Vec2 } from '../../core/index.ts';

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

function fountain(calm: boolean) {
  return (fx: Fx) => {
    const { radius, height, turns, width, travel, count, scatter, bead } = fx.p as Record<
      'radius' | 'height' | 'turns' | 'width' | 'travel' | 'count' | 'scatter' | 'bead', number>;
    const phase = fx.rand.range(-0.55, 0.55);
    const k = Math.sqrt(fx.intensity);
    const rise = calm ? 0.86 : travel;
    const span = 1.52;
    const angle = (s: number) => phase + TAU * turns * s;
    // Foreshorten the back of each turn and let both jets pinch into the nozzle.
    const point = (s: number, offset: number, radial: number): Vec2 => {
      const a = angle(s) + offset;
      const r = radius * (0.09 + 0.91 * smooth(s / 0.19)) * (1 + radial + 0.045 * Math.sin(19 * s + phase));
      const depth = Math.min(0.46 * r, 0.287 * height / turns);
      return [r * Math.sin(a), height * s - depth * Math.cos(a)];
    };
    const head = (u: number) => calm ? 1 : clamp(u * span / rise);
    const tail = (u: number) => calm ? 0 : smooth((u * span - 0.68) / 0.81);
    const flow = (u: number) => smooth(u * span / (calm ? 0.34 : 0.12)) * (1 - smooth((u * span - 1.03) / 0.44));
    const thickness = (s: number) => (0.8 + 0.23 * Math.cos(angle(s)) + 0.09 * Math.sin(47 * s)) * (1 - 0.55 * s ** 4);
    for (const side of [0, 1]) {
      const offset = side * 0.48;
      const radial = side * -0.17;
      fx.ribbon({
        name: side ? 'sideJet' : 'jet', dur: span, segments: 112, head, tail,
        path: s => point(s, offset, radial), taper: thickness,
        width: u => width * (side ? 0.54 : 1) * flow(u) * k,
        color: side ? ['accent', 'secondary', 'accent'] : ['secondary', 'primary', 'primary', 'accent', 'primary'],
        glow: 0.17,
      });
    }
    // Short glints chase the water up the near edge, leaving gaps between crests.
    for (let i = 0; i < 6; i++) {
      const start = i * 0.122;
      const length = fx.rand.range(0.065, 0.135);
      const front = (u: number) => calm ? (i + 0.8) / 6 : (u * span - start) / rise;
      fx.ribbon({
        name: 'reflections', dur: span, segments: 24,
        path: s => point(s, 0.018, 0.036), head: u => clamp(front(u)), tail: u => Math.max(tail(u), clamp(front(u) - length)),
        width: u => width * 0.31 * k * flow(u), taper: s => 0.75 + 0.24 * Math.cos(angle(s)),
        color: ['core', 'core', 'primary', 'core'], glow: 0.36,
      });
    }
    // Each spray breaks free when the advancing jet gets there. From then on it is ballistic.
    const drop = bead * (fx.look.solid > 0 ? 0.73 : 1.4);
    for (let i = 0; i < 13; i++) {
      const s = (i + fx.rand.range(0.18, 0.84)) / 13;
      const side = i % 3 === 1;
      const offset = side ? 0.48 : 0;
      const a = angle(s) + offset;
      const pos = point(s, offset, side ? -0.17 : 0);
      const speed = scatter * (calm ? 0.34 : 1.22);
      fx.sprites({
        name: 'droplets', sprite: 'disc', from: { shape: 'point', at: pos },
        at: s * rise, emit: 0.42, count: count * fx.intensity / 13,
        dir: Math.atan2(0.56, Math.cos(a) + 0.52 * Math.sin(a)), spread: 1.45,
        speed: [0.36 * speed, 1.45 * speed], gravity: calm ? 1.4 : 5.8, drag: 0.65,
        life: [0.26, 0.49], size: [drop * 0.49, drop * 1.18], velocityStretch: 0.32,
        sizeOver: u => (0.63 + 0.37 * smooth(u / 0.22)) * (1 - smooth((u - 0.48) / 0.52)),
        color: side ? ['core', 'accent', 'secondary'] : ['core', 'primary', 'secondary'], glow: 0.21,
      });
    }
    const tip = point(1, 0, 0);
    const fan = scatter * (calm ? 0.3 : 1);
    fx.sprites({
      name: 'crest', sprite: 'disc', at: rise, from: { shape: 'point', at: tip },
      count: count * 0.24 * fx.intensity, emit: 0.4, life: [0.29, 0.5],
      dir: Math.atan2(0.6, Math.cos(angle(1))), spread: 2.65, speed: [0.48 * fan, 1.28 * fan],
      gravity: calm ? 1.6 : 8, drag: 1.1, size: [drop * 0.45, drop * 1.14],
      velocityStretch: 0.43, sizeOver: u => 1 - smooth((u - 0.28) / 0.72),
      color: ['core', 'accent', 'primary'], glow: 0.24,
    });
    fx.sound('splash', { volume: 0.65, pitch: 1.12 });
  };
}

export default defineEffect({
  id: 'water.colored-spray-helix', title: 'Colored water spray helix', category: 'water',
  use: 'Play at a fountain nozzle to send two colored water jets spiraling upward and shedding drops along their turns.',
  find: {
    en: ['colored water spray helix', 'spiral fountain jets', 'corkscrew water droplets', 'twisting rainbow spray'],
    zh: ['彩色螺旋水花', '螺旋喷泉', '彩色水柱', '旋转水珠'],
  },
  kind: 'vortex', objects: [], events: ['levelup', 'pickup.powerup'], elemental: true,
  timing: 'once', duration: 1.85, center: [0, 1.8], extent: 2.32, extentMax: 3.05,
  params: {
    radius: { default: 1.04, min: 0.64, max: 1.38, about: 'Radius of the open turns above the nozzle.' },
    height: { default: 3.55, min: 2.8, max: 4.1, about: 'Height of the top of the spray in units.' },
    turns: { default: 2.24, min: 1.45, max: 2.95, about: 'Number of turns made by the ascending jets.' },
    width: { default: 0.16, min: 0.09, max: 0.23, about: 'Thickness of the main jet in units.' },
    travel: { default: 0.68, min: 0.46, max: 0.88, about: 'Seconds for water to reach the top turn.' },
    count: { default: 108, min: 52, max: 182, about: 'Number of drops shaken loose along the spiral.' },
    scatter: { default: 1.65, min: 0.8, max: 2.35, about: 'Speed at which droplets leave the jets.' },
    bead: { default: 0.078, min: 0.05, max: 0.108, about: 'Typical radius of a free water bead.' },
  },
  variants: {
    maypole: { about: 'Tall, close coils of pink and blue water for a festival fountain.', colors: ['#1ddcff', '#6143dc', '#ff4998', '#fff8d2'], params: { radius: 0.74, height: 4, turns: 2.85, width: 0.13 } },
    lagoon: { about: 'A low, wide turquoise curl with heavy beads for a shallow pool.', colors: ['#31dfa8', '#1164c0', '#57fff2'], params: { radius: 1.32, height: 2.85, turns: 1.52, bead: 0.105, width: 0.21 } },
    mist: { about: 'A fine fast jet with a broad spray of tiny drops.', params: { count: 180, bead: 0.055, travel: 0.47, scatter: 2.32, width: 0.095 }, parts: { sideJet: { off: true } } },
    goldenWinding: { about: 'Thick golden liquid climbing in tight slow coils around a vertical axis, as if winding up a staff.', colors: ['#ffd700', '#d97706', '#ffb347', '#fff4c2'], params: { radius: 0.68, height: 3.95, turns: 2.9, width: 0.2, travel: 0.8, count: 78, scatter: 1, bead: 0.098 }, parts: { sideJet: { off: true } } },
  },
  build: fountain(false), reduced: fountain(true),
});
