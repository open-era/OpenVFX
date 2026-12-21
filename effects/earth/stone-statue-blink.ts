import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { stoneEffigy } from '../../shapes/stone-effigy.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function portrait(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const p = fx.p;
    const scale = p.size! * Math.sqrt(fx.intensity);
    const shut = .46 - p.hold! / 2;
    const lift = shut + p.hold!;
    const open = (u: number) => 1 - smooth((u - shut + .19) / .19) + smooth((u - lift) / .23);
    const size = (u: number) => scale * smooth(u / .12) * smooth((.975 - u) / .153);
    const common = { dur: 3.6, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent' } as const;
    const cuts = { base: p.plinthWidth!, wear: p.wear!, span: p.eyeWidth! };
    const field = Math.max(1, .24 * p.plinthWidth! + p.shadeLength! + .04);
    // Built in 3D: the carved guardian is a stack of upright stone strata standing in space along the statue's
    // axis. The shadow sheet lies low behind the base, the stepped plinth stands proud toward the viewer, the
    // mantle sits at mid depth, and the carved head is set back with the eyes just proud of its face. Each
    // stratum turns a little differently about the vertical, so the camera sees real depth and relief as it
    // orbits between 0 and 45 degrees. Flat hosts ignore z and facing and project the original drawing.
    const at = (depth: number) => (): Vec3 => [0, 0, depth * scale];
    const FACE = { shadow: [0.06, 0.12, 1], plinth: [0.035, 0, 1], mantle: [0.06, 0.01, 1], stone: [0.14, -0.035, 1] } as const;
    const plinthDepth = 0.035, headDepth = -0.04, eyeDepth = headDepth + 0.018;
    fx.shape(stoneEffigy, {
      ...common, name: 'shadow', pos: at(-0.16), facing: FACE.shadow, size: u => field * size(u),
      color: 'secondary', color2: 'primary',
      p: { ...cuts, field, layer: 0, reach: u => .12 + (p.shadeLength! - .12) * (calm ? .5 : smooth((u - .1) / .74)) },
    });
    fx.shape(stoneEffigy, { ...common, name: 'plinth', pos: at(plinthDepth), facing: FACE.plinth, size, p: { ...cuts, layer: 1 } });
    fx.shape(stoneEffigy, { ...common, name: 'mantle', pos: at(0), facing: FACE.mantle, size, p: { ...cuts, layer: 2 } });
    fx.shape(stoneEffigy, { ...common, name: 'stone', pos: at(headDepth), facing: FACE.stone, size, p: { ...cuts, layer: 3 } });
    fx.shape(stoneEffigy, {
      ...common, name: 'eyes', pos: at(eyeDepth), facing: FACE.stone, size, color: 'core',
      p: { ...cuts, layer: 4, open, gaze: u => calm ? 0 : p.gaze! * smooth((u - lift) / .19) },
    });
    fx.sound('hit', { at: 3.6 * shut, volume: .18 });
    fx.sound('hit', { at: 3.6 * lift, volume: .1 });
  };
}

export default defineEffect({
  id: 'earth.stone-statue-blink',
  title: 'Stone statue slow blink',
  category: 'earth',
  use: 'Center on a shrine portrait when the carved guardian slowly shuts its eyes and looks back at the player.',
  find: {
    en: ['stone statue slow blink', 'living stone guardian', 'carved eyelids closing', 'blinking marble bust', 'idol opens eyes'],
    zh: ['石像缓慢眨眼', '石雕闭眼', '守护神像睁眼', '雕像苏醒'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 3.6,
  extent: 2.1,
  extentMax: 3.8,
  kind: 'figure',
  objects: ['plinth', 'mantle', 'stone'],
  params: {
    size: { default: 2.1, min: 1.5, max: 2.4, about: 'Half-height of the carving and its surround.' },
    eyeWidth: { default: 1, min: .72, max: 1.12, about: 'Width of each almond-shaped eye socket.' },
    hold: { default: .15, min: .045, max: .32, about: 'Share of the play spent with the lids fully shut.' },
    plinthWidth: { default: 1, min: .79, max: 1.21, about: 'Width of the stepped stone pedestal.' },
    wear: { default: 1, min: .28, max: 2, about: 'Depth of the pitting and width of the fractures.' },
    shadeLength: { default: .69, min: .25, max: 1.23, about: 'Final reach of the projected silhouette toward the right.' },
    gaze: { default: .016, min: -.061, max: .061, about: 'Sideways shift of both irises as the lids lift.' },
  },
  variants: {
    sunsetShade: {
      about: 'Amber light rakes the sandstone as its long violet shadow stretches across the ground.',
      colors: ['#ffb56a', '#9f493c', '#ffdc92', '#ffe3a4'],
      parts: { shadow: { colors: ['#5a426e', '#ab6b95'] } },
      params: { shadeLength: 1.08, size: 1.5, hold: .27, plinthWidth: .85 }, speed: .72,
    },
    jadeWatcher: {
      about: 'A smooth green shrine idol opens wide eyes to glance to the left.',
      colors: ['#87d8b7', '#195658', '#ebbd61', '#fff5cd'],
      params: { wear: .34, eyeWidth: 1.12, gaze: -.058, hold: .055 }, speed: 1.28,
    },
    weathered: {
      about: 'An old grey monument with chipped brows lingers with its eyes closed.',
      colors: ['#afb2bd', '#535673', '#adc6da', '#fbf3d6'],
      params: { wear: 1.96, plinthWidth: 1.19, eyeWidth: .78, hold: .3, gaze: .053 },
    },
  },
  build: portrait(false),
  reduced: portrait(true),
});
