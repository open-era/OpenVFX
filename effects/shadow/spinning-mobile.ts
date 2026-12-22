import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { mobileLight, mobileShade } from '../../shapes/spinning-mobile.ts';

const period = 6;
// Compress depth for the view clip plane; retain full depth for projection and occlusion.
const depth = 0.004;
const close = { size: keys([0, 1], [0.22, 0.72], [0.48, 0], [1, 0]) };

function build(fx: Fx) {
  const { count, radius, drop, charm, swing, drift, wire, turns } = fx.p as
    Record<'count' | 'radius' | 'drop' | 'charm' | 'swing' | 'drift' | 'wire' | 'turns', number>;
  const phase = fx.rand.angle();
  const calm = fx.reduced;
  const n = Math.round(count);
  const weight = Math.sqrt(fx.intensity);
  const pivot = 2.53;
  const arms = Array.from({ length: n }, (_, i) => {
    const offset = TAU * i / n;
    const length = radius * (i % 2 ? 0.81 : 1);
    const thread = drop * (0.66 + 0.32 * ((i * 2) % 5) / 2) + fx.rand.range(-0.05, 0.05);
    const size = charm * fx.rand.range(0.92, 1.09) * (0.8 + 0.2 * weight);
    const cut = i % 3;
    const sprite = (['star', 'disc', 'diamond'] as const)[cut]!;
    const color = (['accent', 'primary', 'secondary'] as const)[cut]!;
    // One rotating joint drives the wire, its weight and the projection of that weight.
    function pose(u: number) {
      const t = TAU * u;
      const a = phase + offset + (calm ? 0.085 * Math.sin(t) : t * Math.round(turns) + 0.13 * Math.sin(t));
      const lean = swing * (calm ? 0.12 : 1) * Math.sin(2 * t + offset + phase);
      const x = length * Math.cos(a);
      const z = length * Math.sin(a);
      const y = pivot - 0.18 + 0.17 * z;
      const dx = thread * Math.sin(lean) * Math.sin(a);
      const dz = -thread * Math.sin(lean) * Math.cos(a);
      const h = thread * Math.cos(lean);
      const turn = 0.28 * Math.sin(a + lean) + lean;
      return { x, z, y, dx, dz, h, turn, cx: x + dx, cy: y - h, cz: z + dz };
    }
    return { pose, size, cut, sprite, color };
  });

  const floorWidth = radius + charm * 1.45 + drift * 0.52 + 0.28;
  fx.shape(mobileLight, {
    name: 'skylight', space: 'ground', size: [floorWidth, 0.58],
    close: { size: keys([0, 1], [0.4, 0.97], [0.84, 0], [1, 0]) },
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { power: Math.min(1.4, weight) },
  });
  for (const { pose, size, cut } of arms) {
    fx.shape(mobileShade, {
      name: 'shadows', space: 'ground', close, glow: 0,
      pos: u => {
        const { cx, cy, cz } = pose(u);
        const light = 0.48 + (calm ? 0.05 : 0.44) * Math.sin(TAU * u + phase);
        return [cx + drift * light * cy * 0.5, cz * 0.22];
      },
      size: [size * 1.55, size * 0.76], rot: u => -0.45 * pose(u).turn,
      color: fx.recoloured('shadows', true) ? 'primary' : 'dark', color2: 'secondary', p: { cut },
    });
  }

  // The pen places the joints in depth. Subdivide each spar so it recedes from the hub to its eyelet.
  fx.sim({
    name: 'frame', init: () => 0, step() {},
    draw(_, pen, time, io) {
      const k = io.stopped ? Math.max(0, 1 - io.sinceStop / 0.34) : 1;
      if (!k) return;
      const line = wire * k * weight * (1 + fx.look.edge * 0.58);
      pen.mark({ x: 0, y: pivot + 0.23, z: 0, size: line, aspect: 0.23 / line, rot: Math.PI / 2, sprite: 'square', color: 'primary' });
      pen.mark({ x: 0, y: pivot + 0.49, z: 0, size: 0.097 * k, sprite: 'ring', color: 'accent' });
      for (const { pose } of arms) {
        const { x, y, z, dx, dz, h } = pose(time / period);
        const steps = 8;
        for (let j = 0; j < steps; j++) {
          const s = (j + 0.5) / steps;
          const slope = y - pivot + 0.34 * (1 - 2 * s);
          pen.mark({ x: x * s, y: pivot + s * (y - pivot) + 0.34 * s * (1 - s), z: z * s * depth,
            size: line, aspect: Math.hypot(x, slope) / (2 * steps * line) + 0.6 + fx.look.edge * 1.1,
            rot: Math.atan2(slope, x), sprite: 'square', color: 'primary' });
        }
        pen.mark({ x, y, z: z * depth, size: line * 2.6, sprite: 'disc', color: 'accent' });
        pen.mark({ x: x + dx / 2, y: y - h / 2, z: (z + dz / 2) * depth, size: line * 0.63,
          aspect: Math.hypot(h, dx) / (1.26 * line), rot: Math.atan2(-h, dx), sprite: 'square', color: 'core' });
      }
      pen.mark({ x: 0, y: pivot, z: 0, size: 0.115 * k, sprite: 'disc', color: 'secondary' });
      pen.mark({ x: 0, y: pivot, z: 0, size: 0.057 * k, sprite: 'diamond', color: 'core' });
    },
  });
  fx.sim({
    name: 'pendants', init: () => 0, step() {},
    draw(_, pen, time, io) {
      const k = io.stopped ? Math.max(0, 1 - (io.sinceStop / 0.36) ** 2) : 1;
      if (!k) return;
      const order = arms.map(arm => ({ ...arm, ...arm.pose(time / period) })).sort((a, b) => a.cz - b.cz);
      for (const { cx, cy, cz, turn, size, sprite, color, cut } of order) {
        const r = size * k * (1 + cz * 0.09);
        const point = { x: cx, y: cy, z: cz * depth, rot: turn };
        pen.mark({ ...point, sprite, color, size: r });
        pen.mark({ ...point, sprite: cut === 1 ? 'star' : 'diamond', size: r * (cut === 1 ? 0.65 : 0.4), color: 'core' });
        pen.mark({ ...point, sprite: 'disc', size: r * 0.125, color });
      }
    },
  });
  fx.sound('sparkle', { volume: 0.14, pitch: 1.25 });
}

export default defineEffect({
  id: 'shadow.spinning-mobile', title: 'Spinning mobile casting drifting shadows', category: 'shadow',
  use: 'Place at floor level below a hanging nursery mobile to cast moving shapes across a patch of light.',
  find: {
    en: ['spinning mobile casting drifting shadows', 'rotating crib mobile', 'hanging stars turning in a breeze', 'dancing pendant shadows'],
    zh: ['旋转吊饰投下飘移的影子', '婴儿床旋转挂饰', '悬挂星星的投影', '随风转动的吊饰'],
  },
  events: ['ambient.dust'], kind: 'shadow', objects: [],
  timing: 'loop', duration: period, attack: 0, release: 0.5, center: [0, 1.3], extent: 2.05, extentMax: 2.65,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of arms carrying pierced ornaments.' },
    radius: { default: 1.12, min: 0.77, max: 1.42, about: 'Reach of the longest spar from the hub.' },
    drop: { default: 0.96, min: 0.67, max: 1.12, about: 'Base length of the staggered threads.' },
    charm: { default: 0.235, min: 0.16, max: 0.31, about: 'Radius of a hanging ornament before perspective.' },
    swing: { default: 0.15, min: 0.025, max: 0.31, about: 'Sideways swing of each hanging thread in radians.' },
    drift: { default: 0.34, min: 0.06, max: 0.65, about: 'How far the shadows slip sideways as the light moves.' },
    wire: { default: 0.021, min: 0.014, max: 0.036, about: 'Half thickness of the curved support arms.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole rotations of the mobile per six seconds.' },
  },
  variants: {
    nursery: { about: 'Three big pastel shapes hang low over a cot.', colors: ['#72c6d0', '#d57295', '#ffcf69'], params: { count: 3, drop: 1.1, charm: 0.3, swing: 0.06 } },
    drafty: { about: 'A brisk draft sends seven small pendants whirling on long arms.', params: { count: 7, turns: 2, swing: 0.28, radius: 1.4, charm: 0.18 } },
    dusk: { about: 'A compact copper mobile casts long evening shadows.', colors: ['#ed9147', '#924f8c', '#ffdf89'], params: { radius: 0.83, drift: 0.65, drop: 0.7, wire: 0.032 } },
    hideRack: {
      about: 'Four broad tan hides hang low from a thick frame, swaying in a yard breeze so their shadows drift far.',
      colors: ['#bf8142', '#653a1e', '#e6bd76'], speed: 0.85, glow: 0.4,
      params: { count: 4, radius: 1.04, drop: 1.08, charm: 0.31, swing: 0.3, drift: 0.65, wire: 0.034 },
      parts: { shadows: { colors: ['#2e1c10', '#4a2f1b'] } },
    },
  },
  build, reduced: build,
});
