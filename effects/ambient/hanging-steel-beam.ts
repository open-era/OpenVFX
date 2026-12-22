import { defineEffect, keys } from '../../core/index.ts';
import { slingLoad } from '../../shapes/sling-load.ts';

export default defineEffect({
  id: 'ambient.hanging-steel-beam',
  title: 'Steel beam hanging from lifting straps',
  category: 'ambient',
  use: 'Place the lifting eye at a crane hook to swing a suspended steel girder over a construction site.',
  find: {
    en: ['hanging steel beam straps', 'steel I-beam on slings', 'swinging crane load', 'suspended girder', 'twin lifting straps'],
    zh: ['吊带悬挂钢梁', '吊车吊装工字钢', '起重吊索', '摇摆的钢梁', '双吊带'],
  },
  events: ['world.quake'],
  timing: 'loop', duration: 4, release: 0.5,
  center: [0, -1.05], extent: 2.52, extentMax: 3.35,
  kind: 'cord', objects: ['web', 'flanges', 'liftingEye'],
  params: {
    span: { default: 3.8, min: 2.6, max: 4.6, about: 'Full length of the girder in units.' },
    depth: { default: 0.6, min: 0.4, max: 0.86, about: 'Height of the steel section across both flanges.' },
    drop: { default: 2.35, min: 1.55, max: 2.9, about: 'Distance from the eye to the centre of the load.' },
    spacing: { default: 0.65, min: 0.43, max: 0.8, about: 'Fraction of the span between the two sling wraps.' },
    thickness: { default: 0.19, min: 0.125, max: 0.25, about: 'Width of each lifting strap in units.' },
    swing: { default: 0.18, min: 0.025, max: 0.29, about: 'Swing to either side of vertical in radians.' },
    ribs: { default: 5, min: 2, max: 8, about: 'Number of reinforced bays across the girder web.' },
    tempo: { default: 1, min: 1, max: 3, about: 'Whole swings per four-second loop.' },
  },
  variants: {
    bridge: { about: 'A long deep bridge girder hangs steady on widely spaced slings.',
      params: { span: 4.6, depth: 0.86, spacing: 0.8, swing: 0.045, ribs: 8, thickness: 0.21 }, speed: 0.75 },
    shortLift: { about: 'A short section moves on close slings with little headroom.',
      params: { span: 2.6, drop: 1.55, ribs: 2, spacing: 0.48, thickness: 0.13, tempo: 2 } },
    hazard: { about: 'A long swinging load on orange webbing marks a moving obstacle.',
      params: { drop: 2.85, swing: 0.29, tempo: 2, depth: 0.48 }, colors: ['#7993a6', '#243448', '#ff921f', '#fff3ba'] },
  },
  build(fx) {
    const { span, depth, drop, spacing, thickness, swing, ribs, tempo } = fx.p as
      Record<'span' | 'depth' | 'drop' | 'spacing' | 'thickness' | 'swing' | 'ribs' | 'tempo', number>;
    const phase = fx.rand.range(0, 2 * Math.PI);
    const calm = fx.reduced ? 0.14 : 1;
    const arc = swing * calm;
    const angle = (u: number) => arc * Math.sin(phase + u * Math.PI * 2 * Math.round(tempo));
    const reach = Math.max(span * 0.5 + (drop + depth * 0.5) * arc, drop + depth * 0.6 + span * 0.5 * arc - 1.05, 1.6) + 0.08;
    const scale = Math.sqrt(fx.intensity);
    // All layers use the same pivot and close together, including the turns under the beam.
    const body = {
      pos: [0, -1.05 * scale] as const, size: reach * scale, glow: 0,
      close: { size: keys([0, 1], [0.14, 0.94], [0.6, 0.17], [0.74, 0], [1, 0]) },
    };
    const rig = { reach, angle, lengthX: span * 0.5, halfDepth: depth * 0.5, drop,
      anchorX: span * spacing * 0.5, band: thickness, bays: Math.round(ribs) };
    // Build a 3D wide-flange girder suspended in basket slings that converge at the eye (z = 0).
    const halfZ = depth * 0.4 * scale;
    const webZ = depth * 0.045 * scale;
    const strapZ = halfZ + 0.02 * scale;
    const tilt = Math.min(0.45, strapZ / ((drop + depth * 0.5) * scale));
    const rise = Math.sqrt(1 - tilt * tilt);
    const fy = tilt / rise;
    const eyeZ = Math.max(0.05, thickness * 0.38) * scale;
    for (const z of [-webZ, webZ]) {
      fx.shape(slingLoad, { ...body, pos: [0, -1.05 * scale, z], facing: 'upright',
        name: 'web', color: 'primary', color2: 'secondary', color3: 'core', p: { ...rig, part: 0 } });
    }
    for (let i = -4; i <= 4; i++) {
      fx.shape(slingLoad, { ...body, pos: [0, -1.05 * scale, (i / 4) * halfZ], facing: 'upright',
        name: 'flanges', color: 'secondary', color2: 'primary', color3: 'core',
        p: { ...rig, part: 1, inner: i === 4 ? 0 : 1 } });
    }
    for (const side of [-1, 1] as const) {
      fx.shape(slingLoad, {
        ...body,
        pos: [0, -1.05 * rise * scale, side * tilt * 1.05 * scale],
        facing: [0, side * fy, 1],
        name: 'straps', color: 'accent', color2: 'secondary', color3: 'core', p: { ...rig, part: 2 },
      });
    }
    for (const z of [-eyeZ, 0, eyeZ]) {
      fx.shape(slingLoad, { ...body, pos: [0, -1.05 * scale, z], facing: 'upright',
        name: 'liftingEye', color: 'primary', color2: 'secondary', color3: 'core', p: { ...rig, part: 3 } });
    }
    fx.sound('hit', { pitch: 0.54, volume: 0.24 });
  },
});
