import { defineEffect, ease } from '../../core/index.ts';
import type { EffectDef } from '../../core/types.ts';
import { paletteChip, registerCorners } from '../../shapes/swatch-grid-snap.ts';

const duration = 1.2;
const step = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

function placement(motion: number): EffectDef['build'] {
  return function build(fx) {
    const { pitch, travel, tilt, snap, stroke, arm, strip, fillRatio } = fx.p as Record<
      'pitch' | 'travel' | 'tilt' | 'snap' | 'stroke' | 'arm' | 'strip' | 'fillRatio', number>;
    const cell = pitch * Math.sqrt(fx.intensity);
    const dock = snap / duration;
    const slant = tilt * fx.rand.range(0.76, 1.16);
    const height = fx.rand.range(0.46, 0.72);
    const punch = fx.rand.range(0.09, 0.145);
    const open = (u: number) => step(u / 0.105);
    const leave = (u: number) => 1 - step((u - 0.74) / 0.21);
    const press = (u: number) => step((u - dock + 0.045) / 0.045) * (1 - step((u - dock) / 0.11));
    const line = { segments: 2, head: 1, tail: 0, taper: () => 1 };

    // The cell under the pointer stays at the play origin. Retract the guides before the sample.
    for (const vertical of [true, false]) {
      for (const i of [-1.5, -0.5, 0.5, 1.5]) {
        const span = (u: number) => step((0.8 * u - Math.abs(i) * 0.02) / 0.13) * (1 - step((0.8 * u - 0.61) / 0.19));
        fx.ribbon({ ...line, name: 'grid', dur: duration * 0.8, segments: 8,
          color: ['secondary', Math.abs(i) < 1 ? 'accent' : 'primary', 'secondary'],
          width: u => cell * stroke * (1.2 + 0.4 * fx.look.solid) * span(u),
          path: (s, u) => {
            const along = cell * (s - 0.5) * 3.18 * span(u);
            return vertical ? [cell * i, along] : [along, cell * i];
          },
        });
      }
      const aim = (u: number) => open(u * dock) * (1 - step((u - 0.67) / 0.33));
      fx.ribbon({ ...line, name: 'mark', dur: snap, color: 'accent', width: u => cell * stroke * 2 * aim(u),
        path: (s, u) => {
          const a = (s - 0.5) * 0.42 * cell * aim(u);
          return vertical ? [0, a] : [a, 0];
        },
      });
    }

    // The loose chip rides above the guide, then squares up in the last fraction of its travel.
    const gap = (u: number) => motion * (1 - 0.61 * step((u / dock - 0.18) / 0.8) - 0.39 * step((u / dock - 0.78) / 0.22));
    fx.shape(registerCorners, { name: 'brackets', dur: duration, color: 'accent',
      size: u => cell * (0.51 + 0.08 * gap(u) - 0.035 * motion * press(u)) / 0.84 * open(u) * leave(u),
      p: { arm: u => arm * (1 - step((u - 0.72) / 0.13)), width: u => stroke * (3.4 + 1.7 * press(u)) * (1 - step((u - 0.74) / 0.11)) },
    });
    fx.shape(paletteChip, { name: 'swatch', dur: duration,
      pos: u => [-cell * travel * gap(u), cell * height * gap(u) ** 0.66],
      rot: u => slant * motion * (1 - step((u / dock - 0.58) / 0.42)),
      size: u => cell * fillRatio / 1.76 * open(u) * leave(u) * (1 + 0.13 * gap(u) - 0.1 * motion * press(u)),
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { strip, hole: punch, shine: u => motion < 1 ? -2 : -1.6 + 3.2 * step((u - dock) / 0.23) },
    });
    fx.signal('snap', snap);
    fx.sound('hit', { at: snap, volume: 0.15, pitch: 1.65 });
  };
}

export default defineEffect({
  id: 'ui.swatch-grid-snap', category: 'ui', title: 'Swatch snapping to a grid mark',
  use: 'Play at the destination cell when a dragged colour sample snaps into a palette grid.',
  find: {
    en: ['swatch snapping to grid mark', 'color chip snaps into palette', 'drag and drop colour sample', 'align swatch to cell'],
    zh: ['色卡吸附到网格标记', '色块对齐格点', '拖放调色板色样'],
  },
  events: ['ui.confirm'], timing: 'once', duration, extent: 1.95, extentMax: 2.9,
  kind: 'hud', objects: ['grid', 'swatch'],
  params: {
    pitch: { default: 1, min: 0.72, max: 1.25, about: 'Distance between neighbouring grid lines.' },
    travel: { default: 1.12, min: 0.72, max: 1.4, about: 'Horizontal drag distance in grid cells.' },
    tilt: { default: 0.26, min: 0.06, max: 0.58, about: 'Loose sample angle in radians before alignment.' },
    snap: { default: 0.55, min: 0.34, max: 0.74, about: 'Seconds until the swatch clicks into place.' },
    stroke: { default: 0.029, min: 0.018, max: 0.045, about: 'Thickness of the guides and registration marks in cells.' },
    arm: { default: 0.36, min: 0.21, max: 0.66, about: 'Length of each corner along the target edge.' },
    strip: { default: 0.36, min: 0.19, max: 0.58, about: 'Depth of the tint strip on the colour sample.' },
    fillRatio: { default: 0.78, min: 0.56, max: 0.88, about: 'Fraction of the cell filled by the settled swatch.' },
  },
  variants: {
    quickPick: { about: 'A small chip clicks into a fine grid with a short drag.', params: { travel: 0.75, fillRatio: 0.62, snap: 0.35, stroke: 0.02 }, speed: 1.3 },
    proof: { about: 'A broad tint strip and heavy registration corners emphasise print alignment.', params: { strip: 0.56, arm: 0.63, stroke: 0.042, tilt: 0.08 } },
    longDrag: { about: 'A tilted sample sweeps in from further away and clicks home late.', params: { travel: 1.37, snap: 0.73, tilt: 0.55, fillRatio: 0.84 }, hue: 85 },
  },
  build: placement(1), reduced: placement(0.16),
});
