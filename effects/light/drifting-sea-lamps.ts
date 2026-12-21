import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { seaGlints, seaLamp, seaSwell, seaWick } from '../../shapes/light-drifting-sea-lamps.ts';

type Param = 'count' | 'spacing' | 'lampSize' | 'sway' | 'swell' | 'cycles' | 'wick' | 'reflection' | 'umbrella';

/** Revolved 3D lantern (cork raft, curved glass globe, flared brim, vented roof); 144 triangles at 12 segments. */
const lampLathe = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [
    [0, 0], [0.56, 0], [0.34, 0.14], [0.4, 0.5], [0.26, 0.84], [0.43, 0.96], [0.14, 1.22], [0, 1.32],
  ] as const,
};

function drift(fx: Fx<Param>, calm: boolean) {
  const { count, spacing, lampSize, sway, swell, cycles, wick, reflection, umbrella } = fx.p as Record<Param, number>;
  const n = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const start = fx.rand.range(0, TAU);
  const phase = (u: number) => start + TAU * u * (calm ? 1 : Math.round(cycles));
  const motion = calm ? 0.16 : 1;
  const close = { size: (u: number) => Math.max(0, 1 - 1.25 * u * u) ** 2 };
  const reach = (n - 1) * spacing * 0.5;
  const waterWidth = reach + 1.18 * lampSize;
  fx.shape(seaSwell, {
    name: 'waves', space: 'ground', pos: [0, 0, 0.02], size: [waterWidth * k, 1.15 * k],
    color: 'secondary', color2: 'primary', color3: 'accent', close,
    p: { phase, height: 0.04 + 0.71 * swell * motion },
  });

  // Each lantern stands on the water plane at a staggered depth; the reflections lie flat on the surface beneath it.
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) * 0.5) * spacing;
    const depth = Math.abs(x) / Math.max(reach, 0.01);
    const lanternY = k * (depth - 0.3) * (n > 1 ? 0.34 : 0);
    const r = lampSize * k * (1 - 0.21 * depth) * (n > 3 ? 0.8 : 1) * (1 - 0.32 * umbrella * Math.min(1,n-1));
    const offset = fx.rand.range(-0.22, 0.22) - x * 10 / waterWidth;
    const roll = (u: number) => phase(u) + offset;
    const angle = (u: number) => sway * motion * (0.88 * Math.cos(roll(u)) + 0.12 * Math.sin(2 * roll(u)));
    const footX = (u: number) => k * (x + 0.48 * motion * swell * Math.cos(roll(u)));
    const footY = (u: number) => k * (0.04 - motion * swell * Math.sin(roll(u)));
    const float = (u: number): [number, number, number] => [footX(u), footY(u), -lanternY];
    const power = (u: number) => wick * (0.83 + motion * (0.11 * Math.sin(3 * roll(u)) + 0.06 * Math.cos(5 * roll(u))));
    fx.shape(seaGlints, {
      name: 'reflections', space: 'ground', pos: u => [footX(u), lanternY - 0.52 * reflection * r, 0.04],
      size: [0.806 * r, reflection * r * 0.684], color: 'accent', color2: 'primary',
      close: { size: u => Math.max(0, 1 - 2.5 * u * u) ** 2 },
      p: { phase: roll, power, swell: 0.33 * swell * motion },
    });
    // Draw the 3D lathe lantern first (matched tilt sign, tucked size, dark base) so 2D GL2 keeps seaLamp crisp on top.
    // At count 4, pair the symmetric outer lanterns into one instanced mesh to stay within the 16-draw-item budget.
    if (n === 4 && i === 0) {
      fx.mesh({
        name: 'lanterns', geometry: lampLathe, count: 2, variation: 0, pos: [0, lanternY, 0.08 * r],
        radius: k * reach, rot: 0, size: 0.78 * r, tilt: 0,
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.62, emissive: 0.16,
        close, fallback: 'none',
      });
    } else if (!(n === 4 && i === 3)) {
      fx.mesh({
        name: 'lanterns', geometry: lampLathe, pos: [k * x, lanternY, 0.08 * r],
        size: 0.78 * r, tilt: (u) => -angle(u),
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.62, emissive: 0.16,
        close, fallback: 'none',
      });
    }
    fx.shape(seaLamp, {
      name: 'lanterns', pos: float, facing: 'upright', size: (umbrella > 0 ? 2.24 : 1.52) * r, rot: angle,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08, close,
      p: { shade: umbrella, wick: power },
    });
    fx.shape(seaWick, {
      name: 'flames', pos: u => [footX(u), footY(u), -lanternY + 0.34 * r], facing: 'upright', size: 1.18 * r, rot: angle,
      color: 'accent', color2: 'core', glow: 0.26 * wick, close,
      p: { power, bend: u => -1.6 * angle(u) },
    });
  }
  fx.sound('rain', { loop: true, volume: 0.12, pitch: 0.72 });
}

export default defineEffect({
  id: 'light.drifting-sea-lamps',
  title: 'Drifting sea lamps',
  category: 'light',
  use: 'Place at the waterline to float a group of dim lamps on the swell, each casting a broken trail of light.',
  find: {
    en: ['dimmed lamps swaying on sea', 'floating lanterns', 'rocking sea lights', 'faint oil lamps', 'lamplight on waves'],
    zh: ['海面摇曳的暗灯', '漂浮的灯笼', '海上渔灯', '水中灯影'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 5, release: 0.72,
  extent: 2.55, extentMax: 4.05, center: [0, 0.2],
  kind: 'glow', objects: ['lanterns'],
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of lamps afloat, rounded to the nearest whole lamp.' },
    spacing: { default: 1.38, min: 1.12, max: 1.76, about: 'Distance between adjacent floats.' },
    lampSize: { default: 0.94, min: 0.66, max: 1.12, about: 'Scale of each lantern and its reflection.' },
    sway: { default: 0.27, min: 0.04, max: 0.46, about: 'How far each lamp tilts from upright in radians.' },
    swell: { default: 0.16, min: 0.035, max: 0.27, about: 'Height of the passing waves that lift the floats.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Full swells per loop, rounded to a whole number.' },
    wick: { default: 0.46, min: 0.16, max: 1, about: 'Turn up the wick for a larger flame and brighter glass.' },
    reflection: { default: 1.23, min: 0.65, max: 1.68, about: 'Length of the broken stripe below each lamp.' },
    umbrella: { default: 0, min: 0, max: 1, about: 'Open a scalloped umbrella over each lamp, with 0 for none.' },
  },
  variants: {
    underUmbrella: {
      about: 'A single low flame sheltered by a broad striped umbrella on a rainy night.',
      params: { count: 1, umbrella: 1, lampSize: 1.1, wick: 0.32, swell: 0.045, sway: 0.07, cycles: 1 },
      colors: ['#eb974a', '#414579', '#ffd778'], parts: { waves: { off: true }, reflections: { off: true } },
    },
    stormWatch: {
      about: 'A pair of bright warning lamps rocks in steep, fast waves.',
      params: { count: 2, swell: 0.27, cycles: 3, sway: 0.44, wick: 0.98, spacing: 1.7 },
      colors: ['#ff7746', '#214064', '#ffdd79'],
    },
    moonFleet: {
      about: 'Four cool blue lights cast long, slow reflections across a sheltered bay.',
      params: { count: 4, spacing: 1.22, reflection: 1.68, swell: 0.08, cycles: 1, sway: 0.12 },
      colors: ['#5aa5e9', '#47448b', '#89f5ee'],
    },
  },
  build(fx) { drift(fx, false); },
  reduced(fx) { drift(fx, true); },
});
