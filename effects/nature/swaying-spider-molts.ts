import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';

type Control = 'count' | 'spacing' | 'drop' | 'size' | 'sway' | 'cycles' | 'curl' | 'weight';

// Hip, knee, ankle and tip of each empty leg sleeve, from the rear pair forward.
const sleeves = [
  [0.13, 0.03, 0.43, 0.51, 0.49, 0.89, 0.32, 1.02],
  [0.17, -0.04, 0.73, 0.26, 0.90, 0.63, 0.84, 0.80],
  [0.17, -0.14, 0.76, -0.15, 0.98, -0.53, 0.88, -0.74],
  [0.11, -0.23, 0.47, -0.46, 0.54, -0.91, 0.33, -1.12],
] as const;

function castSkins(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { count, spacing, drop, size, sway, cycles, curl, weight } = fx.p as Record<Control, number>;
    const n = Math.round(count);
    const beat = TAU * (calm ? 1 : Math.round(cycles));
    const air = (calm ? 0.09 : 1) * Math.min(1.2, Math.sqrt(fx.intensity));
    const phase = fx.rand.angle();
    const ceiling = 2.7;
    const close = {
      size: keys([0, 1], [0.14, 0.93], [0.68, 0], [1, 0]),
      alpha: keys([0, 1], [0.42, 1], [0.68, 0], [1, 0]),
    };
    const gauge = weight * (fx.look.theme.pixel > 0 ? 1.36 : 1.12);
    // How far each leg pair leans through depth, from the rear pair to the front pair.
    const sleeveDepth = [-0.68, -0.24, 0.26, 0.72] as const;
    const bodyDepth = 0.36;

    for (let i = 0; i < n; i++) {
      const lane = i - (n - 1) / 2;
      const x = lane * spacing;
      const central = Math.abs(lane) < 0.6;
      // Keep a pocket of air between adjacent sleeves even on a crowded line.
      const fit = n === 1 ? size : size / (1 + Math.max(0, size / spacing - 0.42) * (n % 2 === 0 ? 1.85 : 0.88));
      const r = fit * (central ? 1 : fx.rand.range(0.65, 0.78));
      const length = drop * (central ? (lane < 0 ? 0.72 : 1) : (lane < 0 ? 0.34 : 0.51)) * fx.rand.range(0.94, 1.04);
      const shellWidth = gauge * (0.42 + 0.58 * r);
      const lag = phase - 0.67 * lane + fx.rand.range(-0.17, 0.17);
      const tilt = fx.rand.range(-0.24, 0.24);
      // The molts hang in a staggered row in depth, and each swings along a shallow ellipse in space.
      const zBase = lane * spacing * 0.34;
      const swing = (u: number) => sway * air * (0.84 * Math.sin(beat * u + lag) + 0.16 * Math.sin(2 * beat * u + lag));
      const twist = (u: number) => tilt + swing(u) + air * 0.11 * Math.sin(beat * u + lag - 0.9);
      const lift = (u: number) => zBase + air * 0.14 * length * Math.sin(beat * u + lag + 0.9);
      // Rotate the cast around the spinnerets, not around the middle of the body. `c` is depth in body radii.
      const point = (a: number, b: number, c: number, u: number): [number, number, number] => {
        const t = twist(u), v = swing(u);
        return [x + length * Math.sin(v) + r * (a * Math.cos(t) - (b - 0.7) * Math.sin(t)),
          ceiling - length * Math.cos(v) + r * (a * Math.sin(t) + (b - 0.7) * Math.cos(t)),
          lift(u) + r * c];
      };
      fx.ribbon({
        name: 'silk', color: ['secondary', 'primary', 'accent'], segments: 6, width: gauge * 0.8, close,
        taper: s => 0.94 + 0.58 * s ** 6,
        path(s, u) {
          const t = swing(u);
          return [x + length * (s * Math.sin(t) + 0.19 * t * Math.sin(Math.PI * s)), ceiling - length * s * Math.cos(t),
            zBase + (lift(u) - zBase) * s];
        },
      });
      for (const side of [-1, 1]) {
        for (let k = 0; k < sleeves.length; k++) {
          const [hx, hy, kx, ky, ax, ay, tx, ty] = sleeves[k]!;
          const d = sleeveDepth[k]!;
          const bend = fx.rand.range(0.9, 1.08);
          const end = tx - curl * bend;
          fx.ribbon({
            name: 'legs', segments: 6, width: shellWidth, close,
            color: ['secondary', 'primary', 'accent', 'secondary'],
            taper: s => (1.24 - 0.84 * s ** 3) * (1 - 0.2 * Math.sin(3 * Math.PI * s) ** 2),
            path(s, u) {
              const v = s * 3;
              const a = v < 1 ? hx + v * (kx - hx) : v < 2 ? kx + (v - 1) * (ax - kx) : ax + (v - 2) * (end - ax);
              const b = v < 1 ? hy + v * (ky - hy) : v < 2 ? ky + (v - 1) * (ay - ky) : ay + (v - 2) * (ty - ay);
              const c = (v < 1 ? 0.1 + v * (0.45 * d - 0.04) : v < 2 ? 0.45 * d + 0.06 + (v - 1) * (0.4 * d - 0.04) : 0.85 * d + 0.02 + (v - 2) * (0.15 * d - 0.02))
                + side * 0.14 * s;
              return point(a * side, b * bend, c, u);
            },
          });
        }
        // The two flaps of the abdomen peel back at the break, leaving the backdrop visible.
        fx.ribbon({
          name: 'husk', segments: 10, width: shellWidth * 1.34, close,
          color: ['primary', 'accent', 'primary', 'secondary'], taper: s => 0.5 + 0.76 * Math.sin(Math.PI * s),
          path(s, u) {
            const t = Math.PI * s;
            return point(side * (0.293 * Math.sin(t) * (1 - 0.22 * s) + 0.15 * s ** 8), 0.38 + 0.33 * Math.cos(t),
              bodyDepth * Math.sin(t) * (0.88 + 0.12 * side), u);
          },
        });
        fx.ribbon({
          name: 'husk', segments: 6, width: shellWidth, close, color: ['secondary', 'primary', 'accent'],
          taper: s => 1.22 - 0.86 * s ** 5,
          path: (s, u) => point(side * (0.1 + 0.09 * Math.sin(1.32 * Math.PI * s)), 0.07 - 0.44 * s, bodyDepth * (0.28 - 0.85 * s), u),
        });
        fx.ribbon({
          name: 'seams', segments: 4, width: shellWidth * 0.84, close, color: ['accent', 'primary', 'secondary'],
          taper: s => 1.22 - 0.86 * s,
          path(s, u) {
            const tear = side < 0 ? 0.05 : -0.04;
            return point(side * (0.255 - 0.14 * s + 0.05 * Math.sin(TAU * s)), 0.47 + tear - 0.3 * s,
              bodyDepth * (0.78 * Math.sin(Math.PI * s) + 0.12), u);
          },
        });
      }
    }
    fx.sound('wind', { loop: true, volume: 0.09 });
  };
}

export default defineEffect({
  id: 'nature.swaying-spider-molts', category: 'nature', title: 'Swaying spider molts',
  use: 'Centre above a cave passage to hang split, eight-legged spider skins from fine silk in a draught.',
  find: {
    en: ['empty spider molts sway overhead', 'hollow spider husks on silk', 'hanging spider exuviae', 'shed spider skins', 'swinging spider moults'],
    zh: ['头顶摇晃的蜘蛛蜕壳', '蛛丝上悬挂的空壳', '随风摇曳的蜘蛛蜕皮', '蜘蛛遗蜕'],
  },
  events: ['weather.storm'], timing: 'loop', duration: 6, release: 0.6, attack: 0,
  kind: 'figure', objects: ['husk', 'legs', 'seams'], extent: 3.5, extentMax: 5.6,
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of separate cast skins.' },
    spacing: { default: 2.08, min: 1.8, max: 2.55, about: 'Distance between silk anchors.' },
    drop: { default: 2.83, min: 1.9, max: 3.54, about: 'Length of silk above the lowest shell.' },
    size: { default: 1.16, min: 0.84, max: 1.37, about: 'Half span of the largest set of legs.' },
    sway: { default: 0.19, min: 0.045, max: 0.29, about: 'Angle in radians swept to either side of vertical.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Whole swings in each six-second loop.' },
    curl: { default: 0.1, min: 0.01, max: 0.25, about: 'How far the tips of the empty legs fold inward.' },
    weight: { default: 0.092, min: 0.064, max: 0.124, about: 'Thickness of the shed cuticle and its supporting thread.' },
  },
  variants: {
    relic: { about: 'A single large amber shell barely moves in a sealed chamber.', colors: ['#e3a964', '#8b4c31', '#ffe7ac'], params: { count: 1, size: 1.37, sway: 0.06, cycles: 1 } },
    nursery: { about: 'Four small pearly skins hang close together beneath a nest.', colors: ['#a9d7cb', '#6291ae', '#f9fadf'], params: { count: 4, size: 0.86, spacing: 1.8, drop: 2.25 } },
    draught: { about: 'A cold gust rocks two tightly curled molts on long threads.', colors: ['#ae91ed', '#5d5796', '#b5ecff'], params: { count: 2, sway: 0.29, drop: 3.5, curl: 0.24, cycles: 3 } },
  },
  build: castSkins(false), reduced: castSkins(true),
});
