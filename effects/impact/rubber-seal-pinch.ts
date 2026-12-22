import { defineEffect, ease } from '../../core/index.ts';
import { pinchBlades, pinchedRubber } from '../../shapes/rubber-seal-pinch.ts';

function phase(u: number, a: number, b: number): number {
  return ease.smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));
}

export default defineEffect({
  id: 'impact.rubber-seal-pinch',
  title: 'Rubber seal pinch',
  category: 'impact',
  use: 'Place at the centre of a closing pair of blades to show the captured gasket squeezing out at both ends.',
  find: {
    en: ['rubber seal bulges between blades', 'compressed gasket', 'rubber squeezed out of closing jaws', 'elastic seal extrusion', 'pinched rubber strip'],
    zh: ['刀片间橡胶密封条鼓起', '密封垫受压变形', '橡胶两端挤出', '夹紧回弹'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.4, extent: 1.6, extentMax: 1.96,
  kind: 'deform', objects: ['blades'],
  params: {
    radius: { default: 1.6, min: 1.2, max: 1.96, about: 'Half-size of the blade assembly in units.' },
    span: { default: 0.49, min: 0.39, max: 0.54, about: 'Half the length of each cutting edge relative to the assembly radius.' },
    gauge: { default: 0.22, min: 0.17, max: 0.27, about: 'Half the thickness of the relaxed rubber relative to the radius.' },
    depth: { default: 0.27, min: 0.21, max: 0.34, about: 'Depth of each blade from its edge to its spine relative to the radius.' },
    compression: { default: 0.64, min: 0.42, max: 0.72, about: 'Fraction of the original seal thickness squeezed out of the gap.' },
    swell: { default: 0.22, min: 0.16, max: 0.26, about: 'Outward travel of the two shoulders under full pressure.' },
    closing: { default: 0.43, min: 0.31, max: 0.56, about: 'Fraction of the play before the jaws reach full pressure.' },
  },
  variants: {
    crimp: { about: 'Narrow dies close quickly and force two large ears out of a thick seal.', params: { span: 0.39, gauge: 0.27, closing: 0.31, swell: 0.26, compression: 0.72 }, speed: 1.3 },
    shim: { about: 'A thin strip deforms slightly beneath long fine edges.', params: { depth: 0.21, gauge: 0.17, span: 0.54, compression: 0.42, swell: 0.16 }, colors: ['#de6448', '#713043', '#88adb9', '#ffedcb'] },
    hydraulic: { about: 'Heavy steel jaws press slowly into a ribbed industrial seal.', params: { depth: 0.34, closing: 0.56, gauge: 0.25 }, speed: 0.75, colors: ['#ed9f37', '#884325', '#537b9b', '#dbeeff'] },
  },
  build(fx) {
    const { radius, span, gauge, depth, compression, swell, closing } = fx.p as Record<
      'radius' | 'span' | 'gauge' | 'depth' | 'compression' | 'swell' | 'closing', number>;
    const calm = fx.reduced;
    const bias = Math.sin(fx.rand.angle()) * 0.09;
    const reflection = Math.cos(fx.rand.angle()) * 0.21;
    const touch = closing * 0.47;
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * phase(u, 0, 0.115) * (1 - phase(u, 0.76, 0.98));
    const load = (u: number) => phase(u, touch, closing) * (1 - phase(u, 0.64, 0.83));
    const gap = (u: number) => gauge * (1 - compression * load(u)) +
      (calm ? 0.07 : 0.21) * (1 - phase(u, 0.085, touch) + phase(u, 0.83, 0.98));
    // The jaws set the thickness immediately. The free shoulders lag and settle after the press stops.
    const bulge = (u: number) => calm ? load(u) : load(u - 0.022) *
      (1 + 0.055 * Math.sin(36 * (u - closing)) * phase(u, touch, closing) * (1 - phase(u, closing, 0.69)));
    const p = { gap, span, gauge, load: bulge, swell, bias };
    const zScale = (z: number) => (u: number): [number, number, number] => [0, 0, z * size(u) / radius];
    // Extrude the rubber seal and opposing steel jaws with stacked upright plates scaled with size so they stay solid.
    for (const z of [-0.2, -0.155, -0.11, -0.065, -0.02]) {
      fx.shape(pinchedRubber, { name: 'gasket', pos: zScale(z), facing: 'upright', size, color: 'secondary', color2: 'secondary', color3: 'secondary', p });
    }
    fx.shape(pinchedRubber, { name: 'gasket', pos: zScale(0.02), facing: 'upright', size, color: 'primary', color2: 'secondary', color3: 'core', p });
    fx.shape(pinchedRubber, { name: 'mouldLine', pos: zScale(0.045), facing: 'upright', size, color: 'secondary', color2: 'core', p: { ...p, seam: 1 } });
    const jawP = { gap, span, depth, glint: (u: number) => reflection + (calm ? 0.12 : 0.65) * (phase(u, 0.1, closing + 0.1) - 0.5) };
    for (const z of [-0.24, -0.185, -0.13, -0.075, -0.02]) {
      fx.shape(pinchBlades, { name: 'blades', pos: zScale(z), facing: 'upright', size, color: 'secondary', color2: 'secondary', color3: 'secondary', p: jawP });
    }
    fx.shape(pinchBlades, { name: 'blades', pos: zScale(0.035), facing: 'upright', size, color: 'accent', color2: 'secondary', color3: 'core', p: jawP });
    fx.sound('hit', { at: closing * fx.duration, pitch: 0.76, volume: 0.34 });
    fx.feel({ at: closing * fx.duration, shake: 0.055 });
  },
});
