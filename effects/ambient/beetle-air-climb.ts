import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { airBeetle } from '../../shapes/air-beetle.ts';

type Knob = 'slope' | 'distance' | 'radius' | 'steps' | 'dome' | 'spots' | 'streamWidth' | 'curl';

function build(fx: Fx<Knob>) {
  const { slope, distance, radius, steps, dome, spots, streamWidth, curl } = fx.p as Record<Knob, number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const cycles = Math.round(steps);
  const length = distance * (calm ? 0.36 : 1);
  const phase = fx.rand.range(0, TAU);
  const tilt = slope + fx.rand.range(-0.045, 0.045);
  const dx = Math.cos(tilt), dy = Math.sin(tilt);
  const point = (x: number, y: number): [number, number] => [k * (dx * x - dy * y), k * (dy * x + dx * y)];
  const smooth = (x: number) => ease.smooth(clamp01(x));
  const visible = (u: number) => smooth(u / 0.13) * smooth((0.965 - u) / 0.175);
  const size = (u: number) => radius * visible(u);
  const release = (u: number) => smooth((0.96 - u) / 0.095);
  const progress = (u: number) => clamp01((u - 0.08) / 0.8);
  const along = (u: number) => length * (progress(u) - 0.5);
  const gait = (u: number) => progress(u) * (calm ? 2 : cycles);
  const bob = (u: number) => 0.49 + (calm ? 0.008 : 0.035) * Math.sin(2 * TAU * gait(u));
  const track = -0.32 * radius;
  // The gust rolls through depth: behind at its tail, level under the climb, in front at its head.
  const span = distance * 0.5 + 0.94 * radius;
  const streamZ = (s: number, u: number) => k * (0.21 * Math.sin(Math.PI * (2 * s - 1))
    + 0.05 * Math.sin(phase + s * 7 - u * (calm ? 1.2 : 5)));
  const sAt = (u: number) => 0.5 + along(u) / (2 * span);
  // Ramp-local point in space: x along the slope, y up from the gust, z riding the gust's depth.
  const local = (u: number, x: number, y: number, z = 0): Vec3 => {
    const [px, py] = point(along(u) + size(u) * x, track + size(u) * y);
    return [px, py, streamZ(sAt(u), u) + k * size(u) * z];
  };

  // The leading edge of the gust rolls under the slope, leaving open air between the strokes.
  fx.ribbon({
    name: 'current', dur: fx.duration, alpha: release, color: ['secondary', 'primary', 'accent', 'primary'],
    width: u => k * streamWidth * smooth(u / 0.13) * smooth((0.96 - u) / 0.13),
    tail: u => 0.92 * smooth((u - 0.76) / 0.2),
    taper: s => Math.sin(Math.PI * s) ** 0.55, segments: 42,
    path(s, u) {
      const x = span * (2 * s - 1);
      const wind = Math.sin(phase + s * 12 - u * (calm ? 2 : 9));
      const [px, py] = point(x, track - streamWidth * 0.45 + wind * 0.034 * Math.min(1, Math.abs(x - along(u))));
      return [px, py, streamZ(s, u)];
    },
  });
  for (let i = 0; i < 3; i++) {
    const offset = fx.rand.range(-0.09, 0.09);
    const roll = curl * (i === 1 ? 0.74 : 1);
    fx.ribbon({
      name: 'eddies', dur: fx.duration, alpha: release, segments: 40, color: ['secondary', 'accent', 'primary'],
      width: u => k * streamWidth * (0.91 - i * 0.055) * smooth((u - i * 0.045) / 0.15) * smooth((0.93 - u + i * 0.02) / 0.19),
      tail: u => smooth((u - 0.72 - i * 0.02) / 0.19),
      taper: s => Math.sin(Math.PI * s) ** 0.36,
      path(s, u) {
        const drift = (calm ? 0.065 : 0.25) * Math.sin(phase + 2.1 * i + u * 5);
        const tip = (i - 0.54) * span * 0.49 + drift + offset;
        const h = track - streamWidth - 0.06 - (i % 2) * 2.4 * roll;
        const depth = streamZ(0.5 + tip / (2 * span), u) + k * ((i - 1) * 0.17 + 0.06 * Math.sin(phase + 1.7 * i));
        if (s < 0.55) {
          const [px, py] = point(tip - (0.55 - s) * span * 0.93, h);
          return [px, py, depth - k * 0.05 * (0.55 - s)];
        }
        const t = (s - 0.55) / 0.45, angle = t * 1.06 * TAU;
        const r = roll * (1 - t * t * 0.77);
        const [px, py] = point(tip + r * Math.sin(angle), h - roll + r * Math.cos(angle));
        return [px, py, depth + k * 0.09 * t * Math.sin(angle)];
      },
    });
  }

  // Opposite tripods alternate. Each planted foot travels backwards relative to its hip.
  for (let side = 0; side < 2; side++) {
    for (let leg = -1; leg <= 1; leg++) {
      fx.ribbon({
        name: 'legs', dur: fx.duration, alpha: release, segments: 6, color: side ? ['secondary', 'primary', 'secondary'] : 'secondary',
        width: u => k * size(u) * (side ? 0.126 : 0.093), taper: s => 1 - 0.25 * s,
        path(s, u) {
          const t = (gait(u) + 0.5 * (side + Math.abs(leg))) % 1;
          const stride = Math.min(0.18, length / (4 * radius * (calm ? 2 : cycles)));
          const swing = stride * (t < 0.5 ? 1 - 4 * t : 2 * ease.smooth(2 * t - 1) - 1);
          const lift = t < 0.5 ? 0 : Math.sin(TAU * (t - 0.5)) * (calm ? 0.045 : 0.135);
          const hip = leg * 0.32 - 0.02, knee = leg * 0.48 + swing * 0.52 + (side ? 0.09 : -0.09);
          const toe = leg * 0.59 + swing + (side ? 0.072 : -0.072);
          const h = bob(u) - 0.15, bend = 0.265 + 0.55 * lift;
          // The far tripod plants behind the body, the near one in front, each bowing out at the knee.
          const flank = side ? 1 : -1;
          const hipZ = 0.045 * flank, kneeZ = 0.185 * flank, toeZ = 0.13 * flank;
          if (s < 1 / 3) return local(u, hip + (knee - hip) * s * 3, h + (bend - h) * s * 3, hipZ + (kneeZ - hipZ) * s * 3);
          if (s < 5 / 6) {
            const f = (s - 1 / 3) * 2;
            return local(u, knee + (toe - knee) * f, bend + (lift - bend) * f, kneeZ + (toeZ - kneeZ) * f);
          }
          return local(u, toe + 0.11 * (s * 6 - 5), lift, toeZ);
        },
      });
    }
  }
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'feelers', dur: fx.duration, alpha: release, segments: 12, color: ['secondary', 'primary', 'accent'],
      width: u => k * size(u) * 0.082, taper: s => 0.87 + 1.12 * smooth((s - 0.79) * 5),
      path(s, u) {
        const probe = (calm ? 0.024 : 0.084) * Math.sin(phase + side + 2.5 * TAU * u);
        const z = side * (0.055 + s * 0.085) + 0.03 * s * Math.sin(phase + side + 2.5 * TAU * u + 1.2);
        return local(u, 0.635 + s * (0.48 - side * 0.075), bob(u) + 0.064 + s * (0.73 + side * 0.137 + probe - 0.42 * s), z);
      },
    });
  }
  fx.shape(airBeetle, {
    name: 'beetle', dur: fx.duration, pos: u => local(u, 0, bob(u), 0), rot: tilt, size: u => k * size(u), facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { dome, spot: spots, gleam: u => 0.11 * Math.sin(phase + u * 5) },
  });
  for (let i = 0; i < cycles * 2; i++) {
    fx.sound('hit', { at: (0.08 + 0.4 * i / cycles) * fx.duration, volume: i % 2 ? 0.036 : 0.062, pitch: i % 2 ? 1.75 : 1.52 });
  }
}

export default defineEffect({
  id: 'ambient.beetle-air-climb', title: 'Beetle climbing sloped air', category: 'ambient',
  use: 'Place at the midpoint of a rising breeze when a tiny beetle walks up an invisible slope.',
  find: {
    en: ['beetle climbing sloped air', 'ladybug walking uphill', 'spotted beetle on a breeze', 'insect crawling up a gust'],
    zh: ['甲虫沿空气斜坡爬升', '瓢虫爬坡', '踩风上行的甲虫', '昆虫在空中行走'],
  },
  events: ['footstep'], timing: 'once', duration: 2.4, extent: 2.2, extentMax: 3.05,
  kind: 'figure', objects: ['legs', 'feelers', 'beetle'],
  params: {
    slope: { default: 0.54, min: 0.25, max: 0.96, about: 'Incline of the invisible ramp in radians.' },
    distance: { default: 2.6, min: 1.65, max: 3.5, about: 'Distance walked along the breeze in world units.' },
    radius: { default: 0.93, min: 0.6, max: 1.17, about: 'Scale of the beetle including its legs and feelers.' },
    steps: { default: 5, min: 3, max: 7, about: 'Pairs of alternating footfalls during the climb.' },
    dome: { default: 1, min: 0.75, max: 1.22, about: 'Height of the curved wing case above the belly.' },
    spots: { default: 1, min: 0.45, max: 1.28, about: 'Diameter multiplier for the three shell markings.' },
    streamWidth: { default: 0.095, min: 0.055, max: 0.15, about: 'Thickness of the supporting current and its eddies.' },
    curl: { default: 0.19, min: 0.115, max: 0.29, about: 'Turning radius of the wind curls under the feet.' },
  },
  variants: {
    ladybird: { about: 'A round red ladybird takes short steps up a gentle draft.', colors: ['#f24236', '#35213e', '#ffe689'], params: { dome: 1.18, spots: 1.22, slope: 0.32, steps: 7 } },
    scarab: { about: 'A broad jade and gold scarab scales a steep climbing current.', colors: ['#13bb94', '#153969', '#ffcc52'], params: { radius: 1.15, spots: 0.5, slope: 0.87, steps: 4 }, speed: 0.82 },
    skitter: { about: 'A tiny fast beetle crosses a long bank of curling air.', params: { radius: 0.61, distance: 3.45, curl: 0.28, streamWidth: 0.07, steps: 7 }, speed: 1.35 },
    leafClimb: {
      about: 'A red ladybird creeps up a broad green leaf in a few slow, heavy stop-motion steps.',
      colors: ['#d9342b', '#221a21', '#ffe58a'],
      params: { steps: 3, slope: 0.33, distance: 2.35, radius: 1.06, dome: 1.22, spots: 1.28, streamWidth: 0.15, curl: 0.12 },
      speed: 0.72,
      parts: {
        current: { colors: ['#348a28', '#6fc247', '#b6e87a', '#449a33'] },
        eddies: { off: true },
      },
    },
  },
  build, reduced: build,
});
