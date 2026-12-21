import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';

// Sample an articulated leg by distance along its two bones.
function leg(s: number, hip: Vec2, knee: Vec2, foot: Vec2): Vec2 {
  const a = s < 0.5 ? hip : knee, b = s < 0.5 ? knee : foot;
  const t = s < 0.5 ? s * 2 : s * 2 - 1;
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

function build(fx: Fx) {
  const { length, spread, sway, bow, width, cast, stance } = fx.p as Record<
    'length' | 'spread' | 'sway' | 'bow' | 'width' | 'cast' | 'stance', number>;
  const phase = fx.rand.range(0, TAU), motion = fx.reduced ? 0.12 : 1;
  const k = Math.sqrt(fx.intensity);
  const release = (end: number) => ({
    size: (u: number) => Math.max(0, 1 - (u / end) ** 2) ** 2,
    alpha: (u: number) => Math.max(0, 1 - (u / end) ** 3),
  });
  const floor = { space: 'ground', close: release(0.65), glow: 0, head: 1, tail: 0, alpha: 1 } as const;
  const body = { ...floor, name: 'body', close: release(0.54) };
  const dark = (part: string) => fx.recoloured(part) ? 'secondary' : 'dark';
  const breath = (u: number) => 0.029 * motion * Math.sin(TAU * 2 * u + phase);

  for (const side of [-1, 1]) {
    const lag = fx.rand.range(0.2, 0.65) * side, reach = length * fx.rand.range(0.94, 1.02);
    // The base turns first. A delayed wave changes the elevation of the flexible tip.
    // Project the three coordinates down the same oblique light ray at every sample.
    const shadow = (s: number, u: number): Vec2 => {
      const beat = TAU * u + phase;
      const wave = Math.sin(2 * beat - 1.1 * s + lag) + 0.34 * Math.sin(5 * beat - 2.6 * s + side);
      const turn = side * spread + sway * motion * (wave + 0.47 * side * Math.sin(beat - s));
      const bend = side * bow * s * (1 - s) * (1.55 - 2.35 * s);
      const x = side * 0.115 + breath(u) + reach * (s * Math.sin(turn) + bend);
      const away = 0.05 + reach * s * Math.cos(turn);
      const height = reach * s * (0.62 - 0.31 * s + 0.11 * motion * Math.sin(3 * beat + lag - 2 * s));
      return [x + 0.38 * cast * height, away + cast * height];
    };
    const filament = (s: number) => (1.03 - 0.49 * s) * (1 + 0.52 * Math.exp(-750 * (s - 0.085) ** 2));
    fx.ribbon({ ...floor, name: 'penumbra', path: shadow, segments: 44, width: width * k * 1.74,
      taper: s => filament(s) + 0.13 * s, color: ['secondary', 'primary', 'accent'], alpha: 0.84 });
    fx.ribbon({ ...floor, name: 'feelers', path: shadow, segments: 44, width: width * k,
      taper: filament, color: dark('feelers'), alpha: 0.98 });

    // The shadow of the crouching insect: two fine walking legs and a folded jumping leg.
    for (const [y, elbow, rise, foot, end, weight] of [
      [-0.22, 0.36, 0.09, 0.62, 0.02, 0.081],
      [-0.36, 0.47, -0.34, 0.68, -0.53, 0.083],
      [-0.52, 0.54, -0.14, 0.75, -1.01, 0.156],
    ] as const) {
      const path = (s: number, u: number) => leg(s, [0.11 * side, y],
        [elbow * side * stance + breath(u) * 0.7, rise], [foot * side * stance, end]);
      const taper = (s: number) => s < 0.5 ? 0.56 + 0.51 * Math.sin(2 * Math.PI * s) : (1.15 - s) * (weight > 0.1 ? 0.56 : 1.15);
      fx.ribbon({ ...floor, name: 'legs', path, segments: 18, width: weight * k, taper,
        color: ['secondary', dark('legs'), 'primary'] });
    }
    fx.ribbon({ ...body, segments: 12, width: 0.058 * k,
      path: s => [side * (0.06 + 0.19 * s), -0.87 - 0.47 * s], taper: s => 1 - 0.89 * s,
      color: ['secondary', 'accent'] });
  }
  // Two lobes at the crown, a narrower collar and long, folded wing cases.
  const axis = (s: number, u: number): Vec2 => [breath(u) * s, -1.14 + 1.33 * s];
  const outline = (s: number) => Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 2)) *
    (0.65 + 0.41 * s - 0.14 * Math.exp(-420 * (s - 0.72) ** 2) + 0.48 * Math.exp(-110 * (s - 0.89) ** 2));
  fx.ribbon({ ...body, path: axis, segments: 48, width: 0.5 * k, taper: outline,
    color: ['accent', 'secondary', 'primary'] });
  fx.ribbon({ ...body, path: axis, segments: 48, width: 0.41 * k, taper: outline, color: dark('body') });
  for (const side of [-1, 1]) {
    fx.ribbon({ ...body, segments: 20, width: 0.083 * k, color: ['secondary', 'primary', 'accent'],
      path: (s, u) => [side * (0.01 + 0.09 * Math.sin(s * 2.55)) + breath(u) * s * 0.6, -1.02 + s * 0.73],
      taper: s => Math.sin(Math.PI * s) ** 0.65 });
  }
  fx.sound('hit', { volume: 0.035, pitch: 1.9 });
}

export default defineEffect({
  id: 'shadow.cricket-feelers', title: 'Cricket feelers casting swaying shadows', category: 'shadow',
  use: 'Place at the shadow of a resting cricket’s head to sweep two fine antenna shadows across the ground.',
  find: {
    en: ['cricket feelers casting swaying shadows', 'cricket antenna shadows', 'twitching insect silhouette', 'pair of probing feelers', 'insect shadow on the floor'],
    zh: ['蟋蟀触须摇曳的影子', '蟋蟀触角投影', '昆虫剪影', '地面上摆动的两根触须'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 5, release: 0.55, kind: 'shadow', objects: [],
  center: [0, 0.68], extent: 2.5, extentMax: 3.95,
  params: {
    length: { default: 2.42, min: 1.65, max: 2.95, about: 'Reach of the antennae before projection onto the floor.' },
    spread: { default: 0.54, min: 0.34, max: 0.8, about: 'Resting angle of each feeler from the centre line in radians.' },
    sway: { default: 0.24, min: 0.06, max: 0.36, about: 'Angular sweep of the searching tips in radians.' },
    bow: { default: 0.48, min: 0.1, max: 0.85, about: 'Outward arch just beyond the joint of each feeler.' },
    width: { default: 0.075, min: 0.048, max: 0.115, about: 'Thickness of a shadow near the socket in world units.' },
    cast: { default: 0.83, min: 0.28, max: 1.28, about: 'Forward shadow displacement per unit of height above the ground.' },
    stance: { default: 1, min: 0.75, max: 1.4, about: 'Sideways spread of the folded legs.' },
  },
  variants: {
    listening: { about: 'The cricket holds its feelers close together and barely stirs.', speed: 0.65,
      params: { spread: 0.34, sway: 0.07, bow: 0.16, stance: 0.8 } },
    startled: { about: 'Short, widely spread feelers flick rapidly above a braced stance.', speed: 1.45,
      params: { length: 1.76, spread: 0.79, sway: 0.34, cast: 0.32, stance: 1.35, width: 0.098 } },
    lamplight: { about: 'A low amber light draws out long curved shadows with warm edges.',
      colors: ['#d29047', '#342038', '#ffca76'], params: { length: 2.86, cast: 1.26, bow: 0.8, width: 0.09 } },
  },
  build, reduced: build,
});
