import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { freightCase, tieRatchet } from '../../shapes/cargo-strap-cinch.ts';

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'ambient.cargo-strap-cinch',
  title: 'Cargo straps tightening in sequence',
  category: 'ambient', kind: 'cord', objects: ['cargo', 'buckles'],
  use: 'Play at the foot of a shipment when the crew secures each tie-down before departure.',
  find: {
    en: ['cargo straps tightening in sequence', 'ratchet straps locking one by one', 'secure a freight crate', 'cinch pallet tie-downs', 'pull webbing taut'],
    zh: ['货物绑带依次收紧', '棘轮捆绑带逐条锁紧', '固定货箱', '托盘束带拉紧'],
  },
  events: ['ui.confirm'], timing: 'once', duration: 2.4,
  center: [0, 1.35], extent: 2.7, extentMax: 2.88,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of straps across the load.' },
    span: { default: 1.82, min: 1.52, max: 2.15, about: 'Half length of the freight case.' },
    height: { default: 1.55, min: 1.24, max: 1.92, about: 'Height of the boards above the skids.' },
    depth: { default: 1.04, min: 0.72, max: 1.38, about: 'Front to back distance the straps cross.' },
    width: { default: 0.19, min: 0.13, max: 0.24, about: 'Width of each woven belt.' },
    slack: { default: 0.64, min: 0.32, max: 0.88, about: 'Lift of loose loops above the lid before tightening.' },
    stagger: { default: 1.04, min: 0.56, max: 1.22, about: 'Seconds between the first and last pulls.' },
    buckle: { default: 0.22, min: 0.17, max: 0.26, about: 'Half size of the ratchet housings.' },
  },
  variants: {
    heavyHaul: { about: 'Four wide safety straps on a tall industrial load.', colors: ['#ad8960', '#483734', '#ffae20', '#fff4c9'], params: { count: 4, span: 2.15, height: 1.9, width: 0.24, buckle: 0.25 } },
    express: { about: 'A pair of narrow bands quickly binds a small parcel.', speed: 1.3, params: { span: 1.52, height: 1.24, count: 2, width: 0.14, stagger: 0.58, slack: 0.38 } },
    coldChain: { about: 'High loops cinch slowly around a deep insulated shipping case.', colors: ['#a7deeb', '#254768', '#42f4cf', '#f0ffff'], params: { depth: 1.38, slack: 0.87, stagger: 1.21, height: 1.77 }, speed: 0.85 },
    drumLaces: { about: 'Four narrow rawhide laces cinch taut one after another around a wooden drum shell.', colors: ['#9a5a32', '#3a2116', '#e0a94a', '#f7e3b0'], params: { count: 4, span: 1.56, height: 1.72, depth: 1.22, width: 0.13, slack: 0.84, stagger: 1.22, buckle: 0.18 }, speed: 0.95 },
  },
  build(fx) {
    const { count, span, height, depth, width, slack, stagger, buckle } = fx.p as Record<'count' | 'span' | 'height' | 'depth' | 'width' | 'slack' | 'stagger' | 'buckle', number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const finish = (u: number) => smooth((0.98 - u) / 0.095);
    const size = (u: number) => k * smooth(u / 0.075) * smooth((0.98 - u) / 0.155);
    const project = (x: number, y: number, z: number, u: number): [number, number] => {
      const scale = size(u);
      return [scale * (x + (z - depth / 2) * 0.5), scale * (y + z * 0.5)];
    };
    fx.shape(disc, { name: 'shadow', space: 'ground', size: [u => (span + 0.18 + depth * 0.32) * size(u), u => depth * 0.32 * size(u)],
      color: 'dark', color2: 'dark', alpha: 0.65, glow: 0, p: { hole: -0.1, radius: 0.96, bloom: 0 } });
    fx.shape(freightCase, { name: 'cargo', size: u => 2.7 * size(u), pos: u => [0, 1.35 * size(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { span, height, depth, grain: fx.rand.next() } });

    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const x = (2 * f - 1) * (span - 0.68) + fx.rand.range(-0.035, 0.035);
      const top = height + 0.18;
      const lockY = 0.18 + height * fx.rand.range(0.28, 0.4);
      const lift = slack * fx.rand.range(0.9, 1.09) * (calm ? 0.36 : 1);
      const lock = 0.56 + stagger * f;
      const pull = (u: number) => smooth(1 + (u * fx.duration - lock) / 0.34);
      const loose = (u: number) => {
        const t = u * fx.duration - lock;
        return lift * (1 - pull(u) + (calm || t < 0 ? 0 : 0.095 * Math.sin(Math.PI * smooth(t / 0.15))));
      };
      // From the rear anchor over the lid, then down the face to the ratchet and skid.
      const travel = height + 0.025;
      const belt = (s: number, u: number): [number, number] => {
        const bow = loose(u);
        if (s < 0.4) {
          const t = s / 0.4;
          return project(x - 0.28 * bow * Math.sin(Math.PI * t), top + bow * 4 * t * (1 - t), depth * (1 - t), u);
        }
        const t = (s - 0.4) / 0.6;
        const wave = Math.sin(Math.PI * t);
        return project(x + bow * 0.43 * wave, top - t * travel, -bow * 0.31 * wave, u);
      };
      for (const [color, thickness] of [['ink', 1.22], ['accent', 1], ['core', 0.16]] as const) {
        fx.ribbon({ name: 'straps', alpha: finish, color, glow: 0, segments: 30, head: 1, tail: 0, taper: () => 1,
          width: u => width * thickness * size(u), path: (s, u) => {
            const [bx, by] = belt(s, u);
            return [bx - (color === 'core' ? width * 0.28 * size(u) : 0), by];
          } });
      }
      const anchor = 0.4 + 0.6 * (top - lockY) / travel;
      if (!calm) {
        fx.ribbon({ name: 'straps', alpha: finish, path: belt, color: 'core', glow: 0.36, segments: 20,
          head: u => anchor * smooth((u * fx.duration - lock + 0.29) / 0.29),
          tail: u => anchor * smooth((u * fx.duration - lock + 0.18) / 0.29),
          width: u => width * 0.78 * size(u), taper: () => 1 });
      }
      fx.shape(tieRatchet, { name: 'buckles', pos: u => belt(anchor, u), size: u => buckle * size(u),
        rot: u => -0.28 * loose(u), color: 'core', color2: 'secondary', color3: 'accent', glow: 0, p: { latch: pull } });
      fx.shape(tieRatchet, { name: 'buckles', pos: u => project(x, 0.155, 0, u),
        size: [u => width * 0.92 * size(u), u => 0.095 * size(u)],
        color: 'core', color2: 'secondary', color3: 'accent', glow: 0, p: { latch: 1 } });
      const [px, py] = project(x, lockY, 0, lock / fx.duration);
      fx.sprites({ name: 'clicks', at: lock, sprite: 'spark', count: 7 * fx.intensity, life: [0.13, 0.2],
        from: { shape: 'ring', at: [px, py], r: buckle * k * 0.74 },
        flight: { from3d: { shape: 'sphere', at: [px, py, -depth * k * 0.5], r: buckle * k * 0.74 }, dragZ: 5 },
        speed: [1.5 * k, 2.9 * k], drag: 4, gravity: 2, size: [0.035 * k, 0.066 * k], aspect: [1.7, 2.8],
        color: ['core', 'accent', 'primary'], sizeOver: u => 1 - u * u, glow: 0.55 });
      fx.sound('tick', { at: lock, volume: 0.52, pitch: 0.79 + 0.32 * f });
    }
  },
});
