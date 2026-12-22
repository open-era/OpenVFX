import { clamp01, defineEffect } from '../../core/index.ts';

const tau = 2 * Math.PI;

// Integrate a linear change of direction over the width of each bend.
function turn(d: number, radius: number) {
  if (d < -radius) return 0;
  if (d > radius) return d;
  return (d + radius) ** 2 / (4 * radius);
}

export default defineEffect({
  id: 'smoke.corner-scent',
  title: 'Scent around corners',
  category: 'smoke',
  use: 'Place at the last known position of a quarry to reveal a smoky scent crossing a passage and doubling around two corners.',
  find: {
    en: ['smoky scent drifting around corners', 'follow a scent trail', 'winding aroma wisp', 'tracking by smell', 'smoke turning a corner'],
    zh: ['绕过墙角的气味烟丝', '气味追踪', '转弯的烟缕', '香气飘过走廊'],
  },
  events: ['enemy.lost'],
  timing: 'once', duration: 3.4,
  center: [2.1, 1.18], extent: 2.48, extentMax: 3.5,
  kind: 'trail', objects: [],
  params: {
    reach: { default: 4.2, min: 3.2, max: 5.2, about: 'Total distance along the two horizontal passages.' },
    offset: { default: 2.36, min: 1.55, max: 3.35, about: 'Distance between the turns across the passage.' },
    bend: { default: 0.077, min: 0.04, max: 0.15, about: 'Fraction of the route used to ease into each turn.' },
    width: { default: 0.26, min: 0.16, max: 0.39, about: 'Breadth of the main smoke thread in units.' },
    curl: { default: 0.14, min: 0.055, max: 0.23, about: 'How far wisps stray to either side of the trail.' },
    waves: { default: 3.7, min: 2.2, max: 5.5, about: 'Number of ripples carried along the whole route.' },
    linger: { default: 0.48, min: 0.25, max: 0.59, about: 'Fraction of the play before the tail leaves the source.' },
  },
  variants: {
    coldTrail: { about: 'A low blue-grey wisp lingers along an old trail in a narrow passage.', params: { width: 0.3, offset: 1.78, linger: 0.54, curl: 0.085, waves: 2.5 }, colors: ['#518db5', '#424b87', '#a1c6e4'] },
    kitchen: { about: 'A broad warm aroma drifts slowly around a doorway.', speed: 0.76, params: { width: 0.37, reach: 3.4, bend: 0.14, linger: 0.49 }, colors: ['#e69a56', '#994d44', '#ffe1ad'] },
    hound: { about: 'Follow a fresh scent quickly up a long zigzag with tightly curled edges.', speed: 1.34, params: { offset: 3.2, bend: 0.045, waves: 5.3, curl: 0.2 } },
  },
  build(fx) {
    const { reach, offset, bend, width, curl, waves, linger } = fx.p as Record<
      'reach' | 'offset' | 'bend' | 'width' | 'curl' | 'waves' | 'linger', number>;
    const seed = tau * fx.rand.int(65536) / 65536;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const weight = width * Math.sqrt(fx.intensity);
    const head = (u: number) => calm ? 1 : 1 - (1 - clamp01(u / 0.7)) ** 1.36;
    const tail = (u: number) => calm ? 0 : clamp01((u - linger) / (1 - linger)) ** 1.26;
    const veil = (u: number) => clamp01(u / 0.14) * clamp01((0.98 - u) / 0.27) ** 1.5;

    // A horizontal draft turns across the gap and back onto its original heading.
    // Offset the filaments along its normal, so they fan around both bends together.
    function drift(t: number, u: number, side: number): [number, number, number] {
      const cross = turn(t - 0.33, bend) - turn(t - 0.67, bend);
      const tilt = (clamp01((t - 0.33 + bend) / (2 * bend)) - clamp01((t - 0.67 + bend) / (2 * bend))) * Math.PI / 2;
      const wave = tau * (t * waves - u * (calm ? 0.12 : 1.85)) + seed;
      const amplitude = curl * (1 - 0.4 * Math.sin(2 * tilt)) * Math.min(1, 4.2 / waves);
      const sway = amplitude * Math.max(0, Math.sin(Math.PI * t)) ** 0.45 * (0.72 * Math.sin(wave) + 0.28 * Math.cos(1.76 * wave + seed)
        + side * (0.64 + 0.62 * Math.cos(wave * 0.77 + side)));
      const z = offset * 0.44 * Math.sin(tau * (t * 1.15 - 0.08)) + sway * 1.4 + side * 0.12 * weight;
      return [reach * (t - cross) / 0.66 - Math.sin(tilt) * sway, offset * cross / 0.34 + Math.cos(tilt) * sway, z];
    }

    for (const [name, side, breadth, opacity, color] of [
      ['haze', -0.26, 1.84, 0.23, 'secondary'],
      ['scent', 0, 0.96, 0.65, 'primary'],
      ['silk', 0.89, 0.43, 0.79, 'accent'],
      ['silk', -1.14, 0.28, 0.56, 'primary'],
    ] as const) {
      fx.ribbon({
        name, material: 'smoke', color, segments: 96,
        path(s, u) {
          const start = tail(u);
          return drift(start + (head(u) - start) * s, u, side);
        },
        width: u => weight * breadth * veil(u) * (flat && name === 'haze' ? 0.75 : 1),
        taper: s => Math.sin(Math.PI * s) ** 0.68 * (0.83 + 0.17 * Math.sin(tau * 3 * s + seed + side * 3)),
        alpha: u => (flat ? 1 : opacity) * clamp01((0.97 - u) / 0.14),
      });
    }

    // Small scrolls split from the outer bank as the front rounds each corner.
    for (const sign of [1, -1]) {
      const joint = sign > 0 ? 0.33 : 0.67;
      const r = curl * (1.55 + 0.2 * Math.sin(seed + sign));
      fx.ribbon({
        name: 'eddies', material: 'smoke', color: ['secondary', 'primary', 'accent'], segments: 38,
        path(s, u) {
          const [x, y, z] = drift(joint, u, 0);
          const angle = s * (tau * 1.12 + (calm ? 0.12 : 1.25) * u) - Math.PI / 4;
          const radius = sign * Math.SQRT2 * r * (1 - s * 0.92);
          return [x + sign * r + radius * Math.sin(angle), y - sign * r + radius * Math.cos(angle), z + radius * 0.85 * Math.cos(angle)];
        },
        width: u => weight * 0.46 * veil(u) * clamp01((head(u) - joint) * 7) * clamp01((joint + 0.18 - tail(u)) * 5),
        taper: s => Math.sin(Math.PI * s) ** 0.63 * (1 - 0.48 * s),
        alpha: u => (flat ? 1 : 0.74) * clamp01((0.97 - u) / 0.14),
      });
    }
    fx.sound('sweep', { volume: 0.13, pitch: 0.72 });
  },
});
