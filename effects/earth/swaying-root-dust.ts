import { defineEffect, keys } from '../../core/index.ts';

const duration = 2.9;
const woodTime = 2.76;
type Point = [number, number, number];

export default defineEffect({
  id: 'earth.swaying-root-dust', category: 'earth', title: 'Swaying roots shedding fine dust',
  use: 'Place at the underside of a disturbed bank or cave ceiling to let its hanging roots swing and shed dry soil.',
  find: {
    en: ['swaying roots shedding fine dust', 'dangling tree roots shaking loose powder', 'dust sifting from swinging rootlets', 'hanging roots stirred by a tremor'],
    zh: ['摇摆的树根抖落细尘', '悬垂的根须落灰', '洞顶树根晃动洒下尘土', '根系震落粉尘'],
  },
  events: ['land.heavy', 'hit.heavy'], timing: 'once', duration,
  kind: 'debris', objects: ['roots', 'rootlets'], elemental: true,
  center: [0, -1.55], extent: 2.12, extentMax: 3,
  params: {
    span: { default: 1.18, min: 0.76, max: 1.47, about: 'Half span of the woody overhang.' },
    length: { default: 1.91, min: 1.23, max: 2.32, about: 'Drop of the longest taproot below the overhang.' },
    girth: { default: 0.19, min: 0.12, max: 0.28, about: 'Width of the roots where they leave the bank.' },
    swing: { default: 0.55, min: 0.18, max: 0.81, about: 'Sideways travel of a hanging tip from its resting position.' },
    period: { default: 1.38, min: 1.05, max: 1.65, about: 'Seconds for a root to swing out and back.' },
    count: { default: 31, min: 12, max: 51, about: 'Fine particles released by a fork on each turn.' },
    grain: { default: 0.039, min: 0.026, max: 0.058, about: 'Radius of the larger specks in the falling powder.' },
    scatter: { default: 0.46, min: 0.21, max: 0.75, about: 'Speed at which dry dust fans out from the wood.' },
    weight: { default: 4.7, min: 2.9, max: 6.1, about: 'Downward acceleration of loose soil.' },
  },
  variants: {
    tremor: { about: 'A sharp tremor shakes a thick fall of ochre soil from stout roots.', colors: ['#cd8448', '#633322', '#f8ce82', '#ffefca'], params: { swing: 0.79, period: 1.08, girth: 0.26, weight: 6, count: 49 } },
    cobwebThin: { about: 'Long pale root hairs drift gently and shed a faint veil of powder.', colors: ['#b8c5aa', '#595e59', '#f0da9c'], params: { girth: 0.125, length: 2.27, swing: 0.26, period: 1.61, weight: 3.1, grain: 0.03 } },
    dryTuft: { about: 'A short narrow tuft sprinkles a few coarse flecks close together.', params: { span: 0.8, length: 1.29, scatter: 0.24, grain: 0.054, count: 14, swing: 0.32 }, speed: 1.23 },
  },
  build(fx) {
    const { span, length, girth, swing, period, count, grain, scatter, weight } = fx.p as Record<
      'span' | 'length' | 'girth' | 'swing' | 'period' | 'count' | 'grain' | 'scatter' | 'weight', number>;
    const strength = Math.sqrt(fx.intensity);
    const width = girth * Math.sqrt(strength);
    const amplitude = swing * (fx.reduced ? 0.19 : 1);
    const drift = scatter * (fx.reduced ? 0.5 : 1);
    const gravity = weight * (fx.reduced ? 0.58 : 1);
    const omega = 2 * Math.PI / period;
    const salt = fx.rand.range(-0.55, 0.55);
    const appear = keys([0, 0], [0.055, 1], [0.73, 1], [0.84, 0.78], [0.96, 0]);
    const dustSize = keys([0, 0.35], [0.12, 1], [0.55, 0.92], [0.85, 0.53], [1, 0]);
    const radius = grain * Math.sqrt(strength) * (fx.look.theme.pixel > 0 ? 0.61 : 1.02 + 0.57 * fx.look.edge);
    const bank = (x: number): Point => [x * span, 0.09 * Math.cos(4 * x + salt) + 0.039 * Math.sin(11 * x), 0.18 * Math.sin(4 * x + salt)];
    // Ribbons take the front projection; the dust pockets retain the full depth of each joint.
    const front = ([x, y]: Point): [number, number] => [x, y];
    const pockets: Array<() => void> = [];
    for (let i = 0; i < 4; i++) {
      const lane = [-0.76, 0.27, 0.75, -0.24][i]!;
      const side = Math.sign(lane);
      const [x0, y0, z0] = bank(lane);
      const drop = length * [0.69, 0.83, 0.58, 1][i]! * fx.rand.range(0.94, 1.04);
      const depth = fx.rand.range(-0.41, 0.41);
      const phase = fx.rand.range(-0.31, 0.31) + 0.56 * lane;
      const twist = fx.rand.range(0, Math.PI * 2);
      const base = width * (1.2 - 0.44 * Math.abs(lane));
      const root = (s: number, u: number): Point => {
        const angle = omega * u * woodTime + phase - 0.89 * s + 0.64;
        const arc = amplitude * s * (0.44 + 0.56 * s) * (1 - 0.47 * u) * Math.sin(angle);
        const kink = s * (1 - s) * (0.4 * Math.sin(9 * s + twist) + 0.1 * Math.sin(22 * s + twist));
        return [x0 + side * span * 0.19 * s + kink + arc,
          y0 - drop * s + 0.26 * arc * arc + 0.033 * Math.sin(13 * s) * s,
          z0 + depth * s + 0.35 * amplitude * s * Math.cos(angle) + 0.08 * Math.sin(8 * s)];
      };
      const taper = (s: number) => (1 - 0.96 * s) * (1 + 0.14 * Math.sin(s * 25 + twist) + 0.32 * Math.exp(-10 * s));
      fx.ribbon({ dur: woodTime, name: 'roots', segments: 32, path: (s, u) => front(root(s, u)), width: u => base * appear(u), taper,
        color: ['secondary', 'secondary', 'primary', 'primary', 'accent'], glow: 0 });
      fx.ribbon({ dur: woodTime, name: 'roots', segments: 32, path: (s, u) => {
        const [x, y] = root(s, u);
        return [x - base * taper(s) * (0.21 + 0.08 * Math.sin(12 * s + twist)), y];
      }, width: u => base * 0.26 * appear(u), taper, color: ['primary', 'accent', 'primary'], glow: 0 });

      for (let j = 0; j < 3; j++) {
        const joint = 0.2 + 0.24 * j + fx.rand.range(-0.055, 0.055);
        const dir = j === 1 ? -side : side;
        const reach = span * dir * fx.rand.range(0.16, 0.31);
        const fall = drop * fx.rand.range(0.24, 0.43);
        const dz = fx.rand.range(-0.23, 0.23);
        const fork = (s: number, u: number): Point => {
          const [x, y, z] = root(joint, u);
          const wave = Math.sin(omega * woodTime * u + phase - joint - 0.53 * s + 0.62);
          return [x + reach * (s + 0.18 * Math.sin(5.8 * s)) + amplitude * s * wave * 0.33,
            y - fall * s + 0.045 * Math.sin(7 * s) * dir, z + dz * s + 0.065 * wave * s];
        };
        fx.ribbon({ dur: woodTime, name: 'rootlets', segments: 15, path: (s, u) => front(fork(s, u)),
          width: u => base * (0.51 - 0.09 * j) * appear(u), taper: s => (1 - s) * (1 + 0.13 * Math.sin(14 * s)),
          color: ['secondary', 'primary', 'accent'], glow: 0 });

        // Release on the turn, not from a static box. Later swings shed less soil.
        const turn = (Math.PI * (j + 0.5) - phase + joint - 0.34) / omega;
        const emit = 0.22 + 0.05 * Math.sin(twist + j);
        const at = Math.max(0.08, turn - emit * 0.5);
        const pocket = fork(0.58, turn / woodTime);
        const origin = { shape: 'sphere', at: pocket, r: base * 0.62 } as const;
        const quantity = count * fx.intensity * (1.23 - 0.24 * j);
        const life = Math.min(0.89, Math.sqrt(3.45 / weight), duration - at - emit - 0.16);
        pockets.push(() => fx.field({ name: 'dust', at, from3d: origin, sprite: 'mote', count: quantity, emit,
          life: [life * 0.69, life], drag: 0.77, gravity, speed: [0.05, drift], dragZ: 0.55,
          flow: { strength: drift * 0.28, z: drift * 0.22, scale: 0.42 }, size: [radius * 0.55, radius * 1.24],
          sizeOver: dustSize, alphaOver: keys([0, 0.52], [0.09, 1], [0.51, 0.96], [1, 0]),
          color: ['accent', 'primary', 'accent', 'secondary'], glow: 0.1 }));
        // Only one soil pocket opens into a soft puff on each swing.
        if (i === [3, 1, 0][j]!) pockets.push(() => fx.field({
          name: 'powder', at: at + 0.036, from3d: origin, sprite: 'puff', count: quantity * 0.32, emit: emit * 0.83,
          life: [life * 0.57, life * 0.91], speed: [drift * 0.31, drift * 1.12], drag: 1.15, gravity: gravity * 0.58,
          spin: [-2, 2], size: [radius * 1.1, radius * (1.7 + fx.look.edge)], sizeOver: keys([0, 0.25], [0.46, 1], [1, 0]),
          alphaOver: keys([0, 0], [0.19, 0.41], [0.54, 0.27], [1, 0]), color: ['primary', 'secondary'], glow: 0 }));
      }
    }
    fx.ribbon({ dur: woodTime, name: 'roots', segments: 36, path: s => front(bank(2 * s - 1)),
      width: u => width * 1.6 * appear(u), taper: s => Math.pow(Math.sin(Math.PI * s), 0.46) * (1 + 0.17 * Math.sin(26 * s + salt)),
      color: ['primary', 'secondary', 'secondary', 'primary', 'secondary'], glow: 0 });
    // Keep the woody ribbons together in a single batch behind all falling soil.
    for (const emitPocket of pockets) emitPocket();
    fx.sound('sweep', { at: period * 0.22, pitch: 0.82, volume: 0.15 });
    fx.sound('sweep', { at: period * 0.73, pitch: 1.15, volume: 0.09 });
  },
});
