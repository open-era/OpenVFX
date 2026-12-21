import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';
import { hoverflyBody, hoverflyEyes, hoverflyWings } from '../../shapes/hoverfly-settle.ts';

const duration = 2.8;

function smooth(t: number) {
  const x = clamp01(t);
  return x*x*(3 - 2*x);
}

function build(fx: Fx) {
  const { size, tilt, sway, cycles, settle, beat, span, chord, length, stripes } = fx.p as
    Record<'size' | 'tilt' | 'sway' | 'cycles' | 'settle' | 'beat' | 'span' | 'chord' | 'length' | 'stripes', number>;
  const calm = fx.reduced;
  const radius = size * fx.rand.range(0.965, 1.035) * Math.pow(fx.intensity, 0.22);
  const phase = fx.rand.range(-0.32, 0.32);
  const side = fx.rand.next() < 0.5 ? -1 : 1;
  const stroke = fx.rand.angle();
  const feeler = fx.rand.range(0.18, 0.27);
  const envelope = (u: number) => smooth(u/0.072) * smooth((0.983-u)/0.135);
  const scale = (u: number) => radius * envelope(u);
  // Damping ends completely before the hold. The wings keep working after the last correction.
  const balance = (u: number) => (u*duration - 0.15) / settle;
  const damping = (u: number) => side * (1-smooth(balance(u))) * (calm ? 0.16 : 1);
  const turn = (u: number) => phase + TAU * cycles * balance(u) * (calm ? 0.55 : 1);
  const bank = (u: number) => tilt * damping(u) * Math.cos(turn(u));
  const planar = (u: number): Vec2 => {
    const angle = turn(u);
    return [radius * sway * damping(u) * Math.cos(angle-0.58),
      radius * sway * 0.34 * Math.abs(damping(u)) * Math.sin(2*angle-0.9)];
  };
  // 3D staging: the hoverfly stands upright in the scene and its rocking traces a shallow ellipse
  // in x and depth, so the balance correction happens in space rather than on a card. The wings sit
  // behind the thorax, the body on the centre plane and the eyes in front, and the wingbeat trails
  // bow through depth around them. The flat view ignores z and facing, so the 2D projection keeps
  // every position, size, colour and timing.
  const lean = (u: number) => radius * sway * 0.62 * damping(u) * Math.sin(turn(u) - 0.58);
  const place = (offset: number) => (u: number): Vec3 => {
    const [x, y] = planar(u);
    return [x, y, lean(u) + radius * offset * envelope(u)];
  };
  const flap = (u: number) => Math.sin(stroke + TAU * u * duration * beat * (calm ? 0.28 : 1));
  const sweep = (u: number) => 0.36 + (calm ? 0.046 : 0.305) * flap(u);
  const common = { dur: duration, size: scale, rot: bank, facing: 'upright' as const };

  for (const sign of [-1, 1]) {
    fx.ribbon({ name: 'air', dur: duration, segments: 14, color: ['secondary', 'primary', 'accent'],
      path: (s, u) => {
        const a = sign * (sweep(u) - 0.49 + 0.63*s) + bank(u);
        const r = scale(u) * (span + 0.155 + 0.018*Math.sin(Math.PI*s));
        const [x, y] = planar(u);
        const z = lean(u) + radius * envelope(u) * (-0.06 + 0.13 * Math.sin(a - 0.35));
        return [x + sign*r*Math.cos(a), y + sign*r*Math.sin(a), z];
      },
      taper: s => Math.sin(Math.PI*s), glow: 0.22,
      alpha: u => smooth(u/0.085) * smooth((0.94-u)/0.105),
      width: u => scale(u) * (calm ? 0.021 : 0.042) * (1 + 0.6*Math.abs(damping(u))),
    });
  }
  fx.shape(hoverflyWings, { ...common, name: 'wings', pos: place(-0.065), facing: [0, 0.32, 1] as Vec3, color: 'accent', color2: 'secondary', color3: 'core',
    p: { span, sweep, chord: u => chord * (1 + (calm ? 0.025 : 0.16)*flap(u)) } });
  fx.shape(hoverflyBody, { ...common, name: 'body', pos: place(0), color: 'primary', color2: 'secondary', color3: 'core',
    p: { length, feeler, stripes: Math.round(stripes) } });
  fx.shape(hoverflyEyes, { ...common, name: 'eyes', pos: place(0.075), color: 'accent', color2: 'secondary', color3: 'core' });
  fx.sound('whoosh', { at: 0.04, volume: 0.18, pitch: 1.86 });
}

export default defineEffect({
  id: 'nature.hoverfly-settle', category: 'nature', title: 'Hoverfly rocks then steadies',
  use: 'Play at a flying insect’s resting point as it catches its balance in midair and holds a steady hover.',
  find: {
    en: ['hovering insect rocking then steadying', 'hoverfly regains balance', 'single bug wobbles in midair', 'bee settles into a hover', 'fluttering wings'],
    zh: ['悬停的昆虫摇晃后稳住', '食蚜蝇空中悬停', '蜜蜂左右摇摆后停稳', '飞虫振翅'],
  },
  timing: 'once', duration, extent: 1.48, extentMax: 2.08, kind: 'figure',
  events: ['spawn'], objects: ['body', 'eyes', 'wings'], elemental: true,
  params: {
    size: { default: 1, min: 0.68, max: 1.22, about: 'Overall scale of the insect and its rocking path.' },
    tilt: { default: 0.58, min: 0.2, max: 0.85, about: 'Initial bank in radians either side of upright.' },
    sway: { default: 0.26, min: 0.08, max: 0.43, about: 'Sideways travel of the thorax on the first swing.' },
    cycles: { default: 2.45, min: 1.45, max: 3.2, about: 'Number of rocking cycles during recovery.' },
    settle: { default: 1.62, min: 1.1, max: 2, about: 'Seconds from the first lean to a completely stable hover.' },
    beat: { default: 4.7, min: 2.6, max: 5.7, about: 'Wing beats per second, including during the hold.' },
    span: { default: 0.75, min: 0.56, max: 0.85, about: 'Length of each wing from its hinge.' },
    chord: { default: 0.205, min: 0.13, max: 0.255, about: 'Breadth of the wing membranes.' },
    length: { default: 0.6, min: 0.49, max: 0.77, about: 'Length of the striped abdomen.' },
    stripes: { default: 3, min: 2, max: 5, about: 'Number of bands along the abdomen.' },
  },
  variants: {
    bumblebee: { about: 'A round golden bee makes a slow, broad correction.', colors: ['#ffbc31', '#492242', '#9ce8fc'],
      params: { cycles: 1.55, length: 0.5, stripes: 2, chord: 0.25, sway: 0.36 } },
    gnat: { about: 'A tiny green gnat flicks its slender wings and quickly finds balance.', colors: ['#9ee678','#174c50','#afffea'],
      params: { size: 0.7, chord: 0.135, beat: 5.5, settle: 1.14, tilt: 0.37 } },
    gust: { about: 'A long striped fly banks sharply and takes longer to recover from a gust.',
      params: { tilt: 0.84, sway: 0.42, length: 0.75, stripes: 4, settle: 2, span: 0.82 } },
  },
  build, reduced: build,
});
