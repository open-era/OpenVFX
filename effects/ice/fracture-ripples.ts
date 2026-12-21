import { defineEffect, ease, fall, ramp } from '../../core/index.ts';

type Point = [number, number];
type Builder = Parameters<typeof defineEffect>[0]['build'];

// Follow the same corners on both lips of a split, even as its tip advances.
function along(points: Point[], s: number): Point {
  const t = s * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(t));
  const a = points[i]!, b = points[i + 1]!;
  return [a[0] + (b[0] - a[0]) * (t - i), a[1] + (b[1] - a[1]) * (t - i)];
}

function fracture(fx: Parameters<Builder>[0], calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const radius = p.radius! * k;
  const depth = p.depth!;
  const flat = fx.look.solid > 0;
  const line = k * p.thickness! * (flat ? 1.26 : 1.12);
  const mirrorFade = fall(0.44, ease.in);
  const crestFade = fall(0.3, ease.in);
  const count = Math.round(p.cracks!);
  const turn = fx.rand.range(0, 1) * 0.8;
  const ground = 'ground' as const;
  const pool = (x: number, y: number): Point => [x * radius, y * radius * depth];

  // An interrupted reflection runs across the impact. Successive strips of the
  // reflected light shear sideways as the same wavefront crosses them.
  const firstWave = 0.08 + p.splitTime! * 0.33;
  const waveFront = ramp(calm ? 0.66 * 1.14 : 0.07, 1.14, ease.out);
  for (let i = 0; i < 11; i++) {
    const y = (i - 5) * 0.123 + 0.034 * Math.sin(i * 1.7);
    const x = 0.39 - y * 0.26 + fx.rand.range(-0.06, 0.06);
    const span = (0.55 + fx.rand.range(0, 1) * 0.64) * p.mirror! * (1 - 0.64 * Math.abs(y));
    const shift = (i % 2 ? -1 : 1) * (calm ? 0.012 : 0.087);
    const at = 0.025 + Math.abs(y) * 0.21;
    const distance = Math.hypot(x, y);
    fx.ribbon({
      name: 'reflection', space: ground, at, dur: 1.02 - at, segments: 4,
      path: (s, u) => {
        const age = at + (1.02 - at) * u - firstWave;
        const lag = waveFront(Math.max(0, age) / (1.32 - firstWave)) - distance;
        const swell = age < 0 ? 0 : Math.cos(18 * lag) * Math.exp(-5 * Math.abs(lag));
        return pool(x + (2 * s - 1) * span * (1 + 0.24 * swell) + shift * swell, y + 0.025 * Math.sin(s * 4 + y * 6) * swell);
      },
      width: u => line * (i % 3 === 0 ? 1.32 : 0.86) * Math.min(1, u * 8) * mirrorFade(u),
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.55),
      color: i % 3 === 0 ? ['secondary', 'accent', 'primary'] : ['primary', 'core', 'accent'],
      glow: 0.32, alpha: flat ? 1 : 0.72,
    });
  }

  for (let i = 0; i < count; i++) {
    const angle = turn + (i + fx.rand.range(0, 1) * 0.36) * Math.PI * 2 / count;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const length = (i % 2 === 0 ? 0.86 : 0.59) + 0.13 * fx.rand.range(0, 1);
    const side = i % 2 ? -1 : 1;
    const joint = (r: number, b: number) => pool(dx * r * length - dy * b, dy * r * length + dx * b);
    const pts: Point[] = [joint(0, 0), joint(0.23, 0.035 * side), joint(0.4, -0.064 * side),
      joint(0.54, -0.038 * side), joint(0.72, -0.11 * side), joint(0.8, -0.073 * side), joint(1, -0.14 * side)];
    const at = fx.rand.range(0, 1) * 0.062;
    const dur = 1.04 - at - fx.rand.range(0, 1) * 0.12;
    const open = ramp(calm ? 0.68 : 0.025, 1, ease.outCubic);
    const head = (u: number) => open(Math.min(1, u * dur / p.splitTime!));
    const shrink = fall(0.51);
    const width = (u: number) => line * (i % 2 ? 0.73 : 1) * shrink(u);
    const path = (s: number) => along(pts, s);
    const seam = { name: 'cracks', space: ground, at, dur, head, path, segments: pts.length - 1, taper: (s: number) => 1 - s * s };
    fx.ribbon({ ...seam, width: u => width(u) * 1.72, color: 'secondary', glow: 0 });
    fx.ribbon({ ...seam, width: u => width(u) * 0.8, color: ['core', 'primary', 'accent'], glow: 0.42 });

    const fork = [pts[2]!, joint(0.51, -0.19 * side), joint(0.62, -0.2 * side), joint(0.72, -0.32 * side)];
    fx.ribbon({
      name: 'forks', space: ground, at: at + p.splitTime! * 0.17, dur: dur * 0.84,
      path: s => along(fork, s), segments: fork.length - 1, head,
      width: u => width(u) * 1.04, taper: s => 1 - s * s, color: ['accent', 'primary'], glow: 0.28,
    });
  }

  // Each low crest has two separated shoulders, with a narrow travelling catchlight.
  for (let i = 0; i < Math.round(p.waves!); i++) {
    const at = firstWave + i * 0.115;
    const dur = 1.32 - at;
    const reach = 1.14 - i * 0.135;
    const expand = ramp(calm ? 0.66 * reach : 0.07, reach, ease.out);
    for (let side = 0; side < 2; side++) {
      const start = side * Math.PI + 0.12 + i * 0.16;
      const path = (s: number, u: number) => {
        const a = start + s * 2.74;
        const r = expand(u) * (1 + 0.018 * Math.sin(a * 7 + i));
        return pool(r * Math.cos(a), r * Math.sin(a));
      };
      const crest = { name: 'ripples', space: ground, at, dur, path, segments: 20,
        taper: (s: number) => Math.sin(s * Math.PI) ** 0.65 };
      const thin = (u: number) => k * p.crest! * (flat ? 1.4 : 1.26) * (1 - i * 0.1) * crestFade(u);
      fx.ribbon({ ...crest, width: thin, color: ['secondary', 'primary', 'secondary'], glow: 0.16 });
      fx.ribbon({ ...crest, path: (s, u) => path(0.1 + 0.6 * s, u), segments: 12,
        width: u => thin(u) * 0.46, color: ['accent', 'core', 'accent'], glow: 0.56 });
    }
  }
  if (!calm) fx.feel({ shake: 0.075 });
  fx.sound('hit', { pitch: 1.45 });
  fx.sound('splash' as Parameters<typeof fx.sound>[0], { at: firstWave });
}

export default defineEffect({
  id: 'ice.fracture-ripples',
  title: 'Cracking ice with reflection ripples',
  category: 'ice',
  use: 'Play at a footfall or impact on thin lake ice to split the surface and send ripples through its reflected light.',
  find: {
    en: ['cracking ice reflection ripples', 'frozen lake cracks', 'thin ice splitting underfoot', 'rippling broken reflection', 'ice fissure waves'],
    zh: ['冰面开裂倒影涟漪', '冰湖裂纹', '薄冰碎裂', '水面倒影波纹'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.4, extent: 2.45, extentMax: 3.25,
  kind: 'branch', objects: [], elemental: true,
  params: {
    radius: { default: 2, min: 1.25, max: 2.7, about: 'Radius of the cracked patch before the waves overtake it.' },
    depth: { default: 0.59, min: 0.38, max: 0.92, about: 'Front to back depth of the frozen surface.' },
    cracks: { default: 7, min: 4, max: 10, about: 'Number of main splits with a fork on each.' },
    thickness: { default: 0.072, min: 0.044, max: 0.104, about: 'Width of the split ice and its glinting edges.' },
    splitTime: { default: 0.31, min: 0.16, max: 0.54, about: 'Seconds for a crack to run to its tip.' },
    waves: { default: 3, min: 2, max: 4, about: 'Number of spreading ripple crests.' },
    crest: { default: 0.095, min: 0.058, max: 0.145, about: 'Thickness of the wave crests.' },
    mirror: { default: 0.23, min: 0.11, max: 0.36, about: 'Half width of the band of reflected light relative to the ice radius.' },
  },
  variants: {
    hairline: { about: 'A few fine breaks race across shallow ice under a light step.', params: { cracks: 4, thickness: 0.045, splitTime: 0.18, waves: 2 }, scale: 0.76 },
    deepFreeze: { about: 'Thick blue ice splits slowly into a dense web of faults.', colors: ['#38bcff', '#314ea0', '#acefff'], params: { cracks: 10, thickness: 0.098, splitTime: 0.52, depth: 0.82 }, speed: 0.8 },
    moonlit: { about: 'Four low waves scatter a wide silver reflection across the lake.', colors: ['#98beff', '#5055a7', '#bceaf9'], params: { waves: 4, crest: 0.13, mirror: 0.35, depth: 0.42, cracks: 5 } },
    inwardCrack: { about: 'Fine splits run inward over thin pale ice toward the strike as the surface closes.', colors: ['#58c8f2', '#2a6a8e', '#b8efff'], reverse: true, scale: 0.94, speed: 0.95, params: { radius: 1.95, depth: 0.52, cracks: 6, thickness: 0.068, splitTime: 0.5, waves: 2, crest: 0.095, mirror: 0.3 } },
    brashSurge: { about: 'A broad whitish surge rolls thick crests across a dense sheet of broken ice like brash driven ashore.', colors: ['#c2f4ff', '#32728f', '#ffffff'], speed: 0.75, intensity: 1.1, params: { radius: 2.7, depth: 0.38, cracks: 10, thickness: 0.1, splitTime: 0.32, waves: 4, crest: 0.145, mirror: 0.36 } },
  },
  build(fx) { fracture(fx, false); },
  reduced(fx) { fracture(fx, true); },
});
