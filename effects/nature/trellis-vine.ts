import { defineEffect } from '../../core/index.ts';

type Fx = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 2.6;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
function smooth(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

function climb(fx: Fx, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const h = p.height! * k;
  const span = p.span! * k;
  const radius = p.radius! * k;
  const width = p.width! * k;
  const steps = 2 * Math.round(p.turns!);
  const finish = p.climb!;
  const open = (u: number) => smooth(u / 0.105);
  const close = (u: number) => 1 - smooth((u - 0.76) / 0.19);
  const growth = (u: number) => {
    const t = clamp((u - 0.025) / finish);
    return calm ? 1 : t + 0.045 * Math.sin(Math.PI * t);
  };
  const strength = (u: number) => close(u) * (calm ? smooth(u / 0.22) : 1);
  const support = (u: number) => open(u) * close(u);
  const trim = (u: number) => calm ? 1 : 1 - smooth((u - 0.82) / 0.13);

  // Slats sit behind the entire plant in 3D as well as 2D. Only the central cane interrupts its coils.
  const latticeZ = -radius * 1.2;
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'lattice', dur: duration * 0.95, segments: 4, color: 'secondary', glow: 0,
      tail: u => (1 - trim(u)) / 2, head: u => (1 + trim(u)) / 2,
      path: s => [side * span * (0.68 + 0.12 * s), h * (0.025 + 0.91 * s), latticeZ],
      width: u => 0.092 * k * support(u), taper: s => 0.8 + 0.2 * s,
    });
  }
  for (const row of [0.19, 0.5, 0.81]) {
    fx.ribbon({
      name: 'lattice', dur: duration * 0.95, segments: 4, color: 'secondary', glow: 0,
      tail: u => (1 - trim(u)) / 2, head: u => (1 + trim(u)) / 2,
      path: s => [(2 * s - 1) * span * (0.88 + 0.14 * row), h * row, latticeZ],
      width: u => 0.104 * k * support(u), taper: () => 1,
    });
  }

  // A half turn starts and ends at an outer tangent, forming a true 3D helix around the central cane.
  const sideAt = (i: number) => i % 2 === 0 ? -1 : 1;
  const level = (i: number) => h * (0.045 + 0.84 * i / steps);
  function turns(front: boolean) {
    const zSign = front ? 1 : -1;
    for (let i = front ? 0 : 1; i < steps; i += 2) {
      const head = (u: number) => clamp(growth(u) * steps - i);
      const x = (s: number) => sideAt(i) * radius * Math.cos(Math.PI * s);
      const z = (s: number) => zSign * radius * Math.sin(Math.PI * s);
      const weight = (u: number) => width * strength(u) * (1 - 0.31 * i / steps);
      fx.ribbon({
        name: 'vine', dur: duration * 0.95, segments: 16, head, glow: 0,
        path: s => [x(s), level(i + s), z(s)], width: weight, taper: () => 1,
        color: front ? ['good', 'primary', 'good'] : 'good',
      });
      if (front) {
        fx.ribbon({
          name: 'vine', dur: duration * 0.95, segments: 16, head, glow: 0,
          path: s => [x(s), level(i + s) + 0.022 * k, z(s) + 0.025 * k],
          width: u => 0.24 * weight(u), taper: s => Math.sin(Math.PI * s), color: 'core',
        });
      }
    }
  }
  turns(false);
  fx.ribbon({
    name: 'cane', dur: duration * 0.95, segments: 4, glow: 0, color: 'secondary',
    path: s => [0, s * h * 0.975, 0], width: u => p.cane! * k * support(u),
    taper: s => 1 - 0.23 * s,
  });
  fx.ribbon({
    name: 'cane', dur: duration * 0.95, segments: 4, glow: 0, color: 'accent',
    path: s => [-0.22 * p.cane! * k * (1 - 0.23 * s), s * h * 0.975, 0.03 * k],
    width: u => 0.28 * p.cane! * k * support(u),
  });
  turns(true);

  // A blade unfolds at each tangent once the shoot has reached it, fanned out slightly in Z.
  for (let i = 1; i <= steps; ++i) {
    const side = sideAt(i);
    const length = p.leaf! * k * (0.85 + 0.13 * Math.sin(i * 2.3) - 0.18 * i / steps);
    const shoot = (u: number) => calm ? strength(u) : smooth((growth(u) - i / steps) * steps * 1.5 + (i === steps ? (u - finish - 0.025) * 12 : 0)) * close(u);
    const angle = 0.32 + 0.14 * Math.sin(i * 4.1) + fx.rand.range(0, 0.15);
    const fanZ = (i % 2 === 0 ? 1 : -1) * 0.42 + fx.rand.range(-0.14, 0.14);
    const blade = (s: number, u: number, zOff = 0): [number, number, number] => {
      const a = shoot(u);
      const reach = length * a;
      const bend = angle + (calm ? 0 : 0.6 * (1 - a));
      return [side * (radius + reach * s * Math.cos(bend)),
        level(i) + reach * (Math.sin(bend) * s + 0.12 * Math.sin(Math.PI * s)),
        reach * s * fanZ + zOff];
    };
    fx.ribbon({
      name: 'leaves', dur: duration * 0.95, segments: 10, path: (s, u) => blade(s, u), glow: 0,
      width: u => length * 0.48 * shoot(u), taper: s => Math.pow(Math.sin(Math.PI * s), 0.82),
      color: ['primary', 'good', 'accent'],
    });
    fx.ribbon({
      name: 'veins', dur: duration * 0.95, segments: 6, path: (s, u) => blade(s, u, 0.02 * k), glow: 0, color: 'accent',
      width: u => length * 0.065 * shoot(u), taper: s => 1 - s,
    });
  }

  for (const i of [2, steps - 1, steps]) {
    const side = sideAt(i);
    const r = radius * 0.84;
    const zCurl = i % 2 === 0 ? 1 : -1;
    const curl = (u: number) => calm ? 1 : smooth((u - (0.025 + finish * i / steps)) / 0.135);
    fx.ribbon({
      name: 'tendrils', dur: duration * 0.95, segments: 32, color: ['good', 'primary', 'accent'], glow: 0,
      head: curl, width: u => width * 0.58 * strength(u), taper: s => 1 - 0.61 * s,
      path: s => {
        const t = clamp((s - 0.32) / 0.68);
        const a = t * 2.26 * Math.PI;
        const R = 0.73 * r * (1 - 0.78 * t);
        return [side * (radius + 1.58 * r * Math.min(1, s / 0.32) + R * Math.sin(a)),
          level(i) - 0.73 * r + R * Math.cos(a),
          zCurl * (0.48 * r * Math.min(1, s / 0.32) + R * 0.45 * Math.sin(a))];
      },
    });
  }
  fx.sound('heal', { at: 0.12, volume: 0.38 });
}

export default defineEffect({
  id: 'nature.trellis-vine',
  title: 'Vine climbing a trellis',
  category: 'nature',
  use: 'Place at the foot of a garden trellis to show a climbing plant winding up its support and unfurling leaves.',
  find: {
    en: ['vine tendril coils around trellis', 'climbing plant', 'vine wrapping garden lattice', 'unfurling leaves', 'twining stem'],
    zh: ['藤蔓缠绕花架', '卷须攀爬', '植物爬上格架', '藤叶展开'],
  },
  events: ['spawn'], timing: 'once', duration, elemental: true,
  center: [0, 1.8], extent: 1.96, extentMax: 2.45,
  kind: 'growth', objects: ['lattice', 'cane'],
  params: {
    height: { default: 3.6, min: 3, max: 4.1, about: 'Height of the support and the climb.' },
    span: { default: 1.32, min: 0.94, max: 1.72, about: 'Half span of the trellis rails.' },
    cane: { default: 0.23, min: 0.14, max: 0.33, about: 'Thickness of the central cane at its foot.' },
    turns: { default: 3, min: 2, max: 4, about: 'Number of full turns around the cane.' },
    radius: { default: 0.31, min: 0.23, max: 0.43, about: 'Distance from the cane centre to the outside of a turn.' },
    width: { default: 0.145, min: 0.092, max: 0.2, about: 'Thickness of the vine at its root.' },
    leaf: { default: 0.96, min: 0.6, max: 1.25, about: 'Length of the largest leaf blades.' },
    climb: { default: 0.54, min: 0.36, max: 0.62, about: 'Share of the play taken by the climb.' },
  },
  variants: {
    gardenCane: {
      about: 'A slender green shoot coils around a single golden garden cane without crossbars.',
      parts: { lattice: { off: true }, cane: { colors: { secondary: '#ae7133', accent: '#ffda83' } } },
      colors: ['#78db4f', '#20754b', '#dcf881'], params: { cane: 0.18, radius: 0.23, turns: 4, leaf: 0.75 },
    },
    broadleaf: {
      about: 'A thick tropical creeper opens broad leaves in two loose turns across a wide frame.',
      params: { span: 1.6, turns: 2, radius: 0.42, leaf: 1.24, width: 0.195 },
      colors: ['#26cc8b', '#225478', '#c4f765'],
    },
    autumn: {
      about: 'A quick russet climber puts out tiny golden leaves along a compact trellis.',
      params: { span: 1, height: 3.05, leaf: 0.65, climb: 0.39, width: 0.11 },
      colors: ['#f47e38', '#9c4158', '#ffd952'], speed: 1.2,
    },
    blossomPole: {
      about: 'A flowering creeper spirals tightly up a single wooden pole, opening small pink-and-gold blossoms along the turns.',
      parts: {
        lattice: { off: true },
        cane: { colors: { secondary: '#a9743c', accent: '#ffe0a1' } },
        vine: { colors: { primary: '#58c95a', good: '#2f8f4a', accent: '#d9f78f', core: '#f3ffe4' } },
        tendrils: { colors: { good: '#44b356', primary: '#7be06a', accent: '#e2ffb0' } },
        leaves: { colors: { primary: '#ff7ac1', good: '#d93a92', accent: '#ffe066' }, size: 0.86 },
        veins: { colors: { accent: '#fff0a0' }, size: 1.5 },
      },
      params: { height: 3.5, turns: 4, radius: 0.25, leaf: 0.72, cane: 0.2, span: 1.1, climb: 0.52 },
    },
  },
  build(fx) { climb(fx, false); },
  reduced(fx) { climb(fx, true); },
});
