import { defineEffect, ease, TAU, type Fx } from '../../core/index.ts';

type Knob = 'length' | 'width' | 'swing' | 'gusts' | 'twist' | 'lag' | 'binding' | 'clasp';
const period = 6;
const release = 0.56;
const pin = 3.18;

function suspended(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { length, width, swing, gusts, twist, lag, binding, clasp } = fx.p as Record<Knob, number>;
    const phase = fx.rand.angle();
    const side = fx.rand.sign();
    const crosswind = fx.rand.range(0.38, 0.61);
    const force = (calm ? 0.14 : 1) * Math.min(1.2, Math.sqrt(fx.intensity));
    const cycles = calm ? 1 : Math.round(gusts);

    // Sample the same inextensible strip for each trim pass. Each cross section
    // follows the previous one by a fixed arc length, not a fixed vertical drop.
    for (const name of ['binding', 'webbing', 'stitching', 'clasp'] as const) {
      fx.sim({
        name,
        init: () => 0,
        step() {},
        draw(_, pen, t, io) {
          const open = 1 - ease.smooth(Math.min(1, io.sinceStop / (release * 0.72)));
          if (open <= 0) return;
          const w = width * open;
          if (name === 'clasp') {
            const r = w * clasp;
            pen.mark({ sprite: 'square', x: 0, y: pin, z: 0, size: r * 0.21, aspect: 3.1, color: 'secondary' });
            pen.mark({ sprite: 'square', x: 0, y: pin + 0.06 * r, z: 0.04 * r, size: r * 0.095, aspect: 5.7, color: 'accent' });
            for (const d of [-1, 1]) {
              pen.mark({ sprite: 'disc', x: d * r * 0.45, y: pin, z: r * 0.08, size: r * 0.08, color: 'core' });
            }
            return;
          }
          const time = TAU * t / period;
          const beat = cycles * time + phase;
          const push = 0.22 * Math.tanh(io.wind / 18);
          const weight = Math.atan2(1, 0.5 + Math.max(0, io.gravity)) / Math.atan2(1, 1.5);
          const drive = swing * force * weight;
          // Tension rises as the strap nears horizontal, without locking its angle.
          const arc = drive / Math.sqrt(1 + drive * drive) * (0.84 + 0.16 * Math.cos(time - phase));
          const n = Math.ceil(length * 12);
          const ds = open * length / n;
          let x = 0, y = pin;
          for (let i = 0; i < n; i++) {
            const s = (i + 0.5) / n;
            const a = beat - lag * s * s;
            const bend = push + arc * ((0.62 + 0.46 * s) * Math.sin(a) + 0.22 * s * Math.sin(2 * a + phase));
            const lean = side * crosswind * arc * (0.6 + s) * Math.cos(a + 0.4);
            const turn = side * twist * force * s * Math.sin(a + 0.9) + lean * s * 0.34;
            // Twist the warp threads around the load-bearing centreline. A flat
            // view sees the projected width; the two selvages wind in opposite
            // directions in depth and meet at the fixed pin.
            const dx = ds * Math.sin(bend);
            const dy = -ds * Math.cos(bend);
            const cx = x + dx / 2, cy = y + dy / 2;
            x += dx; y += dy;
            const breadth = w * Math.cos(turn);
            const reach = ds * Math.min(1.85, 1.04 + 0.66 * Math.min(i, n - 1 - i));
            if (name === 'binding' || name === 'webbing') {
              const face = name === 'webbing';
              const size = breadth * (face ? 0.5 - binding : 0.5);
              pen.mark({ sprite: 'square', x: cx, y: cy, z: 0,
                rot: bend - Math.PI / 2, size, aspect: reach / size,
                color: face ? 'primary' : 'secondary', glow: 0 });
              // Split the face into two warp bands whose centres follow the
              // same rolled cross section as the outer binding.
              for (const d of [-1, 1]) {
                const seam = d * w * (face ? (0.5 - binding) / 2 : 0.5 - binding / 2);
                const offset = seam * Math.cos(turn);
                const radius = face ? size * 0.55 : binding * w * 0.62;
                pen.mark({ sprite: 'square', x: cx + offset * Math.cos(bend), y: cy + offset * Math.sin(bend),
                  z: seam * Math.sin(turn), rot: bend - Math.PI / 2, size: radius, aspect: reach / radius,
                  color: face ? 'primary' : d === -1 ? 'accent' : 'secondary', glow: 0 });
              }
            } else {
              const edge = breadth * (0.5 - binding * 0.6);
              pen.mark({ sprite: 'square', x: cx - edge * Math.cos(bend), y: cy - edge * Math.sin(bend),
                z: 0, size: breadth * binding * 0.45,
                aspect: reach / (breadth * binding * 0.45), rot: bend - Math.PI / 2, color: 'accent', glow: 0 });
              if (i === 1 || i === n - 2 || i === n - 4) {
                pen.mark({ sprite: 'square', x: cx, y: cy, z: 0, size: ds * 0.54,
                  rot: bend, aspect: breadth * 0.45 / (ds * 0.54), color: i === n - 4 ? 'core' : 'accent', glow: 0 });
              }
            }
          }
        },
      });
    }
    fx.sound('wind', { loop: true, volume: 0.11, pitch: 1.08 });
  };
}

export default defineEffect({
  id: 'wind.hanging-strap', title: 'Hanging strap swaying in a breeze', category: 'wind',
  use: 'Place beneath an overhead rail or loose pack tie, with the strap fixed 3.18 units above the origin and its loose end free to swing.',
  find: {
    en: ['hanging strap swaying in breeze', 'dangling flat strap', 'loose webbing fluttering in wind', 'swinging belt end', 'windblown tie down strap'],
    zh: ['微风中摇摆的吊带', '垂下的扁带', '随风摆动的织带', '晃动的背包带', '飘动的绑带'],
  },
  kind: 'strips', objects: ['clasp'], events: ['weather.storm'],
  timing: 'loop', duration: period, release, center: [0, 1.7], extent: 1.86, extentMax: 2.36,
  params: {
    length: { default: 2.96, min: 1.85, max: 3.12, about: 'Length of webbing from the clasp to the cut end in units.' },
    width: { default: 0.41, min: 0.26, max: 0.56, about: 'Full width of the flat strap before it twists.' },
    swing: { default: 0.49, min: 0.13, max: 0.69, about: 'Swing angle in radians under the strongest breeze.' },
    gusts: { default: 2, min: 1, max: 4, about: 'Whole swings of the loose end per six seconds.' },
    twist: { default: 0.68, min: 0.12, max: 0.98, about: 'How far the free end turns edge-on in radians.' },
    lag: { default: 1.16, min: 0.28, max: 2.25, about: 'Delay in radians from the pin to the tip as a bend travels down.' },
    binding: { default: 0.18, min: 0.11, max: 0.29, about: 'Fraction of the width taken by each bound edge.' },
    clasp: { default: 1.12, min: 0.88, max: 1.55, about: 'Size of the fixed clamp relative to the webbing.' },
  },
  variants: {
    packTab: { about: 'A short broad pull tab with a heavy clamp for a backpack.', params: { length: 1.92, width: 0.52, clasp: 1.4, lag: 0.4 }, colors: ['#bf7141', '#542b23', '#f5cc86'] },
    safetyBelt: { about: 'A wide orange restraint that moves slowly under its own weight.', params: { width: 0.55, gusts: 1, twist: 0.22, swing: 0.22 }, colors: ['#fe6926', '#302835', '#fff2b9'] },
    looseTie: { about: 'A narrow tie whips and twists in a stronger crosswind.', params: { width: 0.27, gusts: 3, swing: 0.67, twist: 0.95, lag: 2.04 }, colors: ['#35bfae', '#143961', '#ffcc61'] },
  },
  build: suspended(false), reduced: suspended(true),
});
