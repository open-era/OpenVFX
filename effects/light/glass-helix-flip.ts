import { defineEffect } from '../../core/index.ts';
import { flipPane } from '../../shapes/flip-pane.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'light.glass-helix-flip', category: 'light', title: 'Helix flipping through glass',
  use: 'Place at the center of a glass barrier when a twisting light spell turns end over end through it.',
  find: {
    en: ['helix flipping through glass', 'double helix passing through a pane', 'refracted spiral flip', 'tumbling coil of light'],
    zh: ['翻转穿过玻璃的螺旋', '双螺旋穿过玻璃板', '螺旋光束折射', '翻滚的光带'],
  },
  events: ['spell.cast', 'charge.release'], kind: 'lightcast', objects: ['glass'], elemental: true,
  timing: 'once', duration: 1.6, extent: 2.55, extentMax: 3.15,
  params: {
    length: { default: 2.6, min: 2.1, max: 3.1, about: 'Length of the helix from tip to tip.' },
    radius: { default: 0.4, min: 0.27, max: 0.53, about: 'Radius of each coil around the moving axis.' },
    turns: { default: 2.15, min: 1.45, max: 2.8, about: 'Number of full twists along each strand.' },
    thickness: { default: 0.15, min: 0.1, max: 0.19, about: 'Width of the two luminous strands.' },
    travel: { default: 1.15, min: 0.75, max: 1.55, about: 'Distance on either side of the pane traversed by the coil center.' },
    flipTime: { default: 0.86, min: 0.58, max: 1.18, about: 'Seconds taken to turn end over end at the glass.' },
    pane: { default: 0.64, min: 0.48, max: 0.83, about: 'Half width of the pane and its refraction zone.' },
    bend: { default: 0.19, min: 0.06, max: 0.32, about: 'Displacement of the strands seen through the glass.' },
    flecks: { default: 14, min: 5, max: 26, about: 'Number of glints scattered at the crossing.' },
  },
  variants: {
    prism: { about: 'Slow broad coils refract strongly in a wide violet prism.', colors: ['#81faff', '#754ae0', '#ff92c6'], params: { pane: 0.83, radius: 0.52, turns: 1.5, bend: 0.32, flipTime: 1.16 } },
    filament: { about: 'A taut, fine golden spring snaps through a narrow pane.', colors: ['#ffc24b', '#d24e21', '#fff3ab'], speed: 1.32, params: { thickness: 0.1, radius: 0.28, turns: 2.75, travel: 1.5, pane: 0.48, flipTime: 0.6 } },
    return: { about: 'A compact coil turns back through the glass and gathers the scattered glints.', reverse: true, params: { length: 2.15, travel: 0.85, flecks: 26, thickness: 0.15 } },
  },
  build(fx) {
    const { length, radius, turns, thickness, travel, flipTime, pane, bend, flecks } = fx.p as
      Record<'length' | 'radius' | 'turns' | 'thickness' | 'travel' | 'flipTime' | 'pane' | 'bend' | 'flecks', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const duration = fx.duration;
    const open = (u: number) => smooth(u / 0.15) * smooth((0.96 - u) / 0.18);
    const grow = (u: number) => smooth((u - 0.035) / 0.16) * smooth((0.9 - u) / 0.14);
    const passage = (u: number) => smooth((u - 0.08) / 0.82) * 2 - 1;
    fx.shape(flipPane, {
      name: 'glass', dur: duration, size: u => 2.08 * open(u),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
      p: { span: pane / 2.08, sweep: u => 0.56 + (calm ? 0.08 : 0.35) * passage(u), rim: 0.024 * k },
    });

    // Project the same rotating axis for both strands and the short links between them.
    // Only the portion inside the two bevels is displaced by the pane.
    function point(s: number, u: number, side: number): [number, number] {
      const t = passage(u);
      const turn = smooth(0.5 + (u - 0.49) * duration / flipTime);
      const angle = calm ? 0.38 + 0.22 * turn : -0.22 + Math.PI * turn;
      const along = length * (s - 0.5);
      const wave = Math.sin(phase + 2 * Math.PI * turns * s) * radius * side;
      const size = grow(u);
      const x = travel * t * (calm ? 0.28 : 1) + size * (along * Math.cos(angle) - wave * Math.sin(angle));
      const y = size * (along * Math.sin(angle) + wave * Math.cos(angle));
      const refraction = bend * smooth((pane - Math.abs(x - 0.13 * y)) / 0.24) * size;
      return [x + refraction * 0.45, y - refraction];
    }
    const width = (u: number) => thickness * k * grow(u);
    const links = Math.round(turns * 6);
    for (let i = 0; i < links; i++) {
      const at = (i + 0.5) / links;
      fx.ribbon({ name: 'links', dur: duration, segments: 5, head: 1, tail: 0, alpha: grow,
        path: (s, u) => point(at, u, 2 * s - 1), width: u => width(u) * 0.36,
        taper: () => 1, color: ['accent', 'core', 'primary'], glow: 0.3 });
    }
    // Each half-turn changes depth at its crest. Paint the far arcs first so the
    // two colors really exchange places at successive crossings.
    for (const near of [false, true]) {
      const first = Math.floor(phase / Math.PI + 0.5);
      const last = Math.ceil(phase / Math.PI + 2 * turns - 0.5);
      for (let j = first; j <= last; j++) {
        const middle = (j - phase / Math.PI) / (2 * turns);
        const lo = Math.max(0, middle - 0.25 / turns);
        const hi = Math.min(1, middle + 0.25 / turns);
        const side = (j % 2 === 0) === near ? 1 : -1;
        const part = side > 0 ? 'coil' : 'counterCoil';
        const arc = (s: number, u: number) => point(lo + s * (hi - lo), u, side);
        const taper = (s: number) => 0.28 + 0.72 * smooth(Math.min(lo + s * (hi - lo), 1 - lo - s * (hi - lo)) * 14);
        fx.ribbon({ name: part, dur: duration, segments: 18, head: 1, tail: 0, alpha: grow, path: arc, taper,
          width: u => width(u) * (near ? 1.14 : 0.8), glow: near ? 0.42 : 0.12,
          color: near ? (side > 0 ? 'primary' : 'accent') : 'secondary' });
        if (near) fx.ribbon({ name: part, dur: duration, segments: 18, head: 1, tail: 0, alpha: grow, path: arc,
          width: u => width(u) * 0.26, taper: s => taper(s) * Math.sin(Math.PI * s), color: 'core', glow: 0.65 });
      }
    }
    fx.sprites({ name: 'glints', sprite: 'shard', at: 0.65, emit: 0.22, count: flecks * fx.intensity,
      from: { shape: 'ring', r: radius + 0.1 }, life: [0.26, 0.53], speed: calm ? [0.3, 1] : [1.7, 4.4], drag: 2,
      size: [0.055, 0.1], aspect: [1.3, 2.6], spin: [-4, 4], sizeOver: u => (1 - u * u) * smooth(u * 6),
      color: ['core', 'accent', 'secondary'], glow: 0.55 });
    fx.sound('hit', { at: 0.78, pitch: 1.65, volume: 0.22 });
  },
});
