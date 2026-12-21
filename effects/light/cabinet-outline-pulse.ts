import { defineEffect, keys } from '../../core/index.ts';
import { cabinetBody, cabinetDoors, cabinetGlint, cabinetPanels, cabinetRim, cabinetSolid } from '../../shapes/cabinet-outline-pulse.ts';

export default defineEffect({
  id: 'light.cabinet-outline-pulse',
  title: 'Cabinet outline light pulse',
  category: 'light',
  use: 'Centre on a searchable cabinet to pulse light around its edges when the player comes within reach.',
  find: {
    en: ['cabinet outline pulses with light', 'glowing cupboard edges', 'wardrobe interaction highlight', 'searchable furniture pulse'],
    zh: ['柜子轮廓脉冲发光', '可交互衣柜描边', '橱柜边缘闪光', '搜索家具提示'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: 1.8,
  extent: 1.66,
  extentMax: 2.14,
  center: [0, 1.28],
  kind: 'glow',
  objects: ['doors'],
  params: {
    span: { default: 0.48, min: 0.36, max: 0.7, about: 'Half-width across the door frame relative to the drawing area.' },
    height: { default: 0.66, min: 0.43, max: 0.73, about: 'Height of the case from plinth to cornice as a fraction of the drawing area.' },
    trim: { default: 0.052, min: 0.02, max: 0.095, about: 'How far the top and bottom mouldings project beyond the sides.' },
    thickness: { default: 0.042, min: 0.025, max: 0.068, about: 'Thickness of the bright edge at the crest of each pulse.' },
    inset: { default: 0.054, min: 0.03, max: 0.087, about: 'Distance from each door edge to its inset panel.' },
    pull: { default: 0.085, min: 0.036, max: 0.17, about: 'Half-length of the paired vertical handles.' },
    beats: { default: 2, min: 1, max: 3, about: 'Number of light pulses before the outline settles away.' },
    glint: { default: 0.25, min: 0.12, max: 0.39, about: 'Size of the star reflections on opposite mouldings.' },
  },
  variants: {
    wardrobe: { about: 'Tall, narrow doors with long brass pulls give a slow golden hint.', colors: ['#ffbe43','#bf6021','#fff09d'], speed: 0.75, params: { span: 0.37, height: 0.72, beats: 1, pull: 0.16 } },
    sideboard: { about: 'A broad low cupboard flashes a brisk mint signal over a stash.', colors: ['#32edbe','#167e89','#ddff76'], params: { span: 0.68, height: 0.44, trim: 0.08, beats: 3, glint: 0.16 } },
    enchanted: { about: 'A thick violet rim and large pink reflections mark a magical cabinet.', colors: ['#c686ff','#6436d4','#ff83bd'], params: { thickness: 0.064, glint: 0.38, inset: 0.08, trim: 0.025 } },
  },
  build(fx) { drawCabinet(fx, false); },
  reduced(fx) { drawCabinet(fx, true); },
});

function drawCabinet(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
    const { span, height, trim, thickness, inset, pull, beats, glint } = fx.p as Record<'span' | 'height' | 'trim' | 'thickness' | 'inset' | 'pull' | 'beats' | 'glint', number>;
    const flat = fx.look.solid > 0;
    const scale = 1.82 * Math.sqrt(fx.intensity);
    const count = calm ? 1 : Math.round(beats);
    const envelope = keys([0, 0], [0.065, 1], [0.77, 1], [0.85, 0.7], [0.94, 0]);
    const beat = (u: number) => Math.max(0, Math.min(1, (u - 0.015) / 0.79)) * count;
    const wave = (u: number) => calm ? 0.35 + 0.36 * Math.sin(Math.PI * u) : Math.sin(Math.PI * beat(u)) ** 4;
    const size = scale;
    const alpha = (u: number) => flat ? (envelope(u) > 0.05 ? 1 : 0) : envelope(u);
    const reveal = (u: number) => flat ? envelope(u) : 1;
    const corner = fx.rand.range(-1, 1) < 0 ? -1 : 1;
    // The cabinet stands on the floor: its local drawing centre sits this far above the ground plane, and the
    // glowing front trim sits just in front of the proudest solid part (the pulls).
    const lift = scale * (height + 0.084);
    const front = scale * 0.268;

    // The cabinet itself, two solid models cut from bevelled prisms: the violet carcass, crown and feet, and the
    // accent-lit door slabs, inset panels and pulls standing proud of the front. Flat hosts draw the matching fills
    // in their place, aligned with the glowing outline.
    const solid = (part: 'frame' | 'doors') => cabinetSolid({ span, height, trim, inset, pull }, part);
    const bodyAlpha = (u: number) => alpha(u) * (flat ? 1 : 0.7 + 0.22 * wave(u));
    fx.mesh({
      name: 'doors', geometry: solid('frame'), dur: 1.8, size, pos: [0, 0, lift],
      color: 'secondary', color2: 'primary', color3: 'primary', rim: 0.62, emissive: 0.14, alpha: bodyAlpha,
      fallback: {
        shape: cabinetBody,
        spec: {
          name: 'doors', dur: 1.8, size, pos: [0, lift], color: 'secondary', color2: 'primary', color3: 'accent',
          glow: 0.12, alpha: u => flat ? (envelope(u) > 0.05 ? 1 : 0) : alpha(u) * (0.66 + 0.2 * wave(u)),
          p: { span, height, trim, inset, reveal, heat: wave },
        },
      },
    });
    fx.mesh({
      name: 'doors', geometry: solid('doors'), dur: 1.8, size, pos: [0, 0, lift],
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.14, alpha: bodyAlpha,
      fallback: {
        shape: cabinetPanels,
        spec: {
          name: 'doors', dur: 1.8, size, pos: [0, lift], color: 'accent', color2: 'secondary', color3: 'primary',
          glow: 0.12, alpha: u => flat ? (envelope(u) > 0.05 ? 1 : 0) : alpha(u) * (0.66 + 0.2 * wave(u)),
          p: { span, height, inset, reveal, heat: wave },
        },
      },
    });
    fx.shape(cabinetDoors, {
      name: 'doors', dur: 1.8, size, pos: [0, lift, front], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: u => alpha(u) * (flat ? 1 : 0.65 + 0.27 * wave(u)), glow: 0.25,
      p: { span, height, inset, pull, reveal, width: thickness * 0.46, heat: wave },
    });
    fx.shape(cabinetRim, {
      name: 'outline', dur: 1.8, size, pos: [0, lift, front + scale * 0.004], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'core',
      glow: 0.68, alpha: u => alpha(u) * (flat ? 1 : 0.44 + 0.56 * wave(u)),
      p: { span, height, overhang: trim, reveal, width: u => thickness * (0.52 + 0.65 * wave(u)),
        heat: wave, gleam: u => 2.8 * (beat(u) % 1) - 1.4 },
    });
    for (const side of [-1, 1]) {
      const shine = (u: number) => Math.sin(Math.PI * (beat(u) - side * 0.075)) ** 4;
      fx.shape(cabinetGlint, {
        name: 'reflections', dur: 1.8, color: 'accent', color2: 'core', glow: 0.9, facing: 'camera',
        size: u => size * glint * shine(u) * (calm ? 0.42 : 1) * 1.6,
        pos: [corner * side * (span + trim) * scale, lift + side * height * scale, front + scale * 0.008],
        alpha: u => shine(u) > 0.035 ? alpha(u) : 0,
        p: { x: 0, y: 0, radius: 0.625 },
      });
    }
    fx.sound('chime' as Parameters<typeof fx.sound>[0]);
}
