import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { spotlightCone, spotlightPool } from '../../shapes/spotlight.ts';

type Params = 'hoops' | 'hoopSize' | 'spread' | 'tilt' | 'beamWidth' | 'flashSize' | 'sweep' | 'twinkle' | 'sway';

const PERIOD = 2;      // loop length in seconds (a whole number of drawings at 12 and 15 fps)
const LAMP = 2.8;      // height of the lamp above the floor
const HANG = 1.38;     // height of the hoops' centres above the floor
const RIM = 0.92;      // centreline radius of the ring3 torus, as a share of its size
const ARC = 0.6;       // half-angle a flash spans at its brightest, in radians
const SHUT = keys([0, 1], [0.46, 0]);

/** Zero at both ends, one in the middle, shaped by an exponent. */
const bell = (u: number, power: number): number => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), power);

/** The spotlight, the hoops and their flashing glints in real space; `calm` is the reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { hoops, hoopSize, spread, tilt, beamWidth, flashSize, sweep, twinkle, sway } = fx.p as Record<Params, number>;
  const n = Math.max(1, Math.round(hoops));
  const power = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const W = beamWidth;
  const sinL = Math.sin(tilt);
  const cosL = Math.cos(tilt);
  // The carousel's clock: a seeded start angle, rocking by `sway` radians on the loop.
  const base = -Math.PI / 2 + fx.rand.angle();
  const rock = sway * (calm ? 0.35 : 1);
  const reach = sweep * (calm ? 0.5 : 1);
  const turnAt = (k: number, u: number): number => base + (TAU * k) / n + rock * Math.sin(TAU * u);

  // ---- 1. The hoops: a crown of metal rings leaning in around the beam, rocking gently.
  fx.mesh({
    name: 'hoops', geometry: 'ring3', count: n, pos: [0, 0, HANG], radius: spread, size: hoopSize,
    rot: (u: number) => base + rock * Math.sin(TAU * u),
    tilt: Math.PI / 2 - tilt, variation: 0,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.9, emissive: calm ? 0.46 : 0.32, close: { size: SHUT }, fallback: 'none',
  });

  // ---- 2. The spotlight: a hard-edged cone falling from the lamp and its elliptical pool on the floor.
  const cy = LAMP * 0.5;
  const hx = W * 1.03;
  const hy = LAMP * 0.52 + 0.2;
  const topW = W * 0.16;
  const poolQuad = W / 0.82;
  const poolDepth = poolQuad * 0.46;
  fx.shape(spotlightCone, {
    name: 'beam', pos: [0, cy, 0], size: [hx, hy], color: 'secondary', color2: 'accent', glow: soft ? 0.42 : 0.15,
    p: { baseW: W, topW, height: LAMP, baseX: 0, cx: 0, cy, narrow: 1, rim: 1, fill: 0.4 + 0.06 * power, topFade: 0.6 },
    close: { p: { narrow: keys([0, 1], [0.86, 0]) }, alpha: keys([0, 1], [0.9, 0]) },
  });
  fx.shape(spotlightPool, {
    name: 'pool', space: 'ground', pos: [0, 0, 0], size: [poolQuad, poolDepth], color: 'secondary', color2: 'primary',
    glow: soft ? 0.45 : 0.12, p: { radius: 0.82, rim: 1, fill: 0.5 },
    close: { size: keys([0, 1], [0.82, 0]) },
  });
  fx.light({
    name: 'beam', color: 'primary', pos: [0, HANG + 0.6, 0], radius: 1.55 * W + 0.5,
    intensity: (u: number) => (1.65 + 0.3 * Math.sin(TAU * u + 0.7)) * power,
  });

  // The lamp head at the top of the cone.
  const lampSize = 0.22 * (0.8 + 0.2 * W) * power * (soft ? 1.5 : 1);
  fx.shape(soft ? glow : disc, {
    name: 'lamp', pos: [0, LAMP, 0], size: (u: number) => lampSize * (1 + 0.04 * Math.sin(TAU * u + 0.4)),
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.9 : 0.2,
    p: { radius: soft ? 0.9 : 0.72, power: 2.2, hole: -0.15, bloom: 1.3 },
    close: { size: SHUT },
  });

  // ---- 3. The flashes: each hoop throws a bright arc that sweeps around its rim and a star glint at its crest.
  const slot = PERIOD / n;
  const dur = Math.min(0.92, slot * 0.86);
  const starK = flashSize * (0.4 + 0.6 * hoopSize) * (calm ? 0.62 : power);
  for (let k = 0; k < n; k += 1) {
    const at = k * slot + (slot - dur) * 0.5;
    const f0 = at / PERIOD;
    const span = dur / PERIOD;
    const dir = fx.rand.sign();
    const start = fx.rand.range(0.55, 1.25);
    const spin = fx.rand.range(1.4, 2.8) * (calm ? 0.4 : 1);
    const local = (u: number): number => {
      const v = (u - f0) / span;
      return v >= 0 && v <= 1 ? v : -1;
    };
    const centre = (v: number): number => start + dir * reach * (v - 0.5);
    const rimPoint = (u: number, phi: number): [number, number, number] => {
      const th = turnAt(k, u);
      const c = Math.cos(th), s = Math.sin(th);
      const rr = hoopSize * RIM;
      const cf = Math.cos(phi), sf = Math.sin(phi);
      return [
        spread * c + rr * (cf * c * sinL - sf * s),
        HANG + rr * (-cf * cosL),
        -spread * s + rr * (-cf * s * sinL - sf * c),
      ];
    };
    fx.ribbon({
      name: 'glints', segments: 16,
      path: (s, u) => {
        const v0 = local(u);
        const v = v0 < 0 ? 0 : v0;
        const wide = ARC * (0.3 + 0.7 * bell(v, 0.7));
        return rimPoint(u, centre(v) + (s - 0.5) * 2 * wide);
      },
      width: (u) => {
        const v = local(u);
        return v < 0 ? 0 : hoopSize * 0.3 * bell(v, 0.85);
      },
      color: ['primary', 'core', 'primary'],
      glow: soft ? 0.85 : 0.4,
      alpha: (u) => (local(u) < 0 ? 0 : 1),
      close: { size: SHUT, alpha: SHUT },
    });
    fx.shape(burst, {
      name: 'glints',
      pos: (u) => {
        const v0 = local(u);
        return rimPoint(u, centre(v0 < 0 ? 0.5 : v0));
      },
      size: (u) => {
        const v = local(u);
        return v < 0 ? 0 : starK * bell(v, 1.3);
      },
      rot: (u) => 0.35 + spin * u,
      color: 'core', color2: 'primary', color3: 'accent',
      glow: soft ? 0.9 : 0.35,
      p: { radius: 0.9, spikes: 4, sharp: 2.0, inner: 0.11, jitter: 0 },
      alpha: (u) => (local(u) < 0 ? 0 : 1),
      close: { size: SHUT },
    });
    fx.sound('chime', { at: at + dur * 0.46, pitch: 1.12 + 0.16 * ((k % 3) - 1), volume: calm ? 0.12 : 0.2 });
  }

  // ---- 4. Glints drifting in the light around the hoops, in the beam's own depth.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: Math.max(1.2, twinkle * fx.intensity * (calm ? 0.35 : 1.15)),
    life: [0.52, 1],
    from3d: { shape: 'box', at: [0, HANG + 0.05, 0], w: 1.65 * (spread + hoopSize) + 0.15, h: 1.15 + 0.5 * hoopSize, d: 1.35 + 0.55 * spread },
    speed: [0.05, 0.2], drag: 1.3, gravity: calm ? 0.08 : 0.22,
    flow: { strength: 0.07, scale: 0.6, scroll: 0.8, z: 0.05 },
    size: [0.036, 0.082],
    sizeOver: keys([0, 0], [0.22, 0.75], [0.5, 1], [0.78, 0.6], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 0.75], [0.5, 1], [0.8, 0.6], [1, 0]),
    color: ['primary', 'core', 'accent'],
    glow: 0.9,
    close: { size: SHUT },
  });
}

export default defineEffect({
  id: 'light.flashing-metal-hoops',
  title: 'Flashing metal hoops in spotlight',
  category: 'light',
  use: 'Place on the floor of a stage, cage or prize stall where a spotlight falls on a ring of polished hoops that flash in turn.',
  find: {
    en: ['flashing metal hoops in spotlight', 'metal hoops under a spot', 'hoops glinting in a light cone', 'ring of flashing rings', 'stage hoop display', 'spotlit chrome rings'],
    zh: ['聚光灯下闪光的金属圈', '光柱中闪烁的铁环', '舞台上的金属圆环', '聚光灯圆环'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.55,
  extent: 2.02,
  extentMax: 2.2,
  center: [0, 1.17],
  kind: 'rim',
  objects: ['hoops'],
  params: {
    hoops: { default: 3, min: 1, max: 5, about: 'How many metal hoops hang around the beam.' },
    hoopSize: { default: 0.6, min: 0.4, max: 0.78, about: 'Radius of each metal hoop.' },
    spread: { default: 0.76, min: 0.38, max: 1, about: 'Radius of the ring the hoops hang on around the beam.' },
    tilt: { default: 0.26, min: 0, max: 0.55, about: 'How far each hoop leans inward toward the beam; 0 stands them upright.' },
    beamWidth: { default: 1.42, min: 0.9, max: 1.75, about: 'Radius of the spotlight pool and cone on the floor.' },
    flashSize: { default: 0.7, min: 0.42, max: 0.95, about: 'Size of the star glint at each hoop\'s flash.' },
    sweep: { default: 1.6, min: 0.55, max: 2.6, about: 'How far each flash travels around its hoop in radians.' },
    twinkle: { default: 28, min: 4, max: 70, about: 'How many glints twinkle in the beam.' },
    sway: { default: 0.32, min: 0, max: 0.6, about: 'How far the ring of hoops rocks around the beam; 0 holds them still.' },
  },
  variants: {
    solo: {
      about: 'One large hoop hangs alone in a narrow beam and throws slow wide flashes.',
      params: { hoops: 1, hoopSize: 0.76, spread: 0.38, beamWidth: 1.05, sweep: 1.2, flashSize: 0.8, twinkle: 14, sway: 0.22 },
    },
    rush: {
      about: 'Five smaller hoops wheel fast through a wide beam with long glinting sweeps.',
      params: { hoops: 5, hoopSize: 0.42, spread: 0.96, beamWidth: 1.7, sweep: 2.45, flashSize: 0.52, twinkle: 46, sway: 0.56 },
      speed: 1.2,
    },
    silver: {
      about: 'Cool silver hoops upright in a tight pale spot cast thin sharp glints.',
      colors: ['#9fd0ff', '#31507d', '#6ec2ff', '#eef9ff'],
      params: { hoopSize: 0.46, spread: 0.64, tilt: 0.1, beamWidth: 1.24, sweep: 1.9, flashSize: 0.5, twinkle: 36, sway: 0.46 },
    },
    ember: {
      about: 'Warm copper hoops lean deep into a broad amber beam and flare widely.',
      colors: ['#ffb347', '#7a2d16', '#ffdf8a', '#fff4d2'],
      params: { hoopSize: 0.6, spread: 0.82, tilt: 0.42, beamWidth: 1.62, sweep: 1.15, flashSize: 0.82, twinkle: 22, sway: 0.16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
