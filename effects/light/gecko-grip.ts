import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { geckoGrip } from '../../shapes/gecko-grip.ts';

export default defineEffect({
  id: 'light.gecko-grip',
  title: 'Gecko grip on glass',
  category: 'light',
  use: 'Place on the pane under a climbing gecko’s foot as its five toe pads grip the glass and peel away.',
  find: {
    en: ['gecko grip glows against glass', 'glowing gecko toe pads', 'lizard clinging to window', 'splayed foot contact glow', 'sticky reptile footprint'],
    zh: ['壁虎脚趾贴玻璃发光', '壁虎吸附窗户', '蜥蜴发光足印', '趾垫接触光晕'],
  },
  events: ['footstep', 'land'],
  kind: 'glow', objects: ['foot'],
  timing: 'once', duration: 1.12,
  extent: 1.48, extentMax: 1.9,
  params: {
    radius: { default: 1.48, min: 0.92, max: 1.9, about: 'Half-size of the splayed print in world units.' },
    spread: { default: 1, min: 0.76, max: 1.23, about: 'Fan angle of the toes relative to an open foot.' },
    pad: { default: 0.112, min: 0.082, max: 0.137, about: 'Breadth of the adhesive pads relative to the print radius.' },
    thickness: { default: 0.055, min: 0.038, max: 0.077, about: 'Width of each bent digit at the knuckle.' },
    ridges: { default: 5, min: 3, max: 8, about: 'Number of curved adhesive ridges across each contact.' },
    bloom: { default: 0.11, min: 0.048, max: 0.17, about: 'Distance light spills past each pad on the glass.' },
    stagger: { default: 0.15, min: 0.04, max: 0.26, about: 'Fraction of the step between first and last toe contact.' },
    hold: { default: 0.58, min: 0.43, max: 0.69, about: 'Fraction of the step before the heel starts to lift.' },
  },
  variants: {
    hatchling: {
      about: 'Small lime prints tap quickly across the pane with close-set toes.',
      scale: 0.68, speed: 1.4, colors: ['#96ef55', '#197d6b', '#fbde4b', '#f7ffe2'],
      params: { spread: 0.79, thickness: 0.042, pad: 0.1, ridges: 3, stagger: 0.07 },
    },
    fullStretch: {
      about: 'Broad amber pads spread wide and hold on during a difficult climb.',
      colors: ['#ffad37', '#a53953', '#ff6032', '#fff6ad'], speed: 0.8,
      params: { spread: 1.21, pad: 0.135, thickness: 0.071, hold: 0.68, bloom: 0.15 },
    },
    afterprint: {
      about: 'Only the cool luminous contacts remain on the glass behind a passing foot.',
      parts: { foot: { off: true } }, colors: ['#7acfff', '#3450be', '#68ffdf', '#eeffff'],
      params: { stagger: 0.24, hold: 0.47, ridges: 7, bloom: 0.16 },
    },
  },
  build(fx) {
    const { radius, spread, pad, thickness, ridges, bloom, stagger, hold } = fx.p as
      Record<'radius' | 'spread' | 'pad' | 'thickness' | 'ridges' | 'bloom' | 'stagger' | 'hold', number>;
    const twist = fx.rand.range(-0.13, 0.13);
    const curl = fx.rand.range(0.038, 0.093);
    const flat = fx.look.solid > 0;
    const close = keys([0, 1], [0.91, 1], [0.97, 0], [1, 0]);
    const base = { size: (u: number) => radius * Math.sqrt(fx.intensity) * close(u), rot: twist, dur: 1.12 };
    const p = { spread, pad, thickness, ridges: Math.round(ridges), bloom, stagger, hold, curl };
    // The print stands on a vertical glass pane, fixed in space rather than turning to face the camera.
    // The bloom sits just inside the glass, the bowed contact ridges and the pane sheen flush on its front
    // face, and the foot skin behind the pane: it presses toward the glass to grip, rests behind it, then
    // sinks farther back as the toes peel, leaving the glowing prints on the pane.
    const pane = radius / 1.48;
    const onPane = (z: number): (() => Vec3) => () => [0, 0, pane * z];
    const behindGlass = keys([0, 0.34], [0.14, 0.15], [0.32, 0.13], [hold, 0.11], [0.9, 0.34], [1, 0.38]);
    const footPos = (u: number): Vec3 => [0, 0, -pane * behindGlass(u)];
    fx.shape(geckoGrip, {
      ...base, name: 'spill', color: 'accent', color2: 'primary', glow: flat ? 0 : 0.76,
      pos: onPane(-0.05), facing: 'upright',
      p: { ...p, layer: 0 },
    });
    fx.shape(geckoGrip, {
      ...base, name: 'foot', color: 'secondary', color2: 'primary', color3: 'accent',
      pos: footPos, facing: 'upright',
      p: { ...p, layer: 1 },
    });
    fx.shape(geckoGrip, {
      ...base, name: 'pads', color: 'primary', color2: 'accent', color3: 'core', glow: flat ? 0 : 0.23,
      pos: onPane(0.018), facing: 'upright',
      p: { ...p, layer: 2 },
    });
    fx.shape(geckoGrip, {
      ...base, name: 'reflection', color: 'core', color2: 'primary', glow: flat ? 0 : 0.62,
      pos: onPane(0.028), facing: 'upright',
      p: { ...p, layer: 3 },
    });
    fx.sound('hit', { at: 0.04, volume: 0.18, pitch: 1.55 });
  },
});
