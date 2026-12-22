import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { mirrorPearl, splitLedge } from '../../shapes/quicksilver-ledge.ts';

type Knob = 'span' | 'slope' | 'grain' | 'count' | 'radius' | 'slide' | 'trail' | 'fall' | 'polish';
const smooth = (v: number) => ease.smooth(clamp01(v));
const lip = (x: number) => 0.05 + 0.09 * Math.abs(x + 0.24) - 0.14 * Math.abs(x - 0.32);

function pour(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { span, slope, grain, count, radius, slide, trail, fall, polish } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const w = span * k;
    const n = Math.max(2, Math.min(9, Math.round(count * k * (calm ? 0.6 : 1))));
    const { wind, gravity, lift, floor } = fx.look;
    const silver = fx.recoloured('metal') ? 0 : 0.87;
    // Tilt the stone shelf back gently in 3D so the mercury streaks slide forward over its lip before falling straight down.
    const ledgeZ = (py: number) => -0.46 * py;
    fx.shape(splitLedge, {
      name: 'rock', dur: 1.37 + 1.05 * slide, pos: [0, 0, 0], facing: [0, 0.42, 0.91],
      size: u => w * smooth(u / 0.09) * smooth((0.96 - u) / 0.19),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { slope, grain, mute: fx.recoloured('rock') ? 0 : 0.67 },
    });

    for (let i = 0; i < n; i++) {
      const lane = (i + fx.rand.range(0.35, 0.65)) / n;
      const x = 1.34 * (lane - 0.5);
      const y = lip(x) - slope * x;
      const small = i % 3 === 1;
      const r = w * Math.min(radius, 0.65 / n) * fx.rand.range(0.86, 1.08) * (small ? 0.72 : 1);
      const run = slide * fx.rand.range(0.79, 1.05);
      const release = 0.24 + run + 0.51 * ((i * 0.61 + fx.rand.range(0, 0.13)) % 1);
      const air = 0.54;
      const life = run + air;
      const at = release - run;
      const roll = fx.rand.range(-0.055, 0.055);
      const reach = fx.rand.range(0.35, 0.48) * (calm ? 0.47 : 1);
      const lean = Math.min(0.24, 0.04 + slope * 0.65) * (calm ? 0.3 : 1);
      const edge = (s: number): Vec3 => {
        const px = w * (x - lean * (1 - s) + roll * Math.sin(6.28 * s));
        const py = w * (y + reach * (1 - s));
        return [px, py, ledgeZ(py) + 0.045 * w];
      };
      // Slip down two facets, hesitate at the break, then pull a narrow neck past the lip.
      const slip = (t: number) => 0.37 * smooth(t / (run * 0.43)) + 0.63 * smooth((t / run - 0.42) / 0.45);
      const hanging = (t: number) => smooth((t / run - 0.8) / 0.2);
      const neck = (t: number) => hanging(t) * smooth((run + 0.14 - t) / 0.14);
      const position = (t: number): Vec3 => {
        const [px, py, pz] = edge(slip(t));
        const f = Math.max(0, t - run);
        const drop = w * fall * gravity * (calm ? 0.24 : 1) * (f / air) ** 2;
        const height = py - r * 0.96 * hanging(t) - drop + 0.5 * lift * f * f;
        const zFall = t > run ? ledgeZ(w * y) + 0.055 * w + (i % 2 === 0 ? 1 : -1) * 0.06 * w * f : pz + 0.02 * w;
        return [px + w * lean * 0.68 * f + 0.5 * wind * f * f,
          floor && y * w >= floor.y ? Math.max(floor.y, height) : height, zFall];
      };
      const size = (u: number) => r * smooth(life * u / 0.16) * smooth(life * (1 - u) / 0.16);
      const streak = run + 0.095;
      if (!small) fx.ribbon({
        name: 'traces', at, dur: streak, path: s => edge(s), segments: 18,
        width: u => r * trail * smooth(u / 0.3) * smooth((1 - u) / 0.26),
        head: u => slip(u * streak), tail: u => slip(u * streak - run * 0.48),
        taper: s => 0.54 + 0.46 * s, color: ['accent', 'primary', 'core'], glow: 0,
      });
      fx.shape(mirrorPearl, {
        name: 'metal', at, dur: life, pos: u => position(u * life),
        size: [u => size(u) * (1.18 - 0.2 * hanging(u * life)),
          u => size(u) * (0.88 + 0.2 * hanging(u * life) + 0.69 * neck(u * life))],
        color: 'primary', color2: 'secondary', color3: silver && fx.look.backdrop === 'light' ? 'light' : 'core', glow: 0,
        p: { silver, polish, neck: u => neck(u * life), turn: u => Math.sin(7 * slip(u * life) + 4 * x) },
      });
      fx.sound('pop', { at: release, pitch: 1.18 + 0.36 * lane, volume: 0.22 / Math.sqrt(n) });
    }
  };
}

export default defineEffect({
  id: 'liquid.quicksilver-ledge', title: 'Metal droplets sliding off rock', category: 'liquid',
  use: 'Place at a stone lip as liquid metal beads roll down the facets, cling briefly and drop clear.',
  find: {
    en: ['metal droplets sliding off rock', 'quicksilver rolling down stone', 'mercury beads dripping off a ledge', 'molten silver runoff'],
    zh: ['金属液滴从岩石上滑落', '水银珠滚下石面', '岩壁滴落的液态金属', '银液从石沿滴下'],
  },
  events: ['water.splash'], kind: 'drops', objects: ['rock'], timing: 'once', duration: 2.45,
  extent: 1.86, extentMax: 2.55,
  params: {
    span: { default: 1.78, min: 1.23, max: 2.18, about: 'Half width of the stone and all its runoff in units.' },
    slope: { default: 0.19, min: 0.04, max: 0.32, about: 'Downhill grade of the ledge towards the right.' },
    grain: { default: 0.85, min: 0.18, max: 1.6, about: 'Roughness of the stone grain and chipped outline.' },
    count: { default: 6, min: 3, max: 9, about: 'Number of separate metal droplets.' },
    radius: { default: 0.096, min: 0.055, max: 0.14, about: 'Bead radius in ledge spans, limited by lane spacing.' },
    slide: { default: 0.88, min: 0.56, max: 1, about: 'Seconds to slide down the rock and pull free.' },
    trail: { default: 0.48, min: 0.19, max: 0.91, about: 'Width of each shining track in bead radii.' },
    fall: { default: 0.84, min: 0.46, max: 1, about: 'Distance below the lip in ledge spans at normal gravity.' },
    polish: { default: 1, min: 0.57, max: 1.55, about: 'Breadth of the reflected highlights on the beads.' },
  },
  variants: {
    heavy: { about: 'Three weighty globules ease down a shallow shelf.', params: { count: 3, radius: 0.14, slope: 0.07, slide: 1, trail: 0.78 }, speed: 0.76 },
    gold: { about: 'Liquid gold leaves broad streaks across a fractured ore seam.', parts: { metal: { colors: ['#f4ab27', '#893916', '#fff8c1'] }, traces: { colors: '#f8ae31' } }, params: { grain: 1.56, trail: 0.91, polish: 1.44, count: 5 } },
    fine: { about: 'A steep rock sheds fine beads in quick succession.', params: { count: 9, radius: 0.056, slide: 0.6, slope: 0.31, fall: 0.98 }, speed: 1.22 },
  },
  build: pour(false), reduced: pour(true),
});
