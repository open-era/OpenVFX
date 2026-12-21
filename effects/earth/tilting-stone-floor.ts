import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { bankedPavers, floorDrift, pivotShadow } from '../../shapes/tilting-stone-floor.ts';

const params = {
  radius: { default: 2.55, min: 1.8, max: 3.2, about: 'Half-span of the framing around the stone platform.' },
  rows: { default: 5, min: 4, max: 7, about: 'Number of staggered courses from front to back.' },
  bevel: { default: 0.065, min: 0.033, max: 0.11, about: 'Width of the chiseled faces along each joint.' },
  depth: { default: 0.092, min: 0.045, max: 0.125, about: 'Thickness of the exposed stone ledge.' },
  tilt: { default: 0.29, min: 0.13, max: 0.34, about: 'Slope reached when the right edge tips down.' },
  drift: { default: 0.15, min: 0.05, max: 0.24, about: 'Lateral camera travel as a fraction of the platform radius.' },
  crest: { default: 0.47, min: 0.32, max: 0.61, about: 'Fraction of the shot before the floor reaches its steepest angle.' },
  grit: { default: 26, min: 10, max: 50, about: 'Stone fragments dislodged at the lower edge.' },
};

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

function build(calm: boolean) {
  return (fx: Fx<keyof typeof params>) => {
    const { radius, rows, bevel, depth, tilt, drift, crest, grit } = fx.p as Record<keyof typeof params, number>;
    const r = radius * Math.sqrt(fx.intensity);
    const grain = fx.rand.range(1, 19);
    const dur = fx.duration;
    const size = (u: number) => r * smooth(u / 0.145) * smooth((0.97 - u) / 0.21);
    const tip = (u: number) => smooth((u - 0.13) / (crest - 0.13)) - 0.85 * smooth((u - crest) / (0.88 - crest));
    const bank = (u: number) => -tilt * (calm ? 0.38 + 0.13 * tip(u) : tip(u));
    // The camera trails the hinge, passing through centre after the stones begin to settle.
    const slide = (u: number) => drift * (calm ? 0.12 : 1) * (smooth((u - 0.18) / crest) - smooth((u - 0.68) / 0.30));
    const pos = (u: number): [number, number] => [-size(u) * slide(u), size(u) * (0.105 + 0.36 * slide(u))];
    const pitch = (u: number) => 0.63 + 0.27 * bank(u);
    const surface = { bank, pitch, rows: Math.round(rows), bevel, depth, grain };
    fx.post(floorDrift, {
      name: 'camera', dur,
      fallback: { shape: pivotShadow, spec: {
        name: 'camera', space: 'ground', dur, size, glow: 0, color: 'secondary', color2: 'primary',
        pos: u => [-0.35 * size(u) * slide(u), size(u) * (0.015 + 0.12 * slide(u))],
      } },
      p: { slide: u => -0.18 * slide(u), roll: u => -0.11 * bank(u) * smooth((0.96 - u) / 0.2) },
    });
    fx.shape(bankedPavers, {
      name: 'ledge', space: 'ground', dur, size, pos, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', p: { ...surface, bed: 1 },
    });
    fx.shape(bankedPavers, {
      name: 'paving', space: 'ground', dur, size, pos, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', p: surface,
    });
    const strike = crest * dur;
    fx.field({
      name: 'grit', sprite: 'shard', at: strike - 0.16, emit: 0.32, life: [0.32, 0.58],
      from3d: { shape: 'box', at: [r * (0.72 - slide(crest)), r * (0.12 - 0.72 * tilt), 0.06 * r], w: r * 0.17, h: r * 0.26, d: r * 0.61 },
      count: grit * fx.intensity, size: [0.016 * r, 0.041 * r], sizeOver: keys([0, 0], [0.14, 1], [0.54, 0.84], [1, 0]),
      dir: 0.36, spread: 1.75, speed: [0.24 * r, (calm ? 0.32 : 0.91) * r], tilt: -0.18,
      gravity: (calm ? 0.6 : 2.5) * r, drag: 1.2, spin: [-5, 5], color: ['accent', 'primary', 'secondary'], glow: 0,
    });
    fx.sound('sweep', { at: dur * 0.14, pitch: 0.54, volume: 0.38 });
    fx.sound('hit', { at: strike, pitch: 0.55, volume: 0.54 });
    fx.feel({ at: strike, shake: 0.075 });
  };
}

export default defineEffect({
  id: 'earth.tilting-stone-floor', title: 'Tilting stone floor with camera drift', category: 'earth',
  use: 'Place at the pivot of a trap floor as the flagstones bank sideways and the view slides after them.',
  find: {
    en: ['tilting stone floor camera drift', 'banking flagstone platform', 'dungeon floor tips sideways', 'sloping paving stones with camera sway'],
    zh: ['石板地面倾斜镜头漂移', '倾斜的石砖平台', '地牢地板侧翻', '镜头随地面晃动'],
  },
  events: ['hit.heavy'], needs: ['scene-image'], timing: 'once', duration: 2.6,
  extent: 2.85, extentMax: 4, kind: 'deform', objects: ['ledge', 'paving'], params,
  variants: {
    limestone: { about: 'Broad pale blocks tip slowly in a weathered courtyard.', colors: ['#d8be91', '#685047', '#fff4d2'], params: { rows: 4, crest: 0.6, tilt: 0.16, grit: 12 } },
    slate: { about: 'Tight courses of blue slate break sharply to the right.', colors: ['#8299b1', '#30364c', '#daeff5'], params: { rows: 7, crest: 0.33, depth: 0.055, drift: 0.22 }, speed: 1.22 },
    trapdoor: { about: 'A thick trap slab pitches hard and shakes loose a shower of grit.', params: { tilt: 0.34, depth: 0.125, bevel: 0.1, grit: 48, drift: 0.07 }, scale: 1.14 },
  },
  build: build(false), reduced: build(true),
});
