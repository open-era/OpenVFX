import { defineEffect, ease } from '../../core/index.ts';
import { clayMirror, pondSkin, wetEdge } from '../../shapes/mud-dome-reflection.ts';

export default defineEffect({
  id: 'water.mud-dome-reflection', category: 'water', title: 'Mud dome reflected in a pond',
  use: 'Place at the base of a wet mud mound to mirror its rounded crown across the pond towards the viewer.',
  find: {
    en: ['mud dome reflection in pond', 'mud mound reflected in water', 'rippling clay hill reflection', 'mud bank mirror image', 'wet silt hump in a pool'],
    zh: ['池塘里的泥丘倒影', '水中泥堆倒影', '泥土圆顶的倒影', '水波中的泥包', '泥岸倒映在水面上'],
  },
  kind: 'reflect', objects: ['pond', 'mound'], events: ['weather.rain'], elemental: true,
  timing: 'loop', duration: 5, release: 0.7, attack: 0.12, extent: 2.4, extentMax: 3.2,
  params: {
    radius: { default: 1, min: 0.72, max: 1.26, about: 'Radius of the mud dome and its reflected crown in units.' },
    span: { default: 2.15, min: 1.68, max: 2.48, about: 'Half width of the pond in mound radii.' },
    depth: { default: 1.92, min: 1.5, max: 2.14, about: 'Distance to the inverted crown in mound radii.' },
    clods: { default: 0.24, min: 0.13, max: 0.33, about: 'Radius of the larger clod on the muddy bank relative to the dome.' },
    waves: { default: 7, min: 4, max: 11, about: 'Number of wave bands crossing the reflected dome.' },
    bend: { default: 0.115, min: 0.025, max: 0.21, about: 'Sideways displacement of the reflection by the moving water.' },
    motion: { default: 1, min: 0.25, max: 1.45, about: 'How far the wave fronts swing in a cycle.' },
    width: { default: 0.026, min: 0.013, max: 0.052, about: 'Thickness of the crescents hugging the waterline.' },
  },
  variants: {
    redClay: { about: 'Red clay casts a long image into a still green pond.', colors: ['#439995', '#663329', '#df8746', '#ffebb6'], speed: 0.64, params: { depth: 2.12, waves: 4, bend: 0.033, clods: 0.31 } },
    rainPool: { about: 'Short ragged reflections break up in a broad rain-beaten pool.', speed: 1.32, params: { span: 2.48, depth: 1.56, waves: 11, bend: 0.2, width: 0.044 } },
    moonlit: { about: 'A small bank of silvery silt stands in a dark blue backwater.', colors: ['#305b91', '#393854', '#ab9cc0', '#bdeeff'], params: { radius: 0.78, span: 1.78, motion: 0.43, clods: 0.16, width: 0.017 } },
  },
  build(fx) {
    const { radius, span, depth, clods, waves, bend, motion, width } = fx.p as Record<
      'radius' | 'span' | 'depth' | 'clods' | 'waves' | 'bend' | 'motion' | 'width', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const flatPalette = fx.look.solid > 0 && !fx.recoloured();
    const clay = flatPalette ? 'primary' : 'accent';
    const water = flatPalette ? 'accent' : 'primary';
    const current = { phase, waves, motion: motion * (fx.reduced ? 0.14 : 1) };
    const close = { size: (u: number) => 1 - ease.smooth(Math.min(1, 1.45 * u)) };
    const clodClose = { size: (u: number) => 1 - ease.smooth(Math.min(1, 4.5 * u)) };
    const pondDepth = depth + 0.32;
    fx.shape(pondSkin, {
      name: 'pond', space: 'ground', size: [r * span, r * pondDepth], close,
      color: water, color2: 'secondary', color3: 'core',
      p: { ...current, span, reach: pondDepth },
    });

    // Mirror the same three radii and footprints. The image stretches away from
    // the contact, not from the centre of the camera-facing projection.
    const bank = [[0, 0, 1], [-0.92, -0.33, clods], [0.98, -0.17, clods * 0.71]] as const;
    for (const [x, y, scale] of bank) {
      const s = r * scale;
      fx.shape(clayMirror, {
        name: 'reflection', space: 'ground', pos: [x * r, y * r], size: [1.4 * s, (depth + 0.18) * s], close: scale === 1 ? close : clodClose,
        color: clay, color2: 'secondary', color3: water,
        p: { ...current, bend: bend * (fx.reduced ? 0.32 : 1), depth, mirror: 1, scale, offset: y },
      });
    }
    for (const [x, y, scale] of bank) {
      const s = r * scale;
      const ending = scale === 1 ? close : clodClose;
      fx.mesh({
        name: 'mound', geometry: 'dome', pos: [x * r, y * r, 0], size: s, close: ending,
        color: clay, color2: 'secondary', color3: 'core', rim: 0.08, emissive: 0,
        fallback: { shape: clayMirror, spec: {
          name: 'mound', pos: [x * r, y * r], size: [1.4 * s, 1.13 * s], close: ending,
          color: clay, color2: 'secondary', color3: 'core', p: { phase },
        } },
      });
    }
    // Half-buried crumbs sit on the spherical surface, with no independent flight.
    for (let i = 0; i < 4; i++) {
      const angle = fx.rand.angle();
      const h = 0.16 + i * 0.23 + fx.rand.range(-0.07, 0.07);
      const foot = Math.sqrt(1 - h * h);
      const size = clods * fx.rand.range(0.32, 0.55);
      const reach = r * (1 - 0.32 * size);
      fx.mesh({
        name: 'mound', geometry: 'chunks', size: r * size, close: clodClose,
        count: 6 - i, radius: reach * foot, variation: 0.22, pos: [0, 0, reach * h],
        rot: angle, tilt: 0, gravity: 0, speed: 0, spin: 0, lift: 0,
        color: i % 3 ? clay : 'secondary', color2: 'secondary', color3: clay,
        rim: 0.05, emissive: 0, fallback: 'none',
      });
    }
    fx.shape(wetEdge, {
      name: 'ripples', space: 'ground', size: [1.62 * r, 1.34 * r], close,
      color: 'core', color2: water, color3: clay, p: { ...current, width },
    });
    fx.sound('water', { loop: true, volume: 0.095, pitch: 0.72 });
  },
});
