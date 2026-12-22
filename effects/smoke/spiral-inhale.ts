import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';

type Knobs = 'reach' | 'radius' | 'turns' | 'width' | 'count' | 'draw' | 'profileSize';

function build(fx: Fx<Knobs>) {
  const { reach, radius, turns, width, count, draw, profileSize } = fx.p as Record<Knobs, number>;
  const flat = fx.look.solid > 0;
  const calm = !!fx.reduced;
  const weight = 0.68 + 0.32 * Math.sqrt(fx.intensity);
  const phase = (fx.rand.next() - 0.5) * 0.84;
  const volume = radius * weight;
  const length = reach * (calm ? 0.79 : 1);
  const life = 1.32;
  // The stream is a cone viewed slightly end-on. Its near side folds back in x,
  // so the coils overlap instead of reading as a travelling sine wave.
  const coil = (t: number, u: number, offset: number): [number, number] => {
    const angle = TAU * (t * turns + (calm ? 0 : u * 0.62)) + phase + offset;
    const r = volume * t * (calm ? 0.49 : 0.83);
    return [length * t + 0.61 * r * Math.cos(angle), 0.15 * t + r * Math.sin(angle)];
  };
  const pull = (u: number) => Math.pow(u, draw);
  const envelope = keys([0, 0], [0.16, 1], [0.52, 0.96], [0.81, 0.6], [1, 0]);
  const pinch = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.64);

  for (const side of [1, -1]) {
    const offset = side > 0 ? 0 : Math.PI;
    fx.ribbon({
      name: side > 0 ? 'spiral' : 'undertow', dur: life, segments: 64,
      path: (s, u) => coil((1 - s) * (1 - pull(u)), u, offset),
      width: u => width * weight * envelope(u) * (side > 0 ? 1 : 0.6),
      taper: s => (0.12 + 0.88 * pinch(s)) * (1.16 - 0.46 * s),
      color: side > 0 ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'primary'],
      alpha: flat ? 1 : 0.58, glow: 0.09,
    });
  }

  // A bank breaks into successively smaller rolls. The nearest ones are
  // swallowed first and each following roll pinches down at the same point.
  const rolls = Math.max(3, Math.round(count * weight));
  for (let i = 0; i < rolls; i++) {
    const f = i / (rolls - 1);
    const start = 0.96 - 0.58 * f;
    const offset = (fx.rand.next() - 0.5) * 0.86;
    const size = volume * (0.95 - 0.52 * f) * (0.86 + 0.26 * fx.rand.next());
    const dur = life * Math.pow(start, 1 / draw);
    const scale = (u: number) => size * ease.out(Math.min(1, u * 6)) * Math.pow(1 - pull(u), 0.84);
    fx.volume({
      name: 'cloud', dur, material: 'ice', fallback: billow,
      thickness: u => (0.98 - 0.24 * f) * (1 - 0.45 * pull(u)),
      density: 1.32, turbulence: 0.78, flow: calm ? 0 : 0.34,
      pos: u => coil(start * (1 - pull(u)), u * dur / life, offset),
      size: [u => scale(u) * 1.18, u => scale(u) * 0.9],
      rot: u => offset + (calm ? 0 : 1.13 * u),
      color: 'core', color2: i % 2 ? 'accent' : 'primary', color3: 'secondary',
      p: { age: u => 0.52 - 0.39 * u, light: u => 2.2 - u, relief: 0.75 },
      alpha: flat ? 1 : 0.73, glow: 0.04,
    });
  }
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'filaments', at: 0.07, dur: life, segments: 56,
      path: (s, u) => coil((1 - pull(u)) * (1 - s) * 0.98, u + 0.07 / life, side * 1.18),
      width: u => width * weight * 0.64 * envelope(u), taper: s => 0.24 + 0.76 * pinch(s),
      color: ['accent', 'core', 'primary'], alpha: flat ? 1 : 0.86, glow: 0.28,
    });
  }

  // The origin sits between the lips; only the jaw moves with the intake.
  const show = keys([0, 0], [0.11, 1], [0.84, 1], [1, 0]);
  const gape = (u: number) => 0.035 + 0.092 * envelope(u);
  const strokes: [number, number][][] = [
    [[-0.53, 1.18], [-0.28, 0.98], [-0.23, 0.62], [0.12, 0.34], [0.09, 0.28], [-0.12, 0.24], [-0.1, 0.16], [0.03, 0.1], [-0.04, 0.065], [-0.35, 0.11]],
    [[-0.35, 0.08], [-0.03, 0.04], [0, -0.035], [-0.15, -0.1], [-0.14, -0.28], [-0.25, -0.38], [-0.68, -0.34], [-1.04, -0.12]],
    [[-0.93, 0.74], [-0.72, 0.65], [-0.52, 0.66], [-0.43, 0.73]],
  ];
  for (let i = 0; i < strokes.length; i++) {
    const points = strokes[i]!;
    fx.ribbon({
      name: 'profile', dur: 1.37, segments: (points.length - 1) * 4,
      path: (s, u) => {
        const q = s * (points.length - 1);
        const j = Math.min(points.length - 2, Math.floor(q));
        const [x, y] = points[j]!;
        const [xx, yy] = points[j + 1]!;
        const jaw = i === 1 ? gape(u) * (1 - s * s) : 0;
        return [profileSize * (x + (xx - x) * (q - j)), profileSize * (y + (yy - y) * (q - j) - jaw)];
      },
      width: u => profileSize * show(u) * (i === 2 ? 0.12 : 0.158), taper: s => 0.22 + 0.78 * pinch(s) ** 0.55,
      color: i === 2 ? 'accent' : ['primary', 'core', 'accent', 'primary'], glow: 0.16,
    });
  }
  fx.sound('whoosh', { at: 0.16, volume: 0.27, pitch: 0.77 });
}

export default defineEffect({
  id: 'smoke.spiral-inhale', title: 'Spiralling breath cloud', category: 'smoke',
  use: 'Anchor between the lips of a right-facing character drawing a cloud of cold breath back into their mouth; hide the profile over character art.',
  find: {
    en: ['breath cloud spirals into mouth', 'inhale cold mist', 'breathing fog back in', 'suck in a corkscrew of vapour', 'reverse exhale'],
    zh: ['雾气旋转吸入口中', '吸入白气', '吸气漩涡', '寒气倒流', '吸回呼出的雾气'],
  },
  timing: 'once', duration: 1.52, center: [1.15, 0.1], extent: 2.66, extentMax: 3.65,
  events: ['pickup.powerup'], kind: 'vapour', objects: ['profile'], elemental: true,
  params: {
    reach: { default: 2.52, min: 1.85, max: 3.1, about: 'Distance from the lips to the outer coil.' },
    radius: { default: 0.92, min: 0.62, max: 1.18, about: 'Radius of the mist bank and its broadest turn.' },
    turns: { default: 1.68, min: 1.08, max: 2.25, about: 'Number of turns along the funnel of breath.' },
    width: { default: 0.24, min: 0.14, max: 0.37, about: 'Thickness of the twisting strands of vapour.' },
    count: { default: 7, min: 4, max: 11, about: 'Number of rolling tufts in the breath cloud.' },
    draw: { default: 1.52, min: 0.95, max: 2.35, about: 'How long the cloud hangs before accelerating into the mouth.' },
    profileSize: { default: 1, min: 0.75, max: 1.28, about: 'Size of the face outline around the mouth anchor.' },
  },
  variants: {
    gasp: { about: 'A short, quick gulp pulls a few thin wisps into the mouth.', speed: 1.46, params: { reach: 1.87, count: 4, radius: 0.65, draw: 1, turns: 1.15 } },
    deepBreath: { about: 'A long blue bank of frost rolls in slowly on a deep breath.', colors: ['#9edaef', '#426ba6', '#c8f9ff'], speed: 0.78, params: { reach: 3, radius: 1.14, count: 10, draw: 2.15, width: 0.32 } },
    soulDraw: { about: 'A tight violet double curl draws spirit mist into an existing character.', colors: ['#ab86ff', '#633aae', '#5effd6'], parts: { profile: { off: true } }, params: { turns: 2.22, width: 0.35, radius: 0.78 } },
    frostStreaks: { about: 'Thin icy wisps streak straight into a wall vent with no face and no rolling cloud.', colors: ['#dff9ff', '#7fc8ff', '#b8f2ff'], speed: 1.32, parts: { cloud: { off: true }, profile: { off: true } }, params: { reach: 2.95, radius: 0.7, turns: 1.08, width: 0.22, draw: 1, count: 4 } },
  },
  build, reduced: build,
});
