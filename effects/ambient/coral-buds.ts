import { defineEffect, ease } from '../../core/index.ts';
import { buddingCup, livingCrust } from '../../shapes/coral-buds.ts';

const duration = 3.6;
const turn = 2 * Math.PI;
const grow = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

export default defineEffect({
  id: 'ambient.coral-buds', category: 'ambient', title: 'Coral polyps budding in circles',
  use: 'Play at the centre of a newly settled reef to grow two rings of daughter polyps around the founder.',
  find: {
    en: ['coral polyps budding in circles', 'coral colony growth', 'reef buds opening in rings', 'concentric coral polyps', 'underwater reef regeneration'],
    zh: ['珊瑚虫环形出芽', '珊瑚群体生长', '珊瑚虫一圈圈绽开', '海底珊瑚礁再生'],
  },
  events: ['spawn'], kind: 'growth', objects: [], elemental: true,
  timing: 'once', duration, extent: 2.15, extentMax: 2.95,
  params: {
    radius: { default: 2, min: 1.25, max: 2.65, about: 'Radius of the growing reef in units.' },
    count: { default: 6, min: 4, max: 8, about: 'Buds in the first ring, with twice as many in the second.' },
    plumpness: { default: 1, min: 0.78, max: 1.13, about: 'Diameter of daughter polyps relative to their spacing.' },
    arms: { default: 8, min: 6, max: 12, about: 'Tentacles around each polyp mouth.' },
    reach: { default: 0.82, min: 0.64, max: 0.86, about: 'How far each tentacle stretches when the bud opens.' },
    aperture: { default: 0.14, min: 0.07, max: 0.21, about: 'Extra radius of the mouth as the cup opens.' },
    interval: { default: 0.82, min: 0.55, max: 1.05, about: 'Seconds between the first buds of successive rings.' },
    stagger: { default: 0.46, min: 0.14, max: 0.66, about: 'Seconds for budding to travel around each circle.' },
  },
  variants: {
    sunCoral: { about: 'Large golden cups on a sparse red colony for a shallow reef.', colors: ['#ff7639', '#932a47', '#ffe482'], params: { count: 4, plumpness: 1.12, arms: 10 } },
    tidePool: { about: 'A small dense mat of short sea-green tentacles opens almost in unison.', colors: ['#22d4a0', '#135061', '#a8ffde'], params: { radius: 1.42, count: 8, reach: 0.66, stagger: 0.15 } },
    lace: { about: 'Long pale fingers on a slow violet colony leave gaps between the cups.', colors: ['#bf78ff', '#4c297b', '#ffcadb'], speed: 0.8, params: { plumpness: 0.81, reach: 0.86, arms: 6, interval: 1.03 } },
    glowBlob: { about: 'One glowing fuchsia blob swells in soft round lobes with the spiky bud rings hidden.', colors: ['#ff5cc8', '#d61a7a', '#fff3c4'], glow: 3.2, saturation: 1.6, brightness: 1.18, params: { count: 4, interval: 0.55 }, parts: { founder: { off: true }, innerBuds: { off: true }, outerBuds: { off: true } } },
  },
  build(fx) {
    const { radius, count, plumpness, arms, reach, aperture, interval, stagger } = fx.p as Record<
      'radius' | 'count' | 'plumpness' | 'arms' | 'reach' | 'aperture' | 'interval' | 'stagger', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const phase = fx.rand.range(0, turn);
    const first = 0.35;
    const second = first + interval;
    const retreat = (t: number) => 1 - grow((t - 2.83) / 0.66);
    // In space the colony is a crown of wreaths on the seabed: the mat lies on the floor, the two rings of
    // daughter polyps open as tilted cups leaning back over the mat, and the founder stands at their foot.
    // A normal (right, up, toward the 0 degree viewer) in the floor layer's (right, away, up) axes.
    const lean = (nx: number, ny: number, nz: number): [number, number, number] => [nx, -nz, ny];
    const outerFacing = lean(-0.264, 0.78, 0.568);
    const innerFacing = lean(-0.298, 0.26, 0.918);
    const founderFacing = lean(-0.305, 0.16, 0.939);
    fx.shape(livingCrust, {
      name: 'crust', space: 'ground', color: 'secondary', color2: 'primary', color3: 'accent',
      size: u => {
        const t = u * duration;
        return R * (0.25 * grow(t / 0.32) + 0.36 * grow((t - 0.16) / 0.52) + 0.39 * grow((t - second + 0.32) / 0.61)) * retreat(t);
      },
      p: { phase: -phase - turn / (4 * n), lobes: 2 * n },
    });
    const crown = { arms: Math.round(arms), reach, aperture };
    const sway = fx.reduced ? 0 : 1;
    const founderSize = (u: number) => 0.265 * R * grow(u * 3.48 / 0.36) * grow((1 - u) * 3.48 / 0.42);
    fx.shape(buddingCup, {
      name: 'founder', dur: 3.48, rot: phase, space: 'ground', facing: founderFacing,
      // Its tentacles reach about (reach + 0.1) quad half-sizes out; keep the lowest tips on the mat as it grows.
      pos: u => [0, 0, (reach + 0.095) * 0.995 * founderSize(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      size: founderSize,
      p: { ...crown, unfurl: u => grow((u * 3.48 - 0.16) / 0.42) * grow(((1 - u) * 3.48 - 0.15) / 0.38),
        curl: u => sway * 0.12 * Math.sin(17.4 * u + phase) },
    });
    for (let row = 1; row <= 2; row++) {
      const total = row * n;
      const spacing = Math.min(0.225, 0.41 * row * Math.sin(Math.PI / total));
      const birth = row === 1 ? first : second;
      const dur = 3.48 - row * 0.11 - birth;
      const box = 0.42 * row + 0.26;
      const size = (u: number) => R * box * retreat(birth + u * dur) * grow((1 - u) * dur / 0.29);
      const facing = row === 1 ? innerFacing : outerFacing;
      // Lowest tentacle tips of the wreath rest on the mat; the wreath sinks as it closes.
      const rest = R * (0.403 * row + (reach + 0.11) * spacing * plumpness) * Math.sqrt(1 - facing[2] * facing[2]) + 0.02 * R;
      fx.shape(buddingCup, {
        name: row === 1 ? 'innerBuds' : 'outerBuds', at: birth, dur,
        space: 'ground', facing,
        pos: u => [0, 0, rest * size(u) / (R * box)],
        size,
        color: row === 1 ? 'accent' : 'primary', color2: 'secondary', color3: row === 1 ? 'primary' : 'accent',
        p: { ...crown, count: total, orbit: 0.403 * row / box, stagger, sway,
          phase: phase + (row === 2 ? turn / (2 * total) : 0),
          scale: u => spacing * plumpness / box * grow((1 - u) * dur / 0.42),
          closing: u => grow(((1 - u) * dur - 0.15) / 0.38) },
      });
    }
    fx.sound('portal', { at: first, pitch: 1.28, volume: 0.09 });
    fx.sound('portal', { at: second, pitch: 1.52, volume: 0.07 });
  },
});
