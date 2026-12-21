import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { truckDialFace, truckDialNeedle, truckSunrise } from '../../shapes/truck-dials-sunrise.ts';

type Param = 'count' | 'dialSize' | 'spread' | 'brighten' | 'swing' | 'dawn' | 'rise' | 'beams' | 'glints' | 'motes';

/** Relative radii of a row of dials: the middle instrument is the largest in a three-dial cluster. */
const REL: Record<number, readonly number[]> = {
  2: [0.92, 0.92],
  3: [0.74, 1, 0.74],
  4: [0.62, 0.8, 0.8, 0.62],
};

/** Places the dials in a centred horizontal row and returns their radii, centres and cluster bounds. */
function clusterLayout(count: number, size: number, spread: number) {
  const n = Math.max(2, Math.min(4, Math.round(count)));
  const rel = REL[n] ?? REL[3]!;
  const radii = rel.map((v) => v * size);
  const gap = 0.8 * spread;
  const xs: number[] = [0];
  for (let i = 1; i < n; i += 1) xs.push((xs[i - 1] ?? 0) + ((radii[i - 1] ?? 0) + (radii[i] ?? 0)) * gap);
  const left = -(radii[0] ?? 0);
  const right = (xs[n - 1] ?? 0) + (radii[n - 1] ?? 0);
  const mid = (left + right) / 2;
  const centres = xs.map((x) => x - mid);
  return { n, radii, centres, halfW: (right - left) / 2, maxR: Math.max(...radii) };
}

export default defineEffect({
  id: 'vehicle.truck-dials-sunrise',
  title: 'Truck dials brightening at sunrise',
  category: 'vehicle',
  use: 'Play over a truck dashboard instrument cluster when dawn breaks: the gauges wake from dim silhouettes as warm sunrise light climbs across them.',
  find: {
    en: ['truck dials brightening at sunrise', 'dashboard gauges light up at dawn', 'instrument cluster wake up', 'truck speedometer backlight sunrise', 'analog dials glowing morning'],
    zh: ['日出时卡车仪表盘变亮', '仪表盘晨光点亮', '卡车表盘 sunrise', '仪表背光日出'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 3,
  extent: 2.12,
  extentMax: 4,
  kind: 'hud',
  objects: ['dials', 'needles'],
  needs: ['light'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'How many dials the instrument cluster has, rounded to a whole number.' },
    dialSize: { default: 0.82, min: 0.66, max: 0.95, about: 'Radius of the largest gauge in units.' },
    spread: { default: 1, min: 0.9, max: 1.2, about: 'How widely the dials are spaced across the cluster.' },
    brighten: { default: 1, min: 0.5, max: 1.5, about: 'How strongly the gauge backlights brighten as dawn breaks.' },
    swing: { default: 3.2, min: 1.4, max: 4, about: 'How far the needles travel across the scale, in radians.' },
    dawn: { default: 0.42, min: 0.28, max: 0.62, about: 'Fraction of the play at which the sun crests and the dials are fully lit.' },
    rise: { default: 1, min: 0.45, max: 1.5, about: 'How high the sun climbs and how far its rays reach.' },
    beams: { default: 9, min: 5, max: 13, about: 'Number of dawn rays fanning out behind the cluster, rounded to a whole number.' },
    glints: { default: 12, min: 4, max: 24, about: 'How many sun glints sparkle over the chrome bezels.' },
    motes: { default: 18, min: 0, max: 36, about: 'How many dust motes drift in the sunbeam; 0 for none.' },
  },
  variants: {
    preDawn: {
      about: 'A dim, cool blue hour before the sun clears the horizon, with faint needles and drifting dust.',
      colors: ['#7f9cff', '#2a2b6e', '#ffb36b'],
      speed: 0.82,
      params: { brighten: 0.62, swing: 1.55, rise: 0.55, beams: 6, glints: 5, motes: 26, dawn: 0.56 },
    },
    sunburst: {
      about: 'A blazing golden dawn with a huge fan of rays and strong warm backlight across large dials.',
      colors: ['#ff7a2f', '#c44a1a', '#ffe27a'],
      speed: 1.12,
      params: { dialSize: 0.92, brighten: 1.45, swing: 3.9, rise: 1.45, beams: 13, glints: 22, dawn: 0.36 },
    },
    fleet: {
      about: 'A wide red-lit four-dial fleet cluster with a warning glow and quick needle swing.',
      colors: ['#ff3b55', '#7a1028', '#ffd166'],
      speed: 1.05,
      params: { count: 4, dialSize: 0.72, spread: 1.15, brighten: 1.22, swing: 2.6, beams: 7, glints: 16, motes: 10 },
    },
    quietMorning: {
      about: 'Two calm blue dials under a slow, soft sunrise for a gentle start to the day.',
      colors: ['#6fe3ff', '#2d5f9e', '#ffd88a'],
      speed: 0.78,
      params: { count: 2, dialSize: 0.78, spread: 1.05, brighten: 0.88, swing: 1.7, rise: 0.72, beams: 6, glints: 8, motes: 10, dawn: 0.55 },
    },
  },
  build(fx) {
    const { count, dialSize, spread, brighten, swing, dawn, rise, beams, glints, motes } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const { n, radii, centres, halfW, maxR } = clusterLayout(count, dialSize * k, spread);
    const peakU = Math.max(0.08, Math.min(0.9, dawn));
    const out = (u: number) => ease.smooth(clamp01((1 - u) / 0.16));
    const sizeEnv = (u: number) => (0.92 + 0.08 * ease.outCubic(clamp01(u / 0.1))) * out(u);
    const climb = (u: number) => ease.outCubic(clamp01(u / peakU));

    // The dawn backdrop: a warm horizon glow, the rising sun and its fan of rays behind the cluster.
    const qr = halfW * 1.24 + 0.04 * k;
    fx.shape(truckSunrise, {
      name: 'sunrise', pos: [0, 0],
      size: [u => qr * sizeEnv(u), u => qr * sizeEnv(u)],
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.4,
      p: { climb, lift: rise, reach: rise, beams: Math.round(beams) },
    });
    const sunQx = -0.56;
    const sunQy = -0.17 + 0.43 * Math.min(1.25, Math.max(0.2, rise));
    fx.light({
      name: 'sunrise', pos: [sunQx * qr, sunQy * qr], color: 'accent',
      intensity: u => 0.85 * climb(u) * out(u), radius: 3.6 * k,
    });

    // Each dial: a chrome-rimmed face whose backlight wakes in turn, and a needle sweeping to its reading.
    for (let i = 0; i < n; i += 1) {
      const x = centres[i] ?? 0;
      const rad = radii[i] ?? dialSize;
      const startI = 0.03 + 0.05 * i;
      const spanI = Math.max(0.12, peakU * 0.95 - startI);
      const wakeI = (u: number) => ease.outCubic(clamp01((u - startI) / spanI));
      const rest = -1.95 + fx.rand.range(-0.1, 0.1);
      const reading = fx.rand.range(0.55, 0.9);
      const shineStart = 0.02 + 0.05 * i;
      const shineSpan = Math.max(0.14, peakU - shineStart);
      const divs = rad / maxR > 0.9 ? 8 : 5;
      const sizeI = (u: number) => rad * sizeEnv(u);
      fx.shape(truckDialFace, {
        name: 'dials', pos: [x, 0], size: sizeI,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
        p: {
          lit: u => brighten * wakeI(u),
          divisions: divs,
          shine: u => -1.55 + 3.15 * ease.smooth(clamp01((u - shineStart) / shineSpan)),
        },
      });
      fx.shape(truckDialNeedle, {
        name: 'needles', pos: [x, 0], size: sizeI,
        rot: u => rest + swing * reading * wakeI(u),
        color: 'accent', color2: 'core', color3: 'primary', glow: 0.18,
        p: { reach: 0.58, lit: u => wakeI(u) },
      });
    }

    // Sun glints: 3D sparkles thrown off the chrome bezels as the light crests.
    const gk = Math.max(0.06, peakU - 0.1);
    fx.field({
      name: 'glints', sprite: 'flare', count: Math.round(glints * fx.intensity),
      at: fx.duration * gk, emit: fx.duration * 0.22,
      life: [fx.duration * 0.105, fx.duration * 0.19],
      from3d: { shape: 'box', w: halfW * 1.42, h: maxR * 1.65, d: 0.16, at: [0, 0, 0.02] },
      speed: [0.15, 0.85], drag: 4, dragZ: 3.5, gravity: 0,
      size: [0.055 * k, 0.115 * k], sizeOver: u => Math.sin(Math.PI * u),
      aspect: 1, spin: [-2.5, 2.5],
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });

    // Dust motes: specks drifting up through the sunbeam in 3D depth.
    if (motes > 0) {
      fx.field({
        name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity),
        at: fx.duration * 0.04, emit: fx.duration * 0.32,
        life: [fx.duration * 0.3, fx.duration * 0.46],
        from3d: { shape: 'box', w: halfW * 1.45, h: maxR * 1.7, d: 0.7, at: [0, 0.02, 0.3] },
        dir: 1.05, spread: 1.3, speed: [0.04, 0.26], gravity: -0.3, drag: 0.9, dragZ: 0.8,
        size: [0.032 * k, 0.062 * k],
        sizeOver: u => Math.sin(Math.PI * clamp01(u * 0.88 + 0.06)),
        alphaOver: u => Math.sin(Math.PI * clamp01(u * 0.9 + 0.05)),
        flow: { strength: 0.1, scale: 0.65, scroll: 0.5, z: 0.05 },
        color: ['core', 'accent'], glow: 0.7,
      });
    }

    fx.sound('rise', { at: fx.duration * 0.06, volume: 0.26, pitch: 0.92 });
    fx.sound('tick', { at: fx.duration * 0.1, volume: 0.16, pitch: 0.9 });
    fx.sound('sparkle', { at: fx.duration * Math.min(0.85, peakU + 0.02), volume: 0.22, pitch: 1.24 });
  },
});
