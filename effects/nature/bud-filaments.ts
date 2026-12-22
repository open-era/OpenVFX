import { clamp01, defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { glow } from '../../shapes/basic.ts';

const smooth = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
const arch = (s: number) => Math.sin(Math.PI * s);

export default defineEffect({
  id: 'nature.bud-filaments', title: 'Glowing filaments rising from a bud', category: 'nature',
  use: 'Place at the tip of a closed flower bud when its first magic escapes in fine strands of light.',
  find: {
    en: ['glowing filaments rising from bud', 'luminous stamens growing upward', 'threads of light from a flower bud', 'bioluminescent flower tendrils'],
    zh: ['花苞升起发光细丝', '发光花蕊向上生长', '花蕾冒出光丝', '花苞吐丝'],
  },
  kind: 'trail', objects: ['bud'], elemental: true, events: ['spawn', 'spell.cast'],
  timing: 'once', duration: 2.4, center: [0, 0.68], extent: 2.04, extentMax: 2.66,
  params: {
    count: { default: 9, min: 5, max: 13, about: 'Number of separate filaments emerging from the bud.' },
    height: { default: 2.38, min: 1.5, max: 2.96, about: 'Reach of the tallest filament above the bud.' },
    spread: { default: 1.19, min: 0.63, max: 1.65, about: 'Distance the outer strands fan to either side.' },
    width: { default: 0.038, min: 0.024, max: 0.06, about: 'Thickness of each luminous thread.' },
    curl: { default: 0.18, min: 0.05, max: 0.32, about: 'Sideways bend of the strands as they unwind.' },
    rise: { default: 1.02, min: 0.65, max: 1.34, about: 'Seconds for the tips to reach full height.' },
    budSize: { default: 1, min: 0.68, max: 1.32, about: 'Size of the closed bud and its folded sepals.' },
    bead: { default: 0.075, min: 0.045, max: 0.105, about: 'Radius of the light carried at each tip.' },
  },
  variants: {
    candle: { about: 'A few tall golden filaments rise slowly in a narrow column.',
      colors: ['#ffad54', '#ab423d', '#ffe67d', '#fffbe3'], params: { count: 5, height: 2.9, spread: 0.64, rise: 1.3, width: 0.055 } },
    seaFan: { about: 'A low fan of turquoise threads unfurls quickly from a small bud.',
      colors: ['#38dac1', '#285496', '#a1f288', '#e4ffff'], params: { spread: 1.62, height: 1.58, budSize: 0.76, count: 13, rise: 0.68 } },
    firefly: { about: 'Large pink lights ride a loose curl of violet silk.',
      colors: ['#b786ff', '#6337ac', '#ff69b1', '#fff0bf'], params: { count: 7, curl: 0.31, bead: 0.105, width: 0.027, budSize: 1.24 } },
    filmFringe: { about: 'A dense fringe of warm amber fibers emerges from a glowing top edge and dangles downward with no bud.',
      colors: ['#e8501a', '#4a1535', '#ffa200', '#ffd28a'], glow: 1.25,
      params: { count: 13, height: 2.3, spread: 0.95, width: 0.03, curl: 0.06, rise: 0.85, bead: 0.05 },
      parts: {
        bud: { off: true },
        heart: { offset: [0, 2.3], size: 0.95, opacity: 1, glow: 1.4, stretch: [3, 0.3] },
        filaments: { rotation: Math.PI, offset: [0, 2.3] },
        tips: { rotation: Math.PI, offset: [0, 2.3], size: 0.75 },
      } },
  },
  build(fx) {
    const { count, height, spread, width, curl, rise, budSize, bead } = fx.p as Record<
      'count' | 'height' | 'spread' | 'width' | 'curl' | 'rise' | 'budSize' | 'bead', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const dur = fx.duration;
    const budLife = dur * 0.9;
    const swell = (u: number) => budSize * k * smooth(u / 0.12) * smooth((1 - u) / 0.27);
    // Folded sepals cup the teardrop in 3D; the mouth stays fixed at the play point.
    fx.ribbon({ name: 'bud', dur: budLife, head: 1, segments: 6,
      path: (s, u) => [-0.12 * swell(u) * (1 - s * s), swell(u) * (-1.21 + 0.65 * s), -0.05 * swell(u) * (1 - s)],
      width: u => 0.095 * swell(u), taper: s => Math.sqrt(s), color: ['primary', 'secondary'] });
    fx.ribbon({ name: 'bud', dur: budLife, head: 1, segments: 16,
      path: (s, u) => [0, -0.97 * (1 - s) * swell(u), 0],
      width: u => 0.59 * swell(u), taper: s => Math.pow(arch(s), 0.73) * (1.32 - 0.77 * s),
      color: ['secondary', 'primary', 'accent', 'core'], glow: 0.22 });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'bud', dur: budLife, head: 1, segments: 14,
        path: (s, u) => [side * swell(u) * (0.225 * arch(s) + 0.07 * s), swell(u) * (-0.97 + 0.88 * s), side * 0.16 * arch(s) * swell(u)],
        width: u => 0.205 * swell(u), taper: s => arch(s) ** 0.72,
        color: ['primary', 'secondary', 'accent'] });
      fx.ribbon({ name: 'bud', dur: budLife, head: 1, segments: 10,
        path: (s, u) => [side * 0.51 * s * swell(u), (-0.96 + 0.5 * s - 0.079 * arch(s)) * swell(u), -side * 0.21 * s * swell(u)],
        width: u => 0.184 * swell(u), taper: arch, color: ['secondary', 'primary', 'accent'] });
    }
    fx.ribbon({ name: 'bud', dur: budLife, head: 1, segments: 10,
      path: (s, u) => [(-0.18 + 0.3 * s + 0.07 * arch(s)) * swell(u), (-0.83 + 0.64 * s) * swell(u), 0.2 * arch(s) * swell(u)],
      width: u => 0.092 * swell(u), taper: arch, color: ['primary', 'secondary', 'accent'] });
    const breath = (u: number) => smooth(u / 0.16) * smooth((0.8 - u) / 0.27);
    if (!flat) fx.shape(glow, { name: 'heart', dur, size: 0.9 * k, p: { radius: 0.72 },
      color: 'primary', color2: 'accent', alpha: u => 0.54 * breath(u), glow: 0.86 });
    fx.ribbon({ name: 'heart', dur: dur * 0.8, head: 1, segments: 6,
      path: (s, u) => [0, (s - 0.5) * 0.28 * k * breath(u * 0.8)],
      width: u => 0.15 * k * breath(u * 0.8), taper: arch, color: ['accent', 'core', 'accent'], glow: 0.86 });

    const halos: { at: number; dur: number; pos: (u: number) => Vec3; size: number; alpha: (u: number) => number }[] = [];

    const n = Math.max(3, Math.round(count * Math.min(k, 1.25)));
    const drift = fx.rand.angle();
    for (let i = 0; i < n; i++) {
      const lane = 2 * i / (n - 1) - 1;
      const side = Math.abs(lane);
      const at = 0.15 + side * 0.2 + fx.rand.range(0, 0.12);
      const life = dur - at - fx.rand.range(0.06, 0.25);
      const phase = fx.rand.angle();
      const reach = height * k * (1 - 0.36 * side ** 1.7) * fx.rand.range(0.84, 1.02);
      const fan = spread * k * (lane + fx.rand.range(-0.044, 0.044));
      // Alternate depth around the crown so the filaments open into a full 3D floral bouquet.
      const zFan = spread * k * (i % 2 ? 1 : -1) * (0.32 + 0.56 * Math.cos(lane * 1.15));
      const weight = fx.rand.range(0.8, 1.17) * k;
      const path = (s: number, u: number): Vec3 => {
        const time = calm ? 0 : u * life + at;
        const wave = Math.sin(6.6 * s - 2.4 * time + drift) + 0.54 * Math.sin(8.4 * s + phase - 2 * time);
        const waveZ = Math.cos(6.6 * s - 2.4 * time + drift) + 0.54 * Math.cos(8.4 * s + phase - 2 * time);
        return [
          fan * s * (1 + 0.26 * arch(s)) + k * curl * wave * s,
          reach * s,
          zFan * s * (1 + 0.26 * arch(s)) + k * curl * waveZ * s,
        ];
      };
      const head = (u: number) => {
        const t = clamp01(u * life / rise);
        return (calm ? 0.75 + 0.25 * t : t * (1.68 - 0.68 * t));
      };
      const tail = (u: number) => calm ? 0 : smooth((u - 0.62) / 0.35);
      const pulse = (u: number) => smooth(u / 0.093) * smooth((0.97 - u) / 0.24);
      const thread = (u: number) => weight * (flat ? width * 1.2 + 0.031 : width * 1.4) * pulse(u);
      // As the light lifts free, draw a pointed trailing end rather than a cut stump.
      fx.ribbon({ name: 'filaments', at, dur: life, head: 1, segments: 18, width: thread,
        path: (s, u) => path(tail(u) + (head(u) - tail(u)) * s, u),
        taper: s => (1.08 - 0.46 * s) * (0.32 + 0.68 * smooth(s / 0.17)),
        color: i % 2 ? ['accent', 'primary', 'core'] : ['primary', 'secondary', 'accent', 'core'], glow: 0.81 });
      const pos = (u: number) => path(head(u), u);
      const size = (u: number) => bead * weight * pulse(u) * (1.25 - 0.35 * head(u));
      fx.ribbon({ name: 'tips', at, dur: life, head: 1, segments: 6,
        path: (s, u) => {
          const [x, y, z] = pos(u);
          return [x, y + (s - 0.5) * 1.95 * size(u), z];
        },
        width: u => 1.48 * size(u), taper: s => Math.sqrt(4 * s * (1 - s)),
        color: i % 2 ? ['primary', 'core', 'accent'] : ['accent', 'core', 'primary'], glow: 0.92 });
      if (!flat) halos.push({ at, dur: life, pos, size: 4.8 * bead * weight, alpha: u => 0.52 * pulse(u) });
    }
    for (const halo of halos) fx.shape(glow, { name: 'tips', ...halo,
      color: 'accent', color2: 'core', glow: 1, p: { radius: 0.71 } });
    fx.sound('hit', { at: 0.16, volume: 0.12, pitch: 1.6 });
  },
});
