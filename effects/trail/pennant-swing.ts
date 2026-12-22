import { defineEffect } from '../../core/index.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const period = 1.08;
const smooth = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};

function swing(fx: Builder, calm: boolean) {
  const { radius, width, sweep, persistence, size, flutter, count, roundness } = fx.p as Record<'radius' | 'width' | 'sweep' | 'persistence' | 'size' | 'flutter' | 'count' | 'roundness', number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const turn = (u: number) => smooth((u + 0.09) / 0.92);
  const angle = (u: number) => calm ? 0.95 - 0.35 * turn(u) : 2.95 - sweep * turn(u);
  const open = (u: number) => smooth(u / 0.12) * smooth((0.87 - u) / 0.19);
  const reach = (u: number) => radius * k * (0.84 + 0.16 * smooth(u / 0.27));
  const point = (a: number, r: number, lead = 0): [number, number] => [
    r * Math.cos(a) + lead * Math.sin(a), r * Math.sin(a) - lead * Math.cos(a),
  ];
  const span = (u: number) => (calm ? 2.6 : Math.min(sweep * turn(u), persistence)) * smooth((0.98 - u) / 0.3);
  const stroke = (u: number) => width * k * smooth(u / 0.18) * smooth((0.98 - u) / 0.26);
  // Built in 3D: the swing lies in a plane tilted out of the screen plane, the staff leans in depth as it
  // rotates, the cloth billows and ripples toward the viewer, and the wake peels and twists in depth.
  // Effect (x, y, z) is right, up and depth toward the viewer; 2D hosts drop z, so the projection is exact.
  const tiltX = 0.32;
  const tiltY = 0.12;
  const lean = 0.42;
  const planeZ = (x: number, y: number) => tiltX * x + tiltY * y;
  const lifted = (x: number, y: number, dz: number): [number, number, number] => [x, y, planeZ(x, y) + dz];
  const waveAmp = (u: number) => flutter * (calm ? 0.22 : 1);
  // The two edges catch up at different rates, like threads pulling loose at the tail.
  function wake(name: string, offset: number, length: number, weight: number,
    color: ('primary' | 'secondary' | 'accent' | 'core')[], glow: number, opacity = 1) {
    fx.ribbon({
      name, dur: period, color, glow, alpha: opacity,
      path: (s, u) => {
        const [x, y] = point(angle(u) + span(u) * (1 - s) * length,
          reach(u) + offset * stroke(u) * (1 + 0.22 * Math.sin(5 * s + 7 * u)));
        // A trail peels toward the viewer as it ages; the flanking filaments twist to different depths.
        const dz = 0.34 * (1 - s) + 0.55 * offset * stroke(u) * s + 0.08 * Math.sin(6 * s + 9 * u) * (1 - s);
        return lifted(x, y, dz);
      },
      width: u => weight * stroke(u), taper: s => Math.sqrt(s) * (1 - 0.35 * s ** 6),
    });
  }
  if (!flat) wake('wake', 0, 1, 2.2, ['secondary', 'primary', 'primary'], 1, 0.24);
  wake('wake', 0, 1, 1, ['secondary', 'secondary', 'primary', 'accent'], 0.28);
  wake('filaments', 0.15, 0.89, 0.25, ['primary', 'accent', 'core'], 0.85);
  wake('filaments', -0.81, 0.75, 0.26, ['secondary', 'accent', 'core'], 0.7);
  wake('filaments', 0.88, 0.62, 0.22, ['primary', 'core'], 0.8);

  // Pin the broad edge to a radial staff. The fly trails behind it in the local tangent plane.
  const scale = (u: number) => size * k * open(u);
  const cloth = (s: number, u: number, seam: number): [number, number, number] => {
    const wave = waveAmp(u) * Math.sin(7 * s - 13 * u) * s;
    const q = seam + wave * (1 - roundness);
    const [x, y] = point(angle(u), reach(u) + scale(u) * q, -scale(u) * s);
    // The cloth billows toward the viewer away from the staff, ripples out of plane, and its two
    // seams curl and twist round the staff so the pennant has a rounded, twisting section in space.
    const bulge = 0.58 * s ** 1.25;
    const ripple = 2.1 * waveAmp(u) * Math.sin(7 * s - 13 * u + 1.05) * s;
    const curl = 2.2 * seam * seam;
    const twist = 2 * waveAmp(u) * Math.sin(6 * s - 11 * u + 0.35) * seam;
    return lifted(x, y, scale(u) * (lean * q + bulge + ripple + curl + twist));
  };
  const profile = (s: number) => (1 - roundness) * (1 - s) * 0.76 + roundness * 1.32 * Math.sqrt(s * (1 - s)) * (1.26 - 0.52 * s);
  fx.ribbon({
    name: 'staff', dur: period,
    path: (s, u) => {
      const q = s * 1.31 - 0.79;
      const [x, y] = point(angle(u), reach(u) + q * scale(u));
      return lifted(x, y, lean * q * scale(u));
    },
    width: u => 0.095 * scale(u), color: ['primary', 'accent', 'core'], glow: 0.36,
  });
  fx.ribbon({
    name: 'pennant', dur: period, path: (s, u) => cloth(s, u, 0),
    width: scale, taper: profile, color: ['accent', 'primary', 'secondary'], glow: 0.06,
  });
  fx.ribbon({
    name: 'pennant', dur: period, path: (s, u) => cloth(s, u, 0.32 * profile(s)),
    width: u => 0.16 * scale(u), taper: profile, color: ['core', 'accent'], glow: 0.45,
  });
  fx.ribbon({
    name: 'pennant', dur: period, path: (s, u) => cloth(s, u, -0.31 * profile(s)),
    width: u => 0.24 * scale(u), taper: profile, color: ['secondary', 'primary'], glow: 0.08,
  });
  // A bright diamond sewn into the cloth doubles as the glint on the seed coat.
  fx.ribbon({
    name: 'pennant', dur: period, path: (s, u) => cloth(0.14 + 0.33 * s, u, 0),
    width: u => 0.2 * scale(u), taper: s => 1 - Math.abs(2 * s - 1), color: 'core', glow: 0.55,
  });
  const n = Math.round(count * fx.intensity);
  for (let i = 0; i < n; i++) {
    const t = 0.13 + 0.54 * (i + 0.5) / n;
    const a = angle(t);
    const side = i % 2 ? 1 : -1;
    const drift = fx.rand.range(0.5, 1.45) * (calm ? 0.2 : 1);
    const length = fx.rand.range(0.09, 0.22) * k;
    fx.ribbon({
      name: 'sparks', at: t * period, dur: fx.rand.range(0.14, 0.21), segments: 4,
      path: (s, u) => {
        const [x, y] = point(a, reach(t) + side * width * k * (0.55 + drift * u),
          (s - 0.5) * length * (1 - u) + drift * u * 0.12 * k);
        // Each spark lifts off the swing plane in its own direction and fans out in depth.
        const dz = side * (0.16 + 0.5 * drift) * u * k + (s - 0.5) * length * 0.7 * (1 - u);
        return lifted(x, y, dz);
      },
      width: u => 0.085 * k * (1 - u * u), taper: s => 1 - Math.abs(s * 2 - 1),
      color: ['primary', 'core', 'accent'], glow: 0.72,
    });
  }
  fx.sound('whoosh', { at: 0.12 });
}

export default defineEffect({
  id: 'trail.pennant-swing', title: 'Glowing pennant swing', category: 'trail',
  use: 'Place at the pivot of a swinging banner to trace a luminous circle behind its fluttering tip.',
  find: {
    en: ['glowing circular pennant swing trail', 'flag swirl', 'whirling banner', 'pennant light streak'],
    zh: ['发光三角旗挥舞拖尾', '旗帜回旋光轨', '挥旗光弧'],
  },
  kind: 'sweep', objects: ['staff', 'pennant'], events: ['attack.melee'],
  timing: 'once', duration: 1.2, extent: 2.05, extentMax: 2.7, elemental: true,
  params: {
    radius: { default: 1.32, min: 0.95, max: 1.8, about: 'Distance from the pivot to the pennant.' },
    width: { default: 0.24, min: 0.13, max: 0.36, about: 'Thickness of the main light trail.' },
    sweep: { default: 6.48, min: 2.9, max: 8.1, about: 'Angle swept by the swing in radians.' },
    persistence: { default: 4.65, min: 1.6, max: 6.1, about: 'How many radians of light linger behind the tip.' },
    size: { default: 0.87, min: 0.55, max: 1.12, about: 'Length of the flying pennant and its staff.' },
    flutter: { default: 0.14, min: 0.03, max: 0.24, about: 'Depth of the wave travelling through the cloth.' },
    count: { default: 15, min: 5, max: 26, about: 'Number of sparks released along the swing.' },
    roundness: { default: 0, min: 0, max: 1, about: 'Change the sharp triangle into a plump seed with a pointed tip.' },
  },
  variants: {
    swingingSeed: {
      about: 'A green seed swings through a short arc with a glowing lime tail.',
      colors: ['#98ed47', '#207b49', '#ffdb63', '#fffbd0'], parts: { staff: { off: true } },
      params: { roundness: 1, sweep: 3.35, persistence: 2.45, width: 0.15, size: 0.68, count: 9 }, speed: 0.83,
    },
    fadingGold: {
      about: 'Fine gold circular trails fade away without a visible flag or staff.',
      colors: ['#ffc538', '#de7213', '#ffe780', '#fff8db'], objects: false,
      params: { sweep: 7.8, persistence: 6.05, width: 0.17, count: 22 },
    },
    rally: {
      about: 'A large scarlet pennant snaps through a quick half turn with a thick pink wake.',
      colors: ['#ff3956', '#9d1753', '#ff9147', '#fff2c9'], speed: 1.35,
      params: { sweep: 3.8, size: 1.1, width: 0.34, flutter: 0.22, persistence: 2.15 },
    },
  },
  build(fx) { swing(fx, false); },
  reduced(fx) { swing(fx, true); },
});
